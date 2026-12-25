import type {
  PetMascotAppearance,
  PetMascotArchetype,
  PetMascotPattern,
  PetMascotSpecies,
} from '../types/models';

const CAT_PATTERNS: ReadonlySet<PetMascotPattern> = new Set([
  'solid',
  'tabby',
  'tuxedo',
  'tortie',
  'calico',
  'siamese',
]);

const DOG_PATTERNS: ReadonlySet<PetMascotPattern> = new Set([
  'solid',
  'bicolor',
  'spotted',
  'tan-points',
  'patched',
]);

export function getDefaultArchetype(species: PetMascotSpecies): PetMascotArchetype {
  if (species === 'dog') return 'dog-floppy';
  return 'cat';
}

export function isTricolorPattern(pattern: PetMascotPattern): boolean {
  return pattern === 'calico' || pattern === 'patched';
}

export function coercePatternForArchetype(
  pattern: PetMascotPattern,
  archetype: PetMascotArchetype
): PetMascotPattern {
  if (archetype === 'cat') {
    if (CAT_PATTERNS.has(pattern)) return pattern;
    if (pattern === 'bicolor') return 'tuxedo';
    if (pattern === 'patched') return 'calico';
    if (pattern === 'spotted') return 'tortie';
    if (pattern === 'tan-points') return 'siamese';
    return 'solid';
  }
  if (DOG_PATTERNS.has(pattern)) return pattern;
  if (pattern === 'tuxedo') return 'bicolor';
  if (pattern === 'calico' || pattern === 'tortie') return 'patched';
  if (pattern === 'tabby' || pattern === 'siamese') return 'tan-points';
  return 'solid';
}

/** Keeps the companion drawable when the pet's species changes. */
export function fitAppearanceToSpecies(
  appearance: PetMascotAppearance,
  species: PetMascotSpecies
): PetMascotAppearance {
  const belongs =
    species === 'dog'
      ? appearance.archetype.startsWith('dog-')
      : appearance.archetype === 'cat';
  const archetype = belongs ? appearance.archetype : getDefaultArchetype(species);
  return {
    ...appearance,
    species,
    archetype,
    pattern: coercePatternForArchetype(appearance.pattern, archetype),
  };
}

export function createDefaultMascotAppearance(
  species: PetMascotSpecies = 'cat',
  mode: 'custom' | 'default_tortie' = 'default_tortie'
): PetMascotAppearance {
  const archetype = getDefaultArchetype(species);
  return {
    mode,
    species,
    archetype,
    pattern: archetype === 'cat' ? 'tortie' : 'solid',
    primaryColor: '#1A1918',
    secondaryColor: '#D58830',
    tertiaryColor: '#F7F4EE',
    eyeColor: '#E09F3E',
    hasForeheadBlaze: false,
    source: 'manual',
  };
}

function hexColorOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
    ? value
    : fallback;
}

/**
 * Normalizes legacy or partial PetMascotAppearance records stored in IndexedDB
 * (e.g., mapping older earStyle records to cat / dog-pointy / dog-floppy / dog-fluffy).
 */
