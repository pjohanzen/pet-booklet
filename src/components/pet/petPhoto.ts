import type { PetMascotAppearance, PetSpecies } from '../../types/models';
import {
  fitAppearanceToSpecies,
  samplePetPhotoColors,
} from '../../utils/samplePetPhotoColors';

/** Whether a new photo may repaint the companion. Hand-picked colours never are. */
export function shouldSamplePhoto(
  appearance: PetMascotAppearance,
  isFirstPhoto: boolean
): boolean {
  return appearance.mode === 'custom'
    ? appearance.source !== 'manual'
    : isFirstPhoto;
}

/** Companion colours read from the photo, or null if it could not be sampled. */
export function sampleCompanion(
  photo: string,
  current: PetMascotAppearance,
  species: PetSpecies
): Promise<PetMascotAppearance | null> {
  const { archetype } = fitAppearanceToSpecies(current, species);
  return samplePetPhotoColors(photo, species, archetype);
}
