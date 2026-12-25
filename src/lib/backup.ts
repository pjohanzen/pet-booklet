import { db, requestPersistentStorage } from '../db/database';
import type {
  AppSettings,
  DoseLog,
  Medication,
  MedicationSchedule,
  Pet,
  Vaccine,
  WeightLog,
} from '../types/models';
import { normalizeMascotAppearance } from '../utils/samplePetPhotoColors';
import { parseLocalDate, parseLocalDateTime, toLocalDateKey } from './dates';
import { downloadTextFile } from './download';

const BACKUP_FORMAT = 'pet-booklet-backup';
const BACKUP_VERSION = 1;

export interface BackupData {
  pets: Pet[];
  vaccines: Vaccine[];
  medications: Medication[];
  dose_logs: DoseLog[];
  weight_logs: WeightLog[];
  settings: AppSettings | null;
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exported_at: string;
  data: BackupData;
}

export type ParsedBackup =
  | { ok: true; backup: BackupFile }
  | { ok: false; error: string };

export async function createBackup(): Promise<BackupFile> {
  const stored = await db.transaction('r', db.tables, async () => ({
    pets: await db.pets.toArray(),
    vaccines: await db.vaccines.toArray(),
    medications: await db.medications.toArray(),
    dose_logs: await db.dose_logs.toArray(),
    weight_logs: await db.weight_logs.toArray(),
    settings: (await db.settings.get('preferences')) ?? null,
  }));

  // Leave out records whose pet or medication is gone, so that a file written
  // by the app always passes the checks below when it is restored.
  const petIds = new Set(stored.pets.map((pet) => pet.id));
  const ofKnownPet = (record: { pet_id: string }) => petIds.has(record.pet_id);
  const medications = stored.medications.filter(ofKnownPet);
  const medicationIds = new Set(medications.map((med) => med.id));
  const data: BackupData = {
    ...stored,
    vaccines: stored.vaccines.filter(ofKnownPet),
    medications,
    dose_logs: stored.dose_logs.filter(
      (log) => ofKnownPet(log) && medicationIds.has(log.medication_id)
    ),
    weight_logs: stored.weight_logs.filter(ofKnownPet),
  };
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    data,
  };
}

/**
 * Saves a backup and reads it back at once. A file that can't be restored is
 * still saved, but the owner has to hear about it now and not on a new phone.
 */
export async function downloadBackup(
  now: Date = new Date()
): Promise<{ filename: string; problem: string | null }> {
  const filename = `pet-booklet-backup-${toLocalDateKey(now)}.json`;
  const text = JSON.stringify(await createBackup(), null, 2);
  downloadTextFile(filename, text, 'application/json');
  try {
    readBackup(text);
    return { filename, problem: null };
  } catch (error) {
    if (error instanceof BackupError) {
      return { filename, problem: error.detail };
    }
    throw error;
  }
}

/** Replaces everything in one transaction, so a failure changes nothing. */
export async function restoreBackup({ data }: BackupFile): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await db.pets.bulkAdd(data.pets);
    await db.vaccines.bulkAdd(data.vaccines);
    await db.medications.bulkAdd(data.medications);
    await db.dose_logs.bulkAdd(data.dose_logs);
    await db.weight_logs.bulkAdd(data.weight_logs);
    if (data.settings) await db.settings.add(data.settings);
  });
  requestPersistentStorage();
}

// ---------------------------------------------------------------------------
// Validation. The file may come from anywhere, so every field is checked and
// only known fields are copied.
// ---------------------------------------------------------------------------

class BackupError extends Error {
  constructor(
    message: string,
    readonly detail = message
  ) {
    super(message);
  }
}

function damaged(detail: string): BackupError {
  return new BackupError(
    `This backup is damaged: ${detail}. Nothing was changed.`,
    `${detail}.`
  );
}

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads typed fields from one record and names the record when one is wrong. */
class Reader {
  constructor(
    private readonly row: Row,
    private readonly what: string
  ) {}

  private fail(key: string): never {
    throw damaged(`${this.what} has a wrong "${key}"`);
  }

  text(key: string): string {
    const value = this.row[key];
    return typeof value === 'string' ? value : this.fail(key);
  }

