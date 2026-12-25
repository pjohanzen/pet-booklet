import { describe, expect, it } from 'vitest';
import {
  computeTodaySummary,
  findPastDoses,
  getCourseStatus,
  getSortedTimes,
  getVaccineStatus,
  isDoseLate,
  medicationOccursOnDate,
} from '../../src/lib/schedule';
import type { DoseLog, Medication, Vaccine } from '../../src/types/models';
import { inTimezones, makeLog, makeMed, makePet, makeVaccine } from './fixtures';

const pet = makePet();
const at = (y: number, m: number, d: number, hh = 12, mm = 0) =>
  new Date(y, m - 1, d, hh, mm);

function run(
  now: Date,
  meds: Medication[],
  logs: DoseLog[] = [],
  vaccines: Vaccine[] = []
) {
  return computeTodaySummary([pet], meds, logs, vaccines, now, 'all');
}

describe('vaccine status', () => {
  it('uses local calendar days and a 14 day window', () => {
    const due = (next_due_date: string | null, date_given: string | null = null) =>
      getVaccineStatus(makeVaccine({ next_due_date, date_given }), '2026-06-15');
    expect(due('2026-06-14')).toBe('overdue');
    expect(due('2026-06-15')).toBe('due_soon');
    expect(due('2026-06-29')).toBe('due_soon');
    expect(due('2026-06-30')).toBe('up_to_date');
    expect(due(null, '2026-01-01')).toBe('no_due_date');
    expect(due(null)).toBe('unscheduled');
  });

  it('gives a given dose without a due date its own neutral status', () => {
    const givenNoDue = makeVaccine({
      date_given: '2019-05-01',
      next_due_date: null,
    });
    expect(getVaccineStatus(givenNoDue, '2026-06-15')).toBe('no_due_date');
    expect(
      getVaccineStatus(
        makeVaccine({ date_given: null, next_due_date: null }),
        '2026-06-15'
      )
    ).toBe('unscheduled');
    // It is neither overdue nor due soon, so it does not alarm the owner.
    const summary = run(at(2026, 6, 15), [], [], [givenNoDue]);
    expect(summary.overdue_count).toBe(0);
    expect(summary.due_soon_vaccines).toHaveLength(0);
    expect(summary.base_mascot_state).toBe('all_clear');
  });

  it('never counts a replaced dose as due', () => {
    const vaccines = [
      makeVaccine({ id: 'old', date_given: '2025-01-01', next_due_date: '2026-01-01' }),
      makeVaccine({ id: 'new', date_given: '2026-03-01', next_due_date: '2027-03-01' }),
    ];
    const summary = run(at(2026, 6, 15), [], [], vaccines);
    expect(summary.overdue_count).toBe(0);
    expect(summary.base_mascot_state).toBe('all_clear');
    expect(run(at(2026, 6, 15), [], [], vaccines.slice(0, 1)).overdue_count).toBe(1);
  });
});

describe('vaccine history', () => {
  const past = (...patches: Array<Partial<Vaccine>>) =>
    [...findPastDoses(patches.map((patch, i) => makeVaccine({ id: String(i), ...patch })))];

  it('keeps only the latest given dose of each vaccine and pet current', () => {
    expect(past(
      { date_given: '2026-01-01' },
      { date_given: '2024-01-01' },
      { name: ' anti-rabies ', date_given: '2025-01-01' },
      { name: 'FeLV', date_given: '2024-01-01' },
      { pet_id: 'pet-2', date_given: '2024-01-01' }
    )).toEqual(['1', '2']);
  });

  it('takes the later entry when two were given on the same day', () => {
    const day = { date_given: '2026-01-01' };
    expect(past(
      { ...day, created_at: '2026-01-01T10:00:00.000Z' },
      { ...day, created_at: '2026-01-01T09:00:00.000Z' }
    )).toEqual(['1']);
  });

  it('closes a planned dose once it was given, but not the one after it', () => {
    const given = { date_given: '2026-06-10', created_at: '2026-06-10T09:00:00.000Z' };
    const planned = (next_due_date: string | null, created_at = '2026-05-01T09:00:00.000Z') =>
      past(given, { next_due_date, created_at }).length;
    expect(planned('2026-06-01')).toBe(1);
    expect(planned('2026-06-10')).toBe(1);
    // Given a few days early.
    expect(planned('2026-06-16')).toBe(1);
    // The next jab of a weekly series.
    expect(planned('2026-06-17')).toBe(0);
    // A puppy's next jab, planned from the start or entered afterwards.
    expect(planned('2026-06-24')).toBe(0);
    expect(planned('2026-06-16', '2026-06-11T09:00:00.000Z')).toBe(0);
    expect(planned(null)).toBe(0);
  });

  it('keeps a planned dose 7 days after a given one due, and closes it at 6 days', () => {
    const given = makeVaccine({
      id: 'given',
      date_given: '2026-06-10',
      created_at: '2026-06-10T09:00:00.000Z',
    });
    const planned = (next_due_date: string) =>
      makeVaccine({
        id: 'planned',
        next_due_date,
        created_at: '2026-05-01T09:00:00.000Z',
      });

    const sevenDays = planned('2026-06-17');
    expect(findPastDoses([given, sevenDays]).has('planned')).toBe(false);
    expect(getVaccineStatus(sevenDays, '2026-06-15')).toBe('due_soon');

    const sixDays = planned('2026-06-16');
    expect(findPastDoses([given, sixDays]).has('planned')).toBe(true);
  });

  it('retires a planned booster when a new given record moves the next due date past it', () => {
    const planned = makeVaccine({
      id: 'planned',
      date_given: null,
      next_due_date: '2026-06-22',
      created_at: '2026-05-01T09:00:00.000Z',
    });
    const booster = makeVaccine({
      id: 'booster',
      date_given: '2026-06-12',
      next_due_date: '2027-06-12',
      created_at: '2026-06-12T09:00:00.000Z',
    });

    expect(findPastDoses([planned, booster]).has('planned')).toBe(true);
    const summary = run(at(2026, 6, 15), [], [], [planned, booster]);
    expect(summary.due_soon_vaccines).toHaveLength(0);
    expect(summary.overdue_count).toBe(0);
    expect(summary.base_mascot_state).toBe('all_clear');
  });

  it('keeps a planned series dose due when the new record leaves the next due date null or not past it', () => {
    const planned = (next_due_date: string) =>
      makeVaccine({
        id: 'planned',
        next_due_date,
        created_at: '2026-05-01T09:00:00.000Z',
      });
    const given = (next_due_date: string | null) =>
      makeVaccine({
        id: 'given',
        date_given: '2026-06-10',
        next_due_date,
        created_at: '2026-06-10T09:00:00.000Z',
      });

    // Weekly and puppy series with no next due date on the new record.
    expect(findPastDoses([planned('2026-06-17'), given(null)]).has('planned')).toBe(false);
    expect(findPastDoses([planned('2026-06-24'), given(null)]).has('planned')).toBe(false);
    // Puppy series whose next due date stays on or before the planned dose.
    expect(findPastDoses([planned('2026-06-24'), given('2026-06-24')]).has('planned')).toBe(false);
    expect(findPastDoses([planned('2026-06-24'), given('2026-06-17')]).has('planned')).toBe(false);
    // Weekly series due the day after the new jab.
    expect(findPastDoses([planned('2026-06-17'), given('2026-06-17')]).has('planned')).toBe(false);
    // A next due date strictly past the planned dose retires it beyond 6 days.
    expect(findPastDoses([planned('2026-06-20'), given('2027-06-10')]).has('planned')).toBe(true);
    // A planned record entered after the new booster is not retired by it.
    expect(
      findPastDoses([
        { ...planned('2026-06-20'), created_at: '2026-06-11T09:00:00.000Z' },
        given('2027-06-10'),
      ]).has('planned')
    ).toBe(false);
  });
});

