import { applyRemoteReset } from '../accountReset';
import { useCallback, useEffect, useRef, useState } from 'react';
import { adoptProfile, isGeneratedName, setProfileElo, updateProfile, type LocalProfile } from '../profile';
import {
  checkAdmin,
  currentAccount,
  discordLinkURL,
  discordSignInURL,
  exchangeDiscordCode,
  fetchAccountFeatures,
  fetchAccountLinks,
  setAccountPassword,
  addAccountEmail,
  confirmAccountEmail,
  removeAccountEmail,
  requestEmailReset as requestEmailResetLink,
  resetPasswordWithEmail,
  setSurveyEmails as saveSurveyEmails,
  takeAccountReturn,
  unlinkDiscord as unlinkDiscordAccount,
  fetchProfile,
  onWaking,
  wakeServer,
  register as registerAccount,
  requestRecoveryCode,
  resetPassword as resetAccountPassword,
  signIn as signInAccount,
  signOut as signOutAccount,
  uploadProfile,
  type Account,
  type AccountFeatures,
  type AccountLinks,
  type AccountResult,
  type AccountReturn,
} from './account';
import { disableTurnAlerts } from './turnAlerts';

/** Read once when the game loads: the page may be a return from Discord or an email link. */
let accountReturn: AccountReturn = typeof window === 'undefined' ? null : takeAccountReturn();

export type SyncState = 'syncing' | 'synced' | 'offline';

/**
 * Where the saved session stands (#1017). Screens show a skeleton while `checking` and an
 * error with Retry while `unknown`, never the signed-out screen: a signed-in player on a
 * waking or unreachable server must not be asked to sign in or make a second account.
 * - checking: a saved session is still being checked.
 * - signedIn / signedOut: the server answered.
 * - unknown: this browser has a session, but the server could not be reached to check it.
 */
export type SessionState = 'checking' | 'signedIn' | 'signedOut' | 'unknown';

/** How often an unknown session is checked again in the background. */
export const SESSION_RECHECK_MS = 30_000;

export function sessionState(ready: boolean, signedIn: boolean, checkFailed: boolean): SessionState {
  if (!ready) return 'checking';
  if (signedIn) return 'signedIn';
  return checkFailed ? 'unknown' : 'signedOut';
}

export interface AccountControls {
  account: Account | null;
  /** False until a saved session has been checked, so a returning player is not shown as a guest. */
  ready: boolean;
  /** The session as screens should treat it: never show signed-out screens unless it is `signedOut`. */
  session: SessionState;
  /** Checks the saved session again (Retry after `unknown`). */
  retrySession(): void;
  /** The sleeping game server is starting up. Requests wait for it. */
  waking: boolean;
  sync: SyncState;
  /** The server lets this account open the admin area. Only hides the menu entry; the server guards the data. */
  isAdmin: boolean;
  /** The server lets this account open the Moderation tab (admins too). */
  isModerator: boolean;
  register(username: string, password: string): Promise<AccountResult>;
  signIn(username: string, password: string): Promise<AccountResult>;
  signOut(): Promise<void>;
  /** Uses a recovery code to set a new password, then signs in. */
  resetPassword(username: string, recoveryCode: string, password: string): Promise<AccountResult>;
  /** Shown once after sign-up or a reset, until the player confirms they saved it. */
  recoveryCode: string | null;
  newRecoveryCode(): Promise<void>;
  dismissRecoveryCode(): void;
  /** What the server offers. Discord buttons show only when it is set up. */
  features: AccountFeatures;
  /** The signed-in player's own links (Discord name, password). Null until loaded. */
  links: AccountLinks | null;
  refreshLinks(): Promise<void>;
  /** Leaves the game for Discord. A new account takes this browser's guest name if it is free. */
  signInWithDiscord(): void;
  /** Leaves the game for Discord to link it. Returns an error to show if it could not start. */
  linkDiscord(): Promise<string | null>;
  unlinkDiscord(): Promise<string | null>;
  /** Gives a Discord-only account a password, then shows its recovery code. */
  setPassword(password: string): Promise<string | null>;
  /** A message after coming back from Discord or an email link, shown on Settings > Account. */
  notice: { text: string; error: boolean } | null;
  /** Goes up on each new message or emailed link, so App knows to open Settings. */
  returnCount: number;
  clearNotice(): void;
  /** Adds an email and sends a link to confirm it. Returns an error to show, or null. */
  addEmail(email: string): Promise<string | null>;
  removeEmail(): Promise<string | null>;
  setSurveyEmails(surveys: boolean): Promise<string | null>;
  /** Forgot password, email path. Returns the message to show. */
  requestEmailReset(username: string): Promise<{ ok: boolean; text: string }>;
  /** Set when the page was opened from a confirm email: Settings asks the player to press Confirm. */
  emailVerifyToken: string | null;
  confirmEmail(): Promise<void>;
  cancelEmailVerify(): void;
  /** Set when the page was opened from a reset email: Settings asks for the new password. */
  emailResetToken: string | null;
  /** Sets the new password from the reset email, then signs in. */
  finishEmailReset(password: string): Promise<AccountResult>;
  cancelEmailReset(): void;
}

