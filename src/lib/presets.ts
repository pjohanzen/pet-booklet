import type {
  MedicationCategory,
  MedicationFrequency,
  PetSpecies,
} from '../types/models';

export interface VaccinePreset {
  name: string;
  defaultIntervalDays: number;
  species: 'all' | 'cat' | 'dog';
}

const YEARLY = 365;
const QUARTERLY = 90;
const MONTHLY = 30;

const VACCINE_PRESETS: VaccinePreset[] = [
  { name: 'Anti-Rabies', defaultIntervalDays: YEARLY, species: 'all' },
  { name: 'FVRCP (3-in-1)', defaultIntervalDays: YEARLY, species: 'cat' },
  {
    name: '4-in-1 (FVRCP + Chlamydia)',
    defaultIntervalDays: YEARLY,
    species: 'cat',
  },
  { name: 'FeLV', defaultIntervalDays: YEARLY, species: 'cat' },
  { name: '5-in-1 (DHPP)', defaultIntervalDays: YEARLY, species: 'dog' },
  { name: '8-in-1 (DHPPiL)', defaultIntervalDays: YEARLY, species: 'dog' },
  { name: 'Kennel Cough', defaultIntervalDays: YEARLY, species: 'dog' },
  { name: 'Deworming', defaultIntervalDays: QUARTERLY, species: 'all' },
  { name: 'Flea / Tick', defaultIntervalDays: MONTHLY, species: 'cat' },
  {
    name: 'Heartworm / Tick / Flea',
    defaultIntervalDays: MONTHLY,
    species: 'dog',
  },
];

export function getVaccinePresets(species: PetSpecies): VaccinePreset[] {
  return VACCINE_PRESETS.filter(
    (preset) => preset.species === 'all' || preset.species === species
  );
}

const VACCINE_KEYWORDS: Array<{ keyword: string; days: number }> = [
  { keyword: 'deworm', days: QUARTERLY },
  { keyword: 'heartworm', days: MONTHLY },
  { keyword: 'flea', days: MONTHLY },
  { keyword: 'tick', days: MONTHLY },
  { keyword: 'rabies', days: YEARLY },
  { keyword: 'dhpp', days: YEARLY },
  { keyword: 'fvrcp', days: YEARLY },
  { keyword: '-in-1', days: YEARLY },
  { keyword: 'felv', days: YEARLY },
  { keyword: 'kennel cough', days: YEARLY },
  { keyword: 'bordetella', days: YEARLY },
];

export function getDefaultVaccineIntervalDays(name: string): number | null {
  const normalized = name.trim().toLowerCase();
  const preset = VACCINE_PRESETS.find(
    (entry) => entry.name.toLowerCase() === normalized
  );
  if (preset) return preset.defaultIntervalDays;
  return (
    VACCINE_KEYWORDS.find((entry) => normalized.includes(entry.keyword))
      ?.days ?? null
  );
}

export interface MedicationPreset {
  label: string;
  name: string;
  category: MedicationCategory;
  frequency_type: MedicationFrequency;
  defaultDosage: string;
  defaultTimes: string[];
}

export const MEDICATION_PRESETS: MedicationPreset[] = [
  {
    label: 'Flea & Tick',
    name: 'Flea & Tick',
    category: 'preventative',
    frequency_type: 'monthly',
    defaultDosage: '1 dose',
    defaultTimes: ['09:00'],
  },
  {
    label: 'Heartworm',
    name: 'Heartworm',
    category: 'preventative',
    frequency_type: 'monthly',
    defaultDosage: '1 chew',
    defaultTimes: ['09:00'],
  },
  {
    label: 'Oral Tablet',
    name: 'Oral Tablet',
    category: 'medication',
    frequency_type: 'twice_daily',
    defaultDosage: '0.5 tab',
    defaultTimes: ['08:00', '20:00'],
  },
  {
    label: 'Liquid Drops',
    name: 'Liquid Drops',
    category: 'medication',
    frequency_type: 'daily',
    defaultDosage: '2.5 mL',
    defaultTimes: ['08:00'],
  },
  {
    label: 'Ear / Eye Drops',
    name: 'Ear / Eye Drops',
    category: 'medication',
    frequency_type: 'twice_daily',
    defaultDosage: '2 drops',
    defaultTimes: ['08:00', '20:00'],
  },
];

export const DEFAULT_TIMES_BY_FREQUENCY: Record<MedicationFrequency, string[]> = {
  daily: ['08:00'],
  twice_daily: ['08:00', '20:00'],
  every_8h: ['07:00', '15:00', '23:00'],
  monthly: ['09:00'],
  custom_days: ['09:00'],
};

export const FREQUENCY_LABELS: Record<MedicationFrequency, string> = {
  daily: 'Once daily',
  twice_daily: 'Twice daily',
  every_8h: 'Every 8 hours',
  monthly: 'Monthly',
  custom_days: 'Custom interval',
};