describe('occurrences', () => {
  it('clamps a monthly day 31 to the last day of shorter months', () => {
    const med = makeMed({ frequency_type: 'monthly', start_date: '2026-01-31' });
    expect(medicationOccursOnDate(med, '2026-02-28')).toBe(true);
    expect(medicationOccursOnDate(med, '2026-04-30')).toBe(true);
    expect(medicationOccursOnDate(med, '2026-05-30')).toBe(false);
    expect(medicationOccursOnDate(med, '2026-05-31')).toBe(true);
    expect(medicationOccursOnDate(med, '2028-02-29')).toBe(true);
  });

  it('respects start, end, active and custom intervals', () => {
    const med = makeMed({
      frequency_type: 'custom_days',
      custom_interval_days: 3,
      start_date: '2026-06-01',
      end_date: '2026-06-10',
    });
    expect(medicationOccursOnDate(med, '2026-05-29')).toBe(false);
    expect(medicationOccursOnDate(med, '2026-06-04')).toBe(true);
    expect(medicationOccursOnDate(med, '2026-06-05')).toBe(false);
    expect(medicationOccursOnDate(med, '2026-06-13')).toBe(false);
    expect(medicationOccursOnDate({ ...med, active: false }, '2026-06-04')).toBe(false);
  });

  it('cleans up times', () => {
    expect(getSortedTimes(makeMed({ schedule_times: ['20:00', ' 08:00 ', '', '08:00', '99:99'] }))).toEqual(['08:00', '20:00']);
    expect(getSortedTimes(makeMed({ schedule_times: [''] }))).toEqual(['09:00']);
  });

  it('describes the course', () => {
    const today = '2026-06-15';
    expect(getCourseStatus(makeMed(), today)).toBe('active');
    expect(getCourseStatus(makeMed({ start_date: '2026-06-16' }), today)).toBe('upcoming');
    expect(getCourseStatus(makeMed({ end_date: '2026-06-15' }), today)).toBe('active');
    expect(getCourseStatus(makeMed({ end_date: '2026-06-14' }), today)).toBe('completed');
    expect(getCourseStatus(makeMed({ active: false }), today)).toBe('paused');
    expect(getCourseStatus(makeMed({ active: false, end_date: '2026-06-14' }), today)).toBe('completed');
  });
});

