import { useState } from 'react';
import { createVaccine, updateVaccine } from '../../db/hooks';
import { addDays, diffDays, isPlausibleDate } from '../../lib/dates';
import {
  getDefaultVaccineIntervalDays,
  getVaccinePresets,
  type VaccinePreset,
} from '../../lib/presets';
import type { PetSpecies, Vaccine } from '../../types/models';
import { useSaver } from '../layout/Notice';
import {
  ChipField,
  DrawerForm,
  NotesField,
  PhotoField,
  TextField,
  type QuickAddFormProps,
} from './fields';

const DEFAULT_INTERVAL_DAYS = 365;

const RECORD_TYPES = [
  { value: 'given', label: 'Already Given' },
  { value: 'due', label: 'Due / Past-Due Booster' },
] as const;

function getInterval(vaccine: Vaccine | undefined): number {
  const own =
    vaccine?.date_given && vaccine.next_due_date
      ? diffDays(vaccine.date_given, vaccine.next_due_date)
      : 0;
  if (own > 0) return own;
  return (
    getDefaultVaccineIntervalDays(vaccine?.name ?? '') ?? DEFAULT_INTERVAL_DAYS
  );
}

export function VaccineForm({
  hidden,
  petId,
  species,
  todayYmd,
  editing,
  onClose,
}: QuickAddFormProps & { species: PetSpecies; editing?: Vaccine }) {
  const { isSaving, save } = useSaver();
  const [error, setError] = useState<string | null>(null);
  const [recordType, setRecordType] = useState<'given' | 'due'>(
    editing && !editing.date_given ? 'due' : 'given'
  );
  const [name, setName] = useState(editing?.name ?? '');
  const [intervalDays, setIntervalDays] = useState(() => getInterval(editing));
  const [dateGiven, setDateGiven] = useState(editing?.date_given ?? todayYmd);
  const [nextDueDate, setNextDueDate] = useState(
    editing
      ? (editing.next_due_date ?? '')
      : addDays(todayYmd, DEFAULT_INTERVAL_DAYS)
  );
  const [clinic, setClinic] = useState(editing?.clinic ?? '');
  const [lotNumber, setLotNumber] = useState(editing?.lot_number ?? '');
  const [photo, setPhoto] = useState(editing?.document_photo ?? null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [notes, setNotes] = useState(editing?.notes ?? '');

  const changeRecordType = (next: 'given' | 'due') => {
    setRecordType(next);
    setNextDueDate(
      next === 'given' && isPlausibleDate(dateGiven)
        ? addDays(dateGiven, intervalDays)
        : todayYmd
    );
  };

  const changeDateGiven = (next: string) => {
    setDateGiven(next);
    // While a year is typed it passes through 0002, 0020 and 0202.
    if (isPlausibleDate(next)) setNextDueDate(addDays(next, intervalDays));
  };

  const applyPreset = (preset: VaccinePreset) => {
    setName(preset.name);
    setIntervalDays(preset.defaultIntervalDays);
    if (recordType === 'given' && isPlausibleDate(dateGiven)) {
      setNextDueDate(addDays(dateGiven, preset.defaultIntervalDays));
    }
  };

  const handleSubmit = async () => {
    const isGiven = recordType === 'given';
    const problem = !name.trim()
      ? 'Enter the name of the vaccine or treatment.'
      : isGiven && !dateGiven
        ? 'Enter the day it was given.'
        : isGiven && !isPlausibleDate(dateGiven)
          ? 'Check the year of the date given.'
          : !isGiven && !nextDueDate
            ? 'Enter the day it is due.'
            : nextDueDate && !isPlausibleDate(nextDueDate)
              ? `Check the year of the ${isGiven ? 'next due date' : 'due date'}.`
              : isGiven && dateGiven > todayYmd
                ? "The day it was given can't be in the future. For an upcoming dose, choose Due / Past-Due Booster."
                : isGiven && nextDueDate && nextDueDate <= dateGiven
                  ? 'The next due date has to be after the day it was given.'
                  : null;
    setError(problem);
    if (problem) return;

    const vaccine = {
      pet_id: petId,
      name: name.trim(),
      date_given: isGiven ? dateGiven : null,
      next_due_date: nextDueDate || null,
      clinic: clinic.trim(),
      lot_number: lotNumber.trim(),
      document_photo: photo,
      notes: notes.trim(),
      stamped_at: isGiven
        ? (editing?.stamped_at ?? new Date().toISOString())
        : null,
    };
    const saved = await save(async () => {
      if (editing) await updateVaccine(editing.id, vaccine);
      else await createVaccine(vaccine);
    });
    if (saved) onClose();
  };

  return (
    <DrawerForm
      hidden={hidden}
      error={error}
      isSaving={isSaving}
      isPhotoBusy={photoBusy}
      submitLabel={editing ? 'Save Changes' : 'Save Vaccine'}
      onSubmit={() => void handleSubmit()}
      onCancel={onClose}
    >
      <div className="drawer-field">
        <span className="drawer-label">Vaccine Presets</span>
        <div className="drawer-chips">
          {getVaccinePresets(species).map((preset) => (
            <button
              key={preset.name}
              type="button"
              className={`drawer-chip${
                name === preset.name ? ' is-selected' : ''
              }`}
              aria-pressed={name === preset.name}
              onClick={() => applyPreset(preset)}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      <ChipField
        label="Record Type"
        options={RECORD_TYPES}
        value={recordType}
        onChange={changeRecordType}
      />

      <TextField
        label="Vaccine Name *"
        placeholder="e.g. Anti-Rabies"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
      />

      <div className="drawer-grid-2">
        {recordType === 'given' && (
          <TextField
            label="Date Given"
            mono
            type="date"
            max={todayYmd}
            value={dateGiven}
            onChange={(event) => changeDateGiven(event.target.value)}
          />
        )}
        <TextField
          label={recordType === 'given' ? 'Next Due Date' : 'Due Date'}
          mono
          type="date"
          value={nextDueDate}
          onChange={(event) => setNextDueDate(event.target.value)}
        />
      </div>

      <div className="drawer-grid-2">
        <TextField
          label="Clinic / Vet"
          placeholder="Clinic name"
          value={clinic}
          onChange={(event) => setClinic(event.target.value)}
        />
        <TextField
          label="Lot / Batch Number"
          mono
          placeholder="e.g. RB-4029A"
          value={lotNumber}
          onChange={(event) => setLotNumber(event.target.value)}
        />
      </div>

      <PhotoField
        label="Sticker / Document Photo"
        value={photo}
        busy={photoBusy}
        onChange={setPhoto}
        onBusyChange={setPhotoBusy}
        onError={setError}
      />

      <NotesField
        value={notes}
        placeholder="Reactions, certificate number, etc."
        onChange={setNotes}
      />
    </DrawerForm>
  );
}
