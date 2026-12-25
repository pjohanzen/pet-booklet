import { describe, expect, it } from 'vitest';
import {
  generateCareScheduleIcs,
  generateMedicationIcs,
  generateVaccineIcs,
} from '../../src/lib/ics';
import { inTimezones, makeMed, makePet, makeVaccine } from './fixtures';

const now = new Date(2026, 5, 15, 12);
const unfold = (ics: string) => ics.replace(/\r\n[ \t]/g, '').split('\r\n');

describe('calendar file', () => {
  const pet = makePet({ name: 'Ñandú 🐈‍⬛; "Mika", the 2nd\\cat' });
  const notes = 'Première ligne, très longue; '.repeat(6) + '\nsecond 🐾 line';
  const ics = generateCareScheduleIcs(
    [pet],
    [makeVaccine({ next_due_date: '2026-07-01', notes, clinic: 'A, B; C' })],
    [makeMed({ frequency_type: 'twice_daily', schedule_times: ['20:00', '08:00', '', '08:00'], notes })],
    now
  )!;

  it('uses CRLF only and at most 75 octets a line', () => {
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
      expect(line).not.toContain('\uFFFD');
    }
  });

  it('gives back the original text once unfolded and unescaped', () => {
    const line = unfold(ics).find((l) => l.startsWith('DESCRIPTION:') && l.includes('Clinic'))!;
    const text = line
      .slice('DESCRIPTION:'.length)
      .replace(/\\([\\;,nN])/g, (_, c: string) => (c.toLowerCase() === 'n' ? '\n' : c));
    expect(text).toContain(`Pet: ${pet.name}\n`);
    expect(text).toContain('Clinic: A, B; C');
    expect(text).toContain(notes);
  });

  it('is well formed: balanced blocks, unique UIDs, required properties', () => {
    const lines = unfold(ics);
    const stack: string[] = [];
    for (const line of lines) {
      if (line.startsWith('BEGIN:')) stack.push(line.slice(6));
      if (line.startsWith('END:')) expect(stack.pop()).toBe(line.slice(4));
    }
    expect(stack).toEqual([]);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    const uids = lines.filter((l) => l.startsWith('UID:'));
    expect(uids).toEqual([
      'UID:vaccine-vac-1@petbooklet.local',
      'UID:med-med-1-1@petbooklet.local',
      'UID:med-med-1-2@petbooklet.local',
    ]);
    expect(lines.filter((l) => /^DTSTAMP:\d{8}T\d{6}Z$/.test(l))).toHaveLength(3);
    expect(lines.filter((l) => l.startsWith('TRIGGER:'))).toEqual(['TRIGGER:-PT15H', 'TRIGGER:PT0M', 'TRIGGER:PT0M']);
  });
});

describe('dates and rules', () => {
  const pet = makePet();

  it('keeps the local due day in every timezone', () => {
    inTimezones(() => {
      const lines = unfold(generateVaccineIcs(pet, makeVaccine({ next_due_date: '2026-07-31' }), new Date(2026, 5, 15, 0, 5))!);
      expect(lines).toContain('DTSTART;VALUE=DATE:20260731');
      expect(lines).toContain('DTEND;VALUE=DATE:20260801');
    });
  });

  it('puts an overdue vaccine on today', () => {
    const lines = unfold(generateVaccineIcs(pet, makeVaccine({ next_due_date: '2026-06-03' }), now)!);
    expect(lines).toContain('DTSTART;VALUE=DATE:20260615');
    expect(lines).toContain('SUMMARY:Mika: Anti-Rabies overdue since 3 Jun 2026');
  });

  it('sets the vaccine alarm to a moment that is still ahead', () => {
    const alarm = (next_due_date: string, hh: number, mm = 0) =>
      unfold(generateVaccineIcs(pet, makeVaccine({ next_due_date }), new Date(2026, 5, 15, hh, mm))!)
        .find((l) => l.startsWith('TRIGGER:'));
    // Midnight at the start of the due day is the zero point.
    expect(alarm('2026-06-16', 8, 59)).toBe('TRIGGER:-PT15H');
    expect(alarm('2026-06-16', 9)).toBe('TRIGGER:PT9H');
    expect(alarm('2026-06-15', 8)).toBe('TRIGGER:PT9H');
    expect(alarm('2026-06-15', 12, 30)).toBe('TRIGGER:PT810M');
    expect(alarm('2026-06-01', 23, 30)).toBe('TRIGGER:PT1470M');
  });

  it('leaves replaced doses out of the care schedule', () => {
    const ics = generateCareScheduleIcs([pet], [
      makeVaccine({ id: 'old', date_given: '2025-07-01', next_due_date: '2026-07-01' }),
      makeVaccine({ id: 'new', date_given: '2026-06-10', next_due_date: '2027-06-10' }),
    ], [], now)!;
    expect(unfold(ics).filter((l) => l.startsWith('UID:'))).toEqual(['UID:vaccine-new@petbooklet.local']);
  });

  it('writes a rule per frequency', () => {
    const rule = (patch: Parameters<typeof makeMed>[0]) =>
      unfold(generateMedicationIcs(pet, makeMed(patch), now)!).find((l) => l.startsWith('RRULE:'));
    expect(rule({})).toBe('RRULE:FREQ=DAILY');
    expect(rule({ frequency_type: 'every_8h' })).toBe('RRULE:FREQ=DAILY');
    expect(rule({ frequency_type: 'custom_days', custom_interval_days: 45 })).toBe('RRULE:FREQ=DAILY;INTERVAL=45');
    expect(rule({ frequency_type: 'monthly', start_date: '2026-01-15' })).toBe('RRULE:FREQ=MONTHLY');
    expect(rule({ frequency_type: 'monthly', start_date: '2026-01-31' })).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1');
    expect(rule({ end_date: '2026-06-20' })).toBe('RRULE:FREQ=DAILY;UNTIL=20260620T235959');
  });

  it('returns null when there is nothing to remind about', () => {
    expect(generateCareScheduleIcs([pet], [], [], now)).toBeNull();
    expect(generateVaccineIcs(pet, makeVaccine({ date_given: '2026-01-01' }), now)).toBeNull();
    expect(generateMedicationIcs(pet, makeMed({ active: false }), now)).toBeNull();
    expect(generateMedicationIcs(pet, makeMed({ end_date: '2026-06-14' }), now)).toBeNull();
    expect(generateMedicationIcs(pet, makeMed({ start_date: '2026-07-01' }), now)).toContain('DTSTART:20260701T080000');
  });
});
