import { motion } from 'framer-motion';
import type { MascotState } from '../types/models';

export interface PaperDollAccentsProps {
  activeKey: MascotState | 'pet';
  /** "Let cat nap" or prefers-reduced-motion: no looping accents at all. */
  isStatic: boolean;
}

const INK = '#1A1918';
const AMBER = '#D58830';
const VERMILION = '#C94A38';

const SPARKLE_PATH = 'M6 0 L7.3 4.7 L12 6 L7.3 7.3 L6 12 L4.7 7.3 L0 6 L4.7 4.7 Z';

const SPARKLES = [
  { id: 'left', color: AMBER, delay: 0 },
  { id: 'right', color: AMBER, delay: 0.35 },
  { id: 'ink', color: INK, delay: 0.7 },
] as const;

const ALERT_TIMES = [0, 0.14, 0.28, 0.42, 0.56, 0.66, 1];

function AlertMark() {
  return (
    <>
      <path
        d="M4 2.6 V11"
        stroke={VERMILION}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="4" cy="17" r="2.2" fill={VERMILION} />
    </>
  );
}

/**
 * Flat vector accents drawn beside the paper-doll rig. Every accent has an
 * explicit size and position in CustomPetMascot.css: an unsized SVG would
 * otherwise stretch to the full width of the stage.
 */
export function PaperDollAccents({ activeKey, isStatic }: PaperDollAccentsProps) {
  if (isStatic) {
    // The mark carries meaning, so it stays; decorative accents do not.
    return activeKey === 'overdue' ? (
      <svg
        viewBox="0 0 8 20"
        className="paper-doll-accent paper-doll-accent--alert"
        aria-hidden="true"
      >
        <AlertMark />
      </svg>
    ) : null;
  }

  if (activeKey === 'all_clear') {
    return (
      <>
        {[
          { id: 'ink', color: INK, delay: 0 },
          { id: 'amber', color: AMBER, delay: 1.3 },
        ].map((z) => (
          <motion.svg
            key={z.id}
            viewBox="0 0 12 12"
            className="paper-doll-accent paper-doll-accent--z"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{
              x: [0, 4, 3, 8],
              y: [0, -6, -12, -18],
              scale: [0.85, 0.98, 1.08, 1.18],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration: 2.6,
              delay: z.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <path
              d="M2.5 2.5 H9.5 L2.5 9.5 H9.5"
              fill="none"
              stroke={z.color}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.svg>
        ))}
      </>
    );
  }

  if (activeKey === 'overdue') {
    return (
      <>
        <motion.svg
          viewBox="0 0 8 20"
          className="paper-doll-accent paper-doll-accent--alert"
          aria-hidden="true"
          animate={{
            y: [0, 0, -4, 0, -4, 0, 0],
            scale: [1, 1, 1.12, 1, 1.12, 1, 1],
          }}
          transition={{
            duration: 1.6,
            times: ALERT_TIMES,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          <AlertMark />
        </motion.svg>
        <motion.svg
          viewBox="0 0 12 10"
          className="paper-doll-accent paper-doll-accent--ticks"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0, 1, 0, 0, 0] }}
          transition={{
            duration: 1.6,
            times: ALERT_TIMES,
            repeat: Infinity,
            ease: 'linear',
          }}
        >
          <path
            d="M1.5 6 L5 1.5 M6.5 8.5 L10.5 4.5"
            stroke={VERMILION}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </motion.svg>
      </>
    );
  }

  if (activeKey === 'celebrate_action') {
    return (
      <>
        {SPARKLES.map((sparkle) => (
          <motion.svg
            key={sparkle.id}
            viewBox="0 0 12 12"
            className={`paper-doll-accent paper-doll-accent--sparkle-${sparkle.id}`}
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{
              y: [2, -2, -5],
              scale: [0.5, 1.12, 0.6],
              opacity: [0, 1, 0],
            }}
            transition={{
              duration: 1.1,
              delay: sparkle.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <path d={SPARKLE_PATH} fill={sparkle.color} />
          </motion.svg>
        ))}
      </>
    );
  }

  if (activeKey === 'pet') {
    return (
      <>
        <motion.svg
          viewBox="0 0 14 13"
          className="paper-doll-accent paper-doll-accent--heart"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{
            x: [0, 2.5, -1.5, 1.5, 0],
            y: [0, -4, -8, -12, -15],
            scale: [0.8, 1.08, 1.05, 1, 0.88],
            opacity: [0, 1, 1, 0.8, 0],
          }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
        >
          <path
            d="M7 12 C2.6 8.8 0.9 6.7 0.9 4.3 C0.9 2.3 2.4 0.9 4.1 0.9 C5.3 0.9 6.4 1.6 7 2.7 C7.6 1.6 8.7 0.9 9.9 0.9 C11.6 0.9 13.1 2.3 13.1 4.3 C13.1 6.7 11.4 8.8 7 12 Z"
            fill={VERMILION}
          />
        </motion.svg>
        <motion.svg
          viewBox="0 0 10 14"
          className="paper-doll-accent paper-doll-accent--purr"
          aria-hidden="true"
          animate={{ scale: [0.94, 1.08, 0.94], opacity: [0.55, 1, 0.55] }}
          transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M8.6 3 Q5.4 7 8.6 11"
            fill="none"
            stroke={AMBER}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M4.6 1.4 Q-0.6 7 4.6 12.6"
            fill="none"
            stroke={INK}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </motion.svg>
      </>
    );
  }

  return null;
}
