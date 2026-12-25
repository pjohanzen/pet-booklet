import type { WeightUnit } from '../../lib/weight';
import { useWeightEntry } from '../weight/useWeightEntry';
import { DrawerForm, TextField, type QuickAddFormProps } from './fields';

export function WeightForm({
  hidden,
  petId,
  unit,
  todayYmd,
  onClose,
}: QuickAddFormProps & { unit: WeightUnit }) {
  const entry = useWeightEntry(petId, unit, todayYmd);

  const handleSubmit = async () => {
    if (await entry.submit()) onClose();
  };

  return (
    <DrawerForm
      hidden={hidden}
      error={entry.error}
      isSaving={entry.isSaving}
      submitLabel="Log Weight"
      onSubmit={() => void handleSubmit()}
      onCancel={onClose}
    >
      <div className="drawer-grid-2">
        <TextField
          label={`Weight (${unit}) *`}
          mono
          inputMode="decimal"
          autoComplete="off"
          placeholder={unit === 'lb' ? 'e.g. 10.5' : 'e.g. 4.75'}
          value={entry.weight}
          onChange={(event) => entry.setWeight(event.target.value)}
          required
        />
        <TextField
          label="Date Recorded"
          mono
          type="date"
          max={todayYmd}
          value={entry.date}
          onChange={(event) => entry.setDate(event.target.value)}
        />
      </div>

      <TextField
        label="Visit / Scale Note"
        placeholder="e.g. Morning weigh-in before breakfast"
        value={entry.note}
        onChange={(event) => entry.setNote(event.target.value)}
      />
    </DrawerForm>
  );
}
