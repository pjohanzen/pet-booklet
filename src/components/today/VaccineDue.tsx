import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarPlus, RotateCcw, Stamp } from 'lucide-react';
import { db } from '../../db/database';
import {
  stampMatchesRecord,
  stampVaccineGiven,
  undoVaccineStamp,
  type VaccineStampResult,
} from '../../db/hooks';
import { formatShortDate, formatStampDate } from '../../lib/dates';
import { downloadIcsFile, generateVaccineIcs } from '../../lib/ics';
import type { TodayVaccineItem, Vaccine } from '../../types/models';
import { useSaver } from '../layout/Notice';
import './VaccineDue.css';

type PendingStampFocus =
  | { kind: 'undo'; vaccineId: string; anchor: HTMLElement | null }
  | { kind: 'heading'; anchor: HTMLElement | null };

const FOCUS_SCOPE_SELECTOR = '.pet-section, .today-strip, .vaccine-booklet';

function undoButtonFor(vaccineId: string): HTMLElement | null {
  return (
    Array.from(
      document.querySelectorAll<HTMLElement>('[data-undo-vaccine-id]')
    ).find((element) => element.dataset.undoVaccineId === vaccineId) ?? null
  );
}

/** Focuses the nearest heading so keyboard users are not dropped on <body>. */
function focusRegionHeading(anchor: HTMLElement | null) {
  const scope =
    anchor ?? document.querySelector<HTMLElement>(FOCUS_SCOPE_SELECTOR);
  if (!scope) return;
  const heading = scope.matches('h1, h2, h3, h4')
    ? scope
    : scope.querySelector<HTMLElement>('h1, h2, h3, h4');
  const fallback = scope.matches('[tabindex="-1"]')
    ? scope
    : scope.querySelector<HTMLElement>('[tabindex="-1"]');
  const target = heading ?? fallback;
  if (!target) return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus();
}

// Kept outside the section components, so an Undo stays offered after the
// owner looks at another section and comes back.
let recentStamps: VaccineStampResult[] = [];
const stampListeners = new Set<() => void>();

function subscribeToStamps(listener: () => void) {
  stampListeners.add(listener);
  return () => {
    stampListeners.delete(listener);
  };
}

function readRecentStamps() {
  return recentStamps;
}

function updateRecentStamps(
  update: (previous: VaccineStampResult[]) => VaccineStampResult[]
) {
  recentStamps = update(recentStamps);
  stampListeners.forEach((listener) => listener());
}

function dropRecentStamps(gone: Set<VaccineStampResult>) {
  if (!recentStamps.some((entry) => gone.has(entry))) return;
  recentStamps = recentStamps.filter((entry) => !gone.has(entry));
  stampListeners.forEach((listener) => listener());
}

/** Stamps doses and remembers the latest ones, so a wrong press can be undone. */
export function useVaccineStamps(onStamped: () => void) {
  const { isSaving, save } = useSaver();
  const recent = useSyncExternalStore(subscribeToStamps, readRecentStamps);
  const vaccines = useLiveQuery(() => db.vaccines.toArray());
  const [focusTick, setFocusTick] = useState(0);
  const pendingFocusRef = useRef<PendingStampFocus | null>(null);

  const findRecord = (entry: VaccineStampResult) =>
    vaccines?.find((vaccine) => vaccine.id === entry.vaccine.id);

  // An Undo is only valid while the record still holds exactly what its stamp wrote.
  const visibleRecent = useMemo(
    () =>
      vaccines
        ? recent.filter((entry) => stampMatchesRecord(entry, findRecord(entry)))
        : [],
    [recent, vaccines]
  );

  // The live query can trail a stamp it has not seen yet, so confirm a missing
  // record in the database itself before taking an Undo away for good.
  useEffect(() => {
    if (!vaccines || recent.length === 0) return;
    const unmatched = recent.filter(
      (entry) =>
        !stampMatchesRecord(
          entry,
          vaccines.find((vaccine) => vaccine.id === entry.vaccine.id)
        )
    );
    if (unmatched.length === 0) return;
    let cancelled = false;
    void Promise.all(
      unmatched.map(async (entry) => {
        try {
          return [entry, await db.vaccines.get(entry.vaccine.id)] as const;
        } catch {
          return [entry, undefined] as const;
        }
      })
    ).then((checked) => {
      if (cancelled) return;
      const gone = new Set(
        checked
          .filter(([entry, record]) => !stampMatchesRecord(entry, record))
          .map(([entry]) => entry)
      );
      dropRecentStamps(gone);
    });
    return () => {
      cancelled = true;
    };
  }, [recent, vaccines]);

  useEffect(() => {
    if (focusTick === 0) return;
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;
    if (pending.kind === 'undo') {
      const button = undoButtonFor(pending.vaccineId);
      if (button) {
        button.focus();
        return;
      }
    }
    focusRegionHeading(pending.anchor);
  }, [focusTick]);

  const activeScope = (): HTMLElement | null => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return null;
    return active.closest<HTMLElement>(FOCUS_SCOPE_SELECTOR);
  };

  const stamp = (vaccine: Vaccine) => {
    const stampButton = Array.from(
      document.querySelectorAll<HTMLElement>('[data-vaccine-stamp-id]')
    ).find((element) => element.dataset.vaccineStampId === vaccine.id);
    const anchor =
      activeScope() ??
      stampButton?.closest<HTMLElement>(FOCUS_SCOPE_SELECTOR) ??
      null;
    return save(async () => {
      const result = await stampVaccineGiven(vaccine.id);
      if (!result) return;
      pendingFocusRef.current = {
        kind: 'undo',
        vaccineId: vaccine.id,
        anchor,
      };
      updateRecentStamps((prev) => [result, ...prev].slice(0, 3));
      setFocusTick((n) => n + 1);
      onStamped();
    });
  };

  const undo = (entry: VaccineStampResult) => {
    const anchor =
      activeScope() ??
      undoButtonFor(entry.vaccine.id)?.closest<HTMLElement>(
        FOCUS_SCOPE_SELECTOR
      ) ??
      null;
    return save(async () => {
      await undoVaccineStamp(entry);
      pendingFocusRef.current = { kind: 'heading', anchor };
      updateRecentStamps((prev) => prev.filter((other) => other !== entry));
      setFocusTick((n) => n + 1);
    });
  };

  return { recent: visibleRecent, isSaving, stamp, undo };
}

