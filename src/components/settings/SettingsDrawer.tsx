import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Download,
  Moon,
  Scale,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { clearAllPetData } from '../../db/hooks';
import {
  downloadBackup,
  parseBackup,
  restoreBackup,
  type BackupFile,
} from '../../lib/backup';
import { formatShortDate, toLocalDateKey } from '../../lib/dates';
import type { WeightUnit } from '../../lib/weight';
import { useBackdropClose } from '../../utils/useBackdropClose';
import { useDialog } from '../../utils/useDialog';
import { useNotice, useSaver } from '../layout/Notice';
import './SettingsDrawer.css';

export interface SettingsDrawerProps {
  isOpen: boolean;
  napMode: boolean;
  weightUnit: WeightUnit;
  hasStoredData: boolean;
  onClose: () => void;
  onToggleNapMode: () => void;
  onToggleWeightUnit: () => void;
  onDataReplaced: () => void;
}

function describeContents({ data }: BackupFile): string {
  const count = (n: number, one: string, many = `${one}s`) =>
    `${n} ${n === 1 ? one : many}`;
  return [
    count(data.pets.length, 'pet'),
    count(data.vaccines.length, 'vaccine'),
    count(data.medications.length, 'medication'),
    count(data.weight_logs.length, 'weight entry', 'weight entries'),
  ].join(', ');
}

