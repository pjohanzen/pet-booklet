import { useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * Handlers for a drawer's backdrop: a click closes only when the press began on
 * the backdrop too. Selecting text in a field and releasing over the backdrop
 * sends the click to the backdrop, and must not discard the form.
 */
export function useBackdropClose(onClose: () => void) {
  const pressedOnBackdrop = useRef(false);
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      pressedOnBackdrop.current = event.target === event.currentTarget;
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (pressedOnBackdrop.current && event.target === event.currentTarget) {
        onClose();
      }
      pressedOnBackdrop.current = false;
    },
  };
}
