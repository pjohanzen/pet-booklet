import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Copy,
  Edit3,
  Phone,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { deletePet, updatePet } from '../../db/hooks';
import { formatPetAge, formatShortDate } from '../../lib/dates';
import { compressImageFile } from '../../lib/image';
import type { Pet, PetSpecies } from '../../types/models';
import { normalizeMascotAppearance } from '../../utils/samplePetPhotoColors';
import { useNotice, useSaver } from '../layout/Notice';
import { PetFormFields } from '../pet/PetFormFields';
import { sampleCompanion, shouldSamplePhoto } from '../pet/petPhoto';
import { usePetForm } from '../pet/usePetForm';
import './PetPassportView.css';

export interface PetPassportViewProps {
  pets: Pet[];
  todayYmd: string;
  napMode: boolean;
  onAddPet: () => void;
  /** True while a card is editing with unsaved changes. */
  onDirtyChange?: (dirty: boolean) => void;
  /** Asks App to show the shared unsaved-changes guard before closing the form. */
  onRequestCancelEdit?: (petId: string, trigger: HTMLElement | null) => void;
  /** Set by App when the owner picks "Discard changes" for this form. */
  discardEditRequest?: { petId: string } | null;
}

const ignoreDirtyChange = () => {};
const ignoreCancelRequest = () => {};

type PassportFormFields = ReturnType<typeof usePetForm>['fields'];

/** The saved values a fresh edit form starts from. */
function savedPassportFields(pet: Pet): PassportFormFields {
  return {
    name: pet.name,
    species: pet.species,
    breed: pet.breed ?? '',
    dob: pet.dob ?? '',
    sex: pet.sex,
    neutered: pet.neutered,
    microchip_id: pet.microchip_id ?? '',
    allergies: pet.allergies ?? [],
    photo: pet.photo ?? null,
    vet_name: pet.vet_name ?? '',
    vet_phone: pet.vet_phone ?? '',
    notes: pet.notes ?? '',
    mascotAppearance: normalizeMascotAppearance(
      pet.mascotAppearance,
      pet.species
    ),
  };
}

function samePassportFields(
  a: PassportFormFields,
  b: PassportFormFields
): boolean {
  return (
    a.name === b.name &&
    a.species === b.species &&
    a.breed === b.breed &&
    a.dob === b.dob &&
    a.sex === b.sex &&
    a.neutered === b.neutered &&
    a.microchip_id === b.microchip_id &&
    a.allergies.length === b.allergies.length &&
    a.allergies.every((allergy, index) => allergy === b.allergies[index]) &&
    a.photo === b.photo &&
    a.vet_name === b.vet_name &&
    a.vet_phone === b.vet_phone &&
    a.notes === b.notes &&
    a.mascotAppearance.mode === b.mascotAppearance.mode &&
    a.mascotAppearance.species === b.mascotAppearance.species &&
    a.mascotAppearance.archetype === b.mascotAppearance.archetype &&
    a.mascotAppearance.pattern === b.mascotAppearance.pattern &&
    a.mascotAppearance.primaryColor === b.mascotAppearance.primaryColor &&
    a.mascotAppearance.secondaryColor === b.mascotAppearance.secondaryColor &&
    a.mascotAppearance.tertiaryColor === b.mascotAppearance.tertiaryColor &&
    a.mascotAppearance.eyeColor === b.mascotAppearance.eyeColor &&
    a.mascotAppearance.hasForeheadBlaze ===
      b.mascotAppearance.hasForeheadBlaze &&
    a.mascotAppearance.source === b.mascotAppearance.source
  );
}

