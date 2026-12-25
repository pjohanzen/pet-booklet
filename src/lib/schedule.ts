import {
  addDays,
  diffDays,
  parseLocalDateTime,
  toLocalDateKey,
} from './dates';
import type {
  DoseLog,
  MascotState,
  Medication,
  MedicationSchedule,
  Pet,
  TodayDoseSlot,
  TodayMedicationItem,
  TodaySummary,
  TodayVaccineItem,
  Vaccine,
  VaccineStatus,
} from '../types/models';

const DUE_SOON_WINDOW_DAYS = 14;
/** A dose counts as overdue this long after its time. */
const OVERDUE_GRACE_MINUTES = 60;
/** A jab this many days ahead of a planned dose is taken to be that dose. */
const GIVEN_EARLY_DAYS = 6;
/** From this many days between doses on, every single one matters. */
const RARE_DOSE_DAYS = 14;

/**
 * Ids of the doses that a later dose of the same vaccine has replaced. They
 * stay as history and are never due. Worked out from the dates every time, so
 * renaming, correcting or deleting a record can't leave a wrong reminder.
 */
export function findPastDoses(vaccines: Vaccine[]): Set<string> {
  const keyOf = (vaccine: Vaccine) =>
    `${vaccine.pet_id}|${vaccine.name.trim().toLowerCase()}`;

  const latestGiven = new Map<string, Vaccine & { date_given: string }>();
  for (const vaccine of vaccines) {
    const { date_given } = vaccine;
    if (!date_given) continue;
    const latest = latestGiven.get(keyOf(vaccine));
    if (
      !latest ||
      date_given > latest.date_given ||
      (date_given === latest.date_given &&
        vaccine.created_at > latest.created_at)
    ) {
      latestGiven.set(keyOf(vaccine), { ...vaccine, date_given });
    }
  }

  const past = new Set<string>();
  for (const vaccine of vaccines) {
    const latest = latestGiven.get(keyOf(vaccine));
    if (!latest || latest.id === vaccine.id) continue;
    const isReplaced = vaccine.date_given
      ? true
      : vaccine.next_due_date !== null &&
        (vaccine.next_due_date <= latest.date_given ||
          (vaccine.created_at < latest.created_at &&
            (diffDays(latest.date_given, vaccine.next_due_date) <=
              GIVEN_EARLY_DAYS ||
              (latest.next_due_date !== null &&
                latest.next_due_date > vaccine.next_due_date))));
    if (isReplaced) past.add(vaccine.id);
  }
  return past;
}

export function getVaccineStatus(
  vaccine: Vaccine,
  todayYmd: string
): VaccineStatus {
  if (vaccine.next_due_date) {
    if (vaccine.next_due_date < todayYmd) {
      return 'overdue';
    }
    const daysUntil = diffDays(todayYmd, vaccine.next_due_date);
    if (daysUntil >= 0 && daysUntil <= DUE_SOON_WINDOW_DAYS) {
      return 'due_soon';
    }
    if (daysUntil > DUE_SOON_WINDOW_DAYS) {
      return 'up_to_date';
    }
  }

  if (!vaccine.next_due_date && vaccine.date_given) {
    return 'no_due_date';
  }

  return 'unscheduled';
}

export function medicationOccursOnDate(
  med: MedicationSchedule,
  dateYmd: string
): boolean {
  return med.active && isDoseDay(med, dateYmd);
}

/** Whether the plan has a dose on that day, paused or not. */
function isDoseDay(med: MedicationSchedule, dateYmd: string): boolean {
  if (!med.start_date || dateYmd < med.start_date) return false;
  if (med.end_date && dateYmd > med.end_date) return false;

  switch (med.frequency_type) {
    case 'daily':
    case 'twice_daily':
    case 'every_8h':
      return true;

    case 'monthly': {
      const startParts = med.start_date.split('-').map(Number);
      const targetParts = dateYmd.split('-').map(Number);
      if (startParts.length !== 3 || targetParts.length !== 3) return false;
      const startDay = startParts[2];
      const [targetYear, targetMonth, targetDay] = targetParts;
      const lastDayOfTargetMonth = new Date(targetYear, targetMonth, 0).getDate();
      return targetDay === Math.min(startDay, lastDayOfTargetMonth);
    }

    case 'custom_days': {
      const daysSinceStart = diffDays(med.start_date, dateYmd);
      if (Number.isNaN(daysSinceStart) || daysSinceStart < 0) return false;
      const interval = Math.max(1, med.custom_interval_days ?? 1);
      return daysSinceStart % interval === 0;
    }
  }
}

