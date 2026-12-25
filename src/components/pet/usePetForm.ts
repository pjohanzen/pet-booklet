import { useState } from 'react';
import type { CreatePetInput } from '../../db/hooks';
import { isPlausibleDate } from '../../lib/dates';
import { compressImageFile } from '../../lib/image';
import type { Pet, PetMascotAppearance, PetSpecies } from '../../types/models';
import {
  createDefaultMascotAppearance,
  fitAppearanceToSpecies,
  normalizeMascotAppearance,
} from '../../utils/samplePetPhotoColors';
import { sampleCompanion, shouldSamplePhoto } from './petPhoto';

type PetFields = CreatePetInput & { mascotAppearance: PetMascotAppearance };

function initialFields(pet: Pet | null): PetFields {
  return {
    name: pet?.name ?? '',
    species: pet?.species ?? 'cat',
    breed: pet?.breed ?? '',
    dob: pet?.dob ?? '',
    sex: pet?.sex ?? 'unknown',
    neutered: pet?.neutered ?? false,
    microchip_id: pet?.microchip_id ?? '',
    allergies: pet?.allergies ?? [],
    photo: pet?.photo ?? null,
    vet_name: pet?.vet_name ?? '',
    vet_phone: pet?.vet_phone ?? '',
    notes: pet?.notes ?? '',
    mascotAppearance: pet
      ? normalizeMascotAppearance(pet.mascotAppearance, pet.species)
      : createDefaultMascotAppearance('cat', 'default_tortie'),
  };
}

/** Adds comma-separated allergies, skipping ones already listed. */
function mergeAllergies(list: string[], typed: string): string[] {
  const merged = [...list];
  for (const item of typed.split(',').map((part) => part.trim())) {
    if (item && !merged.some((other) => other.toLowerCase() === item.toLowerCase())) {
      merged.push(item);
    }
  }
  return merged;
}

/** State and rules shared by adding a pet and editing one. */
export function usePetForm(pet: Pet | null, todayYmd: string) {
  const [fields, setFields] = useState(() => initialFields(pet));
  const [allergyDraft, setAllergyDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [isSampling, setIsSampling] = useState(false);

  const set = (patch: Partial<PetFields>) => {
    setFields((prev) => ({ ...prev, ...patch }));
    setError(null);
  };

  const setSpecies = (species: PetSpecies) => {
    setFields((prev) => ({
      ...prev,
      species,
      mascotAppearance: fitAppearanceToSpecies(prev.mascotAppearance, species),
    }));
  };

  const addAllergy = () => {
    set({ allergies: mergeAllergies(fields.allergies, allergyDraft) });
    setAllergyDraft('');
  };

  const choosePhoto = async (file: File) => {
    setPhotoBusy(true);
    setError(null);
    try {
      const photo = await compressImageFile(file, 512);
      const isFirstPhoto = !pet?.photo && !fields.photo;
      const sampled = shouldSamplePhoto(fields.mascotAppearance, isFirstPhoto)
        ? await sampleCompanion(photo, fields.mascotAppearance, fields.species)
        : null;
      setFields((prev) => ({
        ...prev,
        photo,
        // The owner may have picked colours or a species while this ran.
        mascotAppearance:
          sampled && shouldSamplePhoto(prev.mascotAppearance, isFirstPhoto)
            ? fitAppearanceToSpecies(sampled, prev.species)
            : prev.mascotAppearance,
      }));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const resample = async () => {
    const { photo, mascotAppearance, species } = fields;
    if (!photo || isSampling) return;
    setIsSampling(true);
    const sampled = await sampleCompanion(photo, mascotAppearance, species);
    if (sampled) set({ mascotAppearance: sampled });
    setIsSampling(false);
  };

  /** The record to save, or null (with `error` set) if it cannot be saved yet. */
  const toInput = (): CreatePetInput | null => {
    if (photoBusy) return null;
    const name = fields.name.trim();
    if (!name) {
      setError('Pet name is required.');
      return null;
    }
    if (fields.dob && !isPlausibleDate(fields.dob)) {
      setError('Check the year of the date of birth.');
      return null;
    }
    if (fields.dob > todayYmd) {
      setError("Date of birth can't be in the future.");
      return null;
    }
    return {
      ...fields,
      name,
      breed: fields.breed.trim(),
      microchip_id: fields.microchip_id.trim(),
      allergies: mergeAllergies(fields.allergies, allergyDraft),
      vet_name: fields.vet_name.trim(),
      vet_phone: fields.vet_phone.trim(),
      notes: fields.notes.trim(),
    };
  };

  return {
    fields,
    set,
    setSpecies,
    allergyDraft,
    setAllergyDraft,
    addAllergy,
    choosePhoto,
    resample,
    photoBusy,
    isSampling,
    error,
    toInput,
    todayYmd,
  };
}

export type PetForm = ReturnType<typeof usePetForm>;
