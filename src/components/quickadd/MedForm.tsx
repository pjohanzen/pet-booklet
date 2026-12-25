import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { createMedication, updateMedication } from '../../db/hooks';
import { isPlausibleDate } from '../../lib/dates';
import {
  DEFAULT_TIMES_BY_FREQUENCY,
  FREQUENCY_LABELS,
  MEDICATION_PRESETS,
  type MedicationPreset,
} from '../../lib/presets';
import type {
  Medication,
  MedicationCategory,
  MedicationFrequency,
} from '../../types/models';
import { useSaver } from '../layout/Notice';
import {
  ChipField,
  DrawerForm,
  NotesField,
  TextField,
  type QuickAddFormProps,
} from './fields';

const CATEGORY_OPTIONS = [
  { value: 'medication', label: 'Medication' },
  { value: 'preventative', label: 'Preventative' },
] as const;

const FREQUENCY_OPTIONS = (
  ['daily', 'twice_daily', 'every_8h', 'monthly', 'custom_days'] as const
).map((value) => ({ value, label: FREQUENCY_LABELS[value] }));

export function MedForm({
  hidden,
  petId,
  todayYmd,
  editing,
  onClose,
}: QuickAddFormProps & { editing?: Medication }) {
  const { isSaving, save } = useSaver();
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<MedicationCategory>(
    editing?.category ?? 'medication'
  );
  const [name, setName] = useState(editing?.name ?? '');
  const [dosage, setDosage] = useState(editing?.dosage ?? '');
  const [frequency, setFrequency] = useState<MedicationFrequency>(
    editing?.frequency_type ?? 'daily'
  );
  const [intervalText, setIntervalText] = useState(
    String(editing?.custom_interval_days ?? 7)
  );
  const [times, setTimes] = useState<string[]>(
    editing?.schedule_times.length
      ? editing.schedule_times
      : DEFAULT_TIMES_BY_FREQUENCY.daily
  );
  const [startDate, setStartDate] = useState(editing?.start_date ?? todayYmd);
  const [endDate, setEndDate] = useState(editing?.end_date ?? '');
  const [notes, setNotes] = useState(editing?.notes ?? '');

  const changeFrequency = (next: MedicationFrequency) => {
    setFrequency(next);
    setTimes(DEFAULT_TIMES_BY_FREQUENCY[next]);
  };

  const applyPreset = (preset: MedicationPreset) => {
    setCategory(preset.category);
    setName(preset.name);
    setDosage(preset.defaultDosage);
    setFrequency(preset.frequency_type);
    setTimes(preset.defaultTimes);
  };

  const handleSubmit = async () => {
    const schedule_times = [...new Set(times.filter(Boolean))].sort();
    const interval = Number(intervalText);
    const problem = !name.trim()
      ? 'Enter the name of the medication or preventative.'
      : schedule_times.length === 0
        ? 'Add at least one time.'
        : frequency === 'custom_days' &&
            !(Number.isInteger(interval) && interval >= 1 && interval <= 3650)
          ? 'Enter how many days apart the doses are, as a whole number.'
          : !startDate
            ? 'Enter the day of the first dose.'
            : !isPlausibleDate(startDate)
              ? 'Check the year of the start date.'
              : endDate && !isPlausibleDate(endDate)
                ? 'Check the year of the end date.'
                : endDate && endDate < startDate
                  ? "The end date can't be before the start date."
                  : null;
    setError(problem);
    if (problem) return;

    const medication = {
      pet_id: petId,
      name: name.trim(),
      category,
      dosage: dosage.trim(),
      frequency_type: frequency,
      schedule_times,
      custom_interval_days: frequency === 'custom_days' ? interval : undefined,
      start_date: startDate,
      end_date: endDate || null,
      notes: notes.trim(),
    };
    const saved = await save(async () => {
      // When editing, `active` is left alone: the copy here may be stale.
      if (editing) await updateMedication(editing.id, medication);
      else await createMedication({ ...medication, active: true });
    });
    if (saved) onClose();
  };

  return (
    <DrawerForm
      hidden={hidden}
      error={error}
      isSaving={isSaving}
      submitLabel={editing ? 'Save Changes' : 'Save Medication'}
      onSubmit={() => void handleSubmit()}
      onCancel={onClose}
    >
      {!editing && (
        <div className="drawer-field">
          <span className="drawer-label">Quick Presets</span>
          <div className="drawer-chips">
            {MEDICATION_PRESETS.map((preset) => (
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
      )}

      <ChipField
        label="Category"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={setCategory}
      />

      <div className="drawer-grid-2">
        <TextField
          label="Name *"
          placeholder="e.g. Amoxicillin"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <TextField
          label="Dosage"
          mono
          placeholder="e.g. 0.5 tab"
          value={dosage}
          onChange={(event) => setDosage(event.target.value)}
        />
      </div>

      <ChipField
        label="Frequency"
        options={FREQUENCY_OPTIONS}
        value={frequency}
        onChange={changeFrequency}
      />

      {frequency === 'custom_days' && (
        <TextField
          label="Every few days"
          mono
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={intervalText}
          onChange={(event) => setIntervalText(event.target.value)}
        />
      )}

      <div className="drawer-field">
        <span className="drawer-label">Scheduled Times</span>
        <div className="drawer-times-list">
          {times.map((time, index) => (
            <div key={index} className="drawer-time-chip">
              <input
                type="time"
                className="drawer-time-input mono"
                aria-label={`Dose time ${index + 1}`}
                value={time}
                onChange={(event) =>
                  setTimes(
                    times.map((other, i) =>
                      i === index ? event.target.value : other
                    )
                  )
                }
              />
              {times.length > 1 && (
                <button
                  type="button"
                  className="drawer-time-remove"
                  aria-label={`Remove dose time ${index + 1}`}
                  onClick={() => setTimes(times.filter((_, i) => i !== index))}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="btn-paper drawer-add-time-btn"
            onClick={() => setTimes([...times, '12:00'])}
          >
            <Plus size={14} aria-hidden="true" />
            <span>Add time</span>
          </button>
        </div>
      </div>

      <div className="drawer-grid-2">
        <TextField
          label="Start Date"
          mono
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <TextField
          label="End Date (Optional)"
          mono
          type="date"
          min={startDate || undefined}
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
        />
      </div>

      <NotesField
        value={notes}
        placeholder="Give with food, refrigeration, etc."
        onChange={setNotes}
      />
    </DrawerForm>
  );
}
