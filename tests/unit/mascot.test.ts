import { describe, expect, it } from 'vitest';
import {
  coercePatternForArchetype,
  createDefaultMascotAppearance,
  fitAppearanceToSpecies,
  normalizeMascotAppearance,
} from '../../src/utils/samplePetPhotoColors';

const ARCHETYPES = ['cat', 'dog-pointy', 'dog-floppy', 'dog-fluffy'] as const;

describe('normalizeMascotAppearance', () => {
  it('returns the default tortie for anything that is not an appearance', () => {
    for (const raw of [undefined, null, 'x', 7]) {
      expect(normalizeMascotAppearance(raw).mode).toBe('default_tortie');
    }
  });

  it('keeps a valid appearance as it is', () => {
    const appearance = createDefaultMascotAppearance('dog', 'custom');
    expect(normalizeMascotAppearance(appearance, 'dog')).toEqual(appearance);
  });

  it('maps the older ear styles to an archetype', () => {
    const of = (earStyle: string) =>
      normalizeMascotAppearance({ species: 'dog', earStyle }).archetype;
    expect([of('pointed'), of('rounded'), of('floppy')]).toEqual([
      'dog-pointy',
      'dog-fluffy',
      'dog-floppy',
    ]);
  });

  it('never leaves a pattern the archetype cannot draw', () => {
    for (const archetype of ARCHETYPES) {
      const allowed =
        archetype === 'cat'
          ? ['solid', 'tabby', 'tuxedo', 'tortie', 'calico', 'siamese']
          : ['solid', 'bicolor', 'spotted', 'tan-points', 'patched'];
      for (const pattern of ['calico', 'siamese', 'spotted', 'tan-points', 'bogus']) {
        const result = normalizeMascotAppearance({ archetype, pattern });
        expect(allowed).toContain(result.pattern);
        expect(coercePatternForArchetype(result.pattern, archetype)).toBe(result.pattern);
      }
    }
  });

  it('replaces colours that are not hex codes', () => {
    const result = normalizeMascotAppearance({ primaryColor: 'red;x', eyeColor: '#12' });
    expect(result.primaryColor).toBe('#1A1918');
    expect(result.eyeColor).toBe('#E09F3E');
  });
});

describe('fitAppearanceToSpecies', () => {
  it('moves to the default archetype and a pattern it can draw', () => {
    const cat = createDefaultMascotAppearance('cat', 'custom');
    const dog = fitAppearanceToSpecies(cat, 'dog');
    expect(dog).toMatchObject({ species: 'dog', archetype: 'dog-floppy', pattern: 'patched' });
    expect(fitAppearanceToSpecies(dog, 'other')).toMatchObject({
      species: 'other',
      archetype: 'cat',
      pattern: 'calico',
    });
  });

  it('keeps an archetype that already belongs to the species', () => {
    const pointy = {
      ...createDefaultMascotAppearance('dog', 'custom'),
      archetype: 'dog-pointy' as const,
    };
    expect(fitAppearanceToSpecies(pointy, 'dog')).toEqual(pointy);
  });
});
