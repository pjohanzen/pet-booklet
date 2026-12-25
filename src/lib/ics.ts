import {
  addDays,
  formatShortDate,
  parseLocalDate,
  toLocalDateKey,
} from './dates';
import { downloadTextFile } from './download';
import { FREQUENCY_LABELS } from './presets';
import { findPastDoses, getCourseStatus, getSortedTimes } from './schedule';
import type { Medication, Pet, Vaccine } from '../types/models';

const CRLF = '\r\n';
const MAX_LINE_OCTETS = 75;

function escapeIcsText(value: string): string {
  return (
    value
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
  );
}

/** RFC 5545 3.1: at most 75 octets a line, continued with CRLF and a space. */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = '';
  let octets = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (octets + size > MAX_LINE_OCTETS) {
      lines.push(current);
      current = ' ';
      octets = 1;
    }
    current += character;
    octets += size;
  }
  lines.push(current);
  return lines.join(CRLF);
}

function formatUtcTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:]|\.\d+/g, '');
}

function toIcsDate(ymd: string): string {
  return ymd.replace(/-/g, '');
}

function describe(lines: Array<[label: string, value: string]>): string {
  return escapeIcsText(
    lines
      .filter(([, value]) => value)
      .map(([label, value]) => `${label}: ${value}`)
      .join('\n')
  );
}

function buildAlarm(summary: string, trigger: string): string[] {
  return [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    `TRIGGER:${trigger}`,
    'END:VALARM',
  ];
}

/** 9 in the morning of the day before, or the next moment that is still ahead. */
function getDayAlarm(day: string, now: Date): string {
  const minutesFromMidnight =
    (now.getTime() - parseLocalDate(day).getTime()) / 60000;
  if (minutesFromMidnight < -15 * 60) return '-PT15H';
  if (minutesFromMidnight < 9 * 60) return 'PT9H';
  return `PT${Math.ceil(minutesFromMidnight) + 60}M`;
}

function buildVaccineEvent(pet: Pet, vaccine: Vaccine, now: Date): string[] {
  if (!vaccine.next_due_date) return [];
  const today = toLocalDateKey(now);
  const isOverdue = vaccine.next_due_date < today;
  // An event in the past reminds nobody, so an overdue dose lands on today.
  const day = isOverdue ? today : vaccine.next_due_date;
  const summary = `${pet.name}: ${vaccine.name} ${
    isOverdue
      ? `overdue since ${formatShortDate(vaccine.next_due_date)}`
      : 'due'
  }`;

  return [
    'BEGIN:VEVENT',
    `UID:vaccine-${vaccine.id}@petbooklet.local`,
    `DTSTAMP:${formatUtcTimestamp(now)}`,
    `DTSTART;VALUE=DATE:${toIcsDate(day)}`,
    `DTEND;VALUE=DATE:${toIcsDate(addDays(day, 1))}`,
    'TRANSP:TRANSPARENT',
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${describe([
      ['Pet', pet.name],
      ['Vaccine', vaccine.name],
      ['Last given', vaccine.date_given ? formatShortDate(vaccine.date_given) : ''],
      ['Clinic', vaccine.clinic],
      ['Notes', vaccine.notes],
    ])}`,
    ...buildAlarm(summary, getDayAlarm(day, now)),
    'END:VEVENT',
  ];
}

function buildRrule(med: Medication): string {
  const until = med.end_date ? `;UNTIL=${toIcsDate(med.end_date)}T235959` : '';
  if (med.frequency_type === 'custom_days') {
    const interval = Math.max(1, med.custom_interval_days ?? 1);
    return `FREQ=DAILY;INTERVAL=${interval}${until}`;
  }
  if (med.frequency_type === 'monthly') {
    const startDay = Number(med.start_date.slice(8));
    if (startDay <= 28) return `FREQ=MONTHLY${until}`;
    // Calendars skip months without a 31st; the booklet uses their last day.
    const days = Array.from({ length: startDay - 27 }, (_, i) => 28 + i);
    return `FREQ=MONTHLY;BYMONTHDAY=${days.join(',')};BYSETPOS=-1${until}`;
  }
  return `FREQ=DAILY${until}`;
}

function buildMedicationEvents(pet: Pet, med: Medication, now: Date): string[] {
  const course = getCourseStatus(med, toLocalDateKey(now));
  if (course !== 'active' && course !== 'upcoming') return [];
  const summary = `${pet.name}: ${med.name}${med.dosage ? ` (${med.dosage})` : ''}`;

  return getSortedTimes(med).flatMap((time, index) => {
    const hhmm = time.replace(':', '');
    return [
      'BEGIN:VEVENT',
      // Numbered, so that importing again after a time was edited moves the
      // event instead of adding a second one.
      `UID:med-${med.id}-${index + 1}@petbooklet.local`,
      `DTSTAMP:${formatUtcTimestamp(now)}`,
      `DTSTART:${toIcsDate(med.start_date)}T${hhmm}00`,
      'DURATION:PT15M',
      `RRULE:${buildRrule(med)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${describe([
        ['Pet', pet.name],
        ['Medication', med.name],
        ['Dosage', med.dosage],
        ['Schedule', FREQUENCY_LABELS[med.frequency_type]],
        ['Notes', med.notes],
      ])}`,
      ...buildAlarm(summary, 'PT0M'),
      'END:VEVENT',
    ];
  });
}

/** Null when there are no events: an empty calendar file helps nobody. */
function buildCalendar(events: string[]): string | null {
  if (events.length === 0) return null;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pet Booklet//Care Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
    '',
  ]
    .map(foldLine)
    .join(CRLF);
}

export function generateVaccineIcs(
  pet: Pet,
  vaccine: Vaccine,
  now: Date = new Date()
): string | null {
  return buildCalendar(buildVaccineEvent(pet, vaccine, now));
}

export function generateMedicationIcs(
  pet: Pet,
  med: Medication,
  now: Date = new Date()
): string | null {
  return buildCalendar(buildMedicationEvents(pet, med, now));
}

export function generateCareScheduleIcs(
  pets: Pet[],
  vaccines: Vaccine[],
  medications: Medication[],
  now: Date = new Date()
): string | null {
  const petById = new Map(pets.map((pet) => [pet.id, pet]));
  const pastDoses = findPastDoses(vaccines);
  return buildCalendar([
    ...vaccines.flatMap((vaccine) => {
      const pet = petById.get(vaccine.pet_id);
      return pet && !pastDoses.has(vaccine.id)
        ? buildVaccineEvent(pet, vaccine, now)
        : [];
    }),
    ...medications.flatMap((med) => {
      const pet = petById.get(med.pet_id);
      return pet ? buildMedicationEvents(pet, med, now) : [];
    }),
  ]);
}

/** Downloads "mika-anti-rabies.ics" for the parts "Mika" and "Anti-Rabies". */
export function downloadIcsFile(nameParts: string[], content: string): void {
  const slug = nameParts
    .join('-')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  downloadTextFile(`${slug || 'pet-booklet'}.ics`, content, 'text/calendar');
}
