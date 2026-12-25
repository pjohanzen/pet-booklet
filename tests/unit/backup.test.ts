import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/db/database';
import {
  createBackup,
  downloadBackup,
  parseBackup,
  restoreBackup,
  type BackupFile,
} from '../../src/lib/backup';
import * as download from '../../src/lib/download';
import { createDefaultMascotAppearance } from '../../src/utils/samplePetPhotoColors';
import type { Pet } from '../../src/types/models';
import { makeLog, makeMed, makePet, makeVaccine, makeWeight } from './fixtures';

const PHOTO = 'data:image/webp;base64,UklGRg==';

async function seed() {
  await db.pets.add(
    makePet({
      name: 'Ñandú 🐾',
      allergies: ['Chicken'],
      dob: '2024-02-29',
      photo: PHOTO,
      mascotAppearance: createDefaultMascotAppearance('cat', 'custom'),
    })
  );
  await db.vaccines.bulkAdd([
    makeVaccine({ id: 'old', date_given: '2025-01-01', document_photo: PHOTO }),
    makeVaccine({ id: 'new', date_given: '2026-01-01', next_due_date: '2027-01-01', stamped_at: '2026-01-01T10:00:00.000Z' }),
  ]);
  await db.medications.add(
    makeMed({
      frequency_type: 'custom_days',
      custom_interval_days: 3,
      end_date: '2026-12-31',
      earlier_schedules: [
        {
          frequency_type: 'daily',
          schedule_times: ['07:30'],
          start_date: '2026-01-01',
          end_date: null,
          active: true,
          changed_at: '2026-05-01T10:00:00.000Z',
        },
        {
          frequency_type: 'custom_days',
          custom_interval_days: 2,
          schedule_times: ['07:30'],
          start_date: '2026-01-01',
          end_date: '2026-12-31',
          active: false,
          changed_at: '2026-06-01T10:00:00.000Z',
        },
      ],
    })
  );
  await db.dose_logs.add(makeLog({ note: 'with food' }));
  await db.weight_logs.add(makeWeight());
  await db.settings.put({ id: 'preferences', cat_nap_mode: true, weight_unit: 'lb' });
}

const snapshot = async () =>
  Object.fromEntries(
    await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const))
  );

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('round trip', () => {
  it('restores every table, photo and setting exactly', async () => {
    await seed();
    const before = await snapshot();
    const text = JSON.stringify(await createBackup());
    await Promise.all(db.tables.map((table) => table.clear()));
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) await restoreBackup(parsed.backup);
    expect(await snapshot()).toEqual(before);
  });

  it('replaces what was there and works for an empty booklet', async () => {
    const empty = JSON.stringify(await createBackup());
    await seed();
    const parsed = parseBackup(empty);
    if (parsed.ok) await restoreBackup(parsed.backup);
    expect(await db.pets.count()).toBe(0);
    expect(await db.dose_logs.count()).toBe(0);
  });

  it('leaves the old data alone when a restore fails half way', async () => {
    await seed();
    const before = await snapshot();
    const backup = await createBackup();
    backup.data.weight_logs.push(backup.data.weight_logs[0]);
    await expect(restoreBackup(backup)).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  });
});

