import { useMemo } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { formatTodayHeader } from '../../lib/dates';
import type { TodaySummary } from '../../types/models';
import { BlisterDoseCard } from './BlisterDoseCard';
import {
  describeLoggedDoses,
  getStatusPill,
  useOverdueJump,
} from './careSummary';
import { StampedStrip, useVaccineStamps, VaccineDueRow } from './VaccineDue';
import './TodayStrip.css';

export interface TodayStripProps {
  summary: TodaySummary;
  /** The pet this single-pet view is showing, when the caller knows it. */
  petId?: string;
  /** Counts up each time the mascot asks to show the overdue items. */
  overdueJump: number;
  onCareLogged: () => void;
  onOpenQuickAdd: (tab: 'med' | 'vaccine' | 'weight') => void;
}

const QUICK_ACTIONS = [
  { tab: 'med', label: 'Schedule Med' },
  { tab: 'vaccine', label: 'Add Vaccine' },
  { tab: 'weight', label: 'Log Weight' },
] as const;

export function TodayStrip({
  summary,
  petId,
  overdueJump,
  onCareLogged,
  onOpenQuickAdd,
}: TodayStripProps) {
  const { recent, isSaving, stamp, undo } = useVaccineStamps(onCareLogged);
  const shownPetIds = useMemo(() => {
    if (petId) return new Set([petId]);
    const ids = new Set<string>();
    for (const item of [
      ...summary.overdue_vaccines,
      ...summary.due_soon_vaccines,
      ...summary.overdue_medications,
      ...summary.today_medications,
      ...summary.resolved_medications,
    ]) {
      ids.add(item.pet.id);
    }
    const allPetIds = Object.keys(summary.pet_status_map);
    if (ids.size === 0 && allPetIds.length === 1) ids.add(allPetIds[0]);
    return ids;
  }, [petId, summary]);
  const shownRecent = useMemo(
    () => recent.filter((entry) => shownPetIds.has(entry.vaccine.pet_id)),
    [recent, shownPetIds]
  );
  const overdueRef = useOverdueJump(overdueJump);
  const statusPill = getStatusPill(summary);

  const overdueSlots = summary.overdue_medications.flatMap((med) => med.slots);
  const overdueItems = summary.overdue_vaccines.length + overdueSlots.length;
  const todayItems = [
    ...summary.today_medications,
    ...summary.resolved_medications,
  ];
  const hasLateDoseToday = summary.overdue_count > overdueItems;
  const isAllClear = statusPill.tone === 'all_clear';
  const highlight = overdueJump > 0 ? ' is-highlighted' : '';

  return (
    <div className="today-strip">
      <div className="today-strip__bar">
        <h2 className="today-strip__date mono">
          {formatTodayHeader(summary.today_ymd)}
        </h2>
        <span
          className={`today-strip__status mono today-strip__status--${statusPill.tone}`}
        >
          {statusPill.label}
        </span>
      </div>

      <StampedStrip
        recent={shownRecent}
        disabled={isSaving}
        onUndo={undo}
      />

      {overdueItems > 0 && (
        <section
          id="overdue-anchor"
          ref={overdueRef}
          tabIndex={-1}
          className={`today-section today-section--overdue${highlight}`}
          aria-labelledby="today-overdue-heading"
        >
          <div className="today-section__header">
            <h2 id="today-overdue-heading" className="today-section__title">
              Overdue Care
            </h2>
            <span className="today-section__count mono">{overdueItems}</span>
          </div>

          <div className="today-section__stack">
            {summary.overdue_vaccines.map((item) => (
              <VaccineDueRow
                key={item.vaccine.id}
                item={item}
                disabled={isSaving}
                onStamp={stamp}
              />
            ))}
            {summary.overdue_medications.map((item) => (
              <BlisterDoseCard
                key={item.medication.id}
                item={item}
                showPetBadge={false}
                onDoseGiven={onCareLogged}
              />
            ))}
          </div>
        </section>
      )}

      {todayItems.length > 0 && (
        <section
          id={hasLateDoseToday && overdueItems === 0 ? 'overdue-anchor' : undefined}
          ref={overdueItems === 0 ? overdueRef : undefined}
          tabIndex={-1}
          className={`today-section${hasLateDoseToday ? highlight : ''}`}
          aria-labelledby="today-meds-heading"
        >
          <div className="today-section__header">
            <h2 id="today-meds-heading" className="today-section__title">
              Today&apos;s Meds &amp; Preventatives
            </h2>
            <span className="today-section__count mono">
              {todayItems.length}
            </span>
          </div>

          <div className="today-section__stack">
            {todayItems.map((item) => (
              <BlisterDoseCard
                key={`${item.medication.id}-${item.slots[0]?.date_ymd}`}
                item={item}
                showPetBadge={false}
                onDoseGiven={onCareLogged}
              />
            ))}
          </div>
        </section>
      )}

      {summary.due_soon_vaccines.length > 0 && (
        <section
          className="today-section today-section--due-soon"
          aria-labelledby="today-vaccines-due-heading"
        >
          <div className="today-section__header">
            <h2 id="today-vaccines-due-heading" className="today-section__title">
              Vaccines Due Soon (Next 14 Days)
            </h2>
            <span className="today-section__count mono">
              {summary.due_soon_vaccines.length}
            </span>
          </div>

          <div className="today-section__stack">
            {summary.due_soon_vaccines.map((item) => (
              <VaccineDueRow
                key={item.vaccine.id}
                item={item}
                disabled={isSaving}
                onStamp={stamp}
              />
            ))}
          </div>
        </section>
      )}

      {isAllClear && (
        <section className="today-all-clear" aria-label="All clear for today">
          <div className="today-all-clear__badge mono">
            <CheckCircle2 size={15} strokeWidth={2.1} aria-hidden="true" />
            <span>ALL CLEAR FOR TODAY</span>
          </div>
          <p className="today-all-clear__copy">
            {summary.completed_today_count > 0
              ? `${describeLoggedDoses(summary.completed_today_count)} No overdue vaccines or pending doses remaining.`
              : 'No overdue vaccines, upcoming boosters, or pending doses scheduled right now.'}
          </p>
          <div className="today-all-clear__actions">
            {QUICK_ACTIONS.map(({ tab, label }) => (
              <button
                key={tab}
                type="button"
                className="btn-paper today-all-clear__btn"
                onClick={() => onOpenQuickAdd(tab)}
              >
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
