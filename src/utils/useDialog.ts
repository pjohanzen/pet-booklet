import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

function getFocusable(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.getClientRects().length > 0
  );
}

/** Buttons in the live notice banner, which sits at the end of the document. */
function getNoticeButtons(): HTMLElement[] {
  return [
    ...document.querySelectorAll<HTMLElement>('.notice-region button'),
  ].filter((element) => element.getClientRects().length > 0);
}

// Shared, because one drawer can open another: the second is already there while
// the first is still sliding away.
let openDialogs = 0;
let returnFocusTo: Element | null = null;

/**
 * Behaviour every drawer shares: focus moves in and stays in, Escape closes,
 * the page behind does not scroll, and focus returns to where it was.
 * Call it from a component that is mounted only while the drawer is open.
 */
export function useDialog(onClose: () => void): RefObject<HTMLElement> {
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    openDialogs += 1;
    if (openDialogs === 1) {
      returnFocusTo = document.activeElement;
      document.documentElement.style.overflow = 'hidden';
    }

    if (!dialog.contains(document.activeElement)) {
      const preferred = dialog.querySelector<HTMLElement>('[data-autofocus]');
      (preferred ?? dialog).focus({ preventScroll: true });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const active = document.activeElement;
      const dialogFocusable = getFocusable(dialog);
      const noticeFocusable = getNoticeButtons();

      if (noticeFocusable.length === 0) {
        const first = dialogFocusable[0];
        const last = dialogFocusable[dialogFocusable.length - 1];
        const isOutside = !dialog.contains(active) || active === dialog;
        if (
          event.shiftKey
            ? isOutside || active === first
            : isOutside || active === last
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
        return;
      }

      // A visible notice lives outside the drawer's DOM, so the Dismiss button
      // is woven into the same Tab cycle by hand.
      const focusable = [...dialogFocusable, ...noticeFocusable];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const index =
        active instanceof HTMLElement ? focusable.indexOf(active) : -1;
      if (index === -1) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
        return;
      }

      const nextIndex = event.shiftKey ? index - 1 : index + 1;
      const next =
        nextIndex < 0
          ? last
          : nextIndex >= focusable.length
            ? first
            : focusable[nextIndex];
      if (!next) return;
      const crossesBoundary =
        nextIndex < 0 ||
        nextIndex >= focusable.length ||
        dialog.contains(active) !== dialog.contains(next);
      if (crossesBoundary) {
        event.preventDefault();
        next.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openDialogs -= 1;
      if (openDialogs > 0) return;
      document.documentElement.style.overflow = '';
      if (returnFocusTo instanceof HTMLElement && returnFocusTo.isConnected) {
        returnFocusTo.focus({ preventScroll: true });
      }
    };
  }, []);

  return dialogRef;
}
