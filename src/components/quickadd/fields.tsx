import {
  useId,
  useRef,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { useIsPresent } from 'framer-motion';
import { Trash2, Upload } from 'lucide-react';
import { compressImageFile } from '../../lib/image';

/** What every quick-add form gets from the drawer around it. */
export interface QuickAddFormProps {
  hidden: boolean;
  petId: string;
  todayYmd: string;
  /** Closes the drawer. Called after a successful save too. */
  onClose: () => void;
}

export function DrawerForm({
  hidden,
  error,
  isSaving,
  isPhotoBusy = false,
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  hidden: boolean;
  error: string | null;
  isSaving: boolean;
  isPhotoBusy?: boolean;
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  // False while the drawer slides away after a save, when the form is still
  // on screen and a second Enter would save the same record again.
  const isPresent = useIsPresent();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isPresent) onSubmit();
  };

  return (
    <form
      className="drawer-stack"
      hidden={hidden}
      noValidate
      onSubmit={handleSubmit}
    >
      {children}
      <div className="clipboard-footer">
        {error && (
          <p className="drawer-error" role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className="btn-paper clipboard-footer__btn"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn-ink clipboard-footer__btn"
          disabled={isSaving || isPhotoBusy}
        >
          {isSaving ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function TextField({
  label,
  mono = false,
  ...input
}: { label: string; mono?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="drawer-field">
      <label className="drawer-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        className={`drawer-input${mono ? ' mono' : ''}`}
        {...input}
      />
    </div>
  );
}

export function NotesField({
  value,
  placeholder,
  onChange,
}: {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="drawer-field">
      <label className="drawer-label" htmlFor={id}>
        Notes
      </label>
      <textarea
        id={id}
        rows={2}
        className="drawer-textarea"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function ChipField<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const labelId = useId();
  return (
    <div className="drawer-field">
      <span id={labelId} className="drawer-label">
        {label}
      </span>
      <div className="drawer-chips" role="group" aria-labelledby={labelId}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`drawer-chip${
              option.value === value ? ' is-selected' : ''
            }`}
            aria-pressed={option.value === value}
            onClick={() => {
              if (option.value !== value) onChange(option.value);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PhotoField({
  label,
  value,
  busy,
  onChange,
  onBusyChange,
  onError,
}: {
  label: string;
  value: string | null;
  busy: boolean;
  onChange: (photo: string | null) => void;
  onBusyChange: (busy: boolean) => void;
  onError: (message: string) => void;
}) {
  // Only the latest choice counts, so a slower earlier photo cannot win.
  const latestRequest = useRef(0);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const request = ++latestRequest.current;
    onBusyChange(true);
    try {
      // Large enough to read the lot number on a sticker.
      const photo = await compressImageFile(file, 900);
      if (request === latestRequest.current) onChange(photo);
    } catch (error) {
      if (request === latestRequest.current) onError((error as Error).message);
    } finally {
      if (request === latestRequest.current) onBusyChange(false);
    }
  };

  const remove = () => {
    latestRequest.current += 1;
    onBusyChange(false);
    onChange(null);
  };

  return (
    <div className="drawer-field">
      <span className="drawer-label">{label}</span>
      <div className="drawer-photo-row">
        <label className="btn-paper drawer-upload-btn">
          <Upload size={15} strokeWidth={1.85} aria-hidden="true" />
          <span>
            {busy ? 'Processing...' : value ? 'Replace Photo' : 'Attach Photo'}
          </span>
          <input
            type="file"
            accept="image/*"
            className="visually-hidden"
            aria-label={label}
            onChange={(event) => {
              void handleFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        {value && (
          <>
            <div className="drawer-photo-preview">
              <img src={value} alt={`${label} preview`} />
            </div>
            <button
              type="button"
              className="btn-paper drawer-upload-btn"
              onClick={remove}
            >
              <Trash2 size={14} strokeWidth={1.85} aria-hidden="true" />
              <span>Remove</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
