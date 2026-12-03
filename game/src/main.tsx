import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorScreen/ErrorBoundary';
import { installErrorReporting } from './errorReport';
import { watchForReset } from './accountReset';
import { markUpdateReady, reloadAllowedNow, saveAndReload } from './updateCheck';
import './styles/global.css';
import './styles/park-skin.css';

// A screen's code file failed to load: usually a tab left open across a deploy, so the old
// file names are gone. Reload once to pick up the new build instead of showing a blank page.
// Mid Story match (no save yet) it waits: the "Update ready" pop-up offers the reload later.
window.addEventListener('vite:preloadError', event => {
  markUpdateReady();
  if (!reloadAllowedNow()) return;
  const key = 'pigeon-chess:reloaded-for-chunk';
  try {
    // At most one reload a minute, so a file that is really missing cannot loop.
    if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < 60_000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  saveAndReload();
});

installErrorReporting();
watchForReset();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