export type CourseStatus = 'active' | 'upcoming' | 'completed' | 'paused';

export function getCourseStatus(
  med: Medication,
  todayYmd: string
): CourseStatus {
  if (med.end_date && med.end_date < todayYmd) return 'completed';
  if (!med.active) return 'paused';
  if (med.start_date > todayYmd) return 'upcoming';
  return 'active';
}

export function isDoseLate(scheduledFor: string, now: Date): boolean {
  const time = parseLocalDateTime(scheduledFor)?.getTime() ?? NaN;
  return now.getTime() - time >= OVERDUE_GRACE_MINUTES * 60 * 1000;
}

/** The latest log of every dose time, by `scheduled_for`. */
function getLatestLogs(doseLogs: DoseLog[]): Map<string, DoseLog> {
  const map = new Map<string, DoseLog>();
  for (const log of doseLogs) {
    const existing = map.get(log.scheduled_for);
    if (!existing || log.logged_at > existing.logged_at) {
      map.set(log.scheduled_for, log);
    }
  }
  return map;
}

export function getSortedTimes(
  med: Pick<MedicationSchedule, 'schedule_times'>
): string[] {
  const times = new Set(
    med.schedule_times
      .map((time) => time.trim())
      .filter((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))
  );
  return times.size > 0 ? [...times].sort() : ['09:00'];
}

const instantOf = (dateYmd: string, time: string) =>
  parseLocalDateTime(`${dateYmd}T${time}`)?.getTime() ?? NaN;

/** The schedule that applied at a moment. */
function getScheduleAt(med: Medication, instant: number): MedicationSchedule {
  return (
    med.earlier_schedules?.find(
      ({ changed_at }) => Date.parse(changed_at) > instant
    ) ?? med
  );
}

/** The schedule that applied on a day. A change applies from its own day on. */
function getScheduleOn(med: Medication, dateYmd: string): MedicationSchedule {
  // Before the medication was entered there was no other schedule to follow.
  return dateYmd < toLocalDateKey(new Date(med.created_at))
    ? med
    : getScheduleAt(med, instantOf(addDays(dateYmd, 1), '00:00') - 1);
}

const toMinutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Takes the time nearest to `time` out of `times`. */
function takeNearest(times: string[], time: string): string | undefined {
  const distance = (other: string) =>
    Math.abs(toMinutes(other) - toMinutes(time));
  const [nearest] = [...times].sort((a, b) => distance(a) - distance(b));
  if (nearest) times.splice(times.indexOf(nearest), 1);
  return nearest;
}

/** Whether one dose matters on its own, because the next is weeks away. */
const isRareDose = (schedule: MedicationSchedule) =>
  schedule.frequency_type === 'monthly' ||
  (schedule.frequency_type === 'custom_days' &&
    (schedule.custom_interval_days ?? 1) >= RARE_DOSE_DAYS);

/** A built slot plus whether the schedule actually asks for it. */
interface BuiltDoseSlot {
  slot: TodayDoseSlot;
  is_expected: boolean;
}

const slotsOf = (built: BuiltDoseSlot[]): TodayDoseSlot[] =>
  built.map(({ slot }) => slot);

