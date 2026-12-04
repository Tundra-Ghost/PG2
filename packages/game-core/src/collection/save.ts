import { ACHIEVEMENTS } from '../achievements/data';
import { ALL_MODIFIERS } from '../modifiers/data';
import { DEFAULT_SKINS, MIX_PIECE_TYPES, type PieceMix, type SkinChoice } from '../cosmetics/skins';
import { DEFAULT_ITEM_IDS, getItem, isItemId } from './catalog';
import { normalizeSockets, type Sockets } from './trinkets';
import { normalizePicks, prunePicks, type Picks } from './quirks';
import { emptyAvatar, mergeAvatar, normalizeAvatar, type AvatarConfig } from './avatar';
import { emptyMastery, mergeMastery, normalizeMastery, type MasterySave } from './mastery';
import { emptyCoach, mergeCoach, normalizeCoach, type CoachSave } from '../coach/save';

/**
 * One player's progression save (docs/progression.md sections 2 and 7): items found,
 * and later Mastery, Trinkets and the avatar. Plain JSON with a `version`, so the
 * Godot client can read it unchanged. The server keeps the copy that counts for an
 * account, like achievements.
 *
 * Items from achievements are not stored: they follow from the unlocks, which are
 * already synced (see `ownedItemIds`). `found` holds everything else (Story, events,
 * play rewards, Mastery).
 */
export const PROGRESSION_VERSION = 1;

export interface ProgressionSave {
  version: number;
  /** Item id -> ISO time it was found. Achievement rewards are not listed here. */
  found: Record<string, string>;
  /** Mastery XP per card (mastery.ts). */
  mastery: MasterySave;
  /** Trinkets socketed per card (trinkets.ts). A loadout choice: checked against Mastery and ownership when a match starts. */
  sockets: Sockets;
  /** Style and Quirk picked per card (quirks.ts). Free to change between matches; only picks the card's Mastery has unlocked are kept. */
  picks: Picks;
  /** The pigeon avatar (avatar.ts). */
  avatar: AvatarConfig;
  /** The tutorial coach: placement, lessons done or skipped, nudges shown (coach/save.ts). */
  coach: CoachSave;
}

export function emptyProgression(): ProgressionSave {
  return { version: PROGRESSION_VERSION, found: {}, mastery: emptyMastery(), sockets: {}, picks: {}, avatar: emptyAvatar(), coach: emptyCoach() };
}

const CARD_IDS = new Set(ALL_MODIFIERS.map(card => card.id));
const isCard = (id: string) => CARD_IDS.has(id);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** An item a save may list as found: known, not a starter item and not an achievement reward. */
function storable(id: string): boolean {
  const item = getItem(id);
  return item !== undefined && item.source.type !== 'default' && item.source.type !== 'achievement';
}

/** Sources a browser may report itself. Everything else is granted by the server. */
const CLIENT_SOURCES: readonly string[] = ['story'];

/**
 * Clear items only the server gives: titles, Gerald skins and frames. They come from a
 * run the server checked, or its sign-in top-up for a Tower it saw cleared, never from a
 * browser's word (apps/server/src/storyRuns.ts).
 */
export function serverOnlyClearItem(id: string): boolean {
  return id.startsWith('title:') || id.startsWith('companion:') || id.startsWith('frame:');
}

/**
 * Story items a browser may still send: a Tower's clear pieces, boards and keepsakes,
 * so clears from before server-checked runs (or played as a guest) carry into an
 * account. Drops, Viktor's Monocle, Goth Gerald and the clear titles, Gerald skins and
 * frames come only from the server.
 */
function clientMayReport(id: string): boolean {
  if (serverOnlyClearItem(id)) return false;
  const source = getItem(id)!.source;
  return CLIENT_SOURCES.includes(source.type) && /^tower\d_clear$/.test(source.ref ?? '');
}

/** A real ISO date no later than `now`, or `now`. */
function cleanDate(at: unknown, now: string): string {
  if (typeof at !== 'string' || at.length > 40) return now;
  const time = Date.parse(at);
  if (!Number.isFinite(time) || time > Date.parse(now)) return now;
  return new Date(time).toISOString();
}

/**
 * Reads a saved or sent save, dropping anything malformed or unknown. With
 * `trusted: false` (a browser's copy on the server) only items a browser may
 * report itself are kept.
 */
export function normalizeProgression(
  raw: unknown,
  { trusted = true }: { trusted?: boolean } = {},
  now = new Date().toISOString(),
): ProgressionSave {
  const source = isRecord(raw) ? raw : {};
  const save = emptyProgression();
  if (isRecord(source.found)) {
    for (const [id, at] of Object.entries(source.found)) {
      if (!storable(id)) continue;
      if (!trusted && !clientMayReport(id)) continue;
      save.found[id] = cleanDate(at, now);
    }
  }
  // Mastery XP is counted where the game is judged. A browser's copy only ever
  // shows it: the server counts an account's games itself and never takes XP sent in.
  if (trusted) save.mastery = normalizeMastery(source.mastery, isCard);
  save.sockets = normalizeSockets(source.sockets);
  save.picks = normalizePicks(source.picks);
  // A trusted copy knows its Mastery, so picks it has not unlocked go now. A browser's
  // copy is checked against the server's Mastery when it is merged (mergeProgression).
  if (trusted) save.picks = prunePicks(save.picks, save.mastery);
  save.avatar = normalizeAvatar(source.avatar, { trusted }, now);
  // Lessons give nothing by themselves (rewards come from the graduation match the server sees), so any copy may carry them.
  save.coach = normalizeCoach(source.coach);
  return save;
}

