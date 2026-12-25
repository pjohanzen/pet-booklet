import { describe, expect, it } from 'vitest';
import {
  getDefaultVaccineIntervalDays,
  getVaccinePresets,
} from '../../src/lib/presets';

const names = (species: 'cat' | 'dog' | 'other') =>
  getVaccinePresets(species).map((preset) => preset.name);

describe('vaccine presets', () => {
  it('only offers what fits the species', () => {
    expect(names('cat')).toEqual([
      'Anti-Rabies',
      'FVRCP (3-in-1)',
      '4-in-1 (FVRCP + Chlamydia)',
      'FeLV',
      'Deworming',
      'Flea / Tick',
    ]);
    expect(names('dog')).toEqual([
      'Anti-Rabies',
      '5-in-1 (DHPP)',
      '8-in-1 (DHPPiL)',
      'Kennel Cough',
      'Deworming',
      'Heartworm / Tick / Flea',
    ]);
    expect(names('other')).toEqual(['Anti-Rabies', 'Deworming']);
  });

  it('knows the interval of presets and of common spellings', () => {
    expect(getDefaultVaccineIntervalDays(' anti-rabies ')).toBe(365);
    expect(getDefaultVaccineIntervalDays('Deworming')).toBe(90);
    expect(getDefaultVaccineIntervalDays('Flea / Tick')).toBe(30);
    expect(getDefaultVaccineIntervalDays('Heartworm / Tick / Flea')).toBe(30);
    expect(getDefaultVaccineIntervalDays('Bordetella')).toBe(365);
    expect(getDefaultVaccineIntervalDays('FVRCP booster')).toBe(365);
  });

  it('does not guess from fragments', () => {
    for (const name of ['', 'a', 'in', 'e', 'Something else']) {
      expect(getDefaultVaccineIntervalDays(name)).toBeNull();
    }
  });
});