/** All doses of one day: the logged ones and those still open. */
function buildSlots(
  med: Medication,
  dateYmd: string,
  ownLogs: DoseLog[],
  now: Date
): BuiltDoseSlot[] {
  const schedule = getScheduleOn(med, dateYmd);
  const times = isDoseDay(schedule, dateYmd) ? getSortedTimes(schedule) : [];
  const logs = getLatestLogs(
    ownLogs.filter((log) => log.scheduled_for.startsWith(`${dateYmd}T`))
  );
  const loggedTimes = [...logs.keys()].map((slot) => slot.slice(11));

  // A dose logged before its time was edited stands for the nearest time now,
  // so the same dose is not asked for twice.
  const openTimes = times.filter((time) => !loggedTimes.includes(time));
  for (const logged of loggedTimes) {
    if (!times.includes(logged)) takeNearest(openTimes, logged);
  }

  const isPastDay = dateYmd < toLocalDateKey(now);
  const createdAt = Date.parse(med.created_at);
  // A missed rare dose counts even if the owner entered the medication later.
  // Doses every few days from before that don't.
  const countsBeforeCreation = isPastDay && isRareDose(schedule);
  const cycleDays =
    schedule.frequency_type === 'monthly'
      ? 28
      : (schedule.custom_interval_days ?? 14);
  // A dose logged within one cycle already covers this day, so moving the
  // start date back over it does not invent a second missed dose.
  const coveredByLog =
    countsBeforeCreation &&
    ownLogs.some(
      (log) =>
        Math.abs(diffDays(log.scheduled_for.slice(0, 10), dateYmd)) < cycleDays
    );
  const wasPlanned = (time: string) => {
    const instant = instantOf(dateYmd, time);
    if (instant < createdAt) return countsBeforeCreation && !coveredByLog;
    const applied = getScheduleAt(med, instant);
    return (
      medicationOccursOnDate(applied, dateYmd) &&
      getSortedTimes(applied).includes(time)
    );
  };

  // Nobody missed a time that had passed when it was added or that fell in a
  // pause, except where it took the place of a dose that was still open.
  const unplanned = [
    ...openTimes,
    ...loggedTimes.filter((time) => times.includes(time)),
  ].filter((time) => !wasPlanned(time));
  const replaced = new Set(
    (med.earlier_schedules ?? [])
      .flatMap(getSortedTimes)
      .filter(
        (time) =>
          !times.includes(time) && !loggedTimes.includes(time) && wasPlanned(time)
      )
  );
  const standIns = [...replaced].map((time) => takeNearest(unplanned, time));

  return [...openTimes, ...loggedTimes].sort().map((time_hhmm) => {
    const scheduled_for = `${dateYmd}T${time_hhmm}`;
    const latest_log = logs.get(scheduled_for) ?? null;
    const is_expected = wasPlanned(time_hhmm) || standIns.includes(time_hhmm);
    return {
      slot: {
        scheduled_for,
        date_ymd: dateYmd,
        time_hhmm,
        is_past_day: isPastDay,
        is_overdue:
          latest_log === null && isDoseLate(scheduled_for, now) && is_expected,
        latest_log,
      },
      is_expected,
    };
  });
}

/**
 * The last day before today with a dose. A course that is over is looked at for
 * one more day, so that its last dose can still be missed and logged. A new
 * start date begins the course anew: doses before it are not asked for again.
 */
function getPreviousDoseDay(med: Medication, todayYmd: string): string | null {
  const isOver = ({ end_date }: MedicationSchedule) =>
    end_date !== null && diffDays(end_date, todayYmd) > 1;
  if (!med.active || isOver(med)) return null;

  const daysSinceStart = diffDays(med.start_date, todayYmd);
  for (let daysAgo = 1; daysAgo <= daysSinceStart; daysAgo += 1) {
    const day = addDays(todayYmd, -daysAgo);
    const schedule = getScheduleOn(med, day);
    if (isOver(schedule)) return null;
    if (isDoseDay(schedule, day)) return day;
  }
  return null;
}

function buildItem(
  medication: Medication,
  pet: Pet,
  slots: TodayDoseSlot[]
): TodayMedicationItem {
  return {
    medication,
    pet,
    slots,
    has_overdue_slot: slots.some((slot) => slot.is_overdue),
    has_pending_today_slot: slots.some(
      (slot) => !slot.is_overdue && slot.latest_log === null
    ),
  };
}

