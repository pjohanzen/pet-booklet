export type PetSpecies = 'cat' | 'dog' | 'other';
export type PetSex = 'female' | 'male' | 'unknown';

export type PetMascotSpecies = 'cat' | 'dog' | 'other';
export type PetMascotArchetype =
  | 'cat'
  | 'dog-pointy'
  | 'dog-floppy'
  | 'dog-fluffy';
export type PetMascotPattern =
  | 'solid'
  | 'tabby'
  | 'tuxedo'
  | 'tortie'
  | 'calico'
  | 'siamese'
  | 'bicolor'
  | 'spotted'
  | 'tan-points'
  | 'patched';

export interface PetMascotAppearance {
  mode: 'custom' | 'default_tortie';
  species: PetMascotSpecies;
  archetype: PetMascotArchetype;
  pattern: PetMascotPattern;
  primaryColor: string;
  secondaryColor: string;
  tertiaryColor?: string;
  eyeColor: string;
  hasForeheadBlaze: boolean;
  source: 'manual' | 'photo_sampled';
}

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  dob: string; // YYYY-MM-DD or ''
  sex: PetSex;
  neutered: boolean;
  microchip_id: string;
  allergies: string[];
  photo: string | null;
  vet_name: string;
  vet_phone: string;
  notes: string;
  mascotAppearance?: PetMascotAppearance;
  created_at: string;
  updated_at: string;
}

export type VaccineStatus =
  | 'overdue'
  | 'due_soon'
  | 'up_to_date'
  | 'no_due_date'
  | 'unscheduled';

export interface Vaccine {
  id: string;
  pet_id: string;
  name: string;
  date_given: string | null;
  next_due_date: string | null;
  clinic: string;
  lot_number: string;
  notes: string;
  document_photo: string | null;
  stamped_at: string | null;
  created_at: string;
  updated_at: string;
}

export type MedicationFrequency =
  | 'daily'
  | 'twice_daily'
  | 'every_8h'
  | 'monthly'
  | 'custom_days';

export type MedicationCategory = 'medication' | 'preventative';

export interface MedicationSchedule {
  frequency_type: MedicationFrequency;
  schedule_times: string[];
  custom_interval_days?: number;
  start_date: string;
  end_date: string | null;
  active: boolean;
}

/** A schedule that applied until it was changed, pausing included. */
export interface EarlierSchedule extends MedicationSchedule {
  changed_at: string;
}

export interface Medication extends MedicationSchedule {
  id: string;
  pet_id: string;
  name: string;
  category: MedicationCategory;
  dosage: string;
  /** Every schedule before the current one, oldest first. */
  earlier_schedules?: EarlierSchedule[];
  notes: string;
  created_at: string;
  updated_at: string;
}

export type DoseStatus = 'given' | 'skipped' | 'late';

export interface DoseLog {
  id: string;
  medication_id: string;
  pet_id: string;
  scheduled_for: string; // e.g. "2026-12-18T08:00"
  status: DoseStatus;
  logged_at: string; // ISO timestamp
  note?: string;
}

export interface WeightLog {
  id: string;
  pet_id: string;
  weight_kg: number;
  recorded_at: string; // YYYY-MM-DD
  note: string;
  created_at: string;
}

export interface AppSettings {
  id: 'preferences';
  cat_nap_mode: boolean;
  weight_unit: 'kg' | 'lb';
}

export type MascotState =
  | 'empty'
  | 'all_clear'
  | 'due_soon'
  | 'overdue'
  | 'celebrate_action';

export interface TodayDoseSlot {
  scheduled_for: string;
  date_ymd: string;
  time_hhmm: string;
  is_past_day: boolean;
  is_overdue: boolean;
  latest_log: DoseLog | null;
}

export interface TodayMedicationItem {
  medication: Medication;
  pet: Pet;
  slots: TodayDoseSlot[];
  has_overdue_slot: boolean;
  has_pending_today_slot: boolean;
}

export interface TodayVaccineItem {
  vaccine: Vaccine;
  pet: Pet;
  status: VaccineStatus;
  days_until_due: number | null;
}

export interface TodaySummary {
  today_ymd: string;
  overdue_vaccines: TodayVaccineItem[];
  /** Unlogged doses from the last scheduled day before today. */
  overdue_medications: TodayMedicationItem[];
  /** Doses from earlier days that were logged today, so they can be undone. */
  resolved_medications: TodayMedicationItem[];
  today_medications: TodayMedicationItem[];
  due_soon_vaccines: TodayVaccineItem[];
  overdue_count: number;
  pending_today_count: number;
  completed_today_count: number;
  base_mascot_state: Exclude<MascotState, 'celebrate_action'>;
  pet_status_map: Record<string, 'overdue' | 'due_soon' | 'all_clear'>;
}
