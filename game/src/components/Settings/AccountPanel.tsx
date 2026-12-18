import { HardDrive, WifiOff } from 'lucide-react';
import { portable } from '../../portable';
import { discordRoleNote } from './discordRoleNote';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { AccountControls, SyncState } from '../../online/useAccount';
import { playClick } from '../../sound';
import styles from './Settings.module.css';
import { LoadError, Skeleton, WAKING_NOTE_TEXT } from '../LoadState/LoadState';
import ExportSave from './ExportSave';
import OfflinePlay from './OfflinePlay';
import { useConnection } from './useConnection';
import ResetProgress from './ResetProgress';
import AchievementFeedRow from './AchievementFeedRow';

const SYNC_TEXT: Record<SyncState, string> = {
  syncing: 'Syncing your profile…',
  synced: 'Profile saved to your account',
  offline: 'Server unreachable · Changes save on this device',
};

type Mode = 'signin' | 'register' | 'reset' | 'email';

function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.accountForm}>
      <span className={styles.rowLabel}>Save your recovery code</span>
      <p className={styles.accountNote}>
        If you forget your password, this code lets you set a new one. Keep it somewhere safe, like a
        notes app. It is shown only once and works once.
      </p>
      <code className={styles.recoveryCode}>{code}</code>
      <button
        type="button"
        className={styles.accountSecondary}
        onClick={() => {
          playClick();
          navigator.clipboard?.writeText(code).then(() => setCopied(true), () => {});
        }}
      >
        {copied ? 'Copied' : 'Copy code'}
      </button>
      <button
        type="button"
        className={styles.accountPrimary}
        onClick={() => {
          playClick();
          onDone();
        }}
      >
        I saved it
      </button>
    </div>
  );
}

/** The account id is for support only, so it stays out of sight: a link copies it (#1020).
 *  Where the browser can't copy (no clipboard over plain http, permission refused), the id shows
 *  instead, selectable, so it can always be copied by hand. */
function CopyAccountId({ id }: { id: string }) {
  const canCopy = typeof navigator !== 'undefined' && !!navigator.clipboard;
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // No clipboard at all: show the id from the start, selectable.
  if (!canCopy) {
    return (
      <span className={styles.rowSub}>
        Account ID: <span className={styles.selectAll}>{id}</span>
      </span>
    );
  }
  return (
    <>
      <span className={styles.copyRow}>
        <button
          type="button"
          className={styles.copyId}
          onClick={() => {
            playClick();
            navigator.clipboard.writeText(id).then(
              () => {
                setState('copied');
                if (timer.current) clearTimeout(timer.current);
                timer.current = setTimeout(() => setState(s => (s === 'copied' ? 'idle' : s)), 2000);
              },
              // The button stays (and keeps focus); the id shows below it to copy by hand.
              () => setState('failed'),
            );
          }}
        >
          Copy account ID
        </button>
        <span className={styles.copyNote} role="status">
          {state === 'copied' ? 'Copied' : state === 'failed' ? "Couldn't copy. Select it below." : ''}
        </span>
      </span>
      {state === 'failed' && <span className={`${styles.rowSub} ${styles.selectAll}`}>{id}</span>}
    </>
  );
}

function AccountNotice({ controls }: { controls: AccountControls }) {
  const notice = controls.notice;
  if (!notice) return null;
  return (
    <div className={styles.accountForm}>
      <p className={notice.error ? styles.accountError : styles.accountNote} role={notice.error ? 'alert' : 'status'}>
        {notice.text}
      </p>
      <button
        type="button"
        className={styles.accountSwitch}
        onClick={() => {
          playClick();
          controls.clearNotice();
        }}
      >
        OK
      </button>
    </div>
  );
}

