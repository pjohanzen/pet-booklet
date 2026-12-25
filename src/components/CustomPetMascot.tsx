import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { MascotState, PetMascotAppearance } from '../types/models';
import {
  useCustomMascotManifest,
  FALLBACK_CUSTOM_MANIFEST,
  type CustomPoseName,
} from '../utils/customMascotManifest';
import { normalizeMascotAppearance } from '../utils/samplePetPhotoColors';
import {
  getLayerSource,
  getLayerUrls,
  usePaperDollLook,
} from '../utils/usePaperDollLook';
import { PaperDollAccents } from './PaperDollAccents';
import { TortieMascot } from './TortieMascot';
import './CustomPetMascot.css';

export interface CustomPetMascotProps {
  appearance: PetMascotAppearance;
  state: MascotState;
  napMode?: boolean;
  onClick?: () => void;
  className?: string;
}

type CelebrateBeat = 'dip' | 'hop' | 'sway';

/** Measured perch lift in px, so the mascot sits on the perch line rather than the manifest's default. */
const PERCH_OFFSET_Y_PX = 2;

const STATE_TO_POSE: Record<MascotState | 'pet', CustomPoseName> = {
  all_clear: 'sleeping',
  due_soon: 'sitting',
  overdue: 'alert',
  celebrate_action: 'happy',
  empty: 'sitting',
  pet: 'happy',
};

const STATE_LABELS: Record<MascotState | 'pet', string> = {
  all_clear: 'Custom pet companion curled up asleep',
  due_soon: 'Custom pet companion sitting attentively',
  overdue: 'Custom pet companion crouched and alert for overdue item',
  celebrate_action: 'Custom pet companion celebrating with sparkles',
  empty: 'Custom pet companion',
  pet: 'Custom pet companion purring happily',
};