export function normalizeMascotAppearance(
  raw: unknown,
  fallbackSpecies: PetMascotSpecies = 'cat'
): PetMascotAppearance {
  if (!raw || typeof raw !== 'object') {
    return createDefaultMascotAppearance(fallbackSpecies, 'default_tortie');
  }

  const record = raw as Record<string, unknown>;
  const species: PetMascotSpecies =
    record.species === 'dog' || record.species === 'other' || record.species === 'cat'
      ? record.species
      : fallbackSpecies;

  let archetype: PetMascotArchetype;
  if (
    record.archetype === 'cat' ||
    record.archetype === 'dog-pointy' ||
    record.archetype === 'dog-floppy' ||
    record.archetype === 'dog-fluffy'
  ) {
    archetype = record.archetype;
  } else if (species === 'dog') {
    if (record.earStyle === 'pointed') archetype = 'dog-pointy';
    else if (record.earStyle === 'rounded') archetype = 'dog-fluffy';
    else archetype = 'dog-floppy';
  } else {
    archetype = 'cat';
  }

  const rawPattern =
    typeof record.pattern === 'string'
      ? (record.pattern as PetMascotPattern)
      : 'solid';
  const pattern = coercePatternForArchetype(rawPattern, archetype);

  return {
    mode: record.mode === 'custom' ? 'custom' : 'default_tortie',
    species,
    archetype,
    pattern,
    primaryColor: hexColorOr(record.primaryColor, '#1A1918'),
    secondaryColor: hexColorOr(record.secondaryColor, '#D58830'),
    tertiaryColor: hexColorOr(record.tertiaryColor, '#F7F4EE'),
    eyeColor: hexColorOr(record.eyeColor, '#E09F3E'),
    hasForeheadBlaze: Boolean(record.hasForeheadBlaze),
    source: record.source === 'photo_sampled' ? 'photo_sampled' : 'manual',
  };
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface ColorCluster {
  r: number;
  g: number;
  b: number;
  weight: number;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h /= 6;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Softly clamps saturation and luminance so sampled coat colors sit naturally
 * alongside the warm cream/ink Pet Booklet palette without neon artifacts.
 */
function normalizeCoatColor(rgb: RGB): RGB {
  const [h, s, l] = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const clampedS = Math.min(s, 0.62);
  const clampedL = Math.max(0.1, Math.min(0.92, l));
  return hslToRgb(h, clampedS, clampedL);
}

function deriveTonalAccent(primary: RGB): RGB {
  const [h, s, l] = rgbToHsl(primary.r, primary.g, primary.b);
  const accentL = l < 0.35 ? Math.min(0.88, l + 0.24) : Math.max(0.14, l - 0.18);
  return hslToRgb(h, Math.min(s, 0.5), accentL);
}

function colorDistance(a: RGB, b: RGB): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function inferPattern(
  archetype: PetMascotArchetype,
  primary: RGB,
  secondary: RGB | null,
  secondaryRatio: number,
  hasTertiary: boolean
): PetMascotPattern {
  if (!secondary || secondaryRatio < 0.08) {
    return 'solid';
  }

  if (hasTertiary) {
    return archetype === 'cat' ? 'calico' : 'patched';
  }

  const [h1, s1, l1] = rgbToHsl(primary.r, primary.g, primary.b);
  const [h2, s2, l2] = rgbToHsl(secondary.r, secondary.g, secondary.b);
  const lumDiff = Math.abs(l1 - l2);

  if (archetype === 'cat') {
    const isWarm = (h: number, s: number) => (h <= 0.13 || h >= 0.92) && s >= 0.25;
    if ((isWarm(h1, s1) && l2 < 0.32) || (isWarm(h2, s2) && l1 < 0.32)) {
      return 'tortie';
    }
    if (lumDiff > 0.44 && l1 < 0.3 && secondaryRatio >= 0.14 && secondaryRatio <= 0.45) {
      return 'tuxedo';
    }
    if (lumDiff > 0.38 && l1 > 0.65 && l2 < 0.4) {
      return 'siamese';
    }
    return 'tabby';
  }

  if (lumDiff > 0.42) {
    return 'bicolor';
  }
  if (secondaryRatio >= 0.1 && secondaryRatio <= 0.26) {
    return 'spotted';
  }
  return 'tan-points';
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = src;
  });
}

/**
 * Samples coat colors locally from an uploaded pet photo using an offscreen
 * 64x64 canvas with a center-weighted oval mask (~60% center area) to reduce
 * background bias. Never sends data over the network.
 */
