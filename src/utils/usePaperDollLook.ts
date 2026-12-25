import { useEffect, useLayoutEffect, useState } from 'react';
import type { PetMascotArchetype, PetMascotPattern } from '../types/models';
import {
  resolveArchetypeAssetUrl,
  type ArchetypeManifest,
  type CustomPoseName,
} from './customMascotManifest';

/** Everything that decides which PNG layers are on screen. Colours are not part
 *  of it: they are plain styles and always apply immediately. */
export interface PaperDollLook {
  archetype: PetMascotArchetype;
  pattern: PetMascotPattern;
  blaze: boolean;
  pose: CustomPoseName;
}

export interface PaperDollLayerUrls {
  base: string;
  lineart: string;
  patterns: string[];
  blaze: string | null;
  eyesOpen: string | null;
  eyesBlink: string | null;
}

/** A slow or stalled layer may delay a pose, never hide the pet for good. */
const MAX_WAIT_MS = 2500;

// Layers are painted from data URLs. A CSS mask requests its file again even
// when an <img> has just loaded it, and most hosts make the browser revalidate
// files in public/, so the coat used to arrive after the outline.
const loading = new Map<string, Promise<void>>();
const ready = new Map<string, string>();

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function fetchLayer(url: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Mascot layer ${response.status}: ${url}`);
  const dataUrl = await readAsDataUrl(await response.blob());
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  ready.set(url, dataUrl);
}

function loadLayer(url: string): Promise<void> {
  if (ready.has(url)) return Promise.resolve();
  const pending = loading.get(url);
  if (pending) return pending;
  const request = fetchLayer(url).finally(() => {
    loading.delete(url);
  });
  loading.set(url, request);
  return request;
}

/** The source to paint for a layer: its loaded bytes, or its plain URL. */
export function getLayerSource(url: string): string {
  return ready.get(url) ?? url;
}

export function getLayerUrls(
  spec: ArchetypeManifest,
  look: PaperDollLook
): PaperDollLayerUrls {
  const pose = spec.poses[look.pose];
  const url = (relative: string) =>
    resolveArchetypeAssetUrl(look.archetype, relative);
  return {
    base: url(pose.baseMask),
    lineart: url(pose.lineart),
    patterns:
      look.pattern === 'solid'
        ? []
        : (pose.patternMasks?.[look.pattern] ?? []).map(url),
    blaze: look.blaze && pose.blazeMask ? url(pose.blazeMask) : null,
    eyesOpen: pose.eyesOpenMask ? url(pose.eyesOpenMask) : null,
    eyesBlink: pose.eyesBlinkMask ? url(pose.eyesBlinkMask) : null,
  };
}

function flatten(urls: PaperDollLayerUrls): string[] {
  return [
    urls.base,
    urls.lineart,
    ...urls.patterns,
    urls.blaze,
    urls.eyesOpen,
    urls.eyesBlink,
  ].filter((url): url is string => url !== null);
}

/**
 * Returns the look to paint. It follows `target` in the same frame when the
 * layers are loaded; otherwise the previous look stays up until they are, so a
 * pet is never shown as an outline waiting for its coat.
 */
export function usePaperDollLook(
  spec: ArchetypeManifest | undefined,
  target: PaperDollLook
): { shown: PaperDollLook | null; failed: boolean } {
  const { archetype, pattern, blaze, pose } = target;
  const installed = Boolean(spec?.installed);
  const [shown, setShown] = useState<PaperDollLook | null>(null);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    if (!spec || !installed) return;
    const next: PaperDollLook = { archetype, pattern, blaze, pose };
    const urls = getLayerUrls(spec, next);
    const all = flatten(urls);
    setFailed(false);

    if (all.every((url) => ready.has(url))) {
      setShown(next);
      return;
    }

    let current = true;
    const show = () => {
      if (current) setShown(next);
    };
    const timer = window.setTimeout(show, MAX_WAIT_MS);

    void Promise.allSettled(all.map(loadLayer)).then(() => {
      window.clearTimeout(timer);
      if (!current) return;
      // Without a coat or an outline there is nothing to draw. A missing
      // pattern, blaze or eye layer only loses that detail.
      if (!ready.has(urls.base) || !ready.has(urls.lineart)) {
        setFailed(true);
      } else {
        show();
      }
    });

    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [spec, installed, archetype, pattern, blaze, pose]);

  // Warm the other poses so state changes switch without waiting.
  useEffect(() => {
    if (!spec || !installed) return;
    for (const other of Object.keys(spec.poses) as CustomPoseName[]) {
      const urls = getLayerUrls(spec, { archetype, pattern, blaze, pose: other });
      for (const url of flatten(urls)) {
        loadLayer(url).catch(() => {
          // Reported by the effect above if this pose is ever needed.
        });
      }
    }
  }, [spec, installed, archetype, pattern, blaze]);

  return { shown, failed };
}
