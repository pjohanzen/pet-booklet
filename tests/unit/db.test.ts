import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/db/database';
import {
  RecordGoneError,
  clearAllPetData,
  createMedication,
  createVaccine,
  createWeightLog,
  deletePet,
  deleteVaccine,
  logDose,
  setMedicationActive,
  stampMatchesRecord,
  stampVaccineGiven,
  undoDoseLog,
  undoVaccineStamp,
  updateMedication,
  updatePet,
  updateSettings,
  updateVaccine,
} from '../../src/db/hooks';
import { computeTodaySummary, findPastDoses } from '../../src/lib/schedule';
import { makeLog, makeMed, makePet, makeVaccine, makeWeight } from './fixtures';

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

const slot = { medication_id: 'med-1', pet_id: 'pet-1', scheduled_for: '2026-06-15T08:00' };

describe('deleting a pet', () => {
  it('removes everything that belongs to it and nothing else', async () => {
    for (const n of ['1', '2']) {
      const pet_id = `pet-${n}`;
      await db.pets.add(makePet({ id: pet_id }));
      await db.vaccines.add(makeVaccine({ id: `v${n}`, pet_id }));
      await db.medications.add(makeMed({ id: `m${n}`, pet_id }));
      await db.dose_logs.add(makeLog({ id: `l${n}`, pet_id, medication_id: `m${n}` }));
      await db.weight_logs.add(makeWeight({ id: `w${n}`, pet_id }));
    }
    await deletePet('pet-1');
    for (const table of [db.vaccines, db.medications, db.dose_logs, db.weight_logs]) {
      const rows = (await table.toArray()) as Array<{ pet_id: string }>;
      expect(rows.map((row) => row.pet_id)).toEqual(['pet-2']);
    }
    expect(await db.pets.count()).toBe(1);
  });
});

describe('dose logs', () => {
  beforeEach(() => db.medications.add(makeMed()));

  it('leaves one row after a double click', async () => {
    const [a, b] = await Promise.all([
      logDose({ ...slot, status: 'given' }),
      logDose({ ...slot, status: 'given' }),
    ]);
    expect(a.id).toBe(b.id);
    expect(await db.dose_logs.count()).toBe(1);
  });

  it('turns a skipped dose into a given one instead of adding a second row', async () => {
    const skipped = await logDose({ ...slot, status: 'skipped' });
    const given = await logDose({ ...slot, status: 'given' });
    expect(given.logged_at >= skipped.logged_at).toBe(true);
    expect((await db.dose_logs.toArray()).map((log) => log.status)).toEqual(['given']);
  });

  it('undo clears the slot, including duplicates from older versions', async () => {
    await db.dose_logs.bulkAdd([makeLog({ id: 'x' }), makeLog({ id: 'y' }), makeLog({ id: 'z', scheduled_for: '2026-06-14T08:00' })]);
    await undoDoseLog('x');
    expect((await db.dose_logs.toArray()).map((log) => log.id)).toEqual(['z']);
    await undoDoseLog('gone');
  });
});

