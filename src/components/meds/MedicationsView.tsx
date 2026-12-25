import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  Edit3,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { deleteMedication, setMedicationActive } from '../../db/hooks';
import {
  formatIsoDateTime,
  formatShortDate,
  formatStampDate,
  formatTime12h,
  toLocalDateKey,
} from '../../lib/dates';
import { downloadIcsFile, generateMedicationIcs } from '../../lib/ics';
import { FREQUENCY_LABELS } from '../../lib/presets';
import {
  buildTodayItem,
  getCourseStatus,
  getSortedTimes,
  medicationOccursOnDate,
  type CourseStatus,
} from '../../lib/schedule';
import type { DoseLog, Medication, Pet } from '../../types/models';
import { useSaver } from '../layout/Notice';
import { BlisterDoseCard } from '../today/BlisterDoseCard';
import './MedicationsView.css';

export interface MedicationsViewProps {
  medications: Medication[];
  /** Newest first. */
  doseLogs: DoseLog[];
  pets: Pet[];
  now: Date;
  showPetBadges: boolean;
  onAddMedication: () => void;
  onEditMedication: (med: Medication) => void;
  onDoseGiven: () => void;
}

const INITIAL_LEDGER_LIMIT = 40;

const COURSE_ORDER: Record<CourseStatus, number> = {
  active: 0,
  upcoming: 1,
  paused: 2,
  completed: 3,
};

function describeCourse(med: Medication, course: CourseStatus): string {
  if (course !== 'upcoming') return course.toUpperCase();
  const [day, month] = formatStampDate(med.start_date).split(' ');
  return `STARTS ${day} ${month}`;
}

function formatSlot(scheduledFor: string): string {
  const [ymd = '', time = ''] = scheduledFor.split('T');
  return `${formatShortDate(ymd)} · ${formatTime12h(time)}`;
}

