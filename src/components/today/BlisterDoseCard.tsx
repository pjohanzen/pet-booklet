import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, RotateCcw, X } from 'lucide-react';
import { logDose, undoDoseLog } from '../../db/hooks';
import {
  formatIsoTime,
  formatShortDate,
  formatTime12h,
  toLocalDateKey,
} from '../../lib/dates';
import { isDoseLate } from '../../lib/schedule';
import type {
  DoseLog,
  DoseStatus,
  TodayDoseSlot,
  TodayMedicationItem,
} from '../../types/models';
import { useSaver } from '../layout/Notice';
import './BlisterDoseCard.css';

export interface BlisterDoseCardProps {
  item: TodayMedicationItem;
  showPetBadge: boolean;
  onDoseGiven: () => void;
}

function PillContourIcon() {
  return (
    <svg
      className="blister-cell__pill-svg"
      width="22"
      height="14"
      viewBox="0 0 22 14"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="20"
        height="12"
        rx="6"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <line
        x1="11"
        y1="1.5"
        x2="11"
        y2="12.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="2 1.5"
      />
    </svg>
  );
}

function FoilTearOverlay() {
  return (
    <svg
      className="blister-cell__foil-tear"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 9 L14 16 L10 22 L19 29"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27 6 L34 14 M24 31 L35 23"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
    </svg>
  );
}

function wasLoggedToday(log: DoseLog): boolean {
  return toLocalDateKey(new Date(log.logged_at)) === toLocalDateKey();
}

export function BlisterDoseCard({
  item,
  showPetBadge,
  onDoseGiven,
}: BlisterDoseCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { isSaving, save } = useSaver();
  const cardRef = useRef<HTMLElement | null>(null);
  const pressedSlotRef = useRef<string | null>(null);

  // The pressed button is replaced by another one. Keep the keyboard there.
  useEffect(() => {
    const slot = pressedSlotRef.current;
    if (isSaving || !slot) return;
    pressedSlotRef.current = null;
    if (document.activeElement !== document.body) return;
    cardRef.current
      ?.querySelector<HTMLButtonElement>(`[data-slot="${slot}"] button`)
      ?.focus({ preventScroll: true });
  }, [isSaving, item]);

  const handleLog = (slot: TodayDoseSlot, status: DoseStatus) => {
    pressedSlotRef.current = slot.scheduled_for;
    void save(async () => {
      await logDose({
        medication_id: item.medication.id,
        pet_id: item.pet.id,
        scheduled_for: slot.scheduled_for,
        status,
      });
      if (status !== 'skipped') onDoseGiven();
    });
  };

  const handleUndo = (slot: TodayDoseSlot, log: DoseLog) => {
    pressedSlotRef.current = slot.scheduled_for;
    void save(() => undoDoseLog(log.id));
  };

  return (
    <article ref={cardRef} className="blister-card">
      <header className="blister-card__header">
        <div className="blister-card__title-row">
          <h3 className="blister-card__name">{item.medication.name}</h3>
          {showPetBadge && (
            <span className="blister-card__pet-badge">{item.pet.name}</span>
          )}
          <span className="blister-card__category mono">
            {item.medication.category === 'preventative'
              ? 'PREVENTATIVE'
              : 'MEDICATION'}
          </span>
        </div>

        {item.medication.dosage && (
          <span className="blister-card__dosage mono">
            {item.medication.dosage}
          </span>
        )}
      </header>

      {item.medication.notes && (
        <p className="blister-card__notes">{item.medication.notes}</p>
      )}

      <div className="blister-tray" role="group" aria-label={`${item.medication.name} dose slots`}>
        {item.slots.map((slot) => {
          const log = slot.latest_log;
          const time = formatTime12h(slot.time_hhmm);
          const slotLabel = slot.is_past_day
            ? `${formatShortDate(slot.date_ymd)} · ${time}`
            : time;
          const undoButton = log && wasLoggedToday(log) && (
            <button
              type="button"
              className="undo-pill mono"
              disabled={isSaving}
              aria-label={`Undo ${item.medication.name} (${slotLabel})`}
              onClick={() => handleUndo(slot, log)}
            >
              <RotateCcw size={11} strokeWidth={2} aria-hidden="true" />
              <span>Undo</span>
            </button>
          );

          return (
            <div
              key={slot.scheduled_for}
              className="blister-slot-wrap"
              data-slot={slot.scheduled_for}
            >
              {log === null ? (
                <div className="blister-unpopped-group">
                  <motion.button
                    type="button"
                    className={`blister-cell blister-cell--unpopped${
                      slot.is_overdue ? ' is-overdue' : ''
                    }`}
                    disabled={isSaving}
                    onClick={() =>
                      handleLog(slot, slot.is_overdue ? 'late' : 'given')
                    }
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                    aria-label={`Mark ${item.medication.name} (${slotLabel}) as ${
                      slot.is_overdue ? 'given late' : 'given'
                    }`}
                  >
                    <span className="blister-cell__dome-top">
                      <PillContourIcon />
                      <span className="blister-cell__time mono">
                        {slot.is_past_day && (
                          <span>{formatShortDate(slot.date_ymd)} ·</span>
                        )}{' '}
                        <span>{time}</span>
                      </span>
                    </span>
                    <span className="blister-cell__action-hint mono">
                      {slot.is_overdue ? 'POP LATE' : 'POP DOSE'}
                    </span>
                  </motion.button>

                  <button
                    type="button"
                    className="blister-skip-btn mono"
                    disabled={isSaving}
                    onClick={() => handleLog(slot, 'skipped')}
                    aria-label={`Skip ${item.medication.name} (${slotLabel})`}
                  >
                    <X size={12} strokeWidth={2} aria-hidden="true" />
                    <span>Skip</span>
                  </button>
                </div>
              ) : log.status === 'skipped' ? (
                <div className="blister-cell blister-cell--skipped">
                  <div className="blister-cell__popped-info">
                    <span className="blister-cell__status mono">
                      SKIPPED · {formatIsoTime(log.logged_at)}
                    </span>
                    <span className="blister-cell__subslot mono">
                      {slotLabel}
                    </span>
                  </div>
                  <div className="blister-cell__skipped-actions">
                    <button
                      type="button"
                      className="undo-pill mono"
                      disabled={isSaving}
                      aria-label={`Log given for ${item.medication.name} (${slotLabel})`}
                      onClick={() =>
                        handleLog(
                          slot,
                          // The moment of the press decides, as for any log.
                          isDoseLate(slot.scheduled_for, new Date()) ? 'late' : 'given'
                        )
                      }
                    >
                      Log given
                    </button>
                    {undoButton}
                  </div>
                </div>
              ) : (
                <motion.div
                  className={`blister-cell blister-cell--popped blister-cell--${log.status}`}
                  initial={prefersReducedMotion ? false : { scale: 0.94 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                >
                  <FoilTearOverlay />
                  <div className="blister-cell__popped-info">
                    <span className="blister-cell__status mono">
                      <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                      <span>
                        {log.status === 'late' ? 'LATE' : 'GIVEN'} ·{' '}
                        {formatIsoTime(log.logged_at)}
                      </span>
                    </span>
                    <span className="blister-cell__subslot mono">
                      {slotLabel}
                    </span>
                  </div>
                  {undoButton}
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}