describe('today', () => {
  it('turns a slot overdue 60 minutes after its time, in every timezone', () => {
    inTimezones(() => {
      const med = makeMed({ created_at: new Date(2026, 5, 15, 7, 0).toISOString(), start_date: '2026-06-15' });
      const early = run(at(2026, 6, 15, 8, 59), [med]);
      expect(early.base_mascot_state).toBe('due_soon');
      expect([early.overdue_count, early.pending_today_count]).toEqual([0, 1]);
      const late = run(at(2026, 6, 15, 9, 0), [med]);
      expect(late.base_mascot_state).toBe('overdue');
      expect([late.overdue_count, late.pending_today_count]).toEqual([1, 0]);
      expect(late.today_medications[0].slots[0].is_overdue).toBe(true);
      expect(late.today_medications[0].has_overdue_slot).toBe(true);
      expect(late.pet_status_map[pet.id]).toBe('overdue');
    });
  });

  it('does not call a dose overdue when the medication was added after its time', () => {
    for (const frequency_type of ['daily', 'monthly', 'custom_days'] as const) {
      const med = makeMed({
        frequency_type,
        start_date: '2026-06-15',
        created_at: at(2026, 6, 15, 15).toISOString(),
      });
      const summary = run(at(2026, 6, 15, 18), [med]);
      expect(summary.overdue_count).toBe(0);
      expect(summary.pending_today_count).toBe(1);
    }
  });

  it('handles all five frequencies on their day', () => {
    const base = { start_date: '2026-06-01' };
    const slots = (patch: Partial<Medication>, now: Date) =>
      run(now, [makeMed({ ...base, ...patch })]).today_medications[0]?.slots.length ?? 0;
    expect(slots({ frequency_type: 'daily' }, at(2026, 6, 15, 6))).toBe(1);
    expect(slots({ frequency_type: 'twice_daily', schedule_times: ['08:00', '20:00'] }, at(2026, 6, 15, 6))).toBe(2);
    expect(slots({ frequency_type: 'every_8h', schedule_times: ['07:00', '15:00', '23:00'] }, at(2026, 6, 15, 6))).toBe(3);
    expect(slots({ frequency_type: 'monthly' }, at(2026, 7, 1, 6))).toBe(1);
    expect(slots({ frequency_type: 'monthly' }, at(2026, 7, 2, 6))).toBe(0);
    expect(slots({ frequency_type: 'custom_days', custom_interval_days: 7 }, at(2026, 6, 15, 6))).toBe(1);
  });

  it('does not ask again for a dose that was given before its time was edited', () => {
    const slots = (schedule_times: string[]) =>
      run(at(2026, 6, 15, 9), [makeMed({ schedule_times })], [makeLog()])
        .today_medications[0].slots.map((s) => `${s.time_hhmm} ${s.latest_log?.status ?? 'open'}`);
    expect(slots(['10:00'])).toEqual(['08:00 given']);
    expect(slots(['08:30', '20:00'])).toEqual(['08:00 given', '20:00 open']);
    expect(slots(['08:00', '20:00'])).toEqual(['08:00 given', '20:00 open']);
  });

  it('keeps a late dose pending through its grace window after midnight', () => {
    const med = makeMed({
      schedule_times: ['23:30'],
      start_date: '2026-06-14',
      created_at: at(2026, 6, 14, 9).toISOString(),
    });
    const beforeMidnight = run(at(2026, 6, 14, 23, 59), [med]);
    expect(beforeMidnight.base_mascot_state).toBe('due_soon');
    expect([beforeMidnight.overdue_count, beforeMidnight.pending_today_count]).toEqual([0, 1]);

    const afterMidnight = run(at(2026, 6, 15, 0, 1), [med]);
    expect(afterMidnight.base_mascot_state).toBe('due_soon');
    expect(afterMidnight.overdue_medications).toHaveLength(0);
    expect(afterMidnight.overdue_count).toBe(0);
    expect(afterMidnight.today_medications[0].slots.map((slot) => slot.scheduled_for)).toEqual([
      '2026-06-14T23:30',
      '2026-06-15T23:30',
    ]);
    expect(afterMidnight.today_medications[0].slots[0]).toMatchObject({
      is_past_day: true,
      is_overdue: false,
      latest_log: null,
    });
    expect(afterMidnight.today_medications[0].has_pending_today_slot).toBe(true);
    expect(afterMidnight.pending_today_count).toBe(2);

    const almostLate = run(at(2026, 6, 15, 0, 29), [med]);
    expect(almostLate.base_mascot_state).toBe('due_soon');
    expect(almostLate.overdue_count).toBe(0);

    const missed = run(at(2026, 6, 15, 0, 30), [med]);
    expect(missed.overdue_medications[0].slots.map((slot) => slot.scheduled_for)).toEqual([
      '2026-06-14T23:30',
    ]);
    expect(missed.today_medications[0].slots.map((slot) => slot.scheduled_for)).toEqual([
      '2026-06-15T23:30',
    ]);
    expect(missed.base_mascot_state).toBe('overdue');
    expect([missed.overdue_count, missed.pending_today_count]).toEqual([1, 1]);
  });

  it('does not carry over a previous-day slot that was never planned', () => {
    const med = makeMed({
      schedule_times: ['08:00'],
      start_date: '2026-06-14',
      created_at: at(2026, 6, 14, 15).toISOString(),
    });
    const summary = run(at(2026, 6, 15, 0, 1), [med]);
    expect(summary.today_medications[0].slots.map((slot) => slot.scheduled_for)).toEqual([
      '2026-06-15T08:00',
    ]);
    expect(summary.overdue_count).toBe(0);
    expect(summary.pending_today_count).toBe(1);
  });

  it('knows a late dose by the same 60 minutes', () => {
    expect(isDoseLate('2026-06-15T08:00', at(2026, 6, 15, 8, 59))).toBe(false);
    expect(isDoseLate('2026-06-15T08:00', at(2026, 6, 15, 9, 0))).toBe(true);
    expect(isDoseLate('2026-06-14T23:30', at(2026, 6, 15, 0, 10))).toBe(false);
  });
});

