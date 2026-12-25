import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  DoseLog,
  Medication,
  Pet,
  Vaccine,
  WeightLog,
} from '../types/models';

export class PetBookletDB extends Dexie {
  pets!: Table<Pet, string>;
  vaccines!: Table<Vaccine, string>;
  medications!: Table<Medication, string>;
  dose_logs!: Table<DoseLog, string>;
  weight_logs!: Table<WeightLog, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('pet_booklet_db');
    this.version(1).stores({
      pets: 'id, name, species, created_at',
      vaccines: 'id, pet_id, date_given, next_due_date, created_at',
      medications: 'id, pet_id, active, category, start_date',
      dose_logs:
        'id, medication_id, pet_id, scheduled_for, [medication_id+scheduled_for], logged_at',
      weight_logs: 'id, pet_id, recorded_at, [pet_id+recorded_at]',
      settings: 'id',
    });
  }
}

export const db = new PetBookletDB();

/** Asks the browser not to clear the booklet when the device runs low on space. */
export function requestPersistentStorage(): void {
  navigator.storage?.persist?.().catch(() => false);
}
