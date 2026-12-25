import { useState } from 'react';
import { createWeightLog } from '../../db/hooks';
import { isPlausibleDate } from '../../lib/dates';
import { parseWeightInput, type WeightUnit } from '../../lib/weight';
import { useSaver } from '../layout/Notice';

/** State and saving of one weigh-in, typed in the owner's unit. */
export function useWeightEntry(
  petId: string,
  unit: WeightUnit,
  todayYmd: string
) {
  const { isSaving, save } = useSaver();
  const [weight, setWeight] = useState('');
  // Null means today, also when the booklet stays open past midnight.
  const [chosenDate, setDate] = useState<string | null>(null);
  const date = chosenDate ?? todayYmd;
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<boolean> => {
    const parsed = parseWeightInput(weight, unit);
    const problem = !parsed.ok
      ? parsed.error
      : !date
        ? 'Enter the day of the weigh-in.'
        : !isPlausibleDate(date)
          ? 'Check the year of the weigh-in day.'
          : date > todayYmd
            ? "The day of the weigh-in can't be in the future."
            : null;
    setError(problem);
    if (problem || !parsed.ok) return false;

    const saved = await save(async () => {
      await createWeightLog({
        pet_id: petId,
        weight_kg: parsed.weight_kg,
        recorded_at: date,
        note: note.trim(),
      });
    });
    if (saved) {
      setWeight('');
      setDate(null);
      setNote('');
    }
    return saved;
  };

  return {
    weight,
    setWeight,
    date,
    setDate,
    note,
    setNote,
    error,
    isSaving,
    submit,
  };
}
