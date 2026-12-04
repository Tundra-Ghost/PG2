import catalogJson from '../../data/collection.json';
import { ACHIEVEMENTS, UNANNOUNCED_ACHIEVEMENTS, isAchievementLive } from '../achievements/data';
import { BOARD_THEME_IDS, COMPANION_IDS, MOVE_EFFECT_IDS, PIECE_SET_IDS, SINGLE_PIECE_SETS } from '../cosmetics/skins';

/**
 * The Collection catalog (docs/progression.md section 2). Every collectable item
 * lives in `packages/game-core/data/collection.json`, so the Godot client can read
 * the same file. This module only types and checks it.
 *
 * Ids are `<kind>:<name>`, or `piece:<set>:<type>` for one piece from a set.
 * Never change an id: saves are keyed by it.
 */

export const ITEM_KINDS = ['pieces', 'piece', 'board', 'move', 'avatar', 'trinket', 'title', 'frame', 'keepsake', 'companion'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const RARITIES = ['common', 'rare', 'epic', 'mythic'] as const;
export type Rarity = (typeof RARITIES)[number];

export const SOURCE_TYPES = ['default', 'achievement', 'story', 'mastery', 'play', 'event', 'collection'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

/** The four tabs of the Collection screen. */
export const COLLECTION_TABS = ['pieces', 'boards', 'pigeons', 'items'] as const;
export type CollectionTab = (typeof COLLECTION_TABS)[number];

export const PIECE_TYPES_ORDER = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'] as const;
export type SetPieceType = (typeof PIECE_TYPES_ORDER)[number];
/** The six types a whole set is made of. */
export const MIX_TYPES_FOR_SETS = PIECE_TYPES_ORDER;

/** Avatar slots the editor offers first (docs/pigeon-avatars-plan.md). */
export const AVATAR_SLOTS = ['body', 'head', 'held'] as const;
/** Every avatar slot a part may name, including ones the editor adds later. */
export const ALL_AVATAR_SLOTS = ['body', 'head', 'held', 'neck', 'eyes', 'frame'] as const;
export type AvatarSlot = (typeof AVATAR_SLOTS)[number];

/** Trinket slot colours (docs/progression.md 1.3). White fits any slot. */
export const TRINKET_COLOURS = ['blue', 'green', 'grey', 'gold', 'white'] as const;
export type TrinketColour = (typeof TRINKET_COLOURS)[number];

/** What a Trinket changes. Each type is read by the rule it changes. */
export type TrinketEffect =
  | { type: 'cooldown'; delta: number }
  | { type: 'cloakRounds'; delta: number }
  | { type: 'uses'; delta: number };

export interface ItemSource {
  type: SourceType;
  /** What it points at: an achievement id, a story event, a card id. */
  ref?: string;
  /** "How to get it", shown on locked cards. */
  hint: string;
}

export interface CollectionItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** One line in Viktor's voice. */
  flavour: string;
  rarity: Rarity;
  source: ItemSource;
  /** Shows as "???" until found. */
  secret?: boolean;
  /** Piece sets and single pieces: the set id. */
  set?: string;
  /** Single pieces: which type. */
  pieceType?: SetPieceType;
  /** Avatar parts: which slot. */
  slot?: (typeof ALL_AVATAR_SLOTS)[number];
  /** Trinkets: slot colour, the card it fits, its rule text and effect (trinkets.ts). */
  colour?: TrinketColour;
  card?: string;
  text?: string;
  effect?: TrinketEffect;
  /** The art is not drawn yet: it shows in the Collection but cannot be equipped. */
  planned?: boolean;
}

interface CatalogFile {
  version: number;
  items: CollectionItem[];
}

const file = catalogJson as CatalogFile;

export const CATALOG_VERSION = file.version;
export const COLLECTION: readonly CollectionItem[] = file.items;

const byId = new Map(COLLECTION.map(item => [item.id, item]));

export function getItem(id: string): CollectionItem | undefined {
  return byId.get(id);
}

export function isItemId(id: unknown): id is string {
  return typeof id === 'string' && byId.has(id);
}

const TAB_OF: Record<ItemKind, CollectionTab> = {
  pieces: 'pieces',
  piece: 'pieces',
  board: 'boards',
  move: 'boards',
  avatar: 'pigeons',
  trinket: 'items',
  title: 'items',
  frame: 'items',
  keepsake: 'items',
  companion: 'pigeons',
};

export function tabOf(item: CollectionItem): CollectionTab {
  return TAB_OF[item.kind];
}

/** Items everyone owns from the start. */
export const DEFAULT_ITEM_IDS: readonly string[] = COLLECTION.filter(item => item.source.type === 'default').map(item => item.id);

/** The catalog id of a skin pack, e.g. `pieces:classic`. */
export const skinItemId = (kind: 'pieces' | 'board' | 'move', id: string) => `${kind}:${id}`;

/** Every skin id in cosmetics/skins.ts, as catalog ids. A test checks each is in the catalog. */
export const SKIN_ITEM_IDS: readonly string[] = [
  ...PIECE_SET_IDS.filter(id => !SINGLE_PIECE_SETS[id]).map(id => skinItemId('pieces', id)),
  ...PIECE_SET_IDS.flatMap(id => (SINGLE_PIECE_SETS[id] ? [`piece:${id}:${SINGLE_PIECE_SETS[id]}`] : [])),
  ...BOARD_THEME_IDS.map(id => skinItemId('board', id)),
  ...MOVE_EFFECT_IDS.map(id => skinItemId('move', id)),
];

/** Problems with the catalog. Empty when it is sound. Run by the tests. */
export function validateCatalog(items: readonly CollectionItem[] = COLLECTION): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) problems.push(`${item.id}: duplicate id`);
    seen.add(item.id);
    if (!(ITEM_KINDS as readonly string[]).includes(item.kind)) problems.push(`${item.id}: unknown kind ${item.kind}`);
    if (!(RARITIES as readonly string[]).includes(item.rarity)) problems.push(`${item.id}: unknown rarity ${item.rarity}`);
    if (!item.source || !(SOURCE_TYPES as readonly string[]).includes(item.source.type)) problems.push(`${item.id}: no source`);
    else if (!item.source.hint) problems.push(`${item.id}: source has no hint`);
    if (!item.name || !item.flavour) problems.push(`${item.id}: needs a name and flavour`);
    const prefix = item.id.split(':')[0];
    if (prefix !== item.kind) problems.push(`${item.id}: id should start with ${item.kind}:`);
    if (item.kind === 'pieces' && !item.set) problems.push(`${item.id}: piece set needs a set`);
    if (item.kind === 'piece' && (!item.set || !item.pieceType)) problems.push(`${item.id}: piece needs set and pieceType`);
    // ownedSkins reads `companion:gerald_<id>`, so any other shape would never count as owned.
    if (item.kind === 'companion' && !COMPANION_IDS.some(id => id !== 'gerald' && item.id === `companion:gerald_${id}`)) problems.push(`${item.id}: companion id must be companion:gerald_<COMPANION_IDS>`);
    if (item.kind === 'trinket' && (!item.colour || !item.text || !item.effect || !(TRINKET_COLOURS as readonly string[]).includes(item.colour)))
      problems.push(`${item.id}: trinket needs colour, text and effect`);
    if (item.kind === 'avatar' && !item.slot) problems.push(`${item.id}: avatar part needs a slot`);
  }
  return problems;
}

