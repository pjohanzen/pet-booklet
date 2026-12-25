import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffDays,
  formatPetAge,
  formatStampDate,
  formatTime12h,
  isPlausibleDate,
  parseLocalDate,
  parseLocalDateTime,
  toLocalDateKey,
} from '../../src/lib/dates';
import { inTimezones } from './fixtures';

describe('local dates', () => {
  it('keeps the local calendar day at both ends of the day in every timezone', () => {
    inTimezones(() => {
      expect(toLocalDateKey(new Date(2026, 11, 24, 0, 0, 1))).toBe('2026-12-24');
      expect(toLocalDateKey(new Date(2026, 11, 24, 23, 59, 59))).toBe('2026-12-24');
      expect(toLocalDateKey(parseLocalDate('2026-12-24'))).toBe('2026-12-24');
    });
  });

  it('adds and compares days across daylight saving, months and years', () => {
    inTimezones(() => {
      expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
      expect(addDays('2026-10-31', 2)).toBe('2026-11-02');
      expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
      expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
      expect(diffDays('2026-03-07', '2026-03-09')).toBe(2);
      expect(diffDays('2026-06-15', '2026-06-14')).toBe(-1);
    });
  });

  it('reads a year typed as "26" as it is, and calls it implausible', () => {
    inTimezones(() => {
      expect(toLocalDateKey(parseLocalDate('0026-12-24'))).toBe('0026-12-24');
      expect(addDays('0026-12-31', 1)).toBe('0027-01-01');
    });
    expect(['0026-12-24', '1899-12-31', '2101-01-01', '20270-01-01', '2026-02-30', ''].map(isPlausibleDate)).toEqual(Array(6).fill(false));
    expect(['1900-01-01', '2026-12-24', '2100-12-31'].map(isPlausibleDate)).toEqual(Array(3).fill(true));
  });

  it('parses a slot as a local time and rejects impossible values', () => {
    inTimezones(() => {
      const slot = parseLocalDateTime('2026-06-15T08:30');
      expect([slot?.getDate(), slot?.getHours(), slot?.getMinutes()]).toEqual([15, 8, 30]);
    });
    expect(parseLocalDateTime('2026-02-30T08:00')).toBeNull();
    expect(parseLocalDateTime('2026-06-15T24:00')).toBeNull();
    expect(parseLocalDateTime('2026-06-15')).toBeNull();
    expect(addDays('nonsense', 1)).toBe('');
  });

  it('formats', () => {
    expect(formatStampDate('2026-12-04')).toBe('4 DEC 2026');
    expect(formatTime12h('00:05')).toBe('12:05 AM');
    expect(formatTime12h('12:00')).toBe('12:00 PM');
    expect(formatPetAge('2024-06-20', '2026-06-15')).toBe('1y 11m');
    expect(formatPetAge('2026-06-10', '2026-06-15')).toBe('< 1m');
    expect(formatPetAge('2027-01-01', '2026-06-15')).toBe('');
  });
});
