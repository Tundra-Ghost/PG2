import { portable } from '../portable';
import { FRESH_OFFER_RULES, LONG_MAP_RULES, NPC_LOADOUT_RULES, NPC_QUIRK_RULES, STALEMATE_REMATCH_RULES, TEACHING_LINKS_RULES } from '../gameCoreLite';
import { appBase, pathFor } from '../routes';
import { SERVER_URL } from './serverUrl';
import { clearTeamSeats } from './teamSeatStore';
import { clearOnlineSeats } from './savedGames';

/**
 * Player accounts on the game server. Sessions are bearer tokens kept in
 * localStorage: the site and the server are on different domains, and
 * browsers block cookies between them.
 */
const TOKEN_KEY = 'pigeon-chess-session';

export interface Account {
  username: string;
  /** The account id. The owner copies it from Settings to set ADMIN_ACCOUNT_IDS. */
  id?: string;
}

export type AccountResult = { ok: true; account: Account } | { ok: false; reason: string };

/** Better Auth requires an email; players only ever pick a username. */
function placeholderEmail(username: string): string {
  return `${username.toLowerCase()}@players.pigeon-chess.invalid`;
}

/** The signed-in session token, or null for a guest. */
export function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: the session lasts until the tab closes.
  }
}

function send(path: string, init: { method?: string; body?: unknown }): Promise<Response> {
  if (portable) return Promise.reject(new Error('offline'));
  const token = readToken();
  return fetch(`${SERVER_URL}${path}`, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers: {
      ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

/**
 * One request, no retry and no wake-up. For small pings (Stats counters) that must never
 * start the "waking the server" loop, for example from an offline tab.
 */
export function sendOnce(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  return send(path, init);
}

/** Fly's proxy answers these while the sleeping server boots. */
const BOOTING = new Set([502, 503, 504]);
/** How long a cold start may take before we give up. */
const WAKE_LIMIT_MS = 60_000;
let waking: Promise<boolean> | null = null;
let awake = false;
const wakeListeners = new Set<(waking: boolean) => void>();

function setWaking(next: boolean) {
  for (const listener of wakeListeners) listener(next);
}

/** Tells a component when the server is waking up, so it can say so. Returns an unsubscribe. */
export function onWaking(listener: (waking: boolean) => void): () => void {
  wakeListeners.add(listener);
  return () => wakeListeners.delete(listener);
}

async function healthy(): Promise<boolean> {
  try {
    const res = await fetch(`${SERVER_URL}/health`, { signal: AbortSignal.timeout(10_000) });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * The game server sleeps when nobody is playing and wakes on the first request,
 * which can take several seconds. This pings it until it answers. Called when
 * the game loads, so it is usually awake by the time a player signs in.
 */
export function wakeServer(): Promise<boolean> {
  if (portable) return Promise.resolve(false);
  if (awake) return Promise.resolve(true);
  if (waking) return waking;
  waking = (async () => {
    const giveUpAt = Date.now() + WAKE_LIMIT_MS;
    const slow = setTimeout(() => setWaking(true), 1500);
    try {
      while (Date.now() < giveUpAt) {
        if (await healthy()) {
          awake = true;
          return true;
        }
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      return false;
    } finally {
      clearTimeout(slow);
      setWaking(false);
      waking = null;
    }
  })();
  return waking;
}

/** A server call that waits for a sleeping server to wake up, then tries once more. */
export async function apiCall(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  if (portable) throw new Error('offline');
  try {
    const res = await send(path, init);
    if (!BOOTING.has(res.status)) {
      awake = true;
      return res;
    }
  } catch {
    // Offline: waking the server cannot work, so fail now and let the screen say so.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('offline');
    // Unreachable: most often the server is asleep. Fall through and wake it.
  }
  awake = false;
  if (!(await wakeServer())) throw new Error('game server unreachable');
  return send(path, init);
}

/** Better Auth error codes, in player words. */
const REASONS: Record<string, string> = {
  USERNAME_IS_ALREADY_TAKEN: 'That username is taken.',
  USER_ALREADY_EXISTS: 'That username is taken.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'That username is taken.',
  INVALID_USERNAME_OR_PASSWORD: 'Wrong username or password.',
  USERNAME_TOO_SHORT: 'Usernames need at least 3 characters.',
  USERNAME_TOO_LONG: 'Usernames can be at most 30 characters.',
  INVALID_USERNAME: 'Usernames can use letters, numbers, _ and . only.',
  PASSWORD_TOO_SHORT: 'Passwords need at least 8 characters.',
  PASSWORD_TOO_LONG: 'That password is too long.',
};

async function failure(res: Response): Promise<{ ok: false; reason: string }> {
  if (res.status === 429) return { ok: false, reason: 'Too many tries. Wait a minute and try again.' };
  const body = (await res.json().catch(() => null)) as { code?: string; message?: string; error?: string } | null;
  return { ok: false, reason: (body?.code && REASONS[body.code]) || body?.message || body?.error || 'Something went wrong.' };
}

async function signedIn(res: Response): Promise<AccountResult> {
  if (!res.ok) return failure(res);
  const body = (await res.json()) as { token?: string; user?: { username?: string; id?: string } };
  if (!body.token || !body.user?.username) return { ok: false, reason: 'Something went wrong.' };
  writeToken(body.token);
  // Seats kept in this browser belong to whoever played before (#815, #990).
  clearTeamSeats();
  clearOnlineSeats();
  return { ok: true, account: { username: body.user.username, id: body.user.id } };
}

const unreachable = { ok: false, reason: 'The game server did not wake up. Check your connection and try again.' } as const;

export async function register(username: string, password: string): Promise<AccountResult> {
  try {
    const name = username.trim();
    return await signedIn(
      await apiCall('/api/auth/sign-up/email', {
        body: { email: placeholderEmail(name), password, name, username: name },
      }),
    );
  } catch {
    return unreachable;
  }
}

export async function signIn(username: string, password: string): Promise<AccountResult> {
  try {
    return await signedIn(await apiCall('/api/auth/sign-in/username', { body: { username: username.trim(), password } }));
  } catch {
    return unreachable;
  }
}

export async function signOut(): Promise<void> {
  try {
    await apiCall('/api/auth/sign-out', { body: {} });
  } catch {
    // Forgetting the token below signs this browser out either way.
  }
  writeToken(null);
  clearTeamSeats();
  clearOnlineSeats();
}

/** The signed-in account, or null. A dead session is forgotten. */
export async function currentAccount(): Promise<Account | null> {
  if (!readToken()) return null;
  const res = await apiCall('/api/auth/get-session');
  // Only the server saying no means signed out. Anything else (a 5xx, a proxy page) means the
  // session could not be checked: throw, so the player is not shown as a guest (#1017).
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`session check failed: ${res.status}`);
  const body = (await res.json()) as { user?: { username?: string; id?: string } } | null;
  if (!body?.user?.username) {
    writeToken(null);
    return null;
  }
  return { username: body.user.username, id: body.user.id };
}

export interface StaffRole {
  /** May open every admin tab (ADMIN_ACCOUNT_IDS). */
  admin: boolean;
  /** May open the Moderation tab. Always true for admins. */
  moderator: boolean;
}

/** What the server says this account may open. The server still checks every call. */
export async function checkAdmin(): Promise<StaffRole> {
  const none = { admin: false, moderator: false };
  if (!readToken()) return none;
  try {
    const res = await apiCall('/api/admin/check');
    if (!res.ok) return none;
    const body = (await res.json()) as { admin?: unknown; moderator?: unknown };
    return { admin: body.admin === true, moderator: body.moderator === true || body.admin === true };
  } catch {
    return none;
  }
}

/**
 * The profile saved on the account (null when it has none yet) and the
 * account's ELO. The server owns ELO: ranked games set it there, and the
 * copy in an uploaded profile is ignored.
 */
export async function fetchProfile(): Promise<{ profile: unknown; elo: number | null }> {
  const res = await apiCall('/api/profile');
  if (!res.ok) throw new Error(`profile fetch failed: ${res.status}`);
  const body = (await res.json()) as { profile: unknown; elo?: unknown };
  return { profile: body.profile, elo: typeof body.elo === 'number' ? body.elo : null };
}

export async function uploadProfile(profile: unknown): Promise<void> {
  const res = await apiCall('/api/profile', { method: 'PUT', body: { profile } });
  if (!res.ok) throw new Error(`profile upload failed: ${res.status}`);
}

/** The account's achievements (#275), with what reading ELO and friends just unlocked. */
export async function fetchAchievements(): Promise<unknown> {
  const res = await apiCall('/api/achievements');
  if (!res.ok) throw new Error(`achievements fetch failed: ${res.status}`);
  return ((await res.json()) as { progress?: unknown }).progress;
}

/** Joins this browser's achievements into the account and returns the account's. */
export async function mergeAchievements(progress: unknown): Promise<unknown> {
  const res = await apiCall('/api/achievements/merge', { method: 'POST', body: { progress } });
  if (!res.ok) throw new Error(`achievements merge failed: ${res.status}`);
  return ((await res.json()) as { progress?: unknown }).progress;
}

/** Sends a finished bot or local game. Online games are judged on the server. */
export async function sendAchievementGame(facts: unknown): Promise<unknown> {
  const res = await apiCall('/api/achievements/game', { method: 'POST', body: { facts } });
  if (!res.ok) throw new Error(`achievements game failed: ${res.status}`);
  return ((await res.json()) as { progress?: unknown }).progress;
}

/** The account's progression save and owned items (docs/progression.md). */
export interface ProgressionReply {
  save: unknown;
  owned: Record<string, string>;
}

export async function fetchProgression(): Promise<ProgressionReply> {
  const res = await apiCall('/api/progression');
  if (!res.ok) throw new Error(`progression fetch failed: ${res.status}`);
  return (await res.json()) as ProgressionReply;
}

/** Joins this browser's progression save into the account and returns the account's. */
export async function mergeProgressionSave(save: unknown): Promise<ProgressionReply> {
  const res = await apiCall('/api/progression/merge', { method: 'POST', body: { save } });
  if (!res.ok) throw new Error(`progression merge failed: ${res.status}`);
  return (await res.json()) as ProgressionReply;
}

/** Share of players holding each Rare or rarer item. Works signed out too. */
export async function fetchHeld(): Promise<Record<string, number>> {
  const res = await apiCall('/api/collection/held');
  if (!res.ok) throw new Error(`held fetch failed: ${res.status}`);
  return ((await res.json()) as { held?: Record<string, number> }).held ?? {};
}

/** The account's starred modifiers. */
export async function fetchFavorites(): Promise<unknown> {
  const res = await apiCall('/api/favorites');
  if (!res.ok) throw new Error(`favorites fetch failed: ${res.status}`);
  return ((await res.json()) as { ids?: unknown }).ids;
}

/** Replaces the account's starred modifiers and returns what was saved. */
export async function saveFavorites(ids: string[]): Promise<unknown> {
  const res = await apiCall('/api/favorites', { method: 'PUT', body: { ids } });
  if (!res.ok) throw new Error(`favorites save failed: ${res.status}`);
  return ((await res.json()) as { ids?: unknown }).ids;
}

/** Joins this browser's stars (a guest's) into the account and returns the account's. */
export async function mergeFavoritesUp(ids: string[]): Promise<unknown> {
  const res = await apiCall('/api/favorites/merge', { body: { ids } });
  if (!res.ok) throw new Error(`favorites merge failed: ${res.status}`);
  return ((await res.json()) as { ids?: unknown }).ids;
}

/** A new recovery code for the signed-in player. Replaces the old one. */
export async function requestRecoveryCode(): Promise<string | null> {
  try {
    const res = await apiCall('/api/account/recovery-code', { body: {} });
    if (!res.ok) return null;
    return ((await res.json()) as { recoveryCode: string }).recoveryCode;
  } catch {
    return null;
  }
}

export type ResetResult = { ok: true; recoveryCode: string } | { ok: false; reason: string };

/** Sets a new password using the recovery code. Every device gets signed out. */
export async function resetPassword(username: string, recoveryCode: string, password: string): Promise<ResetResult> {
  try {
    const res = await apiCall('/api/account/reset-password', {
      body: { username: username.trim(), recoveryCode, password },
    });
    const body = (await res.json().catch(() => null)) as { recoveryCode?: string; error?: string } | null;
    if (res.ok && body?.recoveryCode) return { ok: true, recoveryCode: body.recoveryCode };
    return { ok: false, reason: body?.error ?? 'Something went wrong.' };
  } catch {
    return unreachable;
  }
}

/** The account's saved skin packs (#245), or null if the player never picked any. */
export async function fetchSkins(): Promise<unknown> {
  const res = await apiCall('/api/skins');
  if (!res.ok) throw new Error(`skins fetch failed: ${res.status}`);
  return ((await res.json()) as { skins?: unknown }).skins ?? null;
}

export async function saveSkins(skins: unknown): Promise<unknown> {
  const res = await apiCall('/api/skins', { method: 'PUT', body: { skins } });
  if (!res.ok) throw new Error(`skins save failed: ${res.status}`);
  return ((await res.json()) as { skins?: unknown }).skins;
}

/** A server-checked Story run (docs/progression.md section 10): the server picks the seed. Null when it cannot start one. */
export async function startStoryRun(tower: number, teachingMap: boolean): Promise<unknown | null> {
  // offerRules, freshRoost and mapRules: this client's game-core knows fresh card offers, the fresh
  // tree: this client applies Redemption Tree bonuses, so the server may freeze them into the run.
  // tiers: this client replays with the run's own card Tiers (tiers.ts), so the server may freeze today's.
  // Roost shelf (offer rules 3, #812) and the longer maps (RunRecord). Rules 3 is asked as 2 plus
  // freshRoost, so a server without it still grants 2.
  const res = await apiCall('/api/story/runs', { method: 'POST', body: { tower, teachingMap, offerRules: FRESH_OFFER_RULES, freshRoost: true, mapRules: LONG_MAP_RULES, tree: true, npcQuirks: NPC_QUIRK_RULES, npcLoadouts: NPC_LOADOUT_RULES, tiers: true, stalemateRematch: STALEMATE_REMATCH_RULES, teachingLinks: TEACHING_LINKS_RULES } });
  if (!res.ok) return null;
  return ((await res.json()) as { record?: unknown }).record ?? null;
}

/** The account's Story Prestige and Redemption Tree. Null when the server cannot answer. */
export async function fetchStoryTree(): Promise<{ prestige: number; tree: string[] } | null> {
  const res = await apiCall('/api/story/progress');
  if (!res.ok) return null;
  const body = (await res.json()) as { prestige?: unknown; tree?: unknown };
  return { prestige: typeof body.prestige === 'number' ? body.prestige : 0, tree: Array.isArray(body.tree) ? body.tree.filter((x): x is string => typeof x === 'string') : [] };
}

/** Buys a Redemption Tree node with account Prestige. */
export async function buyStoryTree(node: string): Promise<{ ok: true; prestige: number; tree: string[] } | { ok: false; note: string }> {
  const res = await apiCall('/api/story/tree', { method: 'POST', body: { node } });
  if (!res.ok) return { ok: false, note: "Couldn't reach the server. Try again." };
  const body = (await res.json()) as { ok: boolean; note?: string; progress?: { prestige: number; tree?: string[] } };
  if (!body.ok || !body.progress) return { ok: false, note: body.note ?? "Couldn't buy that." };
  return { ok: true, prestige: body.progress.prestige, tree: body.progress.tree ?? [] };
}

export type StorySyncReply =
  | { ok: true; done: boolean; granted: { items: string[]; duplicateXp: Record<string, number>; prestige: number } }
  | { ok: false; note: string; retry?: true };

/** Sends a run's choices to be checked. Null when the server could not answer (try again later). */
export async function syncStoryRun(id: string, actions: unknown[]): Promise<StorySyncReply | null> {
  const res = await apiCall(`/api/story/runs/${encodeURIComponent(id)}/sync`, { method: 'POST', body: { actions } });
  if (res.status === 404) return { ok: false, note: "This run couldn't be checked, so it gives no account rewards. You can keep playing it." };
  if (!res.ok) return null;
  return (await res.json()) as StorySyncReply;
}

/** What the account screen can offer. Discord is off until the server has its Discord app secrets. */
export interface AccountFeatures {
  discord: boolean;
  /** The server can send email (SMTP is set up). */
  email: boolean;
  /** Linking Discord gives the Linked role on the Pigeon Chess Discord server. Optional: older servers don't say. */
  discordRole?: boolean;
  /** The server answered. Until then nothing is offered, and nothing is called "not available yet". */
  known: boolean;
}

export async function fetchAccountFeatures(): Promise<AccountFeatures> {
  const none = { discord: false, email: false, known: false };
  if (portable) return none;
  try {
    const res = await apiCall('/api/account/features');
    if (!res.ok) return none;
    const body = (await res.json()) as { discord?: unknown; email?: unknown; discordRole?: unknown };
    return { discord: body.discord === true, email: body.email === true, discordRole: body.discordRole === true, known: true };
  } catch {
    return none;
  }
}

const NONCE_KEY = 'pigeon-chess-discord-nonce';

/**
 * A secret for one Discord trip, kept in this tab. The server binds the trip to it, so a sign-in code or
 * "linked" message in a link someone else sent does nothing here.
 */
function newDiscordNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const nonce = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  try {
    sessionStorage.setItem(NONCE_KEY, nonce);
  } catch {
    // Storage blocked: the trip can't be checked, so it will be refused on return.
  }
  return nonce;
}

/** The nonce this tab is waiting on, used up on read. */
function takeDiscordNonce(): string | null {
  try {
    const nonce = sessionStorage.getItem(NONCE_KEY);
    sessionStorage.removeItem(NONCE_KEY);
    return nonce;
  } catch {
    return null;
  }
}

/** Short codes from the server, in player words. Anything else gets the general message. */
const DISCORD_ERRORS: Record<string, string> = {
  taken: 'That Discord account is already linked to another Pigeon Chess account.',
  cancelled: 'Discord sign-in was cancelled.',
  'not-linked': 'That Discord account is not linked to a Pigeon Chess account. Sign in another way, then link Discord in Settings.',
  blocked: 'This account cannot sign in.',
  foreign: 'That link was not started on this device. Start again from Settings.',
};

/** The page Discord sends the player back to: Settings, where the account lives. */
function returnPage(): string {
  return `${window.location.origin}${pathFor('settings', appBase(window.location.pathname))}`;
}

/**
 * The server page that starts "Sign in with Discord". `wantedName` is the guest name a new account
 * would get. The Discord name is never used as the public name.
 */
export function discordSignInURL(wantedName: string): string {
  const query = new URLSearchParams({ returnTo: returnPage(), name: wantedName, nonce: newDiscordNonce() });
  return `${SERVER_URL}/api/account/discord/start?${query}`;
}

/** A one-time page that links Discord to the signed-in account. Null when the server says no. */
export async function discordLinkURL(): Promise<{ url: string } | { error: string }> {
  try {
    const res = await apiCall('/api/account/discord/link', { body: { returnTo: returnPage(), nonce: newDiscordNonce() } });
    const body = (await res.json().catch(() => null)) as { url?: unknown; error?: unknown } | null;
    if (res.ok && typeof body?.url === 'string') return { url: body.url };
    return { error: typeof body?.error === 'string' ? body.error : 'Something went wrong.' };
  } catch {
    return { error: unreachable.reason };
  }
}

/**
 * What a link back into the game carried in the page's fragment (Discord sign-in, an email link), read once
 * and then cleared from the address bar.
 */
export type AccountReturn =
  | { kind: 'discord-code'; code: string; nonce: string }
  | { kind: 'email-reset'; token: string }
  | { kind: 'email-verify'; token: string }
  | { kind: 'notice'; text: string; error: boolean }
  | null;

/** Why a confirm link did not work, in player words. */
const EMAIL_ERRORS: Record<string, string> = {
  expired: 'That link has expired. Add your email again to get a new one.',
  used: 'That link has already been used or is not valid.',
  taken: 'That email is already used by another account.',
  changed: 'That email was changed. Use the newest link.',
};

export function takeAccountReturn(): AccountReturn {
  const hash = window.location.hash.slice(1);
  if (!hash.startsWith('discord-') && !hash.startsWith('email-')) return null;
  const params = new URLSearchParams(hash);
  try {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
  } catch {
    // The fragment stays; it is single-use either way.
  }
  const code = params.get('discord-code');
  const reset = params.get('email-reset');
  if (reset) return { kind: 'email-reset', token: reset };
  const verify = params.get('email-verify');
  if (verify) return { kind: 'email-verify', token: verify };
  if (hash.startsWith('email-')) return { kind: 'notice', text: 'That link did not work. Try again.', error: true };
  const nonce = takeDiscordNonce();
  const linked = params.get('discord-linked');
  const foreign = { kind: 'notice', text: DISCORD_ERRORS.foreign, error: true } as const;
  if (code || linked) {
    // Only a trip this tab started counts.
    if (!nonce || (linked && linked !== nonce)) return foreign;
    if (code) return { kind: 'discord-code', code, nonce };
    return { kind: 'notice', text: 'Discord is linked. You can sign in with it now.', error: false };
  }
  return {
    kind: 'notice',
    text: DISCORD_ERRORS[params.get('discord-error') ?? ''] ?? 'Discord sign-in did not work. Try again.',
    error: true,
  };
}

/** Swaps the one-time code from Discord sign-in for a session. */
export async function exchangeDiscordCode(code: string, nonce: string): Promise<AccountResult> {
  try {
    return await signedIn(await apiCall('/api/account/discord/exchange', { body: { code, nonce } }));
  } catch {
    return unreachable;
  }
}

/** The signed-in player's own linked sign-ins and email. Never shown to anyone else. */
export interface AccountLinks {
  discord: { username: string } | null;
  hasPassword: boolean;
  email: { address: string; verified: boolean; surveys: boolean } | null;
}

export async function fetchAccountLinks(): Promise<AccountLinks | null> {
  try {
    const [links, email] = await Promise.all([
      apiCall('/api/account/links'),
      // An older server has no email route: the rest of the account screen still works.
      apiCall('/api/account/email').catch(() => null),
    ]);
    if (!links.ok) return null;
    const base = (await links.json()) as Omit<AccountLinks, 'email'>;
    const mail = email?.ok ? ((await email.json().catch(() => null)) as { email?: AccountLinks['email'] } | null) : null;
    return { ...base, email: mail?.email ?? null };
  } catch {
    return null;
  }
}

type Done = { ok: true } | { ok: false; reason: string };

async function post(path: string, body: unknown): Promise<Done> {
  try {
    const res = await apiCall(path, { body });
    if (res.ok) return { ok: true };
    const reply = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, reason: reply?.error ?? 'Something went wrong.' };
  } catch {
    return unreachable;
  }
}

/** Adds (or replaces) the player's email and has the server send a link to confirm it. */
export function addAccountEmail(email: string): Promise<Done> {
  return post('/api/account/email', { email: email.trim() });
}

/** The player pressed Confirm on the page their emailed link opened. */
export async function confirmAccountEmail(token: string): Promise<Done> {
  try {
    const res = await apiCall('/api/account/email/verify', { body: { token } });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { code?: string } | null;
    return { ok: false, reason: EMAIL_ERRORS[body?.code ?? ''] ?? 'Something went wrong.' };
  } catch {
    return unreachable;
  }
}

export function removeAccountEmail(): Promise<Done> {
  return post('/api/account/email/remove', {});
}

export function setSurveyEmails(surveys: boolean): Promise<Done> {
  return post('/api/account/email/surveys', { surveys });
}

/** Asks for a reset link. The answer is the same whether or not the account has an email. */
export async function requestEmailReset(username: string): Promise<{ ok: true; message: string } | { ok: false; reason: string }> {
  try {
    const res = await apiCall('/api/account/email/reset-request', { body: { username: username.trim() } });
    const body = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
    if (res.ok && body?.message) return { ok: true, message: body.message };
    if (res.status === 429) return { ok: false, reason: body?.error ?? 'Too many tries. Wait an hour and try again.' };
    return { ok: false, reason: body?.error ?? 'Something went wrong.' };
  } catch {
    return unreachable;
  }
}

/** Sets a new password from an emailed reset link. Every device gets signed out. */
export async function resetPasswordWithEmail(
  token: string,
  password: string,
): Promise<{ ok: true; username: string; recoveryCode: string } | { ok: false; reason: string }> {
  try {
    const res = await apiCall('/api/account/email/reset', { body: { token, password } });
    const body = (await res.json().catch(() => null)) as { username?: string; recoveryCode?: string; error?: string } | null;
    if (res.ok && body?.username && body.recoveryCode) return { ok: true, username: body.username, recoveryCode: body.recoveryCode };
    return { ok: false, reason: body?.error ?? 'Something went wrong.' };
  } catch {
    return unreachable;
  }
}

export async function unlinkDiscord(): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    const res = await apiCall('/api/account/discord/unlink', { body: {} });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, reason: body?.error ?? 'Something went wrong.' };
  } catch {
    return unreachable;
  }
}