describe('stamping vaccines', () => {
  beforeEach(() => db.pets.add(makePet()));

  const given = makeVaccine({
    date_given: '2025-01-15',
    next_due_date: '2026-01-15',
    clinic: 'Paws',
    lot_number: 'LOT-1',
    notes: 'left leg',
    document_photo: 'data:image/webp;base64,AA',
  });

  it('fills in a dose that was only planned', async () => {
    const planned = await createVaccine({ ...makeVaccine({ next_due_date: '2026-06-15' }) });
    const result = await stampVaccineGiven(planned.id, { dateGiven: '2026-06-15' });
    expect(result?.vaccine.id).toBe(planned.id);
    expect(result?.vaccine.date_given).toBe('2026-06-15');
    expect(result?.vaccine.next_due_date).toBe('2027-06-15');
    expect(await db.vaccines.count()).toBe(1);
    await undoVaccineStamp(result!);
    const { updated_at: _changed, ...rest } = planned;
    expect(await db.vaccines.get(planned.id)).toMatchObject(rest);
  });

  it('keeps the earlier dose as history and starts a new record', async () => {
    await db.vaccines.add(given);
    const result = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
    const rows = await db.vaccines.toArray();
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.id === given.id)).toEqual(given);
    expect([...findPastDoses(rows)]).toEqual([given.id]);
    expect(result!.vaccine).toMatchObject({
      name: 'Anti-Rabies',
      clinic: 'Paws',
      lot_number: '',
      notes: '',
      document_photo: null,
      date_given: '2026-06-15',
      next_due_date: '2027-06-15',
    });
  });

  it('does nothing on a second press the same day', async () => {
    await db.vaccines.add(given);
    const first = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
    expect(await stampVaccineGiven(first!.vaccine.id, { dateGiven: '2026-06-15' })).toBeUndefined();
    expect(await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' })).toBeUndefined();
    expect(await db.vaccines.count()).toBe(2);
  });

  it('undo and delete both make the earlier dose current again', async () => {
    await db.vaccines.add(given);
    const first = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
    await undoVaccineStamp(first!);
    expect(await db.vaccines.toArray()).toEqual([given]);
    const second = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
    await deleteVaccine(second!.vaccine.id);
    const rows = await db.vaccines.toArray();
    expect(rows).toEqual([given]);
    expect(findPastDoses(rows).size).toBe(0);
  });

  it('undo keeps what was typed since, and does not bring back a deleted dose', async () => {
    await db.vaccines.add(given);
    const first = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
    await updateVaccine(given.id, { lot_number: 'LOT-2' });
    await undoVaccineStamp(first!);
    expect((await db.vaccines.toArray()).map((row) => row.lot_number)).toEqual(['LOT-2']);
    const second = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
    await deleteVaccine(given.id);
    await undoVaccineStamp(second!);
    expect(await db.vaccines.count()).toBe(0);
  });

  it('refuses to undo after the stamped record was edited or replaced', async () => {
    const planned = await createVaccine({ ...makeVaccine({ next_due_date: '2026-06-15' }) });
    const filled = await stampVaccineGiven(planned.id, { dateGiven: '2026-06-15' });
    await updateVaccine(planned.id, { date_given: '2026-06-14' });
    const edited = await db.vaccines.get(planned.id);
    await undoVaccineStamp(filled!);
    expect(await db.vaccines.get(planned.id)).toEqual(edited);

    await db.vaccines.put(planned);
    await undoVaccineStamp(filled!);
    expect(await db.vaccines.get(planned.id)).toEqual(planned);

    await db.vaccines.clear();
    await db.vaccines.add(given);
    const added = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
    const restored = { ...added!.vaccine, stamped_at: '2026-06-20T10:00:00.000Z' };
    await db.vaccines.put(restored);
    await undoVaccineStamp(added!);
    expect(await db.vaccines.get(added!.vaccine.id)).toEqual(restored);

    await deleteVaccine(added!.vaccine.id);
    await expect(undoVaccineStamp(added!)).resolves.toBeUndefined();
  });

  it('offers and performs Undo only while the stamped record still matches the stamp', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-06-15T10:00:00.000Z'));
      await db.vaccines.add(given);
      const added = await stampVaccineGiven(given.id, { dateGiven: '2026-06-15' });
      const stored = await db.vaccines.get(added!.vaccine.id);
      expect(stored).toEqual(added!.vaccine);
      expect(stampMatchesRecord(added!, stored)).toBe(true);

      vi.setSystemTime(new Date('2026-06-15T10:05:00.000Z'));
      await updateVaccine(added!.vaccine.id, { notes: 'typed after the stamp' });
      const edited = await db.vaccines.get(added!.vaccine.id);
      expect(edited?.updated_at).not.toBe(added!.vaccine.updated_at);
      expect(stampMatchesRecord(added!, edited)).toBe(false);
      await undoVaccineStamp(added!);
      expect(await db.vaccines.get(added!.vaccine.id)).toEqual(edited);
    } finally {
      vi.useRealTimers();
    }

    await db.vaccines.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-06-15T11:00:00.000Z'));
      const planned = await createVaccine({ ...makeVaccine({ next_due_date: '2026-06-15' }) });
      const filled = await stampVaccineGiven(planned.id, { dateGiven: '2026-06-15' });
      const stored = await db.vaccines.get(planned.id);
      expect(stored).toEqual(filled!.vaccine);
      expect(stampMatchesRecord(filled!, stored)).toBe(true);

      vi.setSystemTime(new Date('2026-06-15T11:05:00.000Z'));
      await updateVaccine(planned.id, { notes: 'typed after the stamp' });
      const edited = await db.vaccines.get(planned.id);
      expect(stampMatchesRecord(filled!, edited)).toBe(false);
      await undoVaccineStamp(filled!);
      expect(await db.vaccines.get(planned.id)).toEqual(edited);
    } finally {
      vi.useRealTimers();
    }
  });

  it('repeats the interval the owner used before, then the preset, then a year', async () => {
    const due = async (patch: Partial<typeof given>) => {
      await db.vaccines.clear();
      await db.vaccines.add(makeVaccine({ date_given: '2025-06-15', ...patch }));
      return (await stampVaccineGiven('vac-1', { dateGiven: '2026-06-15' }))?.vaccine.next_due_date;
    };
    expect(await due({ next_due_date: '2028-06-14' })).toBe('2029-06-14');
    expect(await due({ name: 'Deworming' })).toBe('2026-09-13');
    expect(await due({ name: 'Mystery jab' })).toBe('2027-06-15');
    await db.vaccines.clear();
    await db.vaccines.add(given);
    const none = await stampVaccineGiven('vac-1', { dateGiven: '2026-06-15', nextDueDate: null });
    expect(none?.vaccine.next_due_date).toBeNull();
  });
});