  optionalText(key: string): string {
    return this.row[key] == null ? '' : this.text(key);
  }

  id(key = 'id'): string {
    return this.text(key) || this.fail(key);
  }

  flag(key: string): boolean {
    const value = this.row[key];
    return typeof value === 'boolean' ? value : this.fail(key);
  }

  choice<T extends string>(key: string, allowed: readonly T[]): T {
    const value = this.row[key];
    return allowed.find((option) => option === value) ?? this.fail(key);
  }

  day(key: string): string {
    const value = this.text(key);
    return Number.isNaN(parseLocalDate(value).getTime())
      ? this.fail(key)
      : value;
  }

  dayOrNull(key: string): string | null {
    return this.row[key] == null ? null : this.day(key);
  }

  timestamp(key: string): string {
    const value = this.text(key);
    return Number.isNaN(Date.parse(value)) ? this.fail(key) : value;
  }

  texts(key: string): string[] {
    const value = this.row[key];
    return Array.isArray(value) && value.every((v) => typeof v === 'string')
      ? [...value]
      : this.fail(key);
  }

  number(key: string, max: number): number {
    const value = this.row[key];
    return typeof value === 'number' && value > 0 && value <= max
      ? value
      : this.fail(key);
  }

  photo(key: string): string | null {
    const value = this.row[key] ?? null;
    if (value === null) return null;
    return typeof value === 'string' &&
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value)
      ? value
      : this.fail(key);
  }

  has(key: string): boolean {
    return this.row[key] != null;
  }

  raw(key: string): unknown {
    return this.row[key];
  }

  rows(key: string): Reader[] {
    const value = this.row[key];
    return Array.isArray(value) && value.every(isRow)
      ? value.map((row) => new Reader(row, this.what))
      : this.fail(key);
  }
}

function readPet(r: Reader): Pet {
  const species = r.choice('species', ['cat', 'dog', 'other']);
  return {
    id: r.id(),
    name: r.text('name'),
    species,
    breed: r.optionalText('breed'),
    dob: r.optionalText('dob') === '' ? '' : r.day('dob'),
    sex: r.choice('sex', ['female', 'male', 'unknown']),
    neutered: r.flag('neutered'),
    microchip_id: r.optionalText('microchip_id'),
    allergies: r.texts('allergies'),
    photo: r.photo('photo'),
    vet_name: r.optionalText('vet_name'),
    vet_phone: r.optionalText('vet_phone'),
    notes: r.optionalText('notes'),
    ...(r.has('mascotAppearance')
      ? {
          mascotAppearance: normalizeMascotAppearance(
            r.raw('mascotAppearance'),
            species
          ),
        }
      : {}),
    created_at: r.timestamp('created_at'),
    updated_at: r.timestamp('updated_at'),
  };
}

function readVaccine(r: Reader): Vaccine {
  return {
    id: r.id(),
    pet_id: r.id('pet_id'),
    name: r.text('name'),
    date_given: r.dayOrNull('date_given'),
    next_due_date: r.dayOrNull('next_due_date'),
    clinic: r.optionalText('clinic'),
    lot_number: r.optionalText('lot_number'),
    notes: r.optionalText('notes'),
    document_photo: r.photo('document_photo'),
    stamped_at: r.has('stamped_at') ? r.timestamp('stamped_at') : null,
    created_at: r.timestamp('created_at'),
    updated_at: r.timestamp('updated_at'),
  };
}

function readSchedule(r: Reader): MedicationSchedule {
  return {
    frequency_type: r.choice('frequency_type', [
      'daily',
      'twice_daily',
      'every_8h',
      'monthly',
      'custom_days',
    ]),
    schedule_times: r.texts('schedule_times'),
    ...(r.has('custom_interval_days')
      ? { custom_interval_days: Math.ceil(r.number('custom_interval_days', 3660)) }
      : {}),
    start_date: r.day('start_date'),
    end_date: r.dayOrNull('end_date'),
    active: r.flag('active'),
  };
}

