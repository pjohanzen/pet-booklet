import { useEffect, useRef, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { TodaySummary } from '../../types/models';

export function getStatusPill(summary: TodaySummary): {
  label: string;
  tone: 'overdue' | 'due_soon' | 'all_clear';
} {
  if (summary.overdue_count > 0) {
    return { label: `${summary.overdue_count} OVERDUE`, tone: 'overdue' };
  }
  if (summary.pending_today_count > 0) {
    return {
      label: `${summary.pending_today_count} DUE TODAY`,
      tone: 'due_soon',
    };
  }
  if (summary.due_soon_vaccines.length > 0) {
    return {
      label: `${summary.due_soon_vaccines.length} DUE SOON`,
      tone: 'due_soon',
    };
  }
  return { label: 'ALL CLEAR', tone: 'all_clear' };
}

export function describeLoggedDoses(count: number): string {
  return `${count} dose${count === 1 ? '' : 's'} logged today.`;
}

/** Scrolls to the element and focuses it each time the mascot asks for it. */
export function useOverdueJump(
  overdueJump: number
): RefObject<HTMLElement> {
  const ref = useRef<HTMLElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (overdueJump === 0 || !ref.current) return;
    ref.current.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
    ref.current.focus({ preventScroll: true });
  }, [overdueJump, prefersReducedMotion]);

  return ref;
}
