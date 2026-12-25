import type {
  DoseLog,
  Medication,
  Pet,
  Vaccine,
  WeightLog,
} from '../../src/types/models';

const STAMP = '2020-01-01T00:00:00.000Z';

export function makePet(patch: Partial<Pet> = {}): Pet {
  return {
    id: 'pet-1',
    name: 'Mika',
    species: 'cat',
    breed: '',
    dob: '',
    sex: 'unknown',
    neutered: false,
    microchip_id: '',
    allergies: [],
    photo: null,
    vet_name: '',
    vet_phone: '',
    notes: '',
    created_at: STAMP,
    updated_at: STAMP,
    ...patch,
  };
}

export function makeMed(patch: Partial<Medication> = {}): Medication {
  return {
    id: 'med-1',
    pet_id: 'pet-1',
    name: 'Drops',
    category: 'medication',
    dosage: '2 drops',
    frequency_type: 'daily',
    schedule_times: ['08:00'],
    start_date: '2026-01-01',
    end_date: null,
    active: true,
    notes: '',
    created_at: STAMP,
    updated_at: STAMP,
    ...patch,
  };
}

export function makeVaccine(patch: Partial<Vaccine> = {}): Vaccine {
  return {
    id: 'vac-1',
    pet_id: 'pet-1',
    name: 'Anti-Rabies',
    date_given: null,
    next_due_date: null,
    clinic: '',
    lot_number: '',
    notes: '',
    document_photo: null,
    stamped_at: null,
    created_at: STAMP,
    updated_at: STAMP,
    ...patch,
  };
}

export function makeLog(patch: Partial<DoseLog> = {}): DoseLog {
  return {
    id: 'log-1',
    medication_id: 'med-1',
    pet_id: 'pet-1',
    scheduled_for: '2026-06-15T08:00',
    status: 'given',
    logged_at: new Date(2026, 5, 15, 8, 5).toISOString(),
    ...patch,
  };
}

export function makeWeight(patch: Partial<WeightLog> = {}): WeightLog {
  return {
    id: 'w-1',
    pet_id: 'pet-1',
    weight_kg: 4.2,
    recorded_at: '2026-06-01',
    note: '',
    created_at: STAMP,
    ...patch,
  };
}

/** Runs the body once per timezone. Node re-reads TZ when it is assigned. */
export function inTimezones(body: (tz: string) => void): void {
  const original = process.env.TZ;
  try {
    for (const tz of [
      'UTC',
      'America/Los_Angeles',
      'Asia/Manila',
      'Pacific/Kiritimati',
      'America/St_Johns',
    ]) {
      process.env.TZ = tz;
      body(tz);
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
}