describe('after the schedule was changed', () => {
  /** Overdue doses as "14 20:00" after any number of changes. */
  const overdueAfter = (
    now: Date,
    first: Partial<Medication>,
    changes: Array<[Date, Partial<Medication>]>,
    logs: string[] = []
  ) => {
    let med = makeMed(first);
    for (const [changed, patch] of changes) {
      const { frequency_type, schedule_times, custom_interval_days, start_date, end_date, active } = med;
      med = {
        ...med,
        ...patch,
        earlier_schedules: [
          ...(med.earlier_schedules ?? []),
          {
            frequency_type, schedule_times, custom_interval_days, start_date, end_date, active,
            changed_at: changed.toISOString(),
          },
        ],
      };
    }
    const summary = run(now, [med], logs.map((slot, i) => {
      const [day, time] = slot.split(' ');
      const [hh, mm] = time.split(':').map(Number);
      return makeLog({
        id: String(i),
        scheduled_for: `2026-06-${day}T${time}`,
        logged_at: at(2026, 6, Number(day), hh, mm).toISOString(),
      });
    }));
    return [...summary.overdue_medications, ...summary.today_medications]
      .flatMap((item) => item.slots)
      .filter((slot) => slot.is_overdue)
      .map((slot) => slot.scheduled_for.slice(8).replace('T', ' '));
  };
  const overdue = (
    now: Date,
    changed: Date,
    before: Partial<Medication>,
    after: Partial<Medication>,
    logs: string[] = []
  ) => overdueAfter(now, before, [[changed, after]], logs);
  const once = { schedule_times: ['20:00'] };
  const twice: Partial<Medication> = { frequency_type: 'twice_daily', schedule_times: ['08:00', '20:00'] };

  it('invents no missed doses', () => {
    inTimezones(() => {
      expect(overdue(at(2026, 6, 15, 12), at(2026, 6, 15, 12), once, twice, ['14 20:00'])).toEqual([]);
      const monthly = { frequency_type: 'monthly', start_date: '2026-05-15' } as const;
      expect(overdue(at(2026, 6, 20, 12), at(2026, 6, 20, 12), monthly, { frequency_type: 'daily' }, ['15 08:00'])).toEqual([]);
      const every = (custom_interval_days: number) =>
        ({ frequency_type: 'custom_days', custom_interval_days, start_date: '2026-06-01' }) as const;
      expect(overdue(at(2026, 6, 14, 12), at(2026, 6, 14, 12), every(3), every(5), ['13 08:00'])).toEqual([]);
      expect(overdue(at(2026, 6, 20, 12), at(2026, 6, 20, 12), { end_date: '2026-06-10' }, { end_date: '2026-06-30' })).toEqual([]);
    });
  });

  it('still asks for what was really missed before the change', () => {
    const moved = { schedule_times: ['08:30', '20:00'] };
    expect(overdue(at(2026, 6, 15, 7), at(2026, 6, 15, 7), twice, moved, ['14 08:00'])).toEqual(['14 20:00']);
    // The day after the change, when the day itself had an old and a new time.
    expect(overdue(at(2026, 6, 16, 7), at(2026, 6, 15, 10), twice, moved, ['15 08:00'])).toEqual(['15 20:00']);
    // The morning dose was still open when it was moved.
    expect(overdue(at(2026, 6, 15, 10), at(2026, 6, 15, 10), twice, moved, ['14 08:00', '14 20:00'])).toEqual(['15 08:30']);
    // A dose moved to later today is not late yet, and not missed tomorrow.
    const later = { schedule_times: ['11:00', '20:00'] };
    expect(overdue(at(2026, 6, 15, 10), at(2026, 6, 15, 8, 30), twice, later, ['14 08:00', '14 20:00'])).toEqual([]);
    expect(overdue(at(2026, 6, 16, 7), at(2026, 6, 15, 8, 30), twice, later, ['15 11:00', '15 20:00'])).toEqual([]);
  });

  it('counts new times from the moment of the change', () => {
    expect(overdue(at(2026, 6, 15, 21), at(2026, 6, 15, 12), { schedule_times: ['08:00'] }, twice, ['14 08:00', '15 08:00'])).toEqual(['15 20:00']);
    expect(overdue(at(2026, 6, 16, 9), at(2026, 6, 15, 12), once, twice, ['14 20:00', '15 20:00'])).toEqual(['16 08:00']);
  });

  it('ignores the pause, but not what was missed before a short one', () => {
    const paused = { ...twice, active: false };
    expect(overdue(at(2026, 6, 15, 12), at(2026, 6, 15, 10), paused, { active: true })).toEqual([]);
    expect(overdue(at(2026, 6, 15, 21), at(2026, 6, 15, 10), paused, { active: true })).toEqual(['15 20:00']);
    const monthly = { frequency_type: 'monthly', start_date: '2026-06-01' } as const;
    expect(overdue(at(2026, 6, 15), at(2026, 6, 15, 10), { ...monthly, active: false }, { active: true })).toEqual([]);
  });

  it('judges every day by its own schedule after changes on several days', () => {
    inTimezones(() => {
      // Twice a day since the 14th at noon, then an end date on the 15th.
      expect(overdueAfter(at(2026, 6, 15, 7, 5), once, [
        [at(2026, 6, 14, 12), twice],
        [at(2026, 6, 15, 7), { end_date: '2026-06-30' }],
      ], ['14 20:00'])).toEqual([]);
      // Given on the 1st, moved to the 15th, then to another hour.
      const monthly = { frequency_type: 'monthly', start_date: '2026-01-01' } as const;
      expect(overdueAfter(at(2026, 6, 12, 13), monthly, [
        [at(2026, 6, 10), { start_date: '2026-01-15' }],
        [at(2026, 6, 12), { schedule_times: ['10:00'] }],
      ], ['01 08:00'])).toEqual([]);
      // The dose of the 1st fell in the pause.
      expect(overdueAfter(at(2026, 6, 11, 13), monthly, [
        [at(2026, 2, 20), { active: false }],
        [at(2026, 6, 10), { active: true }],
        [at(2026, 6, 11), { schedule_times: ['10:00'] }],
      ])).toEqual([]);
    });
  });

  it('does not count a given dose as replaced when its time is removed and an earlier one is added', () => {
    // The 20:00 dose was given, then 20:00 was dropped while 07:00 was added
    // (and 08:00 kept). The 07:00 addition happened after it had passed, but it
    // must not be marked missed merely because the given 20:00 time is gone.
    expect(
      overdue(
        at(2026, 6, 15, 23, 5),
        at(2026, 6, 15, 23),
        twice,
        { schedule_times: ['07:00', '08:00'] },
        ['14 08:00', '14 20:00', '15 20:00']
      )
    ).toEqual([]);
  });

  it('stops the look-back at a paused day after resuming on a later day', () => {
    // Doses on the 13th were never logged, but the pause covers the 14th and
    // 15th. Resuming on the 16th looks back to the paused 15th and stops there
    // instead of skipping over the pause to the 13th.
    const changes: Array<[Date, Partial<Medication>]> = [
      [at(2026, 6, 14, 7), { active: false }],
      [at(2026, 6, 16, 7), { active: true }],
    ];
    expect(overdueAfter(at(2026, 6, 16, 7, 30), twice, changes)).toEqual([]);
  });

  it('knows what a pause covered and what was missed before it', () => {
    const pause = (from: Date, to: Date): Array<[Date, Partial<Medication>]> =>
      [[from, { active: false }], [to, { active: true }]];
    const given = ['14 08:00', '14 20:00'];
    const fasting = pause(at(2026, 6, 15, 7), at(2026, 6, 15, 21, 30));
    expect(overdueAfter(at(2026, 6, 15, 22), twice, fasting, given)).toEqual([]);
    expect(overdueAfter(at(2026, 6, 16, 7), twice, fasting, given)).toEqual([]);
    // Paused by accident for a minute, with a dose open.
    expect(overdueAfter(at(2026, 6, 15, 11), twice, pause(at(2026, 6, 15, 10), at(2026, 6, 15, 10, 1)), given)).toEqual(['15 08:00']);
    // Paused in the evening and resumed the next morning.
    expect(overdueAfter(at(2026, 6, 16, 7, 5), twice, pause(at(2026, 6, 15, 21, 30), at(2026, 6, 16, 7)), given)).toEqual(['15 08:00', '15 20:00']);
    const monthly = { frequency_type: 'monthly', start_date: '2026-06-01' } as const;
    expect(overdueAfter(at(2026, 6, 12, 13), monthly, pause(at(2026, 6, 10), at(2026, 6, 12)))).toEqual(['01 08:00']);
    // Paused for days: doses from before the pause are not dug up again.
    expect(overdueAfter(at(2026, 6, 20, 7), twice, pause(at(2026, 6, 15, 7), at(2026, 6, 20, 6)))).toEqual([]);
    expect(overdueAfter(at(2026, 6, 15), monthly, [[at(2026, 6, 10), { active: false }]])).toEqual([]);
  });

  it('keeps a missed dose when the schedule changes again that day', () => {
    const changes: Array<[Date, Partial<Medication>]> = [
      [at(2026, 6, 15, 8, 30), { schedule_times: ['10:00', '20:00'] }],
      [at(2026, 6, 15, 12), { end_date: '2026-06-30' }],
    ];
    expect(overdueAfter(at(2026, 6, 15, 12, 5), once, changes, ['14 20:00'])).toEqual(['15 10:00']);
    expect(overdueAfter(at(2026, 6, 16, 7), once, changes, ['15 20:00'])).toEqual(['15 10:00']);
  });

  it('lets the nearest new time stand in for a replaced dose', () => {
    const late = at(2026, 6, 15, 22, 45);
    const three = { schedule_times: ['11:00', '17:00', '22:00'] };
    expect(overdue(at(2026, 6, 16, 7), late, once, three)).toEqual(['15 22:00']);
    expect(overdue(at(2026, 6, 16, 7), late, once, three, ['15 22:00'])).toEqual([]);
    // Given in the morning, so the new morning times are not asked for.
    expect(overdue(at(2026, 6, 16, 7), late, twice, three, ['15 08:00'])).toEqual(['15 22:00']);
  });

  it('starts the course anew from a new start date', () => {
    const now = at(2026, 6, 15, 9);
    const monthly = { frequency_type: 'monthly', start_date: '2026-06-01' } as const;
    expect(overdue(now, now, monthly, { start_date: '2026-06-15' })).toEqual([]);
    expect(overdue(now, now, monthly, { start_date: '2026-06-20' })).toEqual([]);
  });

  it('keeps a same-day stand-in open through its grace period until it is popped', () => {
    const late = at(2026, 6, 15, 22, 45);
    const first = { schedule_times: ['20:00'], start_date: '2026-06-15' };
    const three = { schedule_times: ['11:00', '17:00', '22:00'] };
    // 22:00 is the nearest replacement for the missed 20:00 dose.
    expect(overdue(at(2026, 6, 15, 22, 46), late, first, three)).toEqual([]);
    expect(overdue(at(2026, 6, 15, 22, 59), late, first, three)).toEqual([]);
    expect(overdue(at(2026, 6, 15, 23), late, first, three)).toEqual(['15 22:00']);
    // 17:00 was added after it had already passed, so it is never missed.
    expect(overdue(at(2026, 6, 15, 23), late, first, three, ['15 17:00'])).toEqual(['15 22:00']);
    // Popping the stand-in clears the old dose that day and the next day.
    expect(overdue(at(2026, 6, 15, 23), late, first, three, ['15 22:00'])).toEqual([]);
    expect(overdue(at(2026, 6, 15, 23, 5), late, first, three, ['15 22:00'])).toEqual([]);
    expect(overdue(at(2026, 6, 16, 7), late, first, three, ['15 22:00'])).toEqual([]);
  });

  it('gives each of several replaced doses its own nearest new time', () => {
    const late = at(2026, 6, 15, 22, 45);
    const first = {
      frequency_type: 'twice_daily' as const,
      schedule_times: ['08:00', '20:00'],
      start_date: '2026-06-15',
    };
    const three = { schedule_times: ['11:00', '17:00', '22:00'] };
    // 08:00 maps to 11:00 and 20:00 maps to 22:00; 17:00 is never missed.
    expect(overdue(at(2026, 6, 15, 22, 46), late, first, three)).toEqual(['15 11:00']);
    expect(overdue(at(2026, 6, 15, 23), late, first, three)).toEqual(['15 11:00', '15 22:00']);
    expect(overdue(at(2026, 6, 15, 23), late, first, three, ['15 22:00'])).toEqual(['15 11:00']);
    expect(overdue(at(2026, 6, 16, 7), late, first, three)).toEqual(['15 11:00', '15 22:00']);
    expect(overdue(at(2026, 6, 16, 7), late, first, three, ['15 11:00', '15 22:00'])).toEqual([]);
  });

  it('does not invent a missed dose when a backdated start date overlaps a logged cycle', () => {
    // Entered on 15 Jun as monthly from 1 Jun, the 1 Jun dose logged, then on
    // 20 Jun the start date moved to 5 Jun (still before the entry date).
    const med = makeMed({
      frequency_type: 'monthly',
      schedule_times: ['08:00'],
      start_date: '2026-06-05',
      created_at: at(2026, 6, 15, 9).toISOString(),
      earlier_schedules: [{
        frequency_type: 'monthly',
        schedule_times: ['08:00'],
        start_date: '2026-06-01',
        end_date: null,
        active: true,
        changed_at: at(2026, 6, 20, 12).toISOString(),
      }],
    });
    const now = at(2026, 6, 20, 13);
    const logged = makeLog({
      scheduled_for: '2026-06-01T08:00',
      logged_at: at(2026, 6, 15, 10).toISOString(),
    });

    const covered = run(now, [med], [logged]);
    expect(covered.overdue_medications).toHaveLength(0);
    expect(covered.overdue_count).toBe(0);
    expect(covered.base_mascot_state).toBe('all_clear');

    const missed = run(now, [med]);
    expect(missed.overdue_medications[0].slots[0].scheduled_for).toBe('2026-06-05T08:00');
    expect(missed.base_mascot_state).toBe('overdue');

    // A log more than one cycle away no longer covers the backdated day.
    const outsideCycle = makeLog({
      scheduled_for: '2026-05-01T08:00',
      logged_at: at(2026, 6, 15, 10).toISOString(),
    });
    expect(run(now, [med], [outsideCycle]).overdue_medications[0].slots[0].scheduled_for).toBe('2026-06-05T08:00');
  });

  it('uses the custom interval as the cycle when backdating a rare custom schedule', () => {
    const med = makeMed({
      frequency_type: 'custom_days',
      custom_interval_days: 30,
      schedule_times: ['08:00'],
      start_date: '2026-06-05',
      created_at: at(2026, 6, 15, 9).toISOString(),
      earlier_schedules: [{
        frequency_type: 'custom_days',
        custom_interval_days: 30,
        schedule_times: ['08:00'],
        start_date: '2026-06-01',
        end_date: null,
        active: true,
        changed_at: at(2026, 6, 20, 12).toISOString(),
      }],
    });
    const now = at(2026, 6, 20, 13);
    const logged = makeLog({
      scheduled_for: '2026-06-01T08:00',
      logged_at: at(2026, 6, 15, 10).toISOString(),
    });

    const covered = run(now, [med], [logged]);
    expect(covered.overdue_medications).toHaveLength(0);
    expect(covered.overdue_count).toBe(0);
    expect(covered.base_mascot_state).toBe('all_clear');

    const missed = run(now, [med]);
    expect(missed.overdue_medications[0].slots[0].scheduled_for).toBe('2026-06-05T08:00');
    expect(missed.base_mascot_state).toBe('overdue');
  });

  it('follows the corrected schedule for days before the medication was entered', () => {
    const med = makeMed({
      frequency_type: 'monthly',
      start_date: '2026-06-01',
      created_at: at(2026, 6, 15, 9).toISOString(),
      earlier_schedules: [{
        frequency_type: 'daily', schedule_times: ['08:00'], start_date: '2026-06-15', end_date: null, active: true,
        changed_at: at(2026, 6, 15, 9, 1).toISOString(),
      }],
    });
    expect(run(at(2026, 6, 15), [med]).overdue_medications[0].slots[0].scheduled_for).toBe('2026-06-01T08:00');
  });
});

