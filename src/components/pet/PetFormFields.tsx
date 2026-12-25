import { useId } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { ChipField, NotesField, TextField } from '../quickadd/fields';
import { PetMascotCustomizer } from './PetMascotCustomizer';
import type { PetForm } from './usePetForm';
import '../quickadd/QuickAddDrawer.css';
import './PetFormFields.css';

const SPECIES = [
  { value: 'cat', label: 'Cat' },
  { value: 'dog', label: 'Dog' },
  { value: 'other', label: 'Other' },
] as const;

const SEXES = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'unknown', label: 'Unknown' },
] as const;

export function PetFormFields({ form, napMode }: { form: PetForm; napMode: boolean }) {
  const { fields, set } = form;
  const allergyId = useId();

  return (
    <>
      <div className="pet-form__group">
        <h3 className="pet-form__heading">Required basics</h3>

        <TextField
          label="Pet name *"
          name="pet-name"
          placeholder="e.g. Miso"
          required
          data-autofocus
          value={fields.name}
          onChange={(e) => set({ name: e.target.value })}
        />

        <div className="drawer-grid-2">
          <ChipField
            label="Species"
            options={SPECIES}
            value={fields.species}
            onChange={form.setSpecies}
          />
          <ChipField
            label="Sex"
            options={SEXES}
            value={fields.sex}
            onChange={(sex) => set({ sex })}
          />
        </div>

        <div className="drawer-grid-2">
          <TextField
            label="Breed"
            placeholder="e.g. Domestic Shorthair"
            value={fields.breed}
            onChange={(e) => set({ breed: e.target.value })}
          />
          <TextField
            label="Date of birth"
            type="date"
            mono
            max={form.todayYmd}
            value={fields.dob}
            onChange={(e) => set({ dob: e.target.value })}
          />
        </div>

        <label className="pet-form__checkbox">
          <input
            type="checkbox"
            checked={fields.neutered}
            onChange={(e) => set({ neutered: e.target.checked })}
          />
          <span>Spayed / neutered</span>
        </label>
      </div>

      <div className="pet-form__group pet-form__group--optional">
        <h3 className="pet-form__heading">
          Passport, allergies &amp; vet details (optional)
        </h3>

        <TextField
          label="Microchip ID"
          mono
          placeholder="15-digit ISO ID"
          value={fields.microchip_id}
          onChange={(e) => set({ microchip_id: e.target.value })}
        />

        <div className="drawer-field">
          <label className="drawer-label" htmlFor={allergyId}>
            Allergies
          </label>
          <div className="pet-form__allergy-add">
            <input
              id={allergyId}
              type="text"
              className="drawer-input"
              placeholder="e.g. Chicken, Penicillin"
              value={form.allergyDraft}
              onChange={(e) => form.setAllergyDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  form.addAllergy();
                }
              }}
            />
            <button type="button" className="btn-paper" onClick={form.addAllergy}>
              Add
            </button>
          </div>
          {fields.allergies.length > 0 && (
            <div className="pet-form__tags">
              {fields.allergies.map((tag) => (
                <span key={tag} className="pet-form__tag">
                  <span>{tag}</span>
                  <button
                    type="button"
                    aria-label={`Remove allergy ${tag}`}
                    onClick={() =>
                      set({ allergies: fields.allergies.filter((item) => item !== tag) })
                    }
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="drawer-field">
          <span className="drawer-label">Pet photo</span>
          <div className="drawer-photo-row">
            <label className="btn-paper drawer-upload-btn">
              <Upload size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>
                {form.photoBusy
                  ? 'Processing...'
                  : fields.photo
                    ? 'Change photo'
                    : 'Upload photo'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="visually-hidden"
                disabled={form.photoBusy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void form.choosePhoto(file);
                }}
              />
            </label>
            {fields.photo && (
              <>
                <div className="drawer-photo-preview">
                  <img src={fields.photo} alt="Pet preview" />
                </div>
                <button
                  type="button"
                  className="btn-paper drawer-upload-btn"
                  onClick={() => set({ photo: null })}
                >
                  <Trash2 size={14} strokeWidth={1.85} aria-hidden="true" />
                  <span>Remove photo</span>
                </button>
              </>
            )}
          </div>
        </div>

        <PetMascotCustomizer
          value={fields.mascotAppearance}
          hasPhoto={Boolean(fields.photo)}
          isSampling={form.isSampling}
          napMode={napMode}
          onChange={(mascotAppearance) => set({ mascotAppearance })}
          onResample={() => void form.resample()}
        />

        <div className="drawer-grid-2">
          <TextField
            label="Primary vet / clinic"
            placeholder="Clinic or Dr. name"
            value={fields.vet_name}
            onChange={(e) => set({ vet_name: e.target.value })}
          />
          <TextField
            label="Vet phone"
            type="tel"
            mono
            placeholder="+63 ..."
            value={fields.vet_phone}
            onChange={(e) => set({ vet_phone: e.target.value })}
          />
        </div>

        <NotesField
          value={fields.notes}
          placeholder="Temperament, diet, or clinic notes"
          onChange={(notes) => set({ notes })}
        />
      </div>
    </>
  );
}