function SettingsPanel({
  napMode,
  weightUnit,
  hasStoredData,
  onClose,
  onToggleNapMode,
  onToggleWeightUnit,
  onDataReplaced,
}: SettingsDrawerProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { isSaving, save } = useSaver();
  const { showInfo } = useNotice();
  // Closing is ignored while data is being replaced or cleared.
  const close = () => {
    if (!isSaving) onClose();
  };
  const dialogRef = useDialog(close);
  const backdropHandlers = useBackdropClose(close);

  const [exportedName, setExportedName] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [confirmingWipe, setConfirmingWipe] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLButtonElement>(null);
  // The button that opened a confirmation gets focus back once it is shown again.
  const returnFocusRef = useRef<RefObject<HTMLElement> | null>(null);

  useEffect(() => {
    if (pending) restoreRef.current?.focus();
  }, [pending]);

  useEffect(() => {
    if (pending || confirmingWipe) return;
    returnFocusRef.current?.current?.focus();
    returnFocusRef.current = null;
  }, [pending, confirmingWipe]);

  const canConfirmWipe = confirmText.trim().toUpperCase() === 'DELETE';

  const cancelWipe = () => {
    returnFocusRef.current = wipeRef;
    setConfirmingWipe(false);
    setConfirmText('');
  };

  const cancelRestore = () => {
    returnFocusRef.current = fileRef;
    setPending(null);
  };

  const handleExport = async () => {
    setExportedName(null);
    setExportError(null);
    try {
      const { filename, problem } = await downloadBackup();
      if (problem) setExportError(`Saved, but this file can't be restored: ${problem}`);
      else setExportedName(filename);
    } catch {
      setExportError("The backup couldn't be exported. Reload the page and try again.");
    }
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const result = parseBackup(await file.text());
      if (result.ok) {
        cancelWipe();
        returnFocusRef.current = null;
        setPending(result.backup);
      } else {
        setImportError(result.error);
      }
    } catch {
      setImportError("This file couldn't be read. Nothing was changed.");
    } finally {
      // So that choosing the same file again is noticed.
      input.value = '';
    }
  };

  const handleRestore = async (backup: BackupFile) => {
    if (!(await save(() => restoreBackup(backup)))) return;
    showInfo(`Backup restored: ${describeContents(backup)}.`);
    onDataReplaced();
    onClose();
  };

  const handleWipe = async () => {
    if (!canConfirmWipe) return;
    if (!(await save(clearAllPetData))) return;
    onDataReplaced();
    onClose();
  };

  return (
    <motion.div
      className="settings-drawer-backdrop no-print"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
      {...backdropHandlers}
    >
      <motion.aside
        ref={dialogRef}
        tabIndex={-1}
        className="settings-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Booklet settings"
        initial={prefersReducedMotion ? false : { x: 24 }}
        animate={{ x: 0 }}
        exit={prefersReducedMotion ? undefined : { x: 24 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
      >
        <div className="settings-drawer__header">
          <div className="settings-drawer__title-group">
            <Settings size={17} strokeWidth={2} aria-hidden="true" />
            <div>
              <h2 className="settings-drawer__title">Booklet Settings</h2>
              <p className="settings-drawer__subtitle mono">
                LOCAL PREFERENCES &amp; STORAGE
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-paper settings-drawer__close"
            onClick={close}
            disabled={isSaving}
            aria-label="Close settings"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="settings-drawer__body">
          <section className="settings-section" aria-labelledby="settings-prefs-heading">
            <h3 id="settings-prefs-heading" className="settings-section__label mono">
              Display Preferences
            </h3>
            <div className="settings-pref-list">
              <div className="settings-pref-row">
                <div className="settings-pref-row__info">
                  <span className="settings-pref-row__name">
                    <Moon size={14} strokeWidth={2} aria-hidden="true" />
                    Let cat nap
                  </span>
                  <span className="settings-pref-row__hint">
                    Use static mascot illustrations instead of animated loops.
                  </span>
                </div>
                <button
                  type="button"
                  className={`btn-paper settings-pref-row__toggle mono ${napMode ? 'is-active' : ''}`}
                  onClick={onToggleNapMode}
                  aria-label="Let cat nap"
                  aria-pressed={napMode}
                >
                  {napMode ? 'On' : 'Off'}
                </button>
              </div>

              <div className="settings-pref-row">
                <div className="settings-pref-row__info">
                  <span className="settings-pref-row__name">
                    <Scale size={14} strokeWidth={2} aria-hidden="true" />
                    Weight unit
                  </span>
                  <span className="settings-pref-row__hint">
                    Display and log weights in kilograms or pounds.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-paper settings-pref-row__toggle mono"
                  onClick={onToggleWeightUnit}
                  aria-label={`Weight unit: ${weightUnit}. Switch to ${weightUnit === 'kg' ? 'lb' : 'kg'}`}
                >
                  {weightUnit.toUpperCase()}
                </button>
              </div>
            </div>
          </section>

          <section className="settings-section" aria-labelledby="settings-data-heading">
            <h3 id="settings-data-heading" className="settings-section__label mono">
              Your data
            </h3>
            <p className="settings-data__desc">
              Your booklet is stored only in this browser. Export a backup to keep a
              copy or to move it to another device.
            </p>

            {pending ? (
              <div
                ref={restoreRef}
                tabIndex={-1}
                className="settings-restore-box"
                role="group"
                aria-labelledby="settings-restore-title"
                aria-describedby="settings-restore-details"
              >
                <h4 id="settings-restore-title" className="settings-restore-box__title">
                  Restore this backup?
                </h4>
                <div id="settings-restore-details">
                  <p className="settings-restore-box__text">
                    Exported{' '}
                    {formatShortDate(toLocalDateKey(new Date(pending.exported_at)))}.
                    It contains {describeContents(pending)}.
                  </p>
                  {hasStoredData && (
                    <p className="settings-restore-box__text">
                      <strong>Everything now in your booklet will be replaced.</strong>
                    </p>
                  )}
                </div>
                <div className="settings-actions settings-actions--end">
                  <button
                    type="button"
                    className="btn-paper settings-btn"
                    onClick={cancelRestore}
                    disabled={isSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-ink settings-btn"
                    onClick={() => void handleRestore(pending)}
                    disabled={isSaving}
                  >
                    {hasStoredData ? 'Replace my booklet' : 'Restore backup'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="settings-actions">
                <button
                  type="button"
                  className="btn-paper settings-btn"
                  onClick={() => void handleExport()}
                >
                  <Download size={14} strokeWidth={2} aria-hidden="true" />
                  Export backup
                </button>
                <label className="btn-paper settings-btn">
                  <Upload size={14} strokeWidth={2} aria-hidden="true" />
                  Import backup
                  <input
                    ref={fileRef}
                    type="file"
                    className="visually-hidden"
                    accept=".json,application/json"
                    onChange={(event) => void handleFile(event)}
                  />
                </label>
              </div>
            )}

            {exportedName && (
              <p className="settings-data__status" role="status">
                Saved {exportedName}.
              </p>
            )}
            {(exportError || importError) && (
              <p className="settings-error" role="alert">
                {importError ?? exportError}
              </p>
            )}
          </section>

          <section
            className="settings-section settings-danger-zone"
            aria-labelledby="settings-danger-heading"
          >
            <div className="settings-danger-zone__header">
              <AlertTriangle size={15} strokeWidth={2} aria-hidden="true" />
              <h3 id="settings-danger-heading" className="settings-danger-zone__title mono">
                Danger Zone
              </h3>
            </div>
            <p className="settings-danger-zone__desc">
              Permanently erase all pet profiles, vaccinations, medications, dose logs, and
              weight records stored in this browser. Display preferences are preserved.
            </p>

            {!confirmingWipe ? (
              <div className="settings-actions">
                <button
                  ref={wipeRef}
                  type="button"
                  className="settings-danger-btn"
                  disabled={!hasStoredData || isSaving}
                  onClick={() => {
                    setPending(null);
                    setConfirmingWipe(true);
                  }}
                >
                  Clear all pets &amp; data
                </button>
                {!hasStoredData && (
                  <p className="settings-danger-zone__empty mono">
                    No stored data to clear
                  </p>
                )}
              </div>
            ) : (
              <form
                className="settings-confirm-box"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleWipe();
                }}
              >
                <p className="settings-confirm-box__warning" id="settings-wipe-warning">
                  All pets, vaccines, medications, dose logs, and weight records will be
                  permanently deleted from this browser. This cannot be undone.
                </p>
                <label className="settings-confirm-box__label">
                  <span className="mono">Type DELETE to confirm</span>
                  <input
                    type="text"
                    className="settings-confirm-box__input mono"
                    value={confirmText}
                    onChange={(event) => setConfirmText(event.target.value)}
                    aria-describedby="settings-wipe-warning"
                    placeholder="DELETE"
                    autoComplete="off"
                    spellCheck={false}
                    autoFocus
                    disabled={isSaving}
                  />
                </label>

                <div className="settings-actions settings-actions--end">
                  <button
                    type="button"
                    className="btn-paper settings-btn"
                    onClick={cancelWipe}
                    disabled={isSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="settings-danger-btn settings-danger-btn--solid"
                    disabled={!canConfirmWipe || isSaving}
                  >
                    {isSaving ? 'Clearing...' : 'Permanently Clear All Data'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </motion.aside>
    </motion.div>
  );
}

export function SettingsDrawer(props: SettingsDrawerProps) {
  return (
    <AnimatePresence>
      {props.isOpen && <SettingsPanel {...props} />}
    </AnimatePresence>
  );
}
