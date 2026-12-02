import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorScreen/ErrorBoundary';
import { installErrorReporting } from './errorReport';
import './styles/global.css';

// A screen's code file failed to load: usually a tab left open across a deploy, so the old
// file names are gone. Reload once to pick up the new build instead of showing a blank page.
window.addEventListener('vite:preloadError', event => {
  const key = 'pigeon-chess:reloaded-for-chunk';
  try {
    // At most one reload a minute, so a file that is really missing cannot loop.
    if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < 60_000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

installErrorReporting();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