/** Today's own slots of one medication, or null when it is not due today. */
function buildTodaySlots(
  medication: Medication,
  ownLogs: DoseLog[],
  now: Date
): TodayDoseSlot[] | null {
  const todayYmd = toLocalDateKey(now);
  if (!medicationOccursOnDate(medication, todayYmd)) return null;
  return slotsOf(buildSlots(medication, todayYmd, ownLogs, now));
}

/** Today's slots of one medication, or null when it is not due today. */
export function buildTodayItem(
  medication: Medication,
  pet: Pet,
  doseLogs: DoseLog[],
  now: Date
): TodayMedicationItem | null {
  const ownLogs = doseLogs.filter((log) => log.medication_id === medication.id);
  const slots = buildTodaySlots(medication, ownLogs, now);
  return slots ? buildItem(medication, pet, slots) : null;
}

/**
 * The previous dose day, split into doses that are already late and ones still
 * inside their grace window. The latter carry over past midnight so a late
 * dose is not called missed before its 60 minutes are up.
 */
function buildPreviousDayDoses(
  medication: Medication,
  ownLogs: DoseLog[],
  now: Date
): { missed: TodayDoseSlot[]; carried: TodayDoseSlot[] } {
  const day = getPreviousDoseDay(medication, toLocalDateKey(now));
  if (!day) return { missed: [], carried: [] };
  const built = buildSlots(medication, day, ownLogs, now);
  return {
    missed: built
      .filter(({ slot }) => slot.is_overdue)
      .map(({ slot }) => slot),
    carried: built
      .filter(
        ({ slot, is_expected }) =>
          is_expected && slot.latest_log === null && !slot.is_overdue
      )
      .map(({ slot }) => slot),
  };
}

function buildResolvedItem(
  medication: Medication,
  pet: Pet,
  ownLogs: DoseLog[],
  now: Date
): TodayMedicationItem | null {
  const todayYmd = toLocalDateKey(now);
  const slots = [...getLatestLogs(ownLogs).values()]
    .filter(
      (log) =>
        log.scheduled_for.slice(0, 10) < todayYmd &&
        toLocalDateKey(new Date(log.logged_at)) === todayYmd
    )
    .map((log) => ({
      scheduled_for: log.scheduled_for,
      date_ymd: log.scheduled_for.slice(0, 10),
      time_hhmm: log.scheduled_for.slice(11),
      is_past_day: true,
      is_overdue: false,
      latest_log: log,
    }))
    .sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for));
  return slots.length > 0 ? buildItem(medication, pet, slots) : null;
}

