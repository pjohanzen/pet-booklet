import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { deleteWeightLog } from '../../db/hooks';
import { formatShortDate } from '../../lib/dates';
import { formatWeight, formatWeightDelta, type WeightUnit } from '../../lib/weight';
import type { Pet, WeightLog } from '../../types/models';
import { useSaver } from '../layout/Notice';
import { useWeightEntry } from './useWeightEntry';
import { WeightScrubberChart } from './WeightScrubberChart';
import './WeightLogView.css';

const INITIAL_WEIGHT_LIMIT = 40;

export interface WeightLogViewProps {
  pets: Pet[];
  activePetId: string | 'all';
  /** Oldest first. */
  weightLogs: WeightLog[];
  unit: WeightUnit;
  todayYmd: string;
  onOpenQuickAdd: (petId: string) => void;
}

export function WeightLogView({
  pets,
  activePetId,
  weightLogs,
  unit,
  todayYmd,
  onOpenQuickAdd,
}: WeightLogViewProps) {
  const [chosenPetId, setChosenPetId] = useState('');
  const wantedPetId = activePetId === 'all' ? chosenPetId : activePetId;
  const pet = pets.find((p) => p.id === wantedPetId) ?? pets[0];

  if (!pet) return null;

  const petLogs = weightLogs.filter((w) => w.pet_id === pet.id);

  return (
    <div className="weight-view">
      <header className="weight-view__header">
        <div className="weight-view__title-group">
          <h2 className="weight-view__title">Weight Chart — {pet.name}</h2>
          <span className="weight-view__count mono">
            {petLogs.length} ENTR{petLogs.length === 1 ? 'Y' : 'IES'} ({unit})
          </span>
        </div>

        <button
          type="button"
          className="btn-paper weight-view__drawer-btn"
          onClick={() => onOpenQuickAdd(pet.id)}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          <span>Quick Add</span>
        </button>
      </header>

      {activePetId === 'all' && pets.length > 1 && (
        <div
          className="weight-pet-selector"
          role="group"
          aria-label="Select pet for weight chart"
        >
          {pets.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={option.id === pet.id}
              className={`weight-pet-pill${option.id === pet.id ? ' is-active' : ''}`}
              onClick={() => setChosenPetId(option.id)}
            >
              {option.name}
            </button>
          ))}
        </div>
      )}

      <WeightScrubberChart logs={petLogs} unit={unit} />

      <WeightInlineForm
        key={pet.id}
        petId={pet.id}
        unit={unit}
        todayYmd={todayYmd}
      />

      {petLogs.length > 0 && <WeightLedger logs={petLogs} unit={unit} />}
    </div>
  );
}

function WeightInlineForm({
  petId,
  unit,
  todayYmd,
}: {
  petId: string;
  unit: WeightUnit;
  todayYmd: string;
}) {
  const entry = useWeightEntry(petId, unit, todayYmd);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void entry.submit();
  };

  return (
    <form
      className="weight-inline-form sheet-card"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="weight-inline-form__fields">
        <label className="weight-field">
          <span className="weight-field__label mono">WEIGHT ({unit})</span>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={unit === 'lb' ? 'e.g. 10.5' : 'e.g. 4.75'}
            value={entry.weight}
            onChange={(e) => entry.setWeight(e.target.value)}
            className="weight-field__input mono"
          />
        </label>

        <label className="weight-field">
          <span className="weight-field__label mono">DATE</span>
          <input
            type="date"
            max={todayYmd}
            value={entry.date}
            onChange={(e) => entry.setDate(e.target.value)}
            className="weight-field__input mono"
          />
        </label>

        <label className="weight-field">
          <span className="weight-field__label mono">NOTE (OPTIONAL)</span>
          <input
            type="text"
            placeholder="Annual checkup, home scale..."
            value={entry.note}
            onChange={(e) => entry.setNote(e.target.value)}
            className="weight-field__input"
          />
        </label>

        <div className="weight-inline-form__submit">
          <button
            type="submit"
            className="btn-ink weight-inline-form__btn"
            disabled={entry.isSaving}
          >
            <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
            <span>{entry.isSaving ? 'Saving...' : 'Log Weight'}</span>
          </button>
        </div>
      </div>

      {entry.error && (
        <p className="weight-inline-form__error" role="alert">
          {entry.error}
        </p>
      )}
    </form>
  );
}

function WeightLedger({ logs, unit }: { logs: WeightLog[]; unit: WeightUnit }) {
  const { isSaving, save } = useSaver();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // Focus goes back to the row's delete button after "Keep".
  const [keptId, setKeptId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const rows = logs
    .map((log, idx) => ({
      log,
      previous: idx > 0 ? logs[idx - 1] : null,
    }))
    .reverse();
  const visibleRows = showAll ? rows : rows.slice(0, INITIAL_WEIGHT_LIMIT);

  return (
    <section className="weight-ledger">
      <header className="weight-ledger__header">
        <h3 className="weight-ledger__title">Weigh-In Ledger</h3>
        <span className="weight-ledger__sub mono">NEWEST FIRST</span>
      </header>

      <div className="weight-ledger-table-wrap">
        <table className="weight-ledger-table">
          <thead>
            <tr className="mono">
              <th>Date</th>
              <th>Weight</th>
              <th>Change</th>
              <th>Note</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {visibleRows.map(({ log, previous }) => {
              const name = `${formatWeight(log.weight_kg, unit)} weigh-in from ${formatShortDate(log.recorded_at)}`;
              return (
                <tr key={log.id}>
                  <td className="mono weight-ledger-table__date">
                    {formatShortDate(log.recorded_at)}
                  </td>
                  <td className="mono weight-ledger-table__val">
                    {formatWeight(log.weight_kg, unit)}
                  </td>
                  <td className="mono weight-ledger-table__delta">
                    {previous
                      ? formatWeightDelta(
                          previous.weight_kg,
                          log.weight_kg,
                          unit
                        )
                      : 'Baseline'}
                  </td>
                  <td className="weight-ledger-table__note">
                    {log.note || '—'}
                  </td>
                  <td className="weight-ledger-table__actions">
                    {confirmId === log.id ? (
                      <div className="weight-delete-confirm">
                        <button
                          type="button"
                          className="weight-delete-confirm__yes mono"
                          disabled={isSaving}
                          aria-label={`Confirm delete of ${name}`}
                          onClick={() =>
                            void save(() => deleteWeightLog(log.id))
                          }
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          className="weight-delete-confirm__no mono"
                          autoFocus
                          onClick={() => {
                            setKeptId(log.id);
                            setConfirmId(null);
                          }}
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="weight-delete-btn"
                        autoFocus={keptId === log.id}
                        aria-label={`Delete ${name}`}
                        onClick={() => setConfirmId(log.id)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {logs.length > INITIAL_WEIGHT_LIMIT && (
        <div className="weight-ledger__more">
          <button
            type="button"
            className="btn-paper weight-ledger__more-btn"
            aria-expanded={showAll}
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll
              ? `Show recent ${INITIAL_WEIGHT_LIMIT}`
              : `Show all ${logs.length} weigh-ins`}
          </button>
        </div>
      )}
    </section>
  );
}
