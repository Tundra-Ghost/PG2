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
  takeDiscordReturn,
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
  type DiscordReturn,
} from './account';

/** Read once when the game loads: the page may be a return from Discord. */
let discordReturn: DiscordReturn = typeof window === 'undefined' ? null : takeDiscordReturn();

export type SyncState = 'syncing' | 'synced' | 'offline';

export interface AccountControls {
  account: Account | null;
  /** False until a saved session has been checked, so a returning player is not shown as a guest. */
  ready: boolean;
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
  /** A message after coming back from Discord, shown on Settings > Account. */
  discordNotice: { text: string; error: boolean } | null;
  clearDiscordNotice(): void;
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
  const [waking, setWaking] = useState(false);
  const [sync, setSync] = useState<SyncState>('syncing');
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [features, setFeatures] = useState<AccountFeatures>({ discord: false });
  const [links, setLinks] = useState<AccountLinks | null>(null);
  const [discordNotice, setDiscordNotice] = useState<{ text: string; error: boolean } | null>(null);
  const profileRef = useRef(profile);
  /** The account the latest admin check is for, so a late answer can't outlive a sign-out. */
  const adminCheckFor = useRef<Account | null>(null);
  profileRef.current = profile;

  const start = useCallback(
    async (next: Account) => {
      // Reset on another device since this browser last synced: wipe the old copy before anything uploads it.
      if (await applyRemoteReset(next.id ?? next.username)) {
        window.location.reload();
        return;
      }
      setAccount(next);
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
    },
    [setProfile],
  );

  useEffect(() => {
    const stop = onWaking(setWaking);
    // Start waking the server now, so it is up by the time the player signs in or plays online.
    void wakeServer();
    return stop;
  }, []);

  useEffect(() => {
    void fetchAccountFeatures().then(setFeatures);
  }, []);

  useEffect(() => {
    const back = discordReturn;
    discordReturn = null;
    if (back && 'error' in back) setDiscordNotice({ text: back.error, error: true });
    if (back && 'linked' in back) setDiscordNotice({ text: 'Discord is linked. You can sign in with it now.', error: false });
    const resume = () =>
      currentAccount()
        .then(found => {
          setReady(true);
          if (found) void start(found);
        })
        .catch(() => {
          setReady(true);
          setSync('offline');
        });
    if (back && 'code' in back) {
      // Back from "Sign in with Discord": swap the one-time code for a session.
      void exchangeDiscordCode(back.code, back.nonce).then(result => {
        if (result.ok) {
          setReady(true);
          void start(result.account);
          return;
        }
        setDiscordNotice({ text: result.reason, error: true });
        // A session this browser already had still counts.
        void resume();
      });
      return;
    }
    void resume();
  }, [start]);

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
      await signOutAccount();
      setAccount(null);
      adminCheckFor.current = null;
      setIsAdmin(false);
      setIsModerator(false);
      setRecoveryCode(null);
      setLinks(null);
    },
    async resetPassword(username, code, password) {
      const reset = await resetAccountPassword(username, code, password);
      if (!reset.ok) return reset;
      const result = await withSync(signInAccount(username, password));
      if (result.ok) setRecoveryCode(reset.recoveryCode);
      return result;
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
    discordNotice,
    clearDiscordNotice: () => setDiscordNotice(null),
  };
}
