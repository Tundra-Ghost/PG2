import {
  DEFAULT_ITEM_IDS,
  getItem,
  masteryLevel,
  napkinDef,
  QUIRK_LEVEL,
  quirkReady,
  quirksFor,
  RARE_NAPKIN_UNLOCKS,
  rareNapkinUnlocks,
  STYLE_LEVEL,
  stylesFor,
  ALL_MODIFIERS,
  type MasterySave,
} from './gameCoreLite';

/**
 * "New unlock" toasts and dots. Achievements keep their own toast; this covers
 * the rest: titles, skins and other collection items, Styles, Quirks, Rare
 * Napkins and Coach lessons. Each unlock has a key like "skin:board:park".
 *
 * Kept in this browser only, like the "New pick" marks: a reminder, not a save.
 * `known` is every key already seen unlocked here, so a reload never repeats a
 * toast. `unseen` is the keys whose dot is still showing.
 */

export type UnlockKind = 'title' | 'skin' | 'item' | 'style' | 'quirk' | 'napkin' | 'lesson';

/** Where an unlock lives: the screen its dot is on and its toast opens. */
export type UnlockPlace = 'profile' | 'skins' | 'scrapbook' | 'story' | 'coach';

export interface UnlockNotice {
  key: string;
  kind: UnlockKind;
  /** "New skin". */
  label: string;
  /** What was unlocked: "Park Bench Board". */
  name: string;
  place: UnlockPlace;
}

/** Item kinds the Skins screen shows. Trinkets and keepsakes live in the Scrapbook. */
const SKIN_KINDS = new Set(['pieces', 'piece', 'board', 'move', 'avatar', 'frame', 'companion']);
const DEFAULT_ITEMS = new Set(DEFAULT_ITEM_IDS);
const RARE_NAPKINS = new Set(RARE_NAPKIN_UNLOCKS.map(u => u.id));

export interface UnlockSources {
  /** Unlocked titles (starter titles are left out: everyone has them). */
  titles: readonly { id: string; name: string; starter: boolean }[];
  /** Owned collection item ids (progression.owned). */
  owned: readonly string[];
  mastery: MasterySave;
  /** Rare Napkin unlock inputs, from the Story save. */
  story: { runsPlayed?: number; cleared: readonly number[] };
  /** Open Coach lessons that open in play (later lessons); track lessons are always open. */
  laterLessons: readonly { id: string; title: string }[];
}

function cardName(id: string): string {
  return ALL_MODIFIERS.find(mod => mod.id === id)?.name ?? id;
}

/** Every unlock the player has now, by key. */
export function currentUnlocks(src: UnlockSources): Map<string, UnlockNotice> {
  const all = new Map<string, UnlockNotice>();
  const add = (notice: UnlockNotice) => all.set(notice.key, notice);
  for (const title of src.titles) {
    if (!title.starter) add({ key: `title:${title.id}`, kind: 'title', label: 'New title', name: title.name, place: 'profile' });
  }
  for (const id of src.owned) {
    const item = getItem(id);
    // Titles are counted as titles above; starting items are nobody's news.
    if (!item || item.kind === 'title' || DEFAULT_ITEMS.has(id)) continue;
    const skin = SKIN_KINDS.has(item.kind);
    add({ key: `item:${id}`, kind: skin ? 'skin' : 'item', label: skin ? 'New skin' : 'New item', name: item.name, place: skin ? 'skins' : 'scrapbook' });
  }
  for (const [cardId, entry] of Object.entries(src.mastery.cards)) {
    const level = masteryLevel(entry.xp);
    if (level >= STYLE_LEVEL && stylesFor(cardId).length > 0) {
      add({ key: `style:${cardId}`, kind: 'style', label: 'New Style', name: cardName(cardId), place: 'scrapbook' });
    }
    if (level >= QUIRK_LEVEL && quirksFor(cardId).some(quirk => quirkReady(quirk.id))) {
      add({ key: `quirk:${cardId}`, kind: 'quirk', label: 'New Quirk', name: cardName(cardId), place: 'scrapbook' });
    }
  }
  for (const id of rareNapkinUnlocks({ runsPlayed: src.story.runsPlayed, cleared: [...src.story.cleared] as never })) {
    if (!RARE_NAPKINS.has(id)) continue;
    add({ key: `napkin:${id}`, kind: 'napkin', label: 'New Rare Napkin', name: napkinDef(id)?.name ?? id, place: 'story' });
  }
  for (const lesson of src.laterLessons) {
    add({ key: `lesson:${lesson.id}`, kind: 'lesson', label: 'Lesson ready', name: lesson.title, place: 'coach' });
  }
  return all;
}