function readMedication(r: Reader): Medication {
  return {
    id: r.id(),
    pet_id: r.id('pet_id'),
    name: r.text('name'),
    category: r.choice('category', ['medication', 'preventative']),
    dosage: r.optionalText('dosage'),
    ...readSchedule(r),
    ...(r.has('earlier_schedules')
      ? {
          earlier_schedules: r.rows('earlier_schedules').map((earlier) => ({
            ...readSchedule(earlier),
            changed_at: earlier.timestamp('changed_at'),
          })),
        }
      : {}),
    notes: r.optionalText('notes'),
    created_at: r.timestamp('created_at'),
    updated_at: r.timestamp('updated_at'),
  };
}

function readDoseLog(r: Reader): DoseLog {
  const scheduled_for = r.text('scheduled_for');
  if (!parseLocalDateTime(scheduled_for)) {
    throw damaged('a logged dose has a wrong time');
  }
  return {
    id: r.id(),
    medication_id: r.id('medication_id'),
    pet_id: r.id('pet_id'),
    scheduled_for,
    status: r.choice('status', ['given', 'skipped', 'late']),
    logged_at: r.timestamp('logged_at'),
    ...(r.has('note') ? { note: r.text('note') } : {}),
  };
}

function readWeightLog(r: Reader): WeightLog {
  return {
    id: r.id(),
    pet_id: r.id('pet_id'),
    weight_kg: r.number('weight_kg', 1000),
    recorded_at: r.day('recorded_at'),
    note: r.optionalText('note'),
    created_at: r.timestamp('created_at'),
  };
}

function readTable<T extends { id: string }>(
  data: Row,
  table: string,
  what: string,
  read: (reader: Reader) => T
): Map<string, T> {
  const rows = data[table];
  if (!Array.isArray(rows)) throw damaged(`the ${what} list is missing`);
  const byId = new Map<string, T>();
  for (const row of rows) {
    if (!isRow(row)) throw damaged(`a ${what} record can't be read`);
    const record = read(new Reader(row, `a ${what} record`));
    if (byId.has(record.id)) {
      throw damaged(`the same ${what} record appears twice`);
    }
    byId.set(record.id, record);
  }
  return byId;
}

function readBackup(text: string): BackupFile {
  let file: unknown;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    file = null;
  }
  if (!isRow(file) || file.format !== BACKUP_FORMAT) {
    throw new BackupError("This file isn't a Pet Booklet backup.");
  }
  if (typeof file.version === 'number' && file.version > BACKUP_VERSION) {
    throw new BackupError(
      'This backup was made by a newer version of Pet Booklet. Reload the app to update it, then try again.'
    );
  }
  if (file.version !== BACKUP_VERSION || !isRow(file.data)) {
    throw damaged('its contents are missing');
  }

  const { data } = file;
  const pets = readTable(data, 'pets', 'pet', readPet);
  const vaccines = readTable(data, 'vaccines', 'vaccine', readVaccine);
  const medications = readTable(data, 'medications', 'medication', readMedication);
  const doseLogs = readTable(data, 'dose_logs', 'dose', readDoseLog);
  const weightLogs = readTable(data, 'weight_logs', 'weight', readWeightLog);

  for (const [what, records] of [
    ['vaccine', vaccines],
    ['medication', medications],
    ['dose', doseLogs],
    ['weight', weightLogs],
  ] as const) {
    for (const record of records.values()) {
      if (!pets.has(record.pet_id)) {
        throw damaged(`a ${what} record belongs to a pet that isn't in the file`);
      }
    }
  }
  for (const log of doseLogs.values()) {
    if (medications.get(log.medication_id)?.pet_id !== log.pet_id) {
      throw damaged("a dose record belongs to a medication that isn't in the file");
    }
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: new Reader(file, 'the file').timestamp('exported_at'),
    data: {
      pets: [...pets.values()],
      vaccines: [...vaccines.values()],
      medications: [...medications.values()],
      dose_logs: [...doseLogs.values()],
      weight_logs: [...weightLogs.values()],
      settings: isRow(data.settings)
        ? {
            id: 'preferences',
            cat_nap_mode: data.settings.cat_nap_mode === true,
            weight_unit: data.settings.weight_unit === 'lb' ? 'lb' : 'kg',
          }
        : null,
    },
  };
}

export function parseBackup(text: string): ParsedBackup {
  try {
    return { ok: true, backup: readBackup(text) };
  } catch (error) {
    if (error instanceof BackupError) return { ok: false, error: error.message };
    throw error;
  }
}