export function StampedStrip({
  recent,
  disabled,
  onUndo,
}: {
  recent: VaccineStampResult[];
  disabled: boolean;
  onUndo: (entry: VaccineStampResult) => void;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <div className="stamped-region" role="status">
      {recent.length > 0 && (
        <div className="stamped-strip">
          {recent.map((entry) => (
            <div key={entry.vaccine.id} className="stamped-strip__item">
              <motion.span
                className="stamped-strip__seal mono"
                initial={
                  prefersReducedMotion
                    ? false
                    : { scale: 1.5, rotate: -3, opacity: 0.4 }
                }
                animate={{ scale: 1, rotate: -3, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
              >
                GIVEN · {formatStampDate(entry.vaccine.date_given ?? '')}
              </motion.span>
              <span className="stamped-strip__label">
                {entry.vaccine.name}
              </span>
              <button
                type="button"
                className="undo-pill mono"
                data-undo-vaccine-id={entry.vaccine.id}
                disabled={disabled}
                aria-label={`Undo stamp for ${entry.vaccine.name}`}
                onClick={() => onUndo(entry)}
              >
                <RotateCcw size={11} strokeWidth={2} aria-hidden="true" />
                <span>Undo</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function describeDueDate(item: TodayVaccineItem): string {
  const days = item.days_until_due ?? 0;
  if (days < 0) return `OVERDUE BY ${-days}D`;
  return days === 0 ? 'DUE TODAY' : `DUE IN ${days}D`;
}

export function VaccineDueRow({
  item,
  disabled,
  onStamp,
}: {
  item: TodayVaccineItem;
  disabled: boolean;
  onStamp: (vaccine: Vaccine) => void;
}) {
  const { vaccine, pet } = item;
  const meta = [
    vaccine.next_due_date ? `Due ${formatShortDate(vaccine.next_due_date)}` : '',
    vaccine.clinic,
    vaccine.date_given ? `Last given ${formatShortDate(vaccine.date_given)}` : '',
  ].filter(Boolean);

  const handleExport = () => {
    const ics = generateVaccineIcs(pet, vaccine);
    if (ics) downloadIcsFile([pet.name, vaccine.name], ics);
  };

  return (
    <article className="vaccine-due">
      <div className="vaccine-due__main">
        <div className="vaccine-due__top">
          <h3 className="vaccine-due__name">{vaccine.name}</h3>
          <span
            className={`vaccine-due__tag mono ${
              item.status === 'overdue' ? 'is-overdue' : 'is-due-soon'
            }`}
          >
            {describeDueDate(item)}
          </span>
        </div>
        <p className="vaccine-due__meta mono">{meta.join(' · ')}</p>
      </div>

      <div className="vaccine-due__actions">
        <button
          type="button"
          className="btn-ink vaccine-due__stamp-btn"
          data-vaccine-stamp-id={vaccine.id}
          disabled={disabled}
          aria-label={`Stamp ${vaccine.name} as given`}
          onClick={() => onStamp(vaccine)}
        >
          <Stamp size={14} strokeWidth={1.9} aria-hidden="true" />
          <span>Stamp Given</span>
        </button>

        <button
          type="button"
          className="btn-paper vaccine-due__ics-btn"
          onClick={handleExport}
          aria-label={`Add ${vaccine.name} reminder to calendar`}
          title="Add to calendar"
        >
          <CalendarPlus size={14} strokeWidth={1.85} aria-hidden="true" />
          <span>Add to calendar</span>
        </button>
      </div>
    </article>
  );
}
