import { useEffect, useMemo, useState } from 'react';
import type { Table } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, diffDays, toLocalDateKey } from '../lib/dates';
import { getDefaultVaccineIntervalDays } from '../lib/presets';
import type {
  AppSettings,
  DoseLog,
  DoseStatus,
  Medication,
  MedicationSchedule,
  Pet,
  Vaccine,
  WeightLog,
} from '../types/models';
import { db, requestPersistentStorage } from './database';

const DEFAULT_SETTINGS: AppSettings = {
  id: 'preferences',
  cat_nap_mode: false,
  weight_unit: 'kg',
};

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** The record, or the pet it belongs to, was deleted in another tab. */
export class RecordGoneError extends Error {}

async function addForPet<T extends { pet_id: string }>(
  table: Table<T, string>,
  record: T
): Promise<T> {
  await db.transaction('rw', db.pets, table, async () => {
    if (!(await db.pets.get(record.pet_id))) throw new RecordGoneError();
    await table.add(record);
  });
  return record;
}

async function changeRecord<T extends { updated_at: string }>(
  table: Table<T, string>,
  id: string,
  change: (record: T) => T
): Promise<void> {
  await db.transaction('rw', table, async () => {
    const record = await table.get(id);
    if (!record) throw new RecordGoneError();
    await table.put({ ...change(record), updated_at: new Date().toISOString() });
  });
}

// ---------------------------------------------------------------------------
// Live Queries
// ---------------------------------------------------------------------------

export interface Booklet {
  pets: Pet[];
  vaccines: Vaccine[];
  medications: Medication[];
  /** Newest first. */
  doseLogs: DoseLog[];
  /** Oldest first. */
  weightLogs: WeightLog[];
  settings: AppSettings;
}

/** Everything in the booklet, or null until all of it has been read. */
export function useBooklet(): Booklet | null {
  // Live queries stay silent when the database can't be opened, so ask for it
  // here and let the error page say what is wrong.
  const [openError, setOpenError] = useState<unknown>(null);
  useEffect(() => {
    db.open().catch(setOpenError);
  }, []);
  if (openError) throw openError;

  const pets = useLiveQuery(() => db.pets.orderBy('created_at').toArray());
  const vaccines = useLiveQuery(() => db.vaccines.toArray());
  const medications = useLiveQuery(() => db.medications.toArray());
  const doseLogs = useLiveQuery(() =>
    db.dose_logs.orderBy('logged_at').reverse().toArray()
  );
  const weightLogs = useLiveQuery(async () =>
    (await db.weight_logs.toArray()).sort(
      (a, b) =>
        a.recorded_at.localeCompare(b.recorded_at) ||
        a.created_at.localeCompare(b.created_at)
    )
  );
  const settings = useLiveQuery(
    async () => (await db.settings.get('preferences')) ?? DEFAULT_SETTINGS
  );

  return useMemo(
    () =>
      pets && vaccines && medications && doseLogs && weightLogs && settings
        ? { pets, vaccines, medications, doseLogs, weightLogs, settings }
        : null,
    [pets, vaccines, medications, doseLogs, weightLogs, settings]
  );
}

// ---------------------------------------------------------------------------
// Pets CRUD
// ---------------------------------------------------------------------------

export type CreatePetInput = Omit<Pet, 'id' | 'created_at' | 'updated_at'>;
export type UpdatePetPatch = Partial<Omit<Pet, 'id' | 'created_at' | 'updated_at'>>;

export async function createPet(input: CreatePetInput): Promise<Pet> {
  const now = new Date().toISOString();
  const pet: Pet = {
    ...input,
    id: generateId(),
    created_at: now,
    updated_at: now,
  };
  await db.pets.add(pet);
  requestPersistentStorage();
  return pet;
}

export async function updatePet(id: string, patch: UpdatePetPatch): Promise<void> {
  await changeRecord(db.pets, id, (pet) => ({ ...pet, ...patch }));
}

export async function deletePet(id: string): Promise<void> {
  await db.transaction(
    'rw',
    db.pets,
    db.vaccines,
    db.medications,
    db.dose_logs,
    db.weight_logs,
    async () => {
      await db.dose_logs.where('pet_id').equals(id).delete();
      await db.medications.where('pet_id').equals(id).delete();
      await db.vaccines.where('pet_id').equals(id).delete();
      await db.weight_logs.where('pet_id').equals(id).delete();
      await db.pets.delete(id);
    }
  );
}