export function MedicationsView({
  medications,
  doseLogs,
  pets,
  now,
  showPetBadges,
  onAddMedication,
  onEditMedication,
  onDoseGiven,
}: MedicationsViewProps) {
  const { isSaving, save } = useSaver();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showAllLogs, setShowAllLogs] = useState(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const deleteTriggerRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingDeleteFocusRef = useRef<string | null>(null);

  useEffect(() => {
    if (confirmDeleteId !== null) return;
    const id = pendingDeleteFocusRef.current;
    if (!id) return;
    pendingDeleteFocusRef.current = null;
    deleteTriggerRefs.current.get(id)?.focus();
  }, [confirmDeleteId]);

  const todayYmd = toLocalDateKey(now);
  const petById = useMemo(() => new Map(pets.map((p) => [p.id, p])), [pets]);
  const medById = useMemo(
    () => new Map(medications.map((m) => [m.id, m])),
    [medications]
  );

  const sortedMedications = useMemo(
    () =>
      medications
        .map((med) => ({ med, course: getCourseStatus(med, todayYmd) }))
        .sort(
          (a, b) =>
            COURSE_ORDER[a.course] - COURSE_ORDER[b.course] ||
            Number(medicationOccursOnDate(b.med, todayYmd)) -
              Number(medicationOccursOnDate(a.med, todayYmd)) ||
            a.med.name.localeCompare(b.med.name)
        ),
    [medications, todayYmd]
  );

  const visibleLogs = showAllLogs
    ? doseLogs
    : doseLogs.slice(0, INITIAL_LEDGER_LIMIT);

  const handleExportIcs = (pet: Pet, med: Medication) => {
    const ics = generateMedicationIcs(pet, med);
    if (ics) downloadIcsFile([pet.name, med.name], ics);
  };

  return (
    <div className="meds-view">
      <section className="meds-section">
        <header className="meds-section__header">
          <div className="meds-section__title-group">
            <h2 ref={headingRef} tabIndex={-1} className="meds-section__title">
              Medications &amp; Preventatives
            </h2>
            <span className="meds-section__count mono">
              {medications.length} SCHEDULE{medications.length === 1 ? '' : 'S'}
            </span>
          </div>

          <button
            type="button"
            className="btn-ink meds-section__add-btn"
            onClick={onAddMedication}
          >
            <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
            <span>Add Med</span>
          </button>
        </header>

        {sortedMedications.length === 0 ? (
          <div className="meds-empty sheet-card">
            <p className="meds-empty__title">No medication schedules yet</p>
            <p className="meds-empty__copy">
              Set up daily tablets, liquid drops, or monthly flea &amp; tick
              preventatives with interactive blister-pack tracking.
            </p>
            <button type="button" className="btn-ink" onClick={onAddMedication}>
              <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>Add First Schedule</span>
            </button>
          </div>
        ) : (
          <div className="meds-list">
            {sortedMedications.map(({ med, course }) => {
              const pet = petById.get(med.pet_id);
              const todayItem = pet
                ? buildTodayItem(med, pet, doseLogs, now)
                : null;
              const isInactive = course === 'paused' || course === 'completed';
              // Names the schedule for screen readers.
              const label =
                showPetBadges && pet ? `${med.name} for ${pet.name}` : med.name;
              const freqLabel =
                med.frequency_type === 'custom_days'
                  ? `${FREQUENCY_LABELS.custom_days} (every ${Math.max(1, med.custom_interval_days ?? 1)}d)`
                  : FREQUENCY_LABELS[med.frequency_type];

              return (
                <div
                  key={med.id}
                  className={`med-schedule-wrap${
                    isInactive ? ' is-inactive' : ''
                  }`}
                >
                  {todayItem ? (
                    <BlisterDoseCard
                      item={todayItem}
                      showPetBadge={showPetBadges}
                      onDoseGiven={onDoseGiven}
                    />
                  ) : (
                    <article className="med-schedule-card">
                      <header className="med-schedule-card__header">
                        <div className="med-schedule-card__title-row">
                          <h3 className="med-schedule-card__name">
                            {med.name}
                          </h3>
                          {showPetBadges && pet && (
                            <span className="med-schedule-card__pet-badge">
                              {pet.name}
                            </span>
                          )}
                          <span className="med-schedule-card__tag mono">
                            {med.category === 'preventative'
                              ? 'PREVENTATIVE'
                              : 'MEDICATION'}
                          </span>
                        </div>
                        {med.dosage && (
                          <span className="med-schedule-card__dosage mono">
                            {med.dosage}
                          </span>
                        )}
                      </header>
                      {med.notes && (
                        <p className="med-schedule-card__notes">{med.notes}</p>
                      )}
                    </article>
                  )}

                  <footer className="med-schedule-footer">
                    <div className="med-schedule-footer__meta mono">
                      <span className={`med-course med-course--${course}`}>
                        {describeCourse(med, course)}
                      </span>
                      <span>{freqLabel}</span>
                      <span>
                        TIMES: {getSortedTimes(med).map(formatTime12h).join(', ')}
                      </span>
                      <span>
                        START: {formatShortDate(med.start_date) || med.start_date}
                        {med.end_date
                          ? ` → END: ${formatShortDate(med.end_date)}`
                          : ''}
                      </span>
                    </div>

                    <div className="med-schedule-footer__actions">
                      {course !== 'completed' && (
                        <button
                          type="button"
                          className="btn-paper med-action-btn"
                          aria-disabled={isSaving}
                          aria-label={`${med.active ? 'Pause' : 'Resume'} ${label}`}
                          onClick={() => {
                            if (isSaving) return;
                            void save(() =>
                              setMedicationActive(med.id, !med.active)
                            );
                          }}
                        >
                          {med.active ? (
                            <>
                              <Pause size={13} aria-hidden="true" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play size={13} aria-hidden="true" />
                              <span>Resume</span>
                            </>
                          )}
                        </button>
                      )}

                      {pet && !isInactive && (
                        <button
                          type="button"
                          className="btn-paper med-action-btn mono"
                          onClick={() => handleExportIcs(pet, med)}
                          aria-label={`Add ${label} reminders to calendar`}
                          title="Add recurring reminders to calendar"
                        >
                          <CalendarPlus size={13} aria-hidden="true" />
                          <span>Add to calendar</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn-paper med-action-btn"
                        aria-label={`Edit ${label}`}
                        onClick={() => onEditMedication(med)}
                      >
                        <Edit3 size={13} aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === med.id ? (
                        <div className="med-delete-confirm">
                          <span className="med-delete-confirm__text">
                            Dose history is deleted too.
                          </span>
                          <button
                            type="button"
                            className="med-delete-confirm__yes mono"
                            disabled={isSaving}
                            aria-label={`Confirm delete of ${label} and its dose history`}
                            onClick={() => {
                              void save(async () => {
                                await deleteMedication(med.id);
                                setConfirmDeleteId(null);
                                headingRef.current?.focus();
                              });
                            }}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="med-delete-confirm__no mono"
                            aria-label={`Cancel delete of ${label}`}
                            autoFocus
                            onClick={() => {
                              pendingDeleteFocusRef.current = med.id;
                              setConfirmDeleteId(null);
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          ref={(node) => {
                            if (node) deleteTriggerRefs.current.set(med.id, node);
                            else deleteTriggerRefs.current.delete(med.id);
                          }}
                          type="button"
                          className="btn-paper med-action-btn med-action-btn--danger"
                          aria-label={`Delete ${label}`}
                          onClick={() => setConfirmDeleteId(med.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </footer>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {(medications.length > 0 || doseLogs.length > 0) && (
        <section className="meds-section">
          <header className="meds-section__header">
            <div className="meds-section__title-group">
              <h3 className="meds-ledger__title">Dose History</h3>
              <span className="meds-section__count mono">
                {doseLogs.length} ENTR{doseLogs.length === 1 ? 'Y' : 'IES'}
              </span>
            </div>
          </header>

          {doseLogs.length === 0 ? (
            <p className="meds-ledger__empty">
              No doses logged yet. Doses you mark here or on Today show up in
              this list.
            </p>
          ) : (
            <>
              <div
                className="meds-ledger-table-wrap"
                role="region"
                aria-label="Dose history"
                tabIndex={0}
              >
                <table className="meds-ledger-table">
                  <thead>
                    <tr className="mono">
                      <th>Logged At</th>
                      <th>Pet</th>
                      <th>Medication</th>
                      <th>Scheduled Slot</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLogs.map((log) => (
                      <tr key={log.id}>
                        <td
                          className="mono meds-ledger-table__time"
                          data-label="Logged at"
                        >
                          {formatIsoDateTime(log.logged_at)}
                        </td>
                        <td
                          className="meds-ledger-table__pet"
                          data-label="Pet"
                        >
                          {petById.get(log.pet_id)?.name ?? 'Unknown pet'}
                        </td>
                        <td
                          className="meds-ledger-table__med"
                          data-label="Medication"
                        >
                          {medById.get(log.medication_id)?.name ??
                            'Removed medication'}
                        </td>
                        <td
                          className="mono meds-ledger-table__time"
                          data-label="Scheduled slot"
                        >
                          {formatSlot(log.scheduled_for)}
                        </td>
                        <td data-label="Status">
                          <span
                            className={`dose-stamp dose-stamp--${log.status} mono`}
                          >
                            {log.status.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {doseLogs.length > INITIAL_LEDGER_LIMIT && (
                <div className="meds-ledger__more">
                  <button
                    type="button"
                    className="btn-paper med-action-btn"
                    onClick={() => setShowAllLogs((prev) => !prev)}
                  >
                    {showAllLogs
                      ? `Show recent ${INITIAL_LEDGER_LIMIT}`
                      : `Show all (${doseLogs.length})`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