export function computeTodaySummary(
  pets: Pet[],
  medications: Medication[],
  doseLogs: DoseLog[],
  vaccines: Vaccine[],
  now: Date,
  filterPetId?: string | 'all'
): TodaySummary {
  const todayYmd = toLocalDateKey(now);
  const petById = new Map<string, Pet>();
  const pet_status_map: Record<string, 'overdue' | 'due_soon' | 'all_clear'> = {};

  for (const pet of pets) {
    petById.set(pet.id, pet);
    pet_status_map[pet.id] = 'all_clear';
  }

  const logsByMedication = new Map<string, DoseLog[]>();
  for (const log of doseLogs) {
    const own = logsByMedication.get(log.medication_id);
    if (own) own.push(log);
    else logsByMedication.set(log.medication_id, [log]);
  }

  const allOverdueVaccines: TodayVaccineItem[] = [];
  const allDueSoonVaccines: TodayVaccineItem[] = [];
  const pastDoses = findPastDoses(vaccines);

  for (const vaccine of vaccines) {
    const pet = petById.get(vaccine.pet_id);
    if (!pet || pastDoses.has(vaccine.id)) continue;

    const status = getVaccineStatus(vaccine, todayYmd);
    const days_until_due = vaccine.next_due_date
      ? diffDays(todayYmd, vaccine.next_due_date)
      : null;

    if (status === 'overdue') {
      allOverdueVaccines.push({ vaccine, pet, status, days_until_due });
      pet_status_map[pet.id] = 'overdue';
    } else if (status === 'due_soon') {
      allDueSoonVaccines.push({ vaccine, pet, status, days_until_due });
      if (pet_status_map[pet.id] === 'all_clear') {
        pet_status_map[pet.id] = 'due_soon';
      }
    }
  }

  const allOverdueMedications: TodayMedicationItem[] = [];
  const allTodayMedications: TodayMedicationItem[] = [];
  const allResolvedMedications: TodayMedicationItem[] = [];

  for (const medication of medications) {
    const pet = petById.get(medication.pet_id);
    if (!pet) continue;

    const ownLogs = logsByMedication.get(medication.id) ?? [];
    const previous = buildPreviousDayDoses(medication, ownLogs, now);
    const missed =
      previous.missed.length > 0
        ? buildItem(medication, pet, previous.missed)
        : null;
    const todaySlots = buildTodaySlots(medication, ownLogs, now);
    const today =
      todaySlots !== null || previous.carried.length > 0
        ? buildItem(medication, pet, [
            ...previous.carried,
            ...(todaySlots ?? []),
          ])
        : null;
    const resolved = buildResolvedItem(medication, pet, ownLogs, now);
    if (missed) allOverdueMedications.push(missed);
    if (today) allTodayMedications.push(today);
    if (resolved) allResolvedMedications.push(resolved);

    if (missed || today?.has_overdue_slot) {
      pet_status_map[pet.id] = 'overdue';
    } else if (
      today?.has_pending_today_slot &&
      pet_status_map[pet.id] === 'all_clear'
    ) {
      pet_status_map[pet.id] = 'due_soon';
    }
  }

  const matchesFilter = (petId: string): boolean =>
    !filterPetId || filterPetId === 'all' || petId === filterPetId;

  const overdue_vaccines = allOverdueVaccines
    .filter((item) => matchesFilter(item.pet.id))
    .sort((a, b) => (a.days_until_due ?? 0) - (b.days_until_due ?? 0));

  const due_soon_vaccines = allDueSoonVaccines
    .filter((item) => matchesFilter(item.pet.id))
    .sort((a, b) => (a.days_until_due ?? 0) - (b.days_until_due ?? 0));

  const overdue_medications = allOverdueMedications
    .filter((item) => matchesFilter(item.pet.id))
    .sort((a, b) => {
      const aTime = a.slots[0]?.scheduled_for ?? '';
      const bTime = b.slots[0]?.scheduled_for ?? '';
      return aTime.localeCompare(bTime);
    });

  const today_medications = allTodayMedications
    .filter((item) => matchesFilter(item.pet.id))
    .sort((a, b) =>
      (a.slots[0]?.scheduled_for ?? '').localeCompare(
        b.slots[0]?.scheduled_for ?? ''
      )
    );

  const resolved_medications = allResolvedMedications.filter((item) =>
    matchesFilter(item.pet.id)
  );

  const todaySlots = today_medications.flatMap((item) => item.slots);
  const countSlots = (items: TodayMedicationItem[]) =>
    items.reduce((sum, item) => sum + item.slots.length, 0);

  const overdue_count =
    overdue_vaccines.length +
    countSlots(overdue_medications) +
    todaySlots.filter((slot) => slot.is_overdue).length;
  const pending_today_count = todaySlots.filter(
    (slot) => slot.latest_log === null && !slot.is_overdue
  ).length;
  const completed_today_count =
    todaySlots.filter((slot) => slot.latest_log !== null).length +
    countSlots(resolved_medications);

  let base_mascot_state: Exclude<MascotState, 'celebrate_action'>;
  if (pets.length === 0) {
    base_mascot_state = 'empty';
  } else if (overdue_count > 0) {
    base_mascot_state = 'overdue';
  } else if (pending_today_count > 0 || due_soon_vaccines.length > 0) {
    base_mascot_state = 'due_soon';
  } else {
    base_mascot_state = 'all_clear';
  }

  return {
    today_ymd: todayYmd,
    overdue_vaccines,
    overdue_medications,
    resolved_medications,
    today_medications,
    due_soon_vaccines,
    overdue_count,
    pending_today_count,
    completed_today_count,
    base_mascot_state,
    pet_status_map,
  };
}