// ---------------------------------------------------------------------------
// Vaccines CRUD
// ---------------------------------------------------------------------------

export type CreateVaccineInput = Omit<Vaccine, 'id' | 'created_at' | 'updated_at'>;
export type UpdateVaccinePatch = Partial<
  Omit<Vaccine, 'id' | 'created_at' | 'updated_at'>
>;

export async function createVaccine(input: CreateVaccineInput): Promise<Vaccine> {
  const now = new Date().toISOString();
  return addForPet(db.vaccines, {
    ...input,
    id: generateId(),
    created_at: now,
    updated_at: now,
  });
}

export async function updateVaccine(
  id: string,
  patch: UpdateVaccinePatch
): Promise<void> {
  await changeRecord(db.vaccines, id, (vaccine) => ({ ...vaccine, ...patch }));
}

export async function deleteVaccine(id: string): Promise<void> {
  await db.vaccines.delete(id);
}

export interface VaccineStampResult {
  vaccine: Vaccine;
  /** What the stamp changed on a planned dose. Null when it made a new record. */
  planned: Pick<Vaccine, 'next_due_date' | 'stamped_at'> | null;
}

/** True while the stored record still holds exactly what the stamp wrote. */
export function stampMatchesRecord(
  stamp: VaccineStampResult,
  record: Vaccine | undefined
): record is Vaccine {
  if (!record) return false;
  if (record.id !== stamp.vaccine.id) return false;
  if (record.stamped_at !== stamp.vaccine.stamped_at) return false;
  if (record.updated_at !== stamp.vaccine.updated_at) return false;
  return !stamp.planned || record.date_given === stamp.vaccine.date_given;
}

/**
 * Records a dose as given. A dose that was only planned is filled in; one that
 * was given before stays as history and gets a new record next to it.
 */
export async function stampVaccineGiven(
  vaccineId: string,
  options: { dateGiven?: string; nextDueDate?: string | null } = {}
): Promise<VaccineStampResult | undefined> {
  return db.transaction('rw', db.vaccines, async () => {
    const source = await db.vaccines.get(vaccineId);
    if (!source) throw new RecordGoneError();

    const date_given = options.dateGiven ?? toLocalDateKey();
    if (source.date_given) {
      // A second press before the first one shows must not add a second dose.
      const givenAlready = await db.vaccines
        .where('pet_id')
        .equals(source.pet_id)
        .filter(
          (other) =>
            other.name === source.name && other.date_given === date_given
        )
        .count();
      if (givenAlready > 0) return undefined;
    }

    const earlierInterval =
      source.date_given && source.next_due_date
        ? diffDays(source.date_given, source.next_due_date)
        : 0;
    const interval =
      earlierInterval > 0
        ? earlierInterval
        : (getDefaultVaccineIntervalDays(source.name) ?? 365);
    const now = new Date().toISOString();
    const stamped = {
      date_given,
      next_due_date:
        options.nextDueDate !== undefined
          ? options.nextDueDate
          : addDays(date_given, interval),
      stamped_at: now,
      updated_at: now,
    };

    if (!source.date_given) {
      const vaccine: Vaccine = { ...source, ...stamped };
      await db.vaccines.put(vaccine);
      const { next_due_date, stamped_at } = source;
      return { vaccine, planned: { next_due_date, stamped_at } };
    }

    const vaccine: Vaccine = {
      id: generateId(),
      pet_id: source.pet_id,
      name: source.name,
      clinic: source.clinic,
      lot_number: '',
      notes: '',
      document_photo: null,
      created_at: now,
      ...stamped,
    };
    await db.vaccines.add(vaccine);
    return { vaccine, planned: null };
  });
}

export async function undoVaccineStamp(
  stamp: VaccineStampResult
): Promise<void> {
  const { vaccine, planned } = stamp;
  await db.transaction('rw', db.vaccines, async () => {
    const current = await db.vaccines.get(vaccine.id);
    if (!stampMatchesRecord(stamp, current)) return;
    if (planned) {
      await db.vaccines.put({
        ...current,
        date_given: null,
        next_due_date: planned.next_due_date,
        stamped_at: planned.stamped_at,
        updated_at: new Date().toISOString(),
      });
    } else {
      await db.vaccines.delete(vaccine.id);
    }
  });
}