/** At most this many toasts from one change (a sign-in can bring many at once). The rest only get dots. */
export const MAX_TOASTS_AT_ONCE = 3;

export interface UnlockState {
  known: string[];
  unseen: string[];
}

/**
 * Folds the current unlocks into the state. The first time (no state yet) everything is
 * taken as known with no toasts and no dots, so existing players are not flooded.
 * Returns the new state and the notices to toast, oldest first.
 */
export function noteUnlocks(state: UnlockState | null, now: Map<string, UnlockNotice>): { state: UnlockState; toasts: UnlockNotice[] } {
  if (!state) return { state: { known: [...now.keys()], unseen: [] }, toasts: [] };
  const known = new Set(state.known);
  const fresh = [...now.values()].filter(notice => !known.has(notice.key));
  if (fresh.length === 0) return { state, toasts: [] };
  return {
    state: { known: [...state.known, ...fresh.map(n => n.key)], unseen: [...state.unseen, ...fresh.map(n => n.key)] },
    toasts: fresh.slice(0, MAX_TOASTS_AT_ONCE),
  };
}

/**
 * Records everything unlocked now as known, with no toasts and no new dots: the first look
 * after a sign-in, sign-out or account switch, when the player's data is still settling.
 * Dots already waiting stay.
 */
export function reseedUnlocks(state: UnlockState | null, now: Map<string, UnlockNotice>): UnlockState {
  const known = new Set(state?.known ?? []);
  const added = [...now.keys()].filter(key => !known.has(key));
  if (state && added.length === 0) return state;
  return { known: [...(state?.known ?? []), ...added], unseen: state?.unseen ?? [] };
}

/** Which places show a dot. Keys that no longer resolve (an item taken away) are ignored. */
export function unlockDots(state: UnlockState | null, now: Map<string, UnlockNotice>): Set<UnlockPlace> {
  const places = new Set<UnlockPlace>();
  for (const key of state?.unseen ?? []) {
    const notice = now.get(key);
    if (notice) places.add(notice.place);
  }
  return places;
}

/** Unseen keys for one place, e.g. the new skins to mark on the Skins screen. */
export function unseenAt(state: UnlockState | null, now: Map<string, UnlockNotice>, place: UnlockPlace): Set<string> {
  return new Set((state?.unseen ?? []).filter(key => now.get(key)?.place === place));
}

/** The player looked at a place: its dots go. */
export function markPlaceSeen(state: UnlockState, now: Map<string, UnlockNotice>, place: UnlockPlace): UnlockState {
  const unseen = state.unseen.filter(key => now.get(key)?.place !== place);
  return unseen.length === state.unseen.length ? state : { ...state, unseen };
}

const KEY = 'pg2-unlock-notices';
/** Keys kept. Far more than the game has; only a guard against a runaway list. */
const MAX_KEYS = 2000;

interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function storage(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string').slice(-MAX_KEYS) : [];

/** Each player on a shared browser keeps their own: the account id, or "guest". */
const keyFor = (owner: string) => `${KEY}:${owner}`;

export function readUnlockState(owner: string, store: Store | null = storage()): UnlockState | null {
  try {
    const raw = store?.getItem(keyFor(owner));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { known?: unknown; unseen?: unknown };
    return { known: strings(parsed.known), unseen: strings(parsed.unseen) };
  } catch {
    return null;
  }
}

export function writeUnlockState(owner: string, state: UnlockState, store: Store | null = storage()): void {
  try {
    store?.setItem(keyFor(owner), JSON.stringify({ known: state.known.slice(-MAX_KEYS), unseen: state.unseen.slice(-MAX_KEYS) }));
  } catch {
    // Storage full or blocked: the dots last until the page closes.
  }
}

/** Rare Napkin unlock inputs from the Story save, without loading the Story code. */
export function readStoryUnlockInputs(store: Store | null = storage()): UnlockSources['story'] {
  try {
    const parsed = JSON.parse(store?.getItem('pigeon-chess:story:v1') ?? '{}') as { runsPlayed?: unknown; cleared?: unknown };
    return {
      runsPlayed: typeof parsed.runsPlayed === 'number' ? parsed.runsPlayed : 0,
      cleared: Array.isArray(parsed.cleared) ? parsed.cleared.filter((n): n is number => typeof n === 'number') : [],
    };
  } catch {
    return { runsPlayed: 0, cleared: [] };
  }
}
