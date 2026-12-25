import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// IBM Plex: latin comes after latin-ext so that it is tried first.
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource/ibm-plex-sans/latin-ext-400.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-ext-500.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-ext-600.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-ext-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-ext-500.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-ext-600.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './styles/tokens.css';
import './styles/global.css';
import { App } from './App';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { NoticeProvider } from './components/layout/Notice';

const root = document.getElementById('root');
if (!root) throw new Error('Pet Booklet: index.html has no #root element');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <NoticeProvider>
        <App />
      </NoticeProvider>
    </ErrorBoundary>
  </StrictMode>
);
