import { useEffect, useState } from 'react';
import type {
  PetMascotArchetype,
  PetMascotPattern,
  PetMascotSpecies,
} from '../types/models';

export type CustomPoseName = 'sleeping' | 'sitting' | 'alert' | 'happy';

export interface PoseManifest {
  width: number;
  height: number;
  displayHeightPx: number;
  baseMask: string;
  lineart: string;
  blazeMask?: string;
  eyesOpenMask?: string;
  eyesBlinkMask?: string;
  patternMasks?: Partial<Record<PetMascotPattern, string[]>>;
}

export interface ArchetypeManifest {
  label: string;
  species: PetMascotSpecies;
  installed: boolean;
  patterns: PetMascotPattern[];
  poses: Record<CustomPoseName, PoseManifest>;
}

export interface CustomMascotManifest {
  version: number;
  archetypes: Record<PetMascotArchetype, ArchetypeManifest>;
}

export function resolveCustomMascotBase(): string {
  const viteBase = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '');
  return `${viteBase}/mascot/custom`.replace(/^\/\//, '/');
}

export function resolveArchetypeAssetUrl(
  archetype: PetMascotArchetype,
  relativePath: string
): string {
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${resolveCustomMascotBase()}/${archetype}/${cleanRel}`;
}

const pose = (name: CustomPoseName, height: number): PoseManifest => ({
  width: 240,
  height,
  displayHeightPx: height / 2,
  baseMask: `${name}/base-mask.png`,
  lineart: `${name}/lineart.png`,
});

const fallbackArchetype = (
  label: string,
  species: PetMascotSpecies,
  patterns: PetMascotPattern[]
): ArchetypeManifest => ({
  label,
  species,
  installed: false,
  patterns,
  poses: {
    sleeping: pose('sleeping', 144),
    sitting: pose('sitting', 184),
    alert: pose('alert', 184),
    happy: pose('happy', 188),
  },
});

const DOG_PATTERNS: PetMascotPattern[] = [
  'solid',
  'bicolor',
  'spotted',
  'tan-points',
  'patched',
];

/** Used for sizes and labels until manifest.json arrives, or if it cannot load. */
export const FALLBACK_CUSTOM_MANIFEST: CustomMascotManifest = {
  version: 1,
  archetypes: {
    cat: fallbackArchetype('Cat', 'cat', [
      'solid',
      'tabby',
      'tuxedo',
      'tortie',
      'calico',
      'siamese',
    ]),
    'dog-pointy': fallbackArchetype('Pointy-Ear Dog', 'dog', DOG_PATTERNS),
    'dog-floppy': fallbackArchetype('Floppy-Ear Dog', 'dog', DOG_PATTERNS),
    'dog-fluffy': fallbackArchetype('Fluffy Dog', 'dog', DOG_PATTERNS),
  },
};

let cachedManifest: CustomMascotManifest | null = null;
let inflightManifest: Promise<CustomMascotManifest> | null = null;

async function fetchManifest(): Promise<CustomMascotManifest> {
  if (cachedManifest) return cachedManifest;
  if (!inflightManifest) {
    const url = `${resolveCustomMascotBase()}/manifest.json`;
    inflightManifest = fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as CustomMascotManifest;
        cachedManifest = json;
        return json;
      })
      .catch(() => {
        // Let the next mount retry instead of caching a temporary failure.
        inflightManifest = null;
        return FALLBACK_CUSTOM_MANIFEST;
      });
  }
  return inflightManifest;
}

export function useCustomMascotManifest(): {
  manifest: CustomMascotManifest;
  loaded: boolean;
} {
  const [manifest, setManifest] = useState<CustomMascotManifest>(
    () => cachedManifest ?? FALLBACK_CUSTOM_MANIFEST
  );
  const [loaded, setLoaded] = useState<boolean>(Boolean(cachedManifest));

  useEffect(() => {
    let active = true;
    fetchManifest().then((data) => {
      if (!active) return;
      setManifest(data);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return { manifest, loaded };
}