function SpeciesEmblem({ species }: { species: PetSpecies }) {
  if (species === 'dog') {
    return (
      <svg
        width="44"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
        className="passport-emblem"
      >
        {/* Floppy ears hang down past the cheeks, so it reads as a dog. */}
        <path
          d="M15 14 C10 12.5 5.5 16 5 22 C4.6 27.5 7 32 11 33 C10.2 28 11 20 15 14 Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M29 14 C34 12.5 38.5 16 39 22 C39.4 27.5 37 32 33 33 C33.8 28 33 20 29 14 Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M22 10.5 C16.8 10.5 13.6 14.5 13.6 20.5 C13.6 28 17 36 22 36 C27 36 30.4 28 30.4 20.5 C30.4 14.5 27.2 10.5 22 10.5 Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="18.2" cy="20.8" r="1.4" fill="currentColor" />
        <circle cx="25.8" cy="20.8" r="1.4" fill="currentColor" />
        <path
          d="M17.8 26.6 C17.8 31.4 26.2 31.4 26.2 26.6"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M19.8 26.2 C20.6 25.6 23.4 25.6 24.2 26.2 C24 27.6 22.8 28.4 22 28.4 C21.2 28.4 20 27.6 19.8 26.2 Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (species === 'cat') {
    return (
      <svg
        width="44"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
        className="passport-emblem"
      >
        <path
          d="M11 17 L10 8 L18 13 C20.5 12.3 23.5 12.3 26 13 L34 8 L33 17 C35 20 35 24 34 28 C32.5 33 27.8 36 22 36 C16.2 36 11.5 33 10 28 C9 24 9 20 11 17 Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="17.5" cy="22" r="1.4" fill="currentColor" />
        <circle cx="26.5" cy="22" r="1.4" fill="currentColor" />
        <path
          d="M20.5 26.5 L22 28 L23.5 26.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className="passport-emblem"
    >
      <circle
        cx="22"
        cy="24"
        r="11"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="16" cy="14" r="2.2" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="22" cy="11.5" r="2.2" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="28" cy="14" r="2.2" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function PassportEditForm({
  pet,
  todayYmd,
  napMode,
  onDone,
  onDirtyChange,
}: {
  pet: Pet;
  todayYmd: string;
  napMode: boolean;
  onDone: () => void;
  onDirtyChange: (petId: string, dirty: boolean) => void;
}) {
  const form = usePetForm(pet, todayYmd);
  const { isSaving, save } = useSaver();
  const baseline = useMemo(() => savedPassportFields(pet), [pet]);
  const isDirty =
    form.allergyDraft.trim() !== '' ||
    !samePassportFields(form.fields, baseline);

  useEffect(() => {
    onDirtyChange(pet.id, isDirty);
  }, [isDirty, onDirtyChange, pet.id]);

  useEffect(
    () => () => {
      onDirtyChange(pet.id, false);
    },
    [onDirtyChange, pet.id]
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const input = form.toInput();
    if (!input) {
      if (!form.fields.name.trim()) {
        formElement.querySelector<HTMLInputElement>('[name="pet-name"]')?.focus();
      }
      return;
    }
    if (await save(() => updatePet(pet.id, input))) onDone();
  };

  return (
    <form
      className="passport-edit-form"
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
    >
      <PetFormFields form={form} napMode={napMode} />

      <div className="passport-edit-footer">
        {form.error && (
          <p className="drawer-error pet-form__error" role="alert">
            {form.error}
          </p>
        )}
        <button
          type="submit"
          className="btn-ink passport-save-btn"
          aria-label={`Save changes to ${pet.name}`}
          disabled={isSaving || form.photoBusy}
        >
          <Save size={14} aria-hidden="true" />
          <span>{isSaving ? 'Saving...' : 'Save changes'}</span>
        </button>
      </div>
    </form>
  );
}

function PassportCard({
  pet,
  todayYmd,
  napMode,
  onDirtyChange,
  onRequestCancelEdit,
  discardEditRequest,
}: {
  pet: Pet;
  todayYmd: string;
  napMode: boolean;
  onDirtyChange: (petId: string, dirty: boolean) => void;
  onRequestCancelEdit: (petId: string, trigger: HTMLElement | null) => void;
  discardEditRequest: { petId: string } | null;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const deleteBtnRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const pendingFocusRef = useRef<'delete' | 'heading' | null>(null);
  const handledDiscardRef = useRef<{ petId: string } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const { isSaving, save } = useSaver();
  const { showError } = useNotice();

  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;
    if (target === 'delete') deleteBtnRef.current?.focus();
    else headingRef.current?.focus();
  }, [confirmDelete, isEditing]);

  // App's guard asked to discard, so close this card's form and focus its heading.
  useEffect(() => {
    if (!discardEditRequest || handledDiscardRef.current === discardEditRequest) {
      return;
    }
    handledDiscardRef.current = discardEditRequest;
    if (!isEditing || discardEditRequest.petId !== pet.id) return;
    pendingFocusRef.current = 'heading';
    setIsEditing(false);
  }, [discardEditRequest, isEditing, pet.id]);

  const handleCopyMicrochip = async () => {
    if (!pet.microchip_id) return;
    try {
      await navigator.clipboard.writeText(pet.microchip_id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      showError("Couldn't copy. Select the number and copy it by hand.");
    }
  };

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    try {
      const photo = await compressImageFile(file, 512);
      const appearance = normalizeMascotAppearance(pet.mascotAppearance, pet.species);
      const sampled = shouldSamplePhoto(appearance, !pet.photo)
        ? await sampleCompanion(photo, appearance, pet.species)
        : null;
      await save(() =>
        updatePet(pet.id, sampled ? { photo, mascotAppearance: sampled } : { photo })
      );
    } catch (error) {
      showError((error as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleFormDirty = useCallback(
    (petId: string, dirty: boolean) => {
      setFormDirty(dirty);
      onDirtyChange(petId, dirty);
    },
    [onDirtyChange]
  );

  const handleEditToggle = (trigger: HTMLButtonElement) => {
    setConfirmDelete(false);
    if (!isEditing) {
      setIsEditing(true);
      return;
    }
    // Leaving with edits asks App to show the shared unsaved-changes guard.
    if (formDirty) {
      onRequestCancelEdit(pet.id, trigger);
      return;
    }
    setIsEditing(false);
  };

  const formattedDob = pet.dob ? formatShortDate(pet.dob) : '';
  const ageText = formattedDob ? formatPetAge(pet.dob, todayYmd) : '';
  const sexLabel =
    pet.sex === 'female' ? 'Female' : pet.sex === 'male' ? 'Male' : 'Unknown';

  return (
    <article className="passport-card sheet-card">
      <header className="passport-card__top-band">
        <div className="passport-card__top-left">
          <span className="passport-card__caption mono">
            ANIMAL HEALTH PASSPORT
          </span>
          <span className="passport-card__species-stamp mono">
            {pet.species.toUpperCase()}
          </span>
        </div>

        <button
          type="button"
          className="btn-paper passport-card__edit-toggle"
          aria-label={
            isEditing ? `Cancel editing ${pet.name}` : `Edit profile of ${pet.name}`
          }
          disabled={photoBusy}
          onClick={(event) => handleEditToggle(event.currentTarget)}
        >
          {isEditing ? (
            <>
              <X size={14} aria-hidden="true" />
              <span>Cancel</span>
            </>
          ) : (
            <>
              <Edit3 size={14} aria-hidden="true" />
              <span>Edit profile</span>
            </>
          )}
        </button>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="passport-file-input"
        onChange={handlePhotoSelect}
      />

      {isEditing ? (
        <PassportEditForm
          pet={pet}
          todayYmd={todayYmd}
          napMode={napMode}
          onDone={() => {
            pendingFocusRef.current = 'heading';
            setIsEditing(false);
          }}
          onDirtyChange={handleFormDirty}
        />
      ) : (
        <div className="passport-card__body">
          <div className="passport-card__identity">
            <button
              type="button"
              className="passport-photo-frame passport-photo-btn"
              aria-label={`${pet.photo ? 'Change' : 'Add'} photo for ${pet.name}`}
              onClick={() => fileInputRef.current?.click()}
              title="Click to upload or replace pet photo"
              disabled={photoBusy}
            >
              {pet.photo ? (
                <img
                  src={pet.photo}
                  alt={pet.name}
                  className="passport-photo-img"
                />
              ) : (
                <SpeciesEmblem species={pet.species} />
              )}
              <span className="passport-photo-hint mono">
                <Camera size={11} aria-hidden="true" />
                <span>{photoBusy ? '...' : 'Photo'}</span>
              </span>
            </button>

            <div className="passport-card__fields">
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="passport-card__name"
              >
                {pet.name}
              </h3>
              <p className="passport-card__breed">
                {pet.breed || 'Breed not specified'}
              </p>

              <dl className="passport-meta mono">
                <div className="passport-meta__item">
                  <dt>DOB / AGE</dt>
                  <dd>
                    {formattedDob
                      ? `${formattedDob}${ageText ? ` (${ageText})` : ''}`
                      : 'Not recorded'}
                  </dd>
                </div>

                <div className="passport-meta__item">
                  <dt>SEX</dt>
                  <dd>
                    {sexLabel}
                    {pet.neutered ? ' · Spayed / neutered' : ''}
                  </dd>
                </div>

                <div className="passport-meta__item">
                  <dt>MICROCHIP ID</dt>
                  <dd className="passport-chip-row">
                    <span>{pet.microchip_id || 'Not recorded'}</span>
                    {pet.microchip_id && (
                      <button
                        type="button"
                        className="passport-copy-btn mono"
                        aria-label={`${copiedId ? 'Copied' : 'Copy'} microchip ID of ${pet.name}`}
                        onClick={() => void handleCopyMicrochip()}
                      >
                        {copiedId ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div
            className={`passport-allergy-banner${
              pet.allergies.length > 0 ? ' has-allergies' : ''
            }`}
          >
            <div className="passport-allergy-banner__label mono">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>ALLERGIES</span>
            </div>
            {pet.allergies.length > 0 ? (
              <div className="passport-allergy-banner__tags">
                {pet.allergies.map((allergy) => (
                  <span key={allergy} className="passport-allergy-tag mono">
                    {allergy}
                  </span>
                ))}
              </div>
            ) : (
              <span className="passport-allergy-banner__none">
                Not recorded
              </span>
            )}
          </div>

          <div className="passport-vet-notes">
            <div className="passport-vet-box">
              <span className="passport-vet-box__label mono">PRIMARY VET</span>
              <span className="passport-vet-box__name">
                {pet.vet_name || 'Not recorded'}
              </span>
              {pet.vet_phone && (
                <a
                  href={`tel:${pet.vet_phone}`}
                  className="passport-vet-box__phone mono"
                >
                  <Phone size={12} aria-hidden="true" />
                  <span>{pet.vet_phone}</span>
                </a>
              )}
            </div>

            {pet.notes && (
              <div className="passport-notes-box">
                <span className="passport-vet-box__label mono">
                  CLINICAL NOTES
                </span>
                <p className="passport-notes-box__text">{pet.notes}</p>
              </div>
            )}
          </div>

          <footer className="passport-card__footer">
            {confirmDelete ? (
              <div className="passport-delete-confirm">
                <span className="passport-delete-confirm__prompt">
                  Delete {pet.name}? Their vaccines, meds, dose history and
                  weights are deleted too.
                </span>
                <button
                  type="button"
                  className="passport-delete-confirm__yes mono"
                  aria-label={isSaving ? undefined : `Delete ${pet.name} for good`}
                  disabled={isSaving}
                  onClick={() => void save(() => deletePet(pet.id))}
                >
                  {isSaving ? 'Deleting...' : 'Delete'}
                </button>
                <button
                  type="button"
                  className="passport-delete-confirm__no mono"
                  aria-label={`Cancel deleting ${pet.name}`}
                  autoFocus
                  onClick={() => {
                    pendingFocusRef.current = 'delete';
                    setConfirmDelete(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                ref={deleteBtnRef}
                type="button"
                className="btn-paper passport-delete-btn"
                aria-label={`Delete ${pet.name}`}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>Delete</span>
              </button>
            )}
          </footer>
        </div>
      )}
    </article>
  );
}

export function PetPassportView({
  pets,
  todayYmd,
  napMode,
  onAddPet,
  onDirtyChange = ignoreDirtyChange,
  onRequestCancelEdit = ignoreCancelRequest,
  discardEditRequest = null,
}: PetPassportViewProps) {
  const [dirtyPetIds, setDirtyPetIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const reportPetDirty = useCallback((petId: string, dirty: boolean) => {
    setDirtyPetIds((previous) => {
      if (previous.has(petId) === dirty) return previous;
      const next = new Set(previous);
      if (dirty) next.add(petId);
      else next.delete(petId);
      return next;
    });
  }, []);
  const isDirty = dirtyPetIds.size > 0;

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(
    () => () => {
      onDirtyChange(false);
    },
    [onDirtyChange]
  );

  return (
    <div className="passport-view">
      <header className="passport-view__header">
        <div className="passport-view__title-group">
          <h2 tabIndex={-1} className="passport-view__title">
            Pet passport &amp; profile
          </h2>
          <span className="passport-view__count mono">
            {pets.length} PET{pets.length === 1 ? '' : 'S'}
          </span>
        </div>

        <button
          type="button"
          className="btn-ink passport-view__add-btn"
          onClick={onAddPet}
        >
          <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
          <span>Add pet</span>
        </button>
      </header>

      <div className="passport-list">
        {pets.map((pet) => (
          <PassportCard
            key={pet.id}
            pet={pet}
            todayYmd={todayYmd}
            napMode={napMode}
            onDirtyChange={reportPetDirty}
            onRequestCancelEdit={onRequestCancelEdit}
            discardEditRequest={discardEditRequest}
          />
        ))}
      </div>
    </div>
  );
}
