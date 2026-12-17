import { portable } from '../../portable';
import { useState } from 'react';
import { RESET_CONFIRM_WORD, markResetNotice, resetServerAccount, resetThisBrowser } from '../../accountReset';
import { appBase } from '../../routes';
import { playClick } from '../../sound';
import styles from './Settings.module.css';

/**
 * "Reset my account" (signed in) or "Clear data on this device" (guest).
 * Wipes progress, keeps the name and ELO. The page reloads afterwards so every
 * screen starts from the fresh save.
 */
export default function ResetProgress({ accountId }: { accountId: string | null }) {
  const signedIn = accountId !== null;
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = signedIn ? 'Reset my account' : 'Clear data on this device';

  if (!open) {
    return (
      <div className={`${styles.row} ${styles.rowStatic}`}>
        <div className={styles.rowBody}>
          <span className={styles.rowLabel}>{label}</span>
          <span className={styles.rowSub}>Start over. Your Elo stays.</span>
        </div>
        <button
          type="button"
          className={`${styles.accountSecondary} ${styles.tapTarget}`}
          onClick={() => {
            playClick();
            setOpen(true);
          }}
        >
          {signedIn ? 'Reset' : 'Clear'}
        </button>
      </div>
    );
  }

  const confirmed = word.trim().toUpperCase() === RESET_CONFIRM_WORD;
  return (
    <form
      className={styles.accountForm}
      onSubmit={async event => {
        event.preventDefault();
        if (!confirmed || busy) return;
        playClick();
        setBusy(true);
        setError(null);
        const result = signedIn ? await resetServerAccount(word) : null;
        if (result && 'error' in result) {
          setBusy(false);
          setError(result.error);
          return;
        }
        resetThisBrowser(accountId, result?.lastResetAt ?? null);
        markResetNotice(signedIn ? 'account' : 'device');
        // Back to the menu, not Settings, so the notice is not hidden behind it (#412).
        if (portable) window.location.reload();
        else window.location.replace(appBase(window.location.pathname));
      }}
    >
      <span className={styles.rowLabel}>{label}</span>
      <p className={styles.accountNote}>
        This deletes your achievements, collection, favorites, skin and avatar choices, stats, match history,
        replays and story runs{signedIn ? ' on every device' : ' in this browser'}. It can't be undone.
        Your name and Elo stay.
        {signedIn ? ' You can do this once every 30 days. Other devices are signed out.' : ''}
      </p>
      <label className={styles.accountField}>
        <span className={styles.rowSub}>Type {RESET_CONFIRM_WORD} to confirm</span>
        <input
          className={styles.accountInput}
          value={word}
          onChange={e => setWord(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
        />
      </label>
      {error && <p className={styles.accountError} role="alert">{error}</p>}
      <button type="submit" className={styles.accountDanger} disabled={!confirmed || busy}>
        {busy ? 'One moment…' : label}
      </button>
      <button
        type="button"
        className={`${styles.accountSecondary} ${styles.tapTarget}`}
        onClick={() => {
          playClick();
          setOpen(false);
          setWord('');
          setError(null);
        }}
      >
        Cancel
      </button>
    </form>
  );
}
