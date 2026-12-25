import { Component, type ReactNode } from 'react';
import { downloadBackup } from '../../lib/backup';
import './ErrorBoundary.css';

interface ErrorBoundaryState {
  failed: boolean;
  exportMessage: { text: string; isError: boolean } | null;
}

/**
 * Last resort when the app cannot render, including when the database cannot
 * be opened. It sits outside NoticeProvider, so it shows its own messages.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { failed: false, exportMessage: null };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { failed: true };
  }

  private exportBackup = async () => {
    this.setState({ exportMessage: null });
    try {
      const { filename, problem } = await downloadBackup();
      this.setState({
        exportMessage: problem
          ? { text: `Saved, but this file can't be restored: ${problem}`, isError: true }
          : { text: `Saved ${filename}.`, isError: false },
      });
    } catch {
      this.setState({
        exportMessage: {
          text: "A backup couldn't be made, because the booklet's storage can't be read right now.",
          isError: true,
        },
      });
    }
  };

  render() {
    const { failed, exportMessage } = this.state;
    if (!failed) return this.props.children;

    return (
      <main className="error-page">
        <div className="error-page__sheet sheet-card">
          <div role="alert">
            <h1 className="error-page__title">Something went wrong</h1>
            <p className="error-page__copy">
              The booklet couldn&apos;t open its storage on this device, or the
              page ran into an error. Private browsing and blocked site storage
              can cause this. Reload to try again.
            </p>
          </div>
          <div className="error-page__actions">
            <button
              type="button"
              className="btn-ink error-page__btn"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
            <button
              type="button"
              className="btn-paper error-page__btn"
              onClick={() => void this.exportBackup()}
            >
              Export backup
            </button>
          </div>
          {exportMessage && (
            <p
              className={`error-page__status${
                exportMessage.isError ? ' is-error' : ''
              }`}
              role={exportMessage.isError ? 'alert' : 'status'}
            >
              {exportMessage.text}
            </p>
          )}
        </div>
      </main>
    );
  }
}