/** Gives a Discord-only account a password. Returns its new recovery code. */
export async function setAccountPassword(password: string): Promise<ResetResult> {
  try {
    const res = await apiCall('/api/account/set-password', { body: { password } });
    const body = (await res.json().catch(() => null)) as { recoveryCode?: string; error?: string } | null;
    if (res.ok && body?.recoveryCode) return { ok: true, recoveryCode: body.recoveryCode };
    return { ok: false, reason: body?.error ?? 'Something went wrong.' };
  } catch {
    return unreachable;
  }
}

export interface AchievementFeedState {
  /** This player's lines go to the Discord achievements feed. */
  on: boolean;
  /** The server has a feed set up. False: the switch is hidden. */
  live: boolean;
}

/** The Discord achievements feed switch (off by default), or null when it can't be read. */
export async function fetchAchievementFeed(): Promise<AchievementFeedState | null> {
  const res = await apiCall('/api/achievements/feed').catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as Partial<AchievementFeedState> | null;
  return body ? { on: body.on === true, live: body.live === true } : null;
}

export async function saveAchievementFeed(on: boolean): Promise<AchievementFeedState | null> {
  const res = await apiCall('/api/achievements/feed', { method: 'PUT', body: { on } }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as Partial<AchievementFeedState> | null;
  return body ? { on: body.on === true, live: body.live === true } : null;
}