// ---------------------------------------------------------------------------
// Medications & Dose Logs CRUD
// ---------------------------------------------------------------------------

export type CreateMedicationInput = Omit<
  Medication,
  'id' | 'created_at' | 'updated_at'
>;
export type UpdateMedicationPatch = Partial<
  Omit<Medication, 'id' | 'created_at' | 'updated_at'>
>;

export async function createMedication(
  input: CreateMedicationInput
): Promise<Medication> {
  const now = new Date().toISOString();
  return addForPet(db.medications, {
    ...input,
    id: generateId(),
    created_at: now,
    updated_at: now,
  });
}

function getSchedule(med: Medication): MedicationSchedule {
  return {
    frequency_type: med.frequency_type,
    schedule_times: med.schedule_times,
    custom_interval_days: med.custom_interval_days,
    start_date: med.start_date,
    end_date: med.end_date,
    active: med.active,
  };
}

/**
 * Keeps the schedule that applied until now when it changes, so that every dose
 * is still judged by what was planned at its time.
 */
export async function updateMedication(
  id: string,
  patch: UpdateMedicationPatch
): Promise<void> {
  await changeRecord(db.medications, id, (current) => {
    const next: Medication = { ...current, ...patch };
    const before = getSchedule(current);
    if (JSON.stringify(before) === JSON.stringify(getSchedule(next))) return next;
    return {
      ...next,
      earlier_schedules: [
        ...(current.earlier_schedules ?? []),
        { ...before, changed_at: new Date().toISOString() },
      ],
    };
  });
}

export async function setMedicationActive(
  id: string,
  active: boolean
): Promise<void> {
  await updateMedication(id, { active });
}

export async function deleteMedication(id: string): Promise<void> {
  await db.transaction('rw', db.medications, db.dose_logs, async () => {
    await db.dose_logs.where('medication_id').equals(id).delete();
    await db.medications.delete(id);
  });
}

function doseLogsForSlot(medicationId: string, scheduledFor: string) {
  return db.dose_logs
    .where('[medication_id+scheduled_for]')
    .equals([medicationId, scheduledFor]);
}

/** Keeps one log per dose: a second press changes it instead of adding a row. */
export async function logDose(input: {
  medication_id: string;
  pet_id: string;
  scheduled_for: string;
  status: DoseStatus;
}): Promise<DoseLog> {
  return db.transaction('rw', db.medications, db.dose_logs, async () => {
    if (!(await db.medications.get(input.medication_id))) {
      throw new RecordGoneError();
    }
    const existing = await doseLogsForSlot(
      input.medication_id,
      input.scheduled_for
    ).toArray();
    const same = existing.find((log) => log.status === input.status);
    if (same && existing.length === 1) return same;

    const entry: DoseLog = {
      id: existing[0]?.id ?? generateId(),
      medication_id: input.medication_id,
      pet_id: input.pet_id,
      scheduled_for: input.scheduled_for,
      status: input.status,
      logged_at: new Date().toISOString(),
    };
    await db.dose_logs.bulkDelete(existing.map((log) => log.id));
    await db.dose_logs.add(entry);
    return entry;
  });
}

export async function undoDoseLog(logId: string): Promise<void> {
  await db.transaction('rw', db.dose_logs, async () => {
    const log = await db.dose_logs.get(logId);
    if (!log) return;
    await doseLogsForSlot(log.medication_id, log.scheduled_for).delete();
  });
}

// ---------------------------------------------------------------------------
// Weight Logs CRUD
// ---------------------------------------------------------------------------

export type CreateWeightLogInput = Omit<WeightLog, 'id' | 'created_at'>;

export async function createWeightLog(
  input: CreateWeightLogInput
): Promise<WeightLog> {
  return addForPet(db.weight_logs, {
    ...input,
    id: generateId(),
    created_at: new Date().toISOString(),
  });
}

export async function deleteWeightLog(id: string): Promise<void> {
  await db.weight_logs.delete(id);
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'id'>>
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = (await db.settings.get('preferences')) ?? DEFAULT_SETTINGS;
    await db.settings.put({ ...current, ...patch, id: 'preferences' });
  });
}

export async function clearAllPetData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const savedPrefs = await db.settings.get('preferences');
    await Promise.all(db.tables.map((t) => t.clear()));
    if (savedPrefs) {
      await db.settings.put(savedPrefs);
    }
  });
}