/** Discord and password rows for a signed-in player. The Discord name shows only here, to the player. */
function SignInMethods({ controls }: { controls: AccountControls }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const links = controls.links;
  if (!links) return null;
  const roleNote = discordRoleNote(controls.features.discordRole === true, Boolean(links.discord));

  async function run(action: () => Promise<string | null>) {
    playClick();
    setBusy(true);
    setError(null);
    const problem = await action();
    setBusy(false);
    setError(problem);
  }

  return (
    <>
      {/* Discord and Email rows show only once they work: a "not available yet" row reads as unfinished (#1020). */}
      {(links.discord || controls.features.discord) && (
        <div className={`${styles.row} ${styles.rowStatic}`}>
          <div className={styles.rowBody}>
            <span className={styles.rowLabel}>Discord</span>
            <span className={styles.rowSub}>
              {links.discord ? `Linked as ${links.discord.username}. Only you can see this.` : 'Link it to sign in with Discord'}
            </span>
            {roleNote && <span className={styles.rowSub}>{roleNote}</span>}
          </div>
          {links.discord ? (
            links.hasPassword && (
              <button type="button" className={styles.accountSecondary} disabled={busy} onClick={() => run(controls.unlinkDiscord)}>
                Unlink
              </button>
            )
          ) : (
            <button type="button" className={styles.accountSecondary} disabled={busy} onClick={() => run(controls.linkDiscord)}>
              Link
            </button>
          )}
        </div>
      )}
      {!links.hasPassword && (
        <form
          className={styles.accountForm}
          onSubmit={event => {
            event.preventDefault();
            void run(async () => {
              const problem = await controls.setPassword(password);
              if (!problem) setPassword('');
              return problem;
            });
          }}
        >
          <span className={styles.rowLabel}>Add a password</span>
          <p className={styles.accountNote}>
            You sign in with Discord. Add a password to also sign in with your username, or to unlink Discord.
          </p>
          <label className={styles.accountField}>
            <span className={styles.rowSub}>New password</span>
            <input
              className={styles.accountInput}
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
            />
          </label>
          <button type="submit" className={styles.accountPrimary} disabled={busy}>
            {busy ? 'One moment…' : 'Save password'}
          </button>
        </form>
      )}
      {error && (
        <p className={`${styles.accountNote} ${styles.accountError}`} role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** The player's own email. It does nothing until confirmed; only the player sees it. */
function EmailRows({ controls }: { controls: AccountControls }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [draft, setDraft] = useState('');
  const email = controls.links?.email ?? null;
  if (!controls.links) return null;

  async function run(action: () => Promise<string | null>, after?: () => void) {
    playClick();
    setBusy(true);
    setError(null);
    const problem = await action();
    setBusy(false);
    setError(problem);
    if (!problem) after?.();
  }

  const errorLine = error && (
    <p className={`${styles.accountNote} ${styles.accountError}`} role="alert">
      {error}
    </p>
  );

  if (!email) {
    if (!controls.features.email) return null;
    return (
      <form
        className={styles.accountForm}
        onSubmit={event => {
          event.preventDefault();
          void run(() => controls.addEmail(draft), () => {
            setDraft('');
            setSent(true);
          });
        }}
      >
        <span className={styles.rowLabel}>Email</span>
        <p className={styles.accountNote}>
          Optional. Add it to reset your password by email. We send a link to confirm it, and it does nothing
          until you open that link. Only you can see it.
        </p>
        <label className={styles.accountField}>
          <span className={styles.rowSub}>Email address</span>
          <input
            className={styles.accountInput}
            type="email"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={254}
          />
        </label>
        {errorLine}
        <button type="submit" className={styles.accountPrimary} disabled={busy}>
          {busy ? 'One moment…' : 'Send link'}
        </button>
      </form>
    );
  }

  return (
    <>
      <div className={`${styles.row} ${styles.rowStatic}`}>
        <div className={styles.rowBody}>
          <span className={styles.rowLabel}>Email</span>
          <span className={`${styles.rowSub} ${styles.selectAll}`}>{email.address}</span>
          <span className={styles.rowSub}>
            {email.verified
              ? 'Confirmed. Resets your password if you forget it. Only you can see it.'
              : sent
                ? 'Link sent. Open it and press Confirm. It works for 24 hours.'
                : 'Not confirmed yet. Open the link we sent you.'}
          </span>
        </div>
        <button type="button" className={styles.accountSecondary} disabled={busy} onClick={() => run(controls.removeEmail, () => setSent(false))}>
          Remove
        </button>
      </div>
      {!email.verified && controls.features.email && (
        <div className={`${styles.row} ${styles.rowStatic}`}>
          <div className={styles.rowBody}>
            <span className={styles.rowLabel}>No email?</span>
            <span className={styles.rowSub}>Check spam, or send a new link</span>
          </div>
          <button
            type="button"
            className={styles.accountSecondary}
            disabled={busy}
            onClick={() => run(() => controls.addEmail(email.address), () => setSent(true))}
          >
            Send again
          </button>
        </div>
      )}
      {email.verified && (
        <div className={`${styles.row} ${styles.rowStatic}`}>
          <div className={styles.rowBody}>
            <span className={styles.rowLabel}>Survey emails</span>
            <span className={styles.rowSub}>Now and then, a short survey about the game</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={email.surveys}
            aria-label="Survey emails"
            className={`${styles.toggle} ${email.surveys ? styles.toggleOn : ''}`}
            disabled={busy}
            onClick={() => run(() => controls.setSurveyEmails(!email.surveys))}
          >
            <span className={styles.toggleThumb} />
          </button>
        </div>
      )}
      {errorLine}
    </>
  );
}

/** Opened from a confirm email. Nothing changes until the player presses Confirm. */
function EmailVerifyCard({ controls }: { controls: AccountControls }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className={styles.accountForm}>
      <span className={styles.rowLabel}>Confirm your email</span>
      <p className={styles.accountNote}>Press Confirm to link this email to the Pigeon Chess account that asked for it.</p>
      <button
        type="button"
        className={styles.accountPrimary}
        disabled={busy}
        onClick={async () => {
          playClick();
          setBusy(true);
          await controls.confirmEmail();
          setBusy(false);
        }}
      >
        {busy ? 'One moment…' : 'Confirm'}
      </button>
      <button
        type="button"
        className={styles.accountSwitch}
        onClick={() => {
          playClick();
          controls.cancelEmailVerify();
        }}
      >
        Not now
      </button>
    </div>
  );
}

/** Opened from a reset email: choose the new password. */
function EmailResetForm({ controls }: { controls: AccountControls }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className={styles.accountForm}
      onSubmit={async event => {
        event.preventDefault();
        playClick();
        setBusy(true);
        setError(null);
        const result = await controls.finishEmailReset(password);
        setBusy(false);
        if (!result.ok) setError(result.reason);
      }}
    >
      <span className={styles.rowLabel}>Choose a new password</span>
      <label className={styles.accountField}>
        <span className={styles.rowSub}>New password</span>
        <input
          className={styles.accountInput}
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete="new-password"
          required
          minLength={8}
        />
      </label>
      {error && <p className={styles.accountError} role="alert">{error}</p>}
      <button type="submit" className={styles.accountPrimary} disabled={busy}>
        {busy ? 'One moment…' : 'Set new password'}
      </button>
      <button
        type="button"
        className={styles.accountSwitch}
        onClick={() => {
          playClick();
          controls.cancelEmailReset();
        }}
      >
        Cancel
      </button>
      <p className={styles.accountNote}>Every device gets signed out. You will get a new recovery code.</p>
    </form>
  );
}

/**
 * Sign-up's quick option, above the username form. It makes the account from Discord (or signs in, if that
 * Discord is already linked). Shown only to a signed-out player, so it can never make a second account.
 */
function DiscordSignUp({ controls, online }: { controls: AccountControls; online: boolean }) {
  if (!controls.features.discord) return null;
  return (
    <>
      <span className={styles.rowLabel}>Quick: use Discord</span>
      <button
        type="button"
        className={`${styles.accountPrimary} ${styles.accountWide}`}
        disabled={!online}
        onClick={() => {
          playClick();
          controls.signInWithDiscord();
        }}
      >
        Sign up with Discord
      </button>
      <p className={styles.accountNote}>
        Creates your account from Discord. No password needed. Your Discord name stays private. If that Discord is
        already linked, you sign in instead.
      </p>
      <span className={styles.accountOr}>or pick a username</span>
    </>
  );
}

function DiscordSignIn({ controls, online }: { controls: AccountControls; online: boolean }) {
  // Shown only once Discord sign-in works (#1020 replaced the "not available yet" line from #568).
  if (!controls.features.discord) return null;
  return (
    <>
      <span className={styles.accountOr}>or</span>
      <button
        type="button"
        className={`${styles.accountSecondary} ${styles.accountWide}`}
        disabled={!online}
        onClick={() => {
          playClick();
          controls.signInWithDiscord();
        }}
      >
        Sign in with Discord
      </button>
    </>
  );
}

export default function AccountPanel({
  controls,
  startMode = 'signin',
}: {
  controls: AccountControls;
  startMode?: 'signin' | 'register';
}) {
  const online = useConnection();
  const [mode, setMode] = useState<Mode>(startMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (portable) {
    return (
      <>
        <div className={styles.local}>
          <strong><HardDrive size={21} aria-hidden="true" />Local profile</strong>
          <p>{import.meta.env.VITE_ROOST_BETA === '1' ? 'This playtest saves in this browser. Return to this beta address to continue. Your regular game stays separate.' : 'You’re playing the offline edition. Keep this file and your browser data to continue your runs.'}</p>
          <span className={styles.localNote}><WifiOff size={17} aria-hidden="true" />No sign-in required</span>
        </div>
        <OfflinePlay />
        <ExportSave />
        <ResetProgress accountId={null} />
        <p className={styles.accountNote}>For online matches and account linking, open the main Pigeon Chess site.</p>
      </>
    );
  }
  const notice = <AccountNotice controls={controls} />;

  if (controls.emailVerifyToken && !controls.recoveryCode) {
    return <EmailVerifyCard controls={controls} />;
  }

  if (controls.emailResetToken && !controls.recoveryCode) {
    return (
      <>
        {notice}
        <EmailResetForm controls={controls} />
      </>
    );
  }

  if (controls.recoveryCode) {
    return <RecoveryCode code={controls.recoveryCode} onDone={controls.dismissRecoveryCode} />;
  }

  if (!controls.account && (controls.session === 'checking' || controls.session === 'unknown')) {
    // A saved session not checked yet, or the server out of reach: no sign-in or sign-up forms,
    // so a signed-in player never makes a second account (#1017).
    return (
      <>
        {notice}
        {controls.session === 'checking' ? (
          <Skeleton label="Checking your account" shape="lines" count={3} />
        ) : (
          <>
            <LoadError what="Your account" message="Can't reach the game server to check your account." onRetry={controls.retrySession} />
            <OfflinePlay />
          </>
        )}
      </>
    );
  }

  if (controls.account) {
    return (
      <>
        {notice}
        <div className={`${styles.row} ${styles.rowStatic}`}>
          <div className={styles.rowBody}>
            <span className={styles.rowLabel}>Signed in as {controls.account.username}</span>
            <span className={styles.rowSub}>{SYNC_TEXT[controls.sync]}</span>
            {controls.account.id && <CopyAccountId id={controls.account.id} />}
          </div>
          <button
            type="button"
            className={styles.accountSecondary}
            onClick={() => {
              playClick();
              setMode('signin');
              void controls.signOut();
            }}
          >
            Sign out
          </button>
        </div>
        <SignInMethods controls={controls} />
        <EmailRows controls={controls} />
        <AchievementFeedRow username={controls.account.username} />
        {controls.links?.hasPassword !== false && (
        <div className={`${styles.row} ${styles.rowStatic}`}>
          <div className={styles.rowBody}>
            <span className={styles.rowLabel}>Recovery code</span>
            <span className={styles.rowSub}>Lost yours? A new one replaces the old</span>
          </div>
          <button
            type="button"
            className={styles.accountSecondary}
            onClick={() => {
              playClick();
              void controls.newRecoveryCode();
            }}
          >
            New code
          </button>
        </div>
        )}
        <p className={styles.accountNote}>
          Your profile, stats, titles and online games follow you to any device you sign in on.
        </p>
        <OfflinePlay />
        <ExportSave />
        <ResetProgress accountId={controls.account.id ?? controls.account.username} />
      </>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!online || busy) return;
    playClick();
    setBusy(true);
    setError(null);
    setInfo(null);
    if (mode === 'email') {
      const sent = await controls.requestEmailReset(username);
      setBusy(false);
      if (sent.ok) setInfo(sent.text);
      else setError(sent.text);
      return;
    }
    const result =
      mode === 'register' ? await controls.register(username, password)
      : mode === 'reset' ? await controls.resetPassword(username, code, password)
      : await controls.signIn(username, password);
    setBusy(false);
    if (result.ok) {
      setPassword('');
      setCode('');
      setMode('signin');
    } else {
      setError(result.reason);
    }
  }

  function switchTo(next: Mode) {
    playClick();
    setMode(next);
    setError(null);
    setInfo(null);
  }

  const SUBMIT: Record<Mode, string> = {
    signin: 'Sign in',
    register: 'Create account',
    reset: 'Set new password',
    email: 'Email me a reset link',
  };
  const NOTE: Record<Mode, string> = {
    signin: 'Sign in to play online and sync your profile, stats and titles. Existing accounts keep their own profile. Rule the Roost runs stay on this device.',
    register: `Makes a password account.${controls.features.discord ? ' You can link Discord later in Settings.' : ''} Your guest profile and its progress move onto the new account. No email needed. You will get a recovery code in case you forget your password.`,
    reset: 'Enter the recovery code you saved when you made your account. You will get a new one.',
    email: 'Works only if you confirmed an email on your account in Settings. The link works for 1 hour.',
  };

  return (
    <>
    {notice}
    <form className={styles.accountForm} onSubmit={submit}>
      {!online && (
        <p className={styles.accountNote} role="status">
          You’re offline. Reconnect to sign in, create an account or reset a password.
        </p>
      )}
      {mode === 'register' && <DiscordSignUp controls={controls} online={online} />}
      <label className={styles.accountField}>
        <span className={styles.rowSub}>Username</span>
        <input
          className={styles.accountInput}
          value={username}
          onChange={e => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={30}
        />
      </label>
      {mode === 'reset' && (
        <label className={styles.accountField}>
          <span className={styles.rowSub}>Recovery code</span>
          <input
            className={styles.accountInput}
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="XXXX-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
          />
        </label>
      )}
      {mode !== 'email' && (
      <label className={styles.accountField}>
        <span className={styles.rowSub}>{mode === 'reset' ? 'New password' : 'Password'}</span>
        <input
          className={styles.accountInput}
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          required
          minLength={8}
        />
      </label>
      )}
      {error && <p className={styles.accountError} role="alert">{error}</p>}
      {info && <p className={styles.accountNote} role="status">{info}</p>}
      {online && controls.waking && (
        <p className={styles.accountNote} role="status">
          {WAKING_NOTE_TEXT} You can fill in the form now.
        </p>
      )}
      <button type="submit" className={styles.accountPrimary} disabled={busy || !online}>
        {busy ? (online && controls.waking ? 'Waking the server…' : 'One moment…') : SUBMIT[mode]}
      </button>
      {mode === 'signin' && <DiscordSignIn controls={controls} online={online} />}
      <div className={styles.accountLinks}>
        {mode !== 'signin' && (
          <button type="button" className={styles.accountSwitch} onClick={() => switchTo('signin')}>
            Back to sign in
          </button>
        )}
        {mode === 'reset' && controls.features.email && (
          <button type="button" className={styles.accountSwitch} onClick={() => switchTo('email')}>
            Use my email instead
          </button>
        )}
        {mode === 'email' && (
          <button type="button" className={styles.accountSwitch} onClick={() => switchTo('reset')}>
            Use my recovery code
          </button>
        )}
        {mode === 'signin' && (
          <>
            <button type="button" className={styles.accountSwitch} onClick={() => switchTo('register')}>
              Create an account
            </button>
            <button type="button" className={styles.accountSwitch} onClick={() => switchTo('reset')}>
              Forgot password?
            </button>
          </>
        )}
      </div>
      <p className={styles.accountNote}>{NOTE[mode]}</p>
    </form>
    <OfflinePlay />
    <ExportSave />
    <ResetProgress accountId={null} />
    </>
  );
}