/** Items a first clear of a Story Tower gives. */
export function storyClearRewards(tower: number): string[] {
  return COLLECTION.filter(item => item.source.type === 'story' && item.source.ref === `tower${tower}_clear`).map(item => item.id);
}

/**
 * Uber-rare goals (docs/progression.md section 4). The Pigeon parts page of the
 * Scrapbook: every avatar part except the Coach's whistles and the Halo, which is
 * the page's own reward. The web's Scrapbook page uses the same rule.
 */
export const isCoachItem = (item: CollectionItem) => item.source.type === 'play' && (item.source.ref ?? '').startsWith('coach_');

/**
 * Whether a player can get an item today. Event items, and rewards of achievements
 * that are still coming soon (Seasonal Migrant), are not, so a "collect every" goal
 * leaves them out until their feature ships.
 */
export function obtainableNow(item: CollectionItem): boolean {
  if (item.source.type === 'event') return false;
  if (item.source.type !== 'achievement') return true;
  // Rewards of unannounced features never raise a collection goal (Hall of Frames) before launch.
  if (UNANNOUNCED_ACHIEVEMENTS.includes(item.source.ref ?? '')) return false;
  const def = ACHIEVEMENTS.find(entry => entry.id === item.source.ref);
  return Boolean(def && isAchievementLive(def));
}

export const PIGEON_PAGE_REWARD = 'avatar:halo';
export const PIGEON_PAGE_ITEMS: readonly string[] = COLLECTION.filter(
  item => item.kind === 'avatar' && !isCoachItem(item) && item.id !== PIGEON_PAGE_REWARD && obtainableNow(item),
).map(item => item.id);
/** Every avatar frame a player can get today (Hall of Frames). */
export const FRAME_ITEMS: readonly string[] = COLLECTION.filter(item => item.kind === 'frame' && obtainableNow(item)).map(item => item.id);
/** Mythic items Mythic Hoard counts toward its goal. */
export const MYTHIC_HOARD_GOAL = 10;