export interface GrantResult {
  save: ProgressionSave;
  /** Ids that were new, in the order given. */
  added: string[];
}

/** Adds found items. An item already found keeps its first date; unknown ids are ignored. */
export function grantItems(save: ProgressionSave, ids: readonly string[], now = new Date().toISOString()): GrantResult {
  const found = { ...save.found };
  const added: string[] = [];
  for (const id of ids) {
    if (!storable(id) || found[id]) continue;
    found[id] = now;
    added.push(id);
  }
  return { save: added.length ? { ...save, found } : save, added };
}

/** Joins two saves, e.g. a guest's into the account. Each item keeps its earliest date. */
export function mergeProgression(base: ProgressionSave, incoming: ProgressionSave): ProgressionSave {
  const found = { ...base.found };
  for (const [id, at] of Object.entries(incoming.found)) {
    if (!found[id] || at < found[id]) found[id] = at;
  }
  return {
    ...base,
    version: PROGRESSION_VERSION,
    found,
    mastery: mergeMastery(base.mastery, incoming.mastery),
    // Sockets are a loadout: the incoming side is the newer edit.
    sockets: { ...base.sockets, ...incoming.sockets },
    // Picks are a loadout too. Only picks the joined Mastery has unlocked are kept.
    picks: prunePicks({ ...base.picks, ...incoming.picks }, mergeMastery(base.mastery, incoming.mastery)),
    avatar: mergeAvatar(base.avatar, incoming.avatar),
    coach: mergeCoach(base.coach, incoming.coach),
  };
}

const rewardOf = new Map<string, readonly string[]>(
  ACHIEVEMENTS.filter(def => def.reward).map(def => [def.id, typeof def.reward === 'string' ? [def.reward] : def.reward!]),
);

/** The first item an achievement gives, if any. */
export function achievementReward(achievementId: string): string | undefined {
  return rewardOf.get(achievementId)?.[0];
}

/** Every item an achievement gives. */
export function achievementRewards(achievementId: string): readonly string[] {
  return rewardOf.get(achievementId) ?? [];
}

/** Item ids the given achievement unlocks give. */
export function rewardsFor(unlocked: Record<string, string>): string[] {
  return Object.keys(unlocked)
    .flatMap(id => rewardOf.get(id) ?? [])
    .filter(id => isItemId(id));
}

/**
 * Everything a player owns, with the date each was found: starter items, achievement
 * rewards (dated by the unlock) and found items.
 */
export function ownedItems(save: ProgressionSave, unlocked: Record<string, string>): Record<string, string> {
  const owned: Record<string, string> = {};
  for (const id of DEFAULT_ITEM_IDS) owned[id] = '';
  for (const [achievementId, at] of Object.entries(unlocked)) {
    for (const reward of rewardOf.get(achievementId) ?? []) {
      if (isItemId(reward) && !(reward in owned)) owned[reward] = at;
    }
  }
  for (const [id, at] of Object.entries(save.found)) if (!(id in owned)) owned[id] = at;
  return owned;
}

export function ownsItem(id: string, save: ProgressionSave, unlocked: Record<string, string>): boolean {
  return id in ownedItems(save, unlocked);
}

/**
 * A skin choice limited to what the player owns (docs/progression.md 3.2). A set is
 * owned whole (`pieces:<set>`); one type of it can also be owned alone
 * (`piece:<set>:<type>`). Anything not owned falls back to the classic look.
 */
export function ownedSkins(choice: SkinChoice, owned: Record<string, string>): SkinChoice {
  const has = (id: string) => id in owned;
  const pieces = has(`pieces:${choice.pieces}`) ? choice.pieces : DEFAULT_SKINS.pieces;
  const mix: PieceMix = {};
  for (const type of MIX_PIECE_TYPES) {
    const set = choice.mix?.[type];
    if (set && set !== pieces && (has(`pieces:${set}`) || has(`piece:${set}:${type}`))) mix[type] = set;
  }
  return {
    pieces,
    board: has(`board:${choice.board}`) ? choice.board : DEFAULT_SKINS.board,
    move: has(`move:${choice.move}`) ? choice.move : DEFAULT_SKINS.move,
    ...(Object.keys(mix).length ? { mix } : {}),
    ...(choice.companion && has(`companion:gerald_${choice.companion}`) ? { companion: choice.companion } : {}),
  };
}