/**
 * Keeps the local profile and the account's saved profile in step.
 * On sign-in the account's profile wins; an account with no profile yet
 * takes this browser's. After that, every profile change is uploaded.
 */
export function useAccount(
  profile: LocalProfile | null,
  setProfile: (profile: LocalProfile) => void,
): AccountControls {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);
  /** The last session check could not reach the server (a session is saved, so the player may be signed in). */
  const [checkFailed, setCheckFailed] = useState(false);
  const [waking, setWaking] = useState(false);
  const [sync, setSync] = useState<SyncState>('syncing');
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [features, setFeatures] = useState<AccountFeatures>({ discord: false, email: false, known: false });
  const [links, setLinks] = useState<AccountLinks | null>(null);
  const [notice, setNoticeState] = useState<{ text: string; error: boolean } | null>(null);
  /** Goes up on every new message or link, so the same text twice still opens Settings. */
  const [returnCount, setReturnCount] = useState(0);
  const setNotice = useCallback((next: { text: string; error: boolean } | null) => {
    setNoticeState(next);
    if (next) setReturnCount(count => count + 1);
  }, []);
  const [emailResetToken, setEmailResetToken] = useState<string | null>(null);
  const [emailVerifyToken, setEmailVerifyToken] = useState<string | null>(null);
  const profileRef = useRef(profile);
  /** The account the latest admin check is for, so a late answer can't outlive a sign-out. */
  const adminCheckFor = useRef<Account | null>(null);
  profileRef.current = profile;

  const start = useCallback(
    /** False when the page is reloading after a reset on another device: nothing else should run then. */
    async (next: Account, onSet?: () => void): Promise<boolean> => {
      // Reset on another device since this browser last synced: wipe the old copy before anything uploads it.
      if (await applyRemoteReset(next.id ?? next.username)) {
        window.location.reload();
        return false;
      }
      setAccount(next);
      setCheckFailed(false);
      onSet?.();
      setSync('syncing');
      setIsAdmin(false);
      setIsModerator(false);
      adminCheckFor.current = next;
      void checkAdmin().then(role => {
        if (adminCheckFor.current !== next) return;
        setIsAdmin(role.admin);
        setIsModerator(role.moderator);
      });
      try {
        const saved = await fetchProfile();
        const adopted = adoptProfile(saved.profile);
        let current = adopted ?? profileRef.current;
        // The account's ELO is the server's, whatever this browser had.
        if (current && saved.elo !== null) current = setProfileElo(current, saved.elo);
        // A profile still wearing its random guest name takes the account's username.
        if (current && isGeneratedName(current.displayName)) {
          current = updateProfile(current, { displayName: next.username });
        }
        if (current) {
          setProfile(current);
          await uploadProfile(current);
        }
        setSync('synced');
      } catch {
        // Uploads wait until a sync succeeds, so a stale local copy can't
        // overwrite the account's profile.
        setSync('offline');
      }
      return true;
    },
    [setProfile],
  );

  useEffect(() => {
    const stop = onWaking(setWaking);
    // Start waking the server now, so it is up by the time the player signs in or plays online.
    void wakeServer();
    return stop;
  }, []);

  // Asked on load, and again once a sleeping server is up if the first try got no answer.
  const featuresKnown = features.known;
  /** Asks that got no answer. After two, stop: an offline tab must not keep waking the server. */
  const featureMisses = useRef(0);
  useEffect(() => {
    if (waking || featuresKnown || featureMisses.current >= 2) return;
    void fetchAccountFeatures().then(next => {
      // A real answer is kept whenever it lands.
      if (next.known) setFeatures(next);
      else featureMisses.current += 1;
    });
  }, [waking, featuresKnown]);

  /**
   * Starts a found session, then marks the account check done. Until then `ready` stays false,
   * so a signed-in reload never passes for a guest while the session is set up.
   */
  const startThenReady = useCallback(
    async (next: Account) => {
      let reloading = false;
      // Settles when the account is set (or the start failed or chose to reload). It waits only for
      // the reset check, which gives up when the server cannot be woken (apiCall, about a minute);
      // a request the network itself stalls waits for the browser's own timeout, as currentAccount does.
      // No shorter limit: running on as a guest meanwhile would let the sign-out effects swap the saves.
      await new Promise<void>(resolve => {
        start(next, resolve).then(
          ok => {
            reloading = !ok;
            resolve();
          },
          () => resolve(),
        );
      });
      // A reset on another device reloads the page: marking ready now would run the sign-out
      // effects over the wiped storage and write the old copy back as a guest's.
      if (reloading) return;
      setReady(true);
    },
    [start],
  );

  /** Acts on a link back into the game. True when it is a Discord sign-in, which checks the session itself. */
  const handleReturn = useCallback(
    (back: AccountReturn, resume: () => void): boolean => {
      if (back?.kind === 'notice') setNotice({ text: back.text, error: back.error });
      if (back?.kind === 'email-reset') setEmailResetToken(back.token);
      if (back?.kind === 'email-verify') setEmailVerifyToken(back.token);
      if (back?.kind === 'email-reset' || back?.kind === 'email-verify') setReturnCount(count => count + 1);
      if (back?.kind !== 'discord-code') return false;
      // Back from "Sign in with Discord": swap the one-time code for a session.
      void exchangeDiscordCode(back.code, back.nonce).then(result => {
        if (result.ok) {
          void startThenReady(result.account);
          return;
        }
        setNotice({ text: result.reason, error: true });
        // A session this browser already had still counts.
        resume();
      });
      return true;
    },
    [start, startThenReady],
  );

  /** A session check is running: Retry and the quiet re-checks never start a second one. */
  const checking = useRef(false);
  const checkSession = useCallback(() => {
    if (checking.current) return;
    checking.current = true;
    currentAccount()
      .finally(() => {
        checking.current = false;
      })
      .then(found => {
        setCheckFailed(false);
        if (!found) return setReady(true);
        // Ready once the account is set, so nothing takes this moment for a guest (a sign-out).
        void startThenReady(found);
      })
      .catch(() => {
        setCheckFailed(true);
        setReady(true);
        setSync('offline');
      });
  }, [startThenReady]);

  const retrySession = useCallback(() => {
    if (checking.current) return;
    setReady(false);
    checkSession();
  }, [checkSession]);

  // While the session is unknown, check again quietly now and then and when the device is back
  // online, so the player gets in without pressing Retry once the server answers.
  useEffect(() => {
    if (!checkFailed) return;
    const again = () => checkSession();
    const timer = window.setInterval(again, SESSION_RECHECK_MS);
    window.addEventListener('online', again);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', again);
    };
  }, [checkFailed, checkSession]);

  useEffect(() => {
    const back = accountReturn;
    accountReturn = null;
    if (!handleReturn(back, checkSession)) checkSession();
  }, [checkSession, handleReturn]);

  useEffect(() => {
    // A link opened in a tab that already has the game (only the fragment changes, so nothing reloads).
    const onHash = () => handleReturn(takeAccountReturn(), () => undefined);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [handleReturn]);

  const refreshLinks = useCallback(async () => {
    setLinks(await fetchAccountLinks());
  }, []);

  useEffect(() => {
    setLinks(null);
    if (account) void refreshLinks();
  }, [account, refreshLinks]);

  useEffect(() => {
    if (!account || sync !== 'synced' || !profile) return;
    uploadProfile(profile).catch(() => setSync('offline'));
  }, [account, sync, profile]);

  const withSync = useCallback(
    async (attempt: Promise<AccountResult>) => {
      const result = await attempt;
      if (result.ok) void start(result.account);
      return result;
    },
    [start],
  );

  return {
    account,
    ready,
    session: sessionState(ready, Boolean(account), checkFailed),
    retrySession,
    waking,
    sync,
    isAdmin,
    isModerator,
    async register(username, password) {
      const result = await withSync(registerAccount(username, password));
      if (result.ok) setRecoveryCode(await requestRecoveryCode());
      return result;
    },
    signIn: (username, password) => withSync(signInAccount(username, password)),
    async signOut() {
      // While the session still works: this device stops getting the old account's turn alerts.
      await disableTurnAlerts();
      await signOutAccount();
      setAccount(null);
      setCheckFailed(false);
      adminCheckFor.current = null;
      setIsAdmin(false);
      setIsModerator(false);
      setRecoveryCode(null);
      setLinks(null);
    },
    async resetPassword(username, code, password) {
      const reset = await resetAccountPassword(username, code, password);
      if (!reset.ok) return reset;
      // The old code is gone now: show the new one even if signing in fails.
      setRecoveryCode(reset.recoveryCode);
      return withSync(signInAccount(username, password));
    },
    recoveryCode,
    async newRecoveryCode() {
      setRecoveryCode(await requestRecoveryCode());
    },
    dismissRecoveryCode: () => setRecoveryCode(null),
    features,
    links,
    refreshLinks,
    signInWithDiscord() {
      window.location.assign(discordSignInURL(profileRef.current?.displayName ?? ''));
    },
    async linkDiscord() {
      const result = await discordLinkURL();
      if ('error' in result) return result.error;
      window.location.assign(result.url);
      return null;
    },
    async unlinkDiscord() {
      const result = await unlinkDiscordAccount();
      await refreshLinks();
      return result.ok ? null : result.reason;
    },
    async setPassword(password) {
      const result = await setAccountPassword(password);
      if (!result.ok) return result.reason;
      setRecoveryCode(result.recoveryCode);
      await refreshLinks();
      return null;
    },
    notice,
    returnCount,
    clearNotice: () => setNotice(null),
    async addEmail(email) {
      const result = await addAccountEmail(email);
      await refreshLinks();
      return result.ok ? null : result.reason;
    },
    async removeEmail() {
      const result = await removeAccountEmail();
      await refreshLinks();
      return result.ok ? null : result.reason;
    },
    async setSurveyEmails(surveys) {
      const result = await saveSurveyEmails(surveys);
      await refreshLinks();
      return result.ok ? null : result.reason;
    },
    async requestEmailReset(username) {
      const result = await requestEmailResetLink(username);
      return result.ok ? { ok: true, text: result.message } : { ok: false, text: result.reason };
    },
    emailResetToken,
    async finishEmailReset(password) {
      if (!emailResetToken) return { ok: false, reason: 'That reset link is no longer valid.' };
      const reset = await resetPasswordWithEmail(emailResetToken, password);
      if (!reset.ok) return reset;
      setEmailResetToken(null);
      // The old code is gone now: show the new one even if signing in fails.
      setRecoveryCode(reset.recoveryCode);
      // This device may hold another account: leave it first, so its profile can't spill into this one.
      if (account) {
        await signOutAccount();
        setAccount(null);
        adminCheckFor.current = null;
        setIsAdmin(false);
        setIsModerator(false);
      }
      return withSync(signInAccount(reset.username, password));
    },
    emailVerifyToken,
    async confirmEmail() {
      if (!emailVerifyToken) return;
      const result = await confirmAccountEmail(emailVerifyToken);
      setEmailVerifyToken(null);
      setNotice(result.ok ? { text: 'Your email is confirmed.', error: false } : { text: result.reason, error: true });
      await refreshLinks();
    },
    cancelEmailVerify: () => setEmailVerifyToken(null),
    cancelEmailReset: () => setEmailResetToken(null),
  };
}