describe('missed doses from earlier days', () => {
  const noon = at(2026, 6, 15, 7);

  it('daily types: yesterday is overdue, older days do not pile up', () => {
    const med = makeMed({ frequency_type: 'twice_daily', schedule_times: ['08:00', '20:00'] });
    const logged = makeLog({ scheduled_for: '2026-06-14T08:00' });
    const summary = run(noon, [med], [logged]);
    expect(summary.overdue_medications).toHaveLength(1);
    expect(summary.overdue_medications[0].slots.map((s) => s.scheduled_for)).toEqual(['2026-06-14T20:00']);
    expect(summary.overdue_count).toBe(1);
  });

  it('daily types: ignores slots from before the medication was added', () => {
    const med = makeMed({
      frequency_type: 'twice_daily',
      schedule_times: ['08:00', '20:00'],
      start_date: '2026-06-10',
      created_at: at(2026, 6, 14, 12).toISOString(),
    });
    expect(run(noon, [med]).overdue_medications[0].slots.map((s) => s.scheduled_for)).toEqual(['2026-06-14T20:00']);
    const today = makeMed({ start_date: '2026-06-10', created_at: at(2026, 6, 15, 6).toISOString() });
    expect(run(noon, [today]).overdue_count).toBe(0);
  });

  it('custom interval: a dose missed 20 days ago is still overdue', () => {
    const med = makeMed({ frequency_type: 'custom_days', custom_interval_days: 45, start_date: '2026-05-26' });
    const summary = run(at(2026, 6, 15), [med]);
    expect(summary.overdue_medications[0].slots[0].scheduled_for).toBe('2026-05-26T08:00');
    expect(summary.base_mascot_state).toBe('overdue');
  });

  it('custom interval: a dose from before the entry counts only if the next is weeks away', () => {
    const count = (custom_interval_days: number) =>
      run(noon, [makeMed({
        frequency_type: 'custom_days', custom_interval_days, start_date: '2026-06-01',
        created_at: at(2026, 6, 15, 6).toISOString(),
      })]).overdue_count;
    expect([1, 2, 13].map(count)).toEqual([0, 0, 0]);
    expect([15, 45].map(count)).toEqual([1, 1]);
  });

  it('monthly: finds the last scheduled day across a short month', () => {
    const med = makeMed({ frequency_type: 'monthly', start_date: '2025-12-31' });
    expect(run(at(2026, 3, 20), [med]).overdue_medications[0].slots[0].scheduled_for).toBe('2026-02-28T08:00');
    expect(run(at(2026, 3, 31, 6), [med]).overdue_medications[0].slots[0].scheduled_for).toBe('2026-02-28T08:00');
    expect(run(at(2026, 1, 15), [med]).overdue_medications[0].slots[0].scheduled_for).toBe('2025-12-31T08:00');
    const first = makeMed({ frequency_type: 'monthly', start_date: '2026-03-20' });
    expect(run(at(2026, 3, 20, 6), [first]).overdue_medications).toHaveLength(0);
  });

  it('is clear once the last scheduled day is logged', () => {
    const med = makeMed({ frequency_type: 'monthly', start_date: '2026-05-01' });
    const log = makeLog({ scheduled_for: '2026-06-01T08:00', logged_at: at(2026, 6, 1, 9).toISOString() });
    const summary = run(at(2026, 6, 15), [med], [log]);
    expect(summary.base_mascot_state).toBe('all_clear');
    expect(summary.resolved_medications).toHaveLength(0);
  });

  it('keeps the last dose of a finished course for one more day', () => {
    inTimezones(() => {
      const med = makeMed({ schedule_times: ['07:00', '15:00', '23:00'], end_date: '2026-06-15' });
      const logs = ['07:00', '15:00'].map((time) => makeLog({ id: time, scheduled_for: `2026-06-15T${time}` }));
      const nextDay = run(at(2026, 6, 16, 0, 5), [med], logs);
      expect(nextDay.overdue_medications[0].slots.map((s) => s.scheduled_for)).toEqual(['2026-06-15T23:00']);
      expect(nextDay.today_medications).toHaveLength(0);
      expect(run(at(2026, 6, 17, 0, 5), [med], logs).base_mascot_state).toBe('all_clear');
    });
  });

  it('does not hang on a start date it cannot read', () => {
    for (const start_date of ['', 'soon', '20270-01-01']) {
      expect(run(noon, [makeMed({ start_date, frequency_type: 'custom_days' })]).overdue_count).toBe(0);
    }
  });

  it('does not dig up missed doses for a paused medication with an earlier schedule', () => {
    const med = makeMed({
      active: false,
      schedule_times: ['08:00'],
      start_date: '2026-06-01',
      earlier_schedules: [{
        frequency_type: 'daily',
        schedule_times: ['08:00'],
        start_date: '2026-06-01',
        end_date: null,
        active: true,
        changed_at: at(2026, 6, 14, 12).toISOString(),
      }],
    });
    // The 14th's 08:00 dose was missed before the pause at noon, but a paused
    // medication should not look back at all.
    const summary = run(at(2026, 6, 15, 12), [med]);
    expect(summary.overdue_medications).toHaveLength(0);
    expect(summary.overdue_count).toBe(0);
    expect(summary.today_medications).toHaveLength(0);
  });

  it('never nags about paused, long finished or future courses', () => {
    const meds = [
      makeMed({ id: 'a', active: false }),
      makeMed({ id: 'b', end_date: '2026-06-13' }),
      makeMed({ id: 'c', start_date: '2026-06-16' }),
    ];
    const summary = run(at(2026, 6, 15), meds);
    expect(summary.base_mascot_state).toBe('all_clear');
    expect(summary.today_medications).toHaveLength(0);
  });

  it('keeps a missed dose that was logged today visible so it can be undone', () => {
    inTimezones(() => {
      const med = makeMed({ frequency_type: 'monthly', start_date: '2026-05-10' });
      const log = makeLog({
        scheduled_for: '2026-06-10T08:00',
        status: 'late',
        logged_at: at(2026, 6, 15, 0, 5).toISOString(),
      });
      const summary = run(at(2026, 6, 15, 0, 10), [med], [log]);
      expect(summary.overdue_medications).toHaveLength(0);
      expect(summary.resolved_medications[0].slots[0].latest_log?.id).toBe('log-1');
      expect(summary.completed_today_count).toBe(1);
      expect(run(at(2026, 6, 16, 0, 1), [med], [log]).resolved_medications).toHaveLength(0);
    });
  });

  it('rolls over at local midnight in every timezone', () => {
    inTimezones(() => {
      const med = makeMed({ schedule_times: ['23:00'], start_date: '2026-06-15', created_at: at(2026, 6, 15, 9).toISOString() });
      expect(run(at(2026, 6, 15, 23, 30), [med]).base_mascot_state).toBe('due_soon');
      const after = run(at(2026, 6, 16, 0, 1), [med]);
      expect(after.today_ymd).toBe('2026-06-16');
      expect(after.overdue_medications[0].slots[0].scheduled_for).toBe('2026-06-15T23:00');
      expect(after.pending_today_count).toBe(1);
    });
  });

  it('carries a late-night dose across midnight until its 60 minutes are up, in every timezone', () => {
    inTimezones(() => {
      const med = makeMed({
        schedule_times: ['23:30'],
        start_date: '2026-06-14',
        created_at: at(2026, 6, 14, 9).toISOString(),
      });

      const beforeMidnight = run(at(2026, 6, 14, 23, 59), [med]);
      expect(beforeMidnight.base_mascot_state).toBe('due_soon');
      expect(beforeMidnight.overdue_count).toBe(0);
      expect(beforeMidnight.pending_today_count).toBe(1);

      const afterMidnight = run(at(2026, 6, 15, 0, 1), [med]);
      expect(afterMidnight.today_ymd).toBe('2026-06-15');
      expect(afterMidnight.base_mascot_state).toBe('due_soon');
      expect(afterMidnight.overdue_count).toBe(0);
      expect(afterMidnight.overdue_medications).toHaveLength(0);
      const carried = afterMidnight.today_medications[0].slots[0];
      expect(carried.scheduled_for).toBe('2026-06-14T23:30');
      expect(carried.is_past_day).toBe(true);
      expect(carried.is_overdue).toBe(false);
      expect(carried.latest_log).toBeNull();
      expect(afterMidnight.today_medications[0].has_pending_today_slot).toBe(true);
      expect(afterMidnight.pending_today_count).toBe(2);
      expect(afterMidnight.pet_status_map[pet.id]).toBe('due_soon');

      const stillPending = run(at(2026, 6, 15, 0, 29), [med]);
      expect(stillPending.base_mascot_state).toBe('due_soon');
      expect(stillPending.overdue_count).toBe(0);
      expect(stillPending.overdue_medications).toHaveLength(0);
      expect(stillPending.today_medications[0].slots[0].scheduled_for).toBe('2026-06-14T23:30');

      const late = run(at(2026, 6, 15, 0, 30), [med]);
      expect(late.base_mascot_state).toBe('overdue');
      expect(late.overdue_count).toBe(1);
      expect(late.overdue_medications[0].slots.map((slot) => slot.scheduled_for)).toEqual([
        '2026-06-14T23:30',
      ]);
      expect(late.today_medications[0].slots.map((slot) => slot.scheduled_for)).toEqual([
        '2026-06-15T23:30',
      ]);
      expect(late.pet_status_map[pet.id]).toBe('overdue');

      expect(isDoseLate('2026-06-14T23:30', at(2026, 6, 15, 0, 29))).toBe(false);
      expect(isDoseLate('2026-06-14T23:30', at(2026, 6, 15, 0, 30))).toBe(true);
    });
  });

  it('shows a finished course’s late-night dose while it is still in grace', () => {
    inTimezones(() => {
      const med = makeMed({
        schedule_times: ['23:30'],
        start_date: '2026-06-10',
        end_date: '2026-06-14',
        created_at: at(2026, 6, 10, 9).toISOString(),
      });

      const pending = run(at(2026, 6, 15, 0, 1), [med]);
      expect(pending.overdue_count).toBe(0);
      expect(pending.pending_today_count).toBe(1);
      expect(pending.base_mascot_state).toBe('due_soon');
      expect(pending.pet_status_map[pet.id]).toBe('due_soon');
      expect(pending.today_medications).toHaveLength(1);
      expect(pending.today_medications[0].slots.map((slot) => slot.scheduled_for)).toEqual([
        '2026-06-14T23:30',
      ]);
      expect(pending.today_medications[0].slots[0]).toMatchObject({
        is_past_day: true,
        is_overdue: false,
        latest_log: null,
      });

      const logged = makeLog({
        scheduled_for: '2026-06-14T23:30',
        logged_at: at(2026, 6, 15, 0, 5).toISOString(),
      });
      const resolved = run(at(2026, 6, 15, 0, 6), [med], [logged]);
      expect(resolved.today_medications).toHaveLength(0);
      expect(resolved.overdue_medications).toHaveLength(0);
      expect(resolved.resolved_medications[0].slots[0].scheduled_for).toBe('2026-06-14T23:30');
      expect(resolved.base_mascot_state).toBe('all_clear');

      const missed = run(at(2026, 6, 15, 0, 30), [med]);
      expect(missed.today_medications).toHaveLength(0);
      expect(missed.overdue_medications[0].slots[0].scheduled_for).toBe('2026-06-14T23:30');
      expect(run(at(2026, 6, 16, 0, 5), [med]).base_mascot_state).toBe('all_clear');
    });
  });

  it('survives daylight saving days', () => {
    inTimezones(() => {
      for (const [y, m, d] of [[2026, 3, 8], [2026, 11, 1]] as const) {
        const med = makeMed({ schedule_times: ['02:30', '08:00'], start_date: '2026-01-01' });
        const summary = run(at(y, m, d, 6), [med]);
        expect(summary.today_medications[0].slots.map((s) => s.is_overdue)).toEqual([true, false]);
      }
    });
  });
});

describe('summary', () => {
  it('filters by pet but keeps every pet in the status map', () => {
    const other = makePet({ id: 'pet-2', name: 'Bo' });
    const vaccines = [makeVaccine({ pet_id: 'pet-2', next_due_date: '2026-06-01' })];
    const summary = computeTodaySummary([pet, other], [], [], vaccines, at(2026, 6, 15), 'pet-1');
    expect(summary.overdue_count).toBe(0);
    expect(summary.pet_status_map).toEqual({ 'pet-1': 'all_clear', 'pet-2': 'overdue' });
  });

  it('is empty without pets', () => {
    expect(computeTodaySummary([], [], [], [], at(2026, 6, 15)).base_mascot_state).toBe('empty');
  });
});
