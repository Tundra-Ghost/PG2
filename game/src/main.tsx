import './beta';
import './components/Mural/wallStore';
import { listenForFinds } from './components/NightLine/finds';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorScreen/ErrorBoundary';
import { installErrorReporting } from './errorReport';
import { watchForReset } from './accountReset';
import { markUpdateReady, reloadAllowedNow, saveAndReload } from './updateCheck';
import { registerOffline } from './offline';
import './styles/global.css';
import './styles/park-skin.css';
import './styles/screen-transition.css';

const stopListening = listenForFinds();
if (import.meta.hot) import.meta.hot.dispose(stopListening);

// Screens focus their heading when they open. Before the player has pressed a key, the browser
// counts that as keyboard focus and draws a ring (opening /replays directly). The ring on those
// headings waits for a key press (global.css, [data-keyboard]).
window.addEventListener('keydown', () => document.documentElement.setAttribute('data-keyboard', ''), true);
window.addEventListener('pointerdown', () => document.documentElement.removeAttribute('data-keyboard'), true);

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

// Dev prototype: ?board3d=1 turns on the 3D board for this tab, ?board3d=0 turns it off.
// The app drops the query as it moves between screens, so it is kept for the tab.
if (import.meta.env.DEV) {
  const board3d = new URLSearchParams(window.location.search).get('board3d');
  try {
    if (board3d !== null) sessionStorage.setItem('pg2-board3d', board3d);
  } catch {
    // Private mode: the flag lasts only while the query is in the address.
  }
}

installErrorReporting();
watchForReset();
registerOffline();

function start() {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}

/** Dev builds only: `?devMastery=CARD:LEVEL` sets a card's Mastery in this browser's save first (devMastery.ts). */
const devReady: Promise<unknown> =
  import.meta.env.DEV && new URLSearchParams(window.location.search).has('devMastery')
    ? import('./devMastery').then(m => m.applyDevMastery()).catch(error => console.error('[dev] Mastery shortcut failed', error))
    : Promise.resolve();

// Dev builds only: `?story=5:boss` jumps to any Tower floor or boss for playtests (story/devStory.ts).
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('story')) {
  void devReady
    .then(() => import('./story/devStory'))
    .then(m => {
      const story = m.applyDevStoryJump();
      if (story) window.location.replace(story + '#classic');
      else start();
    })
    .catch(error => {
      console.error('[dev] Story jump failed', error);
      start();
    });
} else {
  void devReady.then(start);
}