describe('a booklet from an older version', () => {
  it('can always be read back: gaps are filled and loose records left out', async () => {
    await seed();
    const { breed: _breed, notes: _notes, ...older } = makePet({ id: 'pet-2' });
    await db.pets.add(older as Pet);
    await db.dose_logs.add(makeLog({ id: 'loose', medication_id: 'deleted' }));
    await db.weight_logs.add(makeWeight({ id: 'loose', pet_id: 'deleted' }));
    await db.vaccines.add(makeVaccine({ id: 'loose', pet_id: 'deleted' }));
    // Written by an earlier version, and a year typed as "26".
    await db.vaccines.update('old', { superseded_by: 'deleted', date_given: '0026-02-01' } as object);
    const parsed = parseBackup(JSON.stringify(await createBackup()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { data } = parsed.backup;
    expect(data.pets.find((pet) => pet.id === 'pet-2')).toMatchObject({ breed: '', notes: '' });
    expect(data.dose_logs.map((log) => log.id)).toEqual(['log-1']);
    expect(data.weight_logs.map((log) => log.id)).toEqual(['w-1']);
    expect(data.vaccines.map((v) => v.id).sort()).toEqual(['new', 'old']);
    const old = data.vaccines.find((v) => v.id === 'old');
    expect(old).not.toHaveProperty('superseded_by');
    expect(old?.date_given).toBe('0026-02-01');
  });

  it('leaves out a vaccine whose pet is gone', async () => {
    await seed();
    await db.vaccines.add(makeVaccine({ id: 'orphan', pet_id: 'deleted' }));
    const backup = await createBackup();
    expect(backup.data.vaccines.map((v) => v.id).sort()).toEqual(['new', 'old']);
    expect(parseBackup(JSON.stringify(backup)).ok).toBe(true);
  });
});

describe('saving a backup', () => {
  const save = async () => {
    const files: string[] = [];
    vi.spyOn(download, 'downloadTextFile').mockImplementation((_name, text) => {
      files.push(text);
    });
    const result = await downloadBackup(new Date(2026, 5, 15));
    return { ...result, files };
  };
  afterEach(() => vi.restoreAllMocks());

  it('saves a file that can be restored', async () => {
    await seed();
    const { filename, problem, files } = await save();
    expect(filename).toBe('pet-booklet-backup-2026-06-15.json');
    expect(problem).toBeNull();
    expect(parseBackup(files[0]).ok).toBe(true);
  });

  it('says so at once when the file could not be restored', async () => {
    await db.pets.add(makePet({ name: 7 } as object));
    const { problem, files } = await save();
    expect(problem).toBe('a pet record has a wrong "name".');
    expect(files).toHaveLength(1);
  });

  it('returns a non-null problem when stored data cannot be restored', async () => {
    await seed();
    await db.dose_logs.add(
      makeLog({ id: 'bad-time', scheduled_for: '2026-06-15' })
    );
    const { filename, problem, files } = await save();
    expect(filename).toBe('pet-booklet-backup-2026-06-15.json');
    expect(problem).not.toBeNull();
    expect(problem).toMatch(/a logged dose has a wrong time/);
    expect(files).toHaveLength(1);
    expect(parseBackup(files[0]).ok).toBe(false);
  });
});

describe('rejecting bad files', () => {
  const broken = async (change: (file: any) => void) => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await seed();
    const file = JSON.parse(JSON.stringify(await createBackup())) as BackupFile;
    change(file);
    const result = parseBackup(JSON.stringify(file));
    return result.ok ? 'accepted' : result.error;
  };

  it('knows a file that is not a backup', () => {
    for (const text of ['', 'hello', '[]', 'null', '{}', '{"format":"other","version":1}']) {
      expect(parseBackup(text)).toEqual({ ok: false, error: "This file isn't a Pet Booklet backup." });
    }
  });

  it('explains a newer version', async () => {
    expect(await broken((f) => { f.version = 2; })).toMatch(/newer version/);
  });

  it.each<[string, (file: any) => void]>([
    ['missing data', (f) => { delete f.data; }],
    ['missing table', (f) => { delete f.data.vaccines; }],
    ['record is not an object', (f) => { f.data.pets[0] = 7; }],
    ['wrong type', (f) => { f.data.pets[0].name = 42; }],
    ['empty id', (f) => { f.data.pets[0].id = ''; }],
    ['unknown species', (f) => { f.data.pets[0].species = 'dragon'; }],
    ['impossible date', (f) => { f.data.medications[0].start_date = '2026-02-30'; }],
    ['impossible time', (f) => { f.data.dose_logs[0].scheduled_for = '2026-06-15'; }],
    ['zero weight', (f) => { f.data.weight_logs[0].weight_kg = 0; }],
    ['text weight', (f) => { f.data.weight_logs[0].weight_kg = '4'; }],
    ['script in photo', (f) => { f.data.pets[0].photo = 'data:image/svg+xml;base64,PHN2Zz4='; }],
    ['remote photo', (f) => { f.data.vaccines[0].document_photo = 'https://example.com/x.png'; }],
    ['duplicate id', (f) => { f.data.vaccines[0].id = f.data.vaccines[1].id; }],
    ['orphan vaccine', (f) => { f.data.vaccines[0].pet_id = 'nobody'; }],
    ['orphan dose', (f) => { f.data.dose_logs[0].medication_id = 'nothing'; }],
    ['broken earlier schedule', (f) => { f.data.medications[0].earlier_schedules = ['daily']; }],
    ['earlier schedule without its date', (f) => { delete f.data.medications[0].earlier_schedules[1].changed_at; }],
  ])('%s', async (_name, change) => {
    expect(await broken(change)).toMatch(/^This backup is damaged: .+ Nothing was changed\.$/);
  });

  it('drops fields it does not know and unsafe colours', async () => {
    await seed();
    const file = JSON.parse(JSON.stringify(await createBackup()));
    file.data.pets[0].extra = 'x';
    file.data.pets[0].mascotAppearance.primaryColor = 'url(https://example.com)';
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.data.pets[0]).not.toHaveProperty('extra');
    expect(parsed.backup.data.pets[0].mascotAppearance?.primaryColor).toBe('#1A1918');
  });
});