export async function samplePetPhotoColors(
  imageSrc: string,
  species: PetMascotSpecies,
  archetypeOverride?: PetMascotArchetype
): Promise<PetMascotAppearance | null> {
  if (typeof document === 'undefined' || !imageSrc) return null;

  try {
    const img = await loadImage(imageSrc);
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const rx = size * 0.39;
    const ry = size * 0.39;

    const buckets = new Map<string, ColorCluster & { rSum: number; gSum: number; bSum: number }>();
    let totalWeight = 0;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const distSq = dx * dx + dy * dy;
        if (distSq > 1) continue;

        const idx = (y * size + x) * 4;
        const alpha = data[idx + 3];
        if (alpha < 128) continue;

        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const weight = 1.25 - 0.65 * distSq;
        totalWeight += weight;

        const qr = Math.floor(r / 24);
        const qg = Math.floor(g / 24);
        const qb = Math.floor(b / 24);
        const key = `${qr}:${qg}:${qb}`;

        const existing = buckets.get(key);
        if (existing) {
          existing.rSum += r * weight;
          existing.gSum += g * weight;
          existing.bSum += b * weight;
          existing.weight += weight;
        } else {
          buckets.set(key, {
            r,
            g,
            b,
            rSum: r * weight,
            gSum: g * weight,
            bSum: b * weight,
            weight,
          });
        }
      }
    }

    if (buckets.size === 0 || totalWeight === 0) {
      return null;
    }

    const rawClusters: ColorCluster[] = Array.from(buckets.values())
      .map((entry) => ({
        r: entry.rSum / entry.weight,
        g: entry.gSum / entry.weight,
        b: entry.bSum / entry.weight,
        weight: entry.weight,
      }))
      .sort((a, b) => b.weight - a.weight);

    const merged: ColorCluster[] = [];
    const MERGE_DIST = 46;
    for (const cluster of rawClusters) {
      const target = merged.find((m) => colorDistance(m, cluster) < MERGE_DIST);
      if (target) {
        const combined = target.weight + cluster.weight;
        target.r = (target.r * target.weight + cluster.r * cluster.weight) / combined;
        target.g = (target.g * target.weight + cluster.g * cluster.weight) / combined;
        target.b = (target.b * target.weight + cluster.b * cluster.weight) / combined;
        target.weight = combined;
      } else {
        merged.push({ ...cluster });
      }
    }

    merged.sort((a, b) => b.weight - a.weight);

    const primaryRaw = merged[0];
    const primaryNorm = normalizeCoatColor(primaryRaw);

    const DISTINCT_THRESHOLD = 54;
    const secondaryCluster =
      merged.slice(1).find((c) => colorDistance(primaryRaw, c) >= DISTINCT_THRESHOLD) ??
      null;

    const tertiaryCluster = secondaryCluster
      ? merged
          .slice(1)
          .find(
            (c) =>
              c !== secondaryCluster &&
              colorDistance(primaryRaw, c) >= DISTINCT_THRESHOLD &&
              colorDistance(secondaryCluster, c) >= DISTINCT_THRESHOLD &&
              c.weight / totalWeight >= 0.08
          ) ?? null
      : null;

    const secondaryRatio = secondaryCluster
      ? secondaryCluster.weight / totalWeight
      : 0;

    const secondaryNorm = secondaryCluster
      ? normalizeCoatColor(secondaryCluster)
      : deriveTonalAccent(primaryNorm);

    const tertiaryNorm = tertiaryCluster
      ? normalizeCoatColor(tertiaryCluster)
      : null;

    const archetype = archetypeOverride ?? getDefaultArchetype(species);
    const pattern = inferPattern(
      archetype,
      primaryNorm,
      secondaryCluster ? secondaryNorm : null,
      secondaryRatio,
      Boolean(tertiaryNorm)
    );

    const primaryHex = rgbToHex(primaryNorm);
    const secondaryHex = rgbToHex(secondaryNorm);
    const tertiaryHex = tertiaryNorm ? rgbToHex(tertiaryNorm) : '#F7F4EE';
    const [, , pLum] = rgbToHsl(primaryNorm.r, primaryNorm.g, primaryNorm.b);

    return {
      mode: 'custom',
      species,
      archetype,
      pattern,
      primaryColor: primaryHex,
      secondaryColor: secondaryHex,
      tertiaryColor: tertiaryHex,
      eyeColor: species === 'dog' && pLum > 0.55 ? '#3B281E' : '#E09F3E',
      hasForeheadBlaze: pattern === 'bicolor' || pattern === 'tuxedo',
      source: 'photo_sampled',
    };
  } catch {
    return null;
  }
}
