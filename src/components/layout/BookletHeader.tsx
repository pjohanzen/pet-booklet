import { BookOpen, Download, EyeOff, Moon, Plus, Printer, Settings } from 'lucide-react';
import './BookletHeader.css';

export interface BookletHeaderProps {
  hasPets: boolean;
  napMode: boolean;
  weightUnit: 'kg' | 'lb';
  onOpenQuickAdd: () => void;
  onOpenVetSheet: () => void;
  onExportIcs: () => void;
  onToggleNapMode: () => void;
  onToggleWeightUnit: () => void;
  onOpenSettings: () => void;
}

export function BookletHeader({
  hasPets,
  napMode,
  weightUnit,
  onOpenQuickAdd,
  onOpenVetSheet,
  onExportIcs,
  onToggleNapMode,
  onToggleWeightUnit,
  onOpenSettings,
}: BookletHeaderProps) {
  return (
    <header className="booklet-header no-print">
      <div className="booklet-header__brand">
        <div className="booklet-header__icon" aria-hidden="true">
          <BookOpen size={20} strokeWidth={1.85} />
        </div>
        <div className="booklet-header__titles">
          <h1 className="booklet-header__title">Pet Booklet</h1>
          <span className="booklet-header__subtitle mono">LOCAL VET RECORD</span>
        </div>
      </div>

      <div className="booklet-header__actions">
        <button
          type="button"
          className={`btn-paper booklet-header__btn booklet-header__nap${
            napMode ? ' is-active' : ''
          }`}
          aria-pressed={napMode}
          onClick={onToggleNapMode}
          title={napMode ? 'Wake cat mascot' : 'Let cat nap'}
        >
          {napMode ? (
            <Moon size={15} strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <EyeOff size={15} strokeWidth={1.85} aria-hidden="true" />
          )}
          <span>{napMode ? 'Cat napping' : 'Let cat nap'}</span>
        </button>

        {hasPets && (
          <>
            <button
              type="button"
              className="btn-paper booklet-header__btn booklet-header__unit mono"
              onClick={onToggleWeightUnit}
              aria-label={`Switch weight unit (currently ${weightUnit})`}
              title="Toggle weight unit (kg / lb)"
            >
              {weightUnit}
            </button>

            <button
              type="button"
              className="btn-paper booklet-header__btn"
              onClick={onExportIcs}
            >
              <Download size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>Add to calendar</span>
            </button>

            <button
              type="button"
              className="btn-paper booklet-header__btn"
              onClick={onOpenVetSheet}
            >
              <Printer size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>Vet Sheet</span>
            </button>
          </>
        )}

        <button
          type="button"
          className="btn-paper booklet-header__btn"
          onClick={onOpenSettings}
          title="Booklet settings & data management"
          aria-label="Open settings"
        >
          <Settings size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          className="btn-ink booklet-header__btn booklet-header__log"
          onClick={onOpenQuickAdd}
        >
          <Plus size={16} strokeWidth={2.1} aria-hidden="true" />
          <span>Log</span>
        </button>
      </div>
    </header>
  );
}