describe('changing a schedule', () => {
  const today = makeMed({ schedule_times: ['08:00'] });
  const stored = async () => (await db.medications.get(today.id))!;
  beforeEach(() => db.medications.add(today));

  it('remembers every schedule that applied before', async () => {
    await updateMedication(today.id, { name: 'New name', notes: 'With food', schedule_times: ['08:00'] });
    expect(await stored()).not.toHaveProperty('earlier_schedules');

    await updateMedication(today.id, { schedule_times: ['09:00'] });
    await updateMedication(today.id, { end_date: '2027-01-01' });
    await setMedicationActive(today.id, false);
    const med = await stored();
    expect(med).toMatchObject({ name: 'New name', schedule_times: ['09:00'], end_date: '2027-01-01', active: false });
    expect(med.earlier_schedules).toMatchObject([
      { frequency_type: 'daily', schedule_times: ['08:00'], end_date: null, active: true },
      { schedule_times: ['09:00'], end_date: null, active: true },
      { schedule_times: ['09:00'], end_date: '2027-01-01', active: true },
    ]);
  });

  it('records a fresh changed_at for a change on a later day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 5, 14, 10));
      await updateMedication(today.id, { schedule_times: ['09:00'] });
      vi.setSystemTime(new Date(2026, 5, 15, 10));
      await updateMedication(today.id, { schedule_times: ['10:00'] });
      const med = await stored();
      expect(med.earlier_schedules?.map((entry) => [entry.schedule_times, entry.changed_at])).toEqual([
        [['08:00'], new Date(2026, 5, 14, 10).toISOString()],
        [['09:00'], new Date(2026, 5, 15, 10).toISOString()],
      ]);
      expect(med.schedule_times).toEqual(['10:00']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not look back at missed doses once the course is paused', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 5, 15, 10));
      await setMedicationActive(today.id, false);
      const med = await stored();
      expect(med.active).toBe(false);
      expect(med.earlier_schedules?.at(-1)).toMatchObject({
        active: true,
        schedule_times: ['08:00'],
        changed_at: new Date(2026, 5, 15, 10).toISOString(),
      });
      // The 15th's 08:00 dose was missed before the pause, but a paused course
      // should not look back the next day.
      vi.setSystemTime(new Date(2026, 5, 16, 10));
      const summary = computeTodaySummary([makePet()], [med], [], [], new Date());
      expect(summary.overdue_medications).toHaveLength(0);
      expect(summary.overdue_count).toBe(0);
      expect(summary.today_medications).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('invents no missed dose after changes on two days', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      await db.medications.update(today.id, { schedule_times: ['20:00'] });
      vi.setSystemTime(new Date(2026, 5, 14, 12));
      await updateMedication(today.id, { frequency_type: 'twice_daily', schedule_times: ['08:00', '20:00'] });
      vi.setSystemTime(new Date(2026, 5, 14, 20));
      await logDose({ ...slot, scheduled_for: '2026-06-14T20:00', status: 'given' });
      vi.setSystemTime(new Date(2026, 5, 15, 7));
      await updateMedication(today.id, { end_date: '2026-06-30' });
      const summary = computeTodaySummary(
        [makePet()], [await stored()], await db.dose_logs.toArray(), [], new Date()
      );
      expect(summary.overdue_count).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a record deleted in another tab', () => {
  it('is reported instead of being saved nowhere', async () => {
    await expect(updatePet('pet-1', { name: 'x' })).rejects.toThrow(RecordGoneError);
    await expect(updateVaccine('vac-1', { name: 'x' })).rejects.toThrow(RecordGoneError);
    await expect(setMedicationActive('med-1', false)).rejects.toThrow(RecordGoneError);
    await expect(stampVaccineGiven('vac-1')).rejects.toThrow(RecordGoneError);
    await expect(logDose({ ...slot, status: 'given' })).rejects.toThrow(RecordGoneError);
    await expect(createVaccine(makeVaccine())).rejects.toThrow(RecordGoneError);
    await expect(createMedication(makeMed())).rejects.toThrow(RecordGoneError);
    await expect(createWeightLog(makeWeight())).rejects.toThrow(RecordGoneError);
    for (const table of db.tables) expect(await table.count()).toBe(0);
  });
});

describe('settings', () => {
  it('does not lose one of two changes made at once', async () => {
    await Promise.all([updateSettings({ cat_nap_mode: true }), updateSettings({ weight_unit: 'lb' })]);
    expect(await db.settings.get('preferences')).toEqual({ id: 'preferences', cat_nap_mode: true, weight_unit: 'lb' });
  });

  it('survive clearing the pet data', async () => {
    await db.pets.add(makePet());
    await updateSettings({ weight_unit: 'lb' });
    await clearAllPetData();
    expect(await db.pets.count()).toBe(0);
    expect((await db.settings.get('preferences'))?.weight_unit).toBe('lb');
  });
});
