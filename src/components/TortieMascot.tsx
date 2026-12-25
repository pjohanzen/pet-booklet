import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { MascotState } from '../types/models';
import './TortieMascot.css';

export type { MascotState };

export interface TortieMascotProps {
  /** Current app status driving the cat's pose & animation */
  state: MascotState;
  /** When true ("Let cat nap" setting), freezes on static transparent PNGs */
  napMode?: boolean;
  /** Base public path where you copied the mascot folder (default: "/mascot") */
  assetBasePath?: string;
  /** Optional click handler (e.g. jump to overdue item or open Add Pet sheet) */
  onClick?: () => void;
  className?: string;
}

// Offsets are measured from each picture's bottom transparent rows so the
// visible ink sits 0-1px over the card's top border. The static PNGs are
// cropped tightly, so their own display height and offset keep the same size
// and perch as the animated GIFs.
const STATE_ASSETS: Record<
  MascotState | 'pet',
  {
    gif: string;
    png: string;
    alt: string;
    heightPx: number;
    offsetY: number;
    staticHeightPx: number;
    staticOffsetY: number;
  }
> = {
  all_clear: {
    gif: 'gifs/tortie-sleeping.gif',
    png: 'png/tortie-sleeping.png',
    alt: 'Tortoiseshell cat curled up asleep',
    heightPx: 72,
    offsetY: 7,
    staticHeightPx: 52,
    staticOffsetY: 3,
  },
  due_soon: {
    gif: 'gifs/tortie-sitting.gif',
    png: 'png/tortie-sitting.png',
    alt: 'Tortoiseshell cat sitting attentively',
    heightPx: 92,
    offsetY: 5,
    staticHeightPx: 83,
    staticOffsetY: 2,
  },
  overdue: {
    gif: 'gifs/tortie-alert.gif',
    png: 'png/tortie-alert.png',
    alt: 'Tortoiseshell cat crouched and alert',
    heightPx: 92,
    offsetY: 6,
    staticHeightPx: 79,
    staticOffsetY: 2,
  },
  celebrate_action: {
    gif: 'gifs/tortie-happy.gif',
    png: 'png/tortie-happy.png',
    alt: 'Tortoiseshell cat giving an affectionate slow blink',
    heightPx: 94,
    offsetY: 5,
    staticHeightPx: 82,
    staticOffsetY: 2,
  },
  empty: {
    gif: 'gifs/tortie-box.gif',
    png: 'png/tortie-box.png',
    alt: 'Tortoiseshell cat peeking out of a cardboard carrier box',
    heightPx: 132,
    offsetY: 0,
    staticHeightPx: 116,
    staticOffsetY: 0,
  },
  pet: {
    gif: 'gifs/tortie-pet.gif',
    png: 'png/tortie-happy.png',
    alt: 'Tortoiseshell cat purring happily',
    heightPx: 94,
    offsetY: 5,
    staticHeightPx: 82,
    staticOffsetY: 2,
  },
};

function resolveAssetBase(assetBasePath: string): string {
  const viteBase = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '');
  const trimmed = assetBasePath.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return `${viteBase}/mascot`.replace(/^\/\//, '/');
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (viteBase && trimmed.startsWith('/') && !trimmed.startsWith(`${viteBase}/`)) {
    return `${viteBase}${trimmed}`;
  }
  return trimmed;
}

export const TortieMascot: React.FC<TortieMascotProps> = ({
  state,
  napMode = false,
  assetBasePath = '/mascot',
  onClick,
  className = '',
}) => {
  const [isPetting, setIsPetting] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  );
  const petTimerRef = useRef<number | null>(null);

  const resolvedBase = useMemo(
    () => resolveAssetBase(assetBasePath),
    [assetBasePath]
  );

  // Respect OS prefers-reduced-motion setting
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  // Preload all state GIFs and PNGs so state transitions have zero blank flash
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const urls = new Set<string>();
    for (const spec of Object.values(STATE_ASSETS)) {
      urls.add(`${resolvedBase}/${spec.gif}`);
      urls.add(`${resolvedBase}/${spec.png}`);
    }
    const preloaded: HTMLImageElement[] = [];
    for (const url of urls) {
      const img = new Image();
      img.src = url;
      preloaded.push(img);
    }
    return () => {
      preloaded.length = 0;
    };
  }, [resolvedBase]);

  // Clear petting timer on unmount
  useEffect(() => {
    return () => {
      if (petTimerRef.current !== null) {
        window.clearTimeout(petTimerRef.current);
        petTimerRef.current = null;
      }
    };
  }, []);

  // Cancel active petting sequence if state changes to overdue/empty/celebrate
  useEffect(() => {
    if (
      state !== 'all_clear' &&
      state !== 'due_soon' &&
      petTimerRef.current !== null
    ) {
      window.clearTimeout(petTimerRef.current);
      petTimerRef.current = null;
      setIsPetting(false);
    }
  }, [state]);

  const activeKey: MascotState | 'pet' = isPetting ? 'pet' : state;
  const spec = STATE_ASSETS[activeKey];
  const useStatic = napMode || prefersReducedMotion;
  const src = `${resolvedBase}/${useStatic ? spec.png : spec.gif}`;
  const heightPx = useStatic ? spec.staticHeightPx : spec.heightPx;
  const offsetY = useStatic ? spec.staticOffsetY : spec.offsetY;

  const handleClick = () => {
    if (state === 'all_clear' || state === 'due_soon') {
      if (petTimerRef.current !== null) {
        window.clearTimeout(petTimerRef.current);
      }
      setIsPetting(true);
      petTimerRef.current = window.setTimeout(() => {
        setIsPetting(false);
        petTimerRef.current = null;
      }, 2000);
    }
    onClick?.();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={spec.alt}
      data-mascot-state={activeKey}
      data-nap-mode={String(useStatic)}
      title={
        state === 'empty'
          ? 'Click to add your first pet'
          : state === 'overdue'
            ? 'Jump to overdue item'
            : 'Tap to pet'
      }
      className={`tortie-mascot-btn${className ? ` ${className}` : ''}`}
      style={{
        marginBottom: offsetY ? `-${offsetY}px` : undefined,
      }}
    >
      <img
        src={src}
        alt={spec.alt}
        draggable={false}
        className="tortie-mascot-img"
        style={
          {
            height: `${heightPx}px`,
            '--mascot-height': `${heightPx}px`,
          } as React.CSSProperties
        }
      />
    </button>
  );
};

export default TortieMascot;
