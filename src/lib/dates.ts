const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTHS_UPPER = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

const WEEKDAYS_UPPER = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

const YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local midnight. Unlike the Date constructor it takes years below 100 as they are. */
function localDate(year: number, month: number, day: number): Date {
  const date = new Date(2000, month - 1, day);
  date.setFullYear(year, month - 1, day);
  return date;
}

function parseYmdParts(ymd: string): [number, number, number] | null {
  if (!ymd) return null;
  const match = YMD_PATTERN.exec(ymd.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = localDate(year, month, day);
  if (check.getMonth() !== month - 1 || check.getDate() !== day) return null;
  return [year, month, day];
}

/** False for a mistyped year. A date field accepts "26" and means the year 26. */
export function isPlausibleDate(ymd: string): boolean {
  const parts = parseYmdParts(ymd);
  return parts !== null && parts[0] >= 1900 && parts[0] <= 2100;
}

export function toLocalDateKey(date: Date = new Date()): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(ymd: string): Date {
  const parts = parseYmdParts(ymd);
  if (!parts) {
    return new Date(NaN);
  }
  return localDate(...parts);
}

/** Parses a dose slot ("2026-06-15T08:00") as a local time. */
export function parseLocalDateTime(slot: string): Date | null {
  const [ymd = '', hhmm = ''] = slot.split('T');
  const parts = parseYmdParts(ymd);
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!parts || !time) return null;
  const date = localDate(...parts);
  date.setHours(Number(time[1]), Number(time[2]));
  return date;
}

export function addDays(ymd: string, days: number): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const date = localDate(...parts);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

export function diffDays(fromYmd: string, toYmd: string): number {
  const fromParts = parseYmdParts(fromYmd);
  const toParts = parseYmdParts(toYmd);
  if (!fromParts || !toParts) return NaN;
  const [y1, m1, d1] = fromParts;
  const [y2, m2, d2] = toParts;
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000
  );
}

export function formatShortDate(ymd: string): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const [y, m, d] = parts;
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

export function formatStampDate(ymd: string): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const [y, m, d] = parts;
  return `${d} ${MONTHS_UPPER[m - 1]} ${y}`;
}

export function formatTodayHeader(ymd: string): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const [y, m, d] = parts;
  const weekday = WEEKDAYS_UPPER[localDate(y, m, d).getDay()];
  return `${weekday} · ${d} ${MONTHS_UPPER[m - 1]} ${y}`;
}

export function formatTime12h(hhmm: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  const hours24 = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours24 < 0 || hours24 > 23 || minutes < 0 || minutes > 59) return hhmm;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${String(minutes).padStart(2, '0')} ${period}`;
}

function formatClockFromDate(date: Date): string {
  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function formatIsoTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return formatClockFromDate(date);
}

export function formatIsoDateTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const ymd = toLocalDateKey(date);
  return `${formatShortDate(ymd)} · ${formatClockFromDate(date)}`;
}

export function formatPetAge(dob: string, todayYmd: string = toLocalDateKey()): string {
  const dobParts = parseYmdParts(dob);
  const todayParts = parseYmdParts(todayYmd);
  if (!dobParts || !todayParts) return '';

  const [y1, m1, d1] = dobParts;
  const [y2, m2, d2] = todayParts;

  if (diffDays(dob, todayYmd) < 0) return '';

  let totalMonths = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1) {
    totalMonths -= 1;
  }

  if (totalMonths < 1) {
    return '< 1m';
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  if (years === 0) {
    return `${months}m`;
  }
  if (months === 0) {
    return `${years}y`;
  }
  return `${years}y ${months}m`;
}