export const CustomPetMascot: React.FC<CustomPetMascotProps> = ({
  appearance,
  state,
  napMode = false,
  onClick,
  className = '',
}) => {
  const normalized = useMemo(
    () => normalizeMascotAppearance(appearance, appearance.species),
    [appearance]
  );

  const { manifest, loaded: manifestLoaded } = useCustomMascotManifest();
  const archetypeSpec = manifest.archetypes[normalized.archetype];

  const [isPetting, setIsPetting] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [celebrateBeat, setCelebrateBeat] = useState<CelebrateBeat>('sway');
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  );

  const petTimerRef = useRef<number | null>(null);
  const blinkTimerRef = useRef<number | null>(null);
  const blinkCloseTimerRef = useRef<number | null>(null);
  const doubleBlinkTimerRef = useRef<number | null>(null);
  const doubleBlinkCloseTimerRef = useRef<number | null>(null);
  const celebrateDipTimerRef = useRef<number | null>(null);
  const celebrateHopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    return () => {
      for (const ref of [
        petTimerRef,
        blinkTimerRef,
        blinkCloseTimerRef,
        doubleBlinkTimerRef,
        doubleBlinkCloseTimerRef,
        celebrateDipTimerRef,
        celebrateHopTimerRef,
      ]) {
        if (ref.current !== null) {
          window.clearTimeout(ref.current);
          ref.current = null;
        }
      }
    };
  }, []);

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
  const useStatic = napMode || prefersReducedMotion;

  // 3-beat celebrate_action choreography (dip in sitting -> spring hop into happy -> sway)
  useEffect(() => {
    if (celebrateDipTimerRef.current !== null) {
      window.clearTimeout(celebrateDipTimerRef.current);
      celebrateDipTimerRef.current = null;
    }
    if (celebrateHopTimerRef.current !== null) {
      window.clearTimeout(celebrateHopTimerRef.current);
      celebrateHopTimerRef.current = null;
    }

    if (activeKey !== 'celebrate_action' || useStatic) {
      setCelebrateBeat('sway');
      return;
    }

    setCelebrateBeat('dip');
    celebrateDipTimerRef.current = window.setTimeout(() => {
      setCelebrateBeat('hop');
      celebrateDipTimerRef.current = null;
      celebrateHopTimerRef.current = window.setTimeout(() => {
        setCelebrateBeat('sway');
        celebrateHopTimerRef.current = null;
      }, 340);
    }, 160);

    return () => {
      if (celebrateDipTimerRef.current !== null) {
        window.clearTimeout(celebrateDipTimerRef.current);
        celebrateDipTimerRef.current = null;
      }
      if (celebrateHopTimerRef.current !== null) {
        window.clearTimeout(celebrateHopTimerRef.current);
        celebrateHopTimerRef.current = null;
      }
    };
  }, [activeKey, useStatic]);

  const poseName: CustomPoseName =
    activeKey === 'celebrate_action' && !useStatic && celebrateBeat === 'dip'
      ? 'sitting'
      : STATE_TO_POSE[activeKey];
  const { shown, failed: loadFailed } = usePaperDollLook(archetypeSpec, {
    archetype: normalized.archetype,
    pattern: normalized.pattern,
    blaze: normalized.hasForeheadBlaze,
    pose: poseName,
  });
  const poseSpec = archetypeSpec?.poses[poseName];

  // Natural periodic blink every 3.0s-4.2s on sitting (with occasional double-blink) & attentive blink on alert
  useEffect(() => {
    const clearAllBlinkTimers = () => {
      for (const ref of [
        blinkTimerRef,
        blinkCloseTimerRef,
        doubleBlinkTimerRef,
        doubleBlinkCloseTimerRef,
      ]) {
        if (ref.current !== null) {
          window.clearTimeout(ref.current);
          ref.current = null;
        }
      }
    };

    if (
      !archetypeSpec?.installed ||
      loadFailed ||
      useStatic ||
      (poseName !== 'sitting' && poseName !== 'alert') ||
      !poseSpec?.eyesBlinkMask
    ) {
      clearAllBlinkTimers();
      setIsBlinking(false);
      return;
    }

    const scheduleBlink = () => {
      const delay =
        poseName === 'alert'
          ? 1450 + Math.random() * 600
          : 3000 + Math.random() * 1200;

      blinkTimerRef.current = window.setTimeout(() => {
        setIsBlinking(true);
        blinkCloseTimerRef.current = window.setTimeout(() => {
          setIsBlinking(false);
          if (poseName === 'sitting' && Math.random() < 0.28) {
            doubleBlinkTimerRef.current = window.setTimeout(() => {
              setIsBlinking(true);
              doubleBlinkCloseTimerRef.current = window.setTimeout(() => {
                setIsBlinking(false);
                scheduleBlink();
              }, 135);
            }, 145);
          } else {
            scheduleBlink();
          }
        }, 170);
      }, delay);
    };

    scheduleBlink();
    return clearAllBlinkTimers;
  }, [archetypeSpec?.installed, loadFailed, useStatic, poseName, poseSpec?.eyesBlinkMask]);

  const shownArchetype = shown ? manifest.archetypes[shown.archetype] : undefined;

  // Fall back to the app mascot only when this companion really cannot load.
  if (manifestLoaded && (!archetypeSpec?.installed || !poseSpec || loadFailed)) {
    return (
      <TortieMascot
        state={state}
        napMode={napMode}
        assetBasePath="/mascot"
        onClick={onClick}
        className={className}
      />
    );
  }

  // First load only: hold the pose's footprint until its layers are decoded.
  if (!shown || !shownArchetype) {
    const { width, height, displayHeightPx } =
      poseSpec ?? FALLBACK_CUSTOM_MANIFEST.archetypes.cat.poses[poseName];
    return (
      <div
        className={`custom-pet-mascot ${className}`.trim()}
        data-mascot-kind="custom-loading"
        aria-hidden="true"
        style={{
          width: Math.round(displayHeightPx * (width / height)),
          height: displayHeightPx,
          marginBottom: -PERCH_OFFSET_Y_PX,
        }}
      />
    );
  }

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

  const shownPose = shownArchetype.poses[shown.pose];
  const layers = getLayerUrls(shownArchetype, shown);

  const maskStyle = (
    url: string,
    color: string,
    opacity?: number
  ): React.CSSProperties => {
    const image = `url("${getLayerSource(url)}")`;
    return {
      width: '100%',
      height: '100%',
      backgroundColor: color,
      maskImage: image,
      WebkitMaskImage: image,
      maskSize: 'contain',
      WebkitMaskSize: 'contain',
      maskRepeat: 'no-repeat',
      WebkitMaskRepeat: 'no-repeat',
      maskPosition: 'bottom center',
      WebkitMaskPosition: 'bottom center',
      ...(opacity !== undefined ? { opacity } : {}),
    };
  };

  const renderHeight = shownPose.displayHeightPx;
  const renderWidth = Math.round(
    renderHeight * (shownPose.width / shownPose.height)
  );
  const explicitBoxStyle = {
    width: `${renderWidth}px`,
    height: `${renderHeight}px`,
    position: 'relative' as const,
    display: 'block',
    flexShrink: 0,
  };

  // Bottom-anchored state motion choreography on the unified .paper-doll-rig
  const rigMotion = (() => {
    if (useStatic) {
      return {
        animate: { scaleX: 1, scaleY: 1, rotate: 0, x: 0, y: 0 },
        transition: { duration: 0 },
      };
    }

    if (activeKey === 'all_clear') {
      return {
        animate: {
          scaleY: [1, 1.042, 1],
          scaleX: [1, 0.985, 1],
          rotate: 0,
          x: 0,
          y: 0,
        },
        transition: {
          duration: 2.6,
          repeat: Infinity,
          ease: 'easeInOut' as const,
        },
      };
    }

    if (activeKey === 'due_soon') {
      return {
        animate: {
          scaleY: [1, 1.024, 1],
          scaleX: [1, 0.991, 1],
          rotate: [0, 1.2, 0, -1.2, 0],
          x: 0,
          y: 0,
        },
        transition: {
          duration: 3.0,
          repeat: Infinity,
          ease: 'easeInOut' as const,
        },
      };
    }

    if (activeKey === 'overdue') {
      return {
        animate: {
          scaleX: [1, 1.035, 0.985, 1.035, 0.985, 1, 1],
          scaleY: [1, 0.955, 1.03, 0.955, 1.03, 1, 1],
          rotate: [0, 2.6, -1.2, 2.6, -1.2, 0, 0],
          x: [0, -4, 1, -4, 1, 0, 0],
          y: [0, 1, -2.5, 1, -2.5, 0, 0],
        },
        transition: {
          duration: 1.6,
          times: [0, 0.14, 0.28, 0.42, 0.56, 0.66, 1],
          repeat: Infinity,
          ease: 'easeInOut' as const,
        },
      };
    }

    if (activeKey === 'celebrate_action') {
      if (celebrateBeat === 'dip') {
        return {
          animate: { scaleX: 1.06, scaleY: 0.91, rotate: -1, x: 0, y: 2 },
          transition: { duration: 0.14, ease: 'easeOut' as const },
        };
      }
      if (celebrateBeat === 'hop') {
        return {
          animate: {
            scaleX: [1.06, 0.94, 1.025, 1],
            scaleY: [0.91, 1.075, 0.975, 1],
            rotate: [-1, 2, 0, 0],
            x: 0,
            y: [2, -11, 0, 0],
          },
          transition: {
            duration: 0.34,
            times: [0, 0.45, 0.78, 1],
            ease: 'easeOut' as const,
          },
        };
      }
      return {
        animate: {
          rotate: [0, 2.5, 0, -2.5, 0],
          scaleY: [1, 1.02, 1, 1.02, 1],
          scaleX: [1, 0.992, 1, 0.992, 1],
          x: 0,
          y: 0,
        },
        transition: {
          duration: 1.8,
          repeat: Infinity,
          ease: 'easeInOut' as const,
        },
      };
    }

    // pet override: immediate spring pop + rhythmic affectionate purr sway + 2x squash-stretch
    return {
      initial: { scaleY: 1.045, scaleX: 0.975 },
      animate: {
        rotate: [0, 2.8, 0, -2.8, 0],
        scaleY: [1, 1.028, 1, 1.028, 1],
        scaleX: [1, 0.986, 1, 0.986, 1],
        x: 0,
        y: 0,
      },
      transition: {
        duration: 1.0,
        repeat: Infinity,
        ease: 'easeInOut' as const,
      },
    };
  })();

  const pointerFeedback = useStatic
    ? {}
    : {
        whileHover: { y: -1.5, scaleY: 1.02 },
        whileTap: { scaleX: 1.045, scaleY: 0.945 },
        transition: { type: 'spring' as const, stiffness: 460, damping: 24 },
      };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={STATE_LABELS[activeKey]}
      data-mascot-state={activeKey}
      data-mascot-kind="custom"
      data-mascot-archetype={normalized.archetype}
      data-nap-mode={useStatic ? 'true' : 'false'}
      style={{ marginBottom: -PERCH_OFFSET_Y_PX }}
      className={`custom-pet-mascot ${className}`.trim()}
    >
      <div className="paper-doll-stage" style={explicitBoxStyle}>
        <motion.div
          className="paper-doll-interactive"
          style={explicitBoxStyle}
          {...pointerFeedback}
        >
          <motion.div
            className="paper-doll-rig"
            style={explicitBoxStyle}
            {...rigMotion}
          >
            {/* 1. Base Coat Layer */}
            <div
              className="paper-doll-layer"
              data-layer="base"
              style={maskStyle(layers.base, normalized.primaryColor)}
            />

            {/* 2. Pattern Layer(s) */}
            {layers.patterns[0] && (
              <div
                className="paper-doll-layer"
                data-layer="pattern-a"
                style={maskStyle(
                  layers.patterns[0],
                  normalized.secondaryColor
                )}
              />
            )}
            {layers.patterns[1] && (
              <div
                className="paper-doll-layer"
                data-layer="pattern-b"
                style={maskStyle(
                  layers.patterns[1],
                  normalized.tertiaryColor ?? '#F7F4EE'
                )}
              />
            )}

            {/* 3. Forehead Blaze Layer (Optional) */}
            {layers.blaze && (
              <div
                className="paper-doll-layer"
                data-layer="blaze"
                style={maskStyle(layers.blaze, normalized.secondaryColor)}
              />
            )}

            {/* 4. Dual-Mounted Eyes Layers (opacity-toggled for zero blink flicker) */}
            {layers.eyesOpen && (
              <div
                className="paper-doll-layer paper-doll-eye-layer"
                data-layer="eyes"
                data-eye-state="open"
                style={maskStyle(
                  layers.eyesOpen,
                  normalized.eyeColor,
                  isBlinking && layers.eyesBlink ? 0 : 1
                )}
              />
            )}
            {layers.eyesBlink && (
              <div
                className="paper-doll-layer paper-doll-eye-layer"
                data-layer="eyes-blink"
                data-eye-state="blink"
                style={maskStyle(
                  layers.eyesBlink,
                  normalized.eyeColor,
                  isBlinking ? 1 : 0
                )}
              />
            )}

            {/* 5. Ink Lineart Overlay (Top) */}
            <img
              src={getLayerSource(layers.lineart)}
              alt=""
              draggable={false}
              className="paper-doll-lineart"
            />
          </motion.div>
        </motion.div>

        <PaperDollAccents activeKey={activeKey} isStatic={useStatic} />
      </div>
    </button>
  );
};
