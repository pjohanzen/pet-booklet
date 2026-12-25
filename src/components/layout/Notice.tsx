import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { X } from 'lucide-react';
import { RecordGoneError } from '../../db/hooks';
import './Notice.css';

interface Notice {
  text: string;
  tone: 'info' | 'error';
}

interface NoticeActions {
  showInfo: (text: string) => void;
  showError: (text: string) => void;
}

const INFO_DURATION_MS = 6000;

const NoticeContext = createContext<NoticeActions | null>(null);

export function useNotice(): NoticeActions {
  const actions = useContext(NoticeContext);
  if (!actions) throw new Error('useNotice needs a NoticeProvider');
  return actions;
}

function isOutOfSpace(error: unknown): boolean {
  const { name, inner } = (error ?? {}) as { name?: string; inner?: unknown };
  return name === 'QuotaExceededError' || (Boolean(inner) && isOutOfSpace(inner));
}

/**
 * Runs one write at a time and tells the owner when it fails. A second press
 * while the first is still being saved is ignored.
 */
export function useSaver(): {
  isSaving: boolean;
  save: (action: () => Promise<void>) => Promise<boolean>;
} {
  const { showError } = useNotice();
  const busyRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const save = useCallback(
    async (action: () => Promise<void>) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setIsSaving(true);
      try {
        await action();
        return true;
      } catch (error) {
        showError(
          error instanceof RecordGoneError
            ? 'Not saved: this record was deleted in another window.'
            : isOutOfSpace(error)
              ? "Not saved: this device is out of storage space. Free up some space, then try again."
              : "Not saved: the browser couldn't write to its storage. Try again, and reload the page if it keeps happening."
        );
        return false;
      } finally {
        busyRef.current = false;
        setIsSaving(false);
      }
    },
    [showError]
  );

  return { isSaving, save };
}

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);

  const actions = useMemo<NoticeActions>(
    () => ({
      showInfo: (text) => setNotice({ text, tone: 'info' }),
      showError: (text) => setNotice({ text, tone: 'error' }),
    }),
    []
  );

  useEffect(() => {
    if (notice?.tone !== 'info') return;
    const timer = window.setTimeout(() => setNotice(null), INFO_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <NoticeContext.Provider value={actions}>
      {children}
      <div className="notice-region no-print">
        {notice && (
          <div
            className={`notice sheet-card notice--${notice.tone}`}
            role={notice.tone === 'error' ? 'alert' : 'status'}
            aria-live={notice.tone === 'error' ? 'assertive' : 'polite'}
          >
            <p className="notice__text">{notice.text}</p>
            <button
              type="button"
              className="notice__close"
              aria-label="Dismiss message"
              onClick={() => setNotice(null)}
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </NoticeContext.Provider>
  );
}
