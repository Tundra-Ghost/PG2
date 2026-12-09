import type { Color, GameState } from '@pigeon-chess/game-core';
import { MODIFIER_IDS } from '../gameCoreLite';

/**
 * Card Styles on the board (docs/design/modifier-upgrades.md 2.1). A Style is
 * looks only: the same shape, glyph and timing as the base look, in a new
 * colour or with a small extra flourish. Nothing here reaches the rules.
 *
 * Whose Style shows:
 * - Shared cards (Lava, Minesweeper): the drafter's, for both players.
 * - Owner cards (YEET, Hatoful Gambit): the owner's, for both players.
 * - Hidden effects (Invisibility Cloak): only the viewer's own, on their own
 *   cloaked pieces. The opponent never sees a cloak, so never sees its Style.
 */
export type LavaLook = 'magma' | 'cold';
export type MinesLook = 'classic' | 'flowers';
export type YeetLook = 'windup' | 'barge';
export type CloakLook = 'shimmer' | 'smoke';
export type PigeonLook = 'rock' | 'wood';

/** Mastery 5 gold variants (modifier-upgrades.md section 1): which Styles get the gold accent. */
export interface GoldLooks {
  lava?: true;
  mines?: true;
  /** By the side that owns YEET. */
  yeet?: Partial<Record<Color, true>>;
  cloak?: true;
  /** By the side that owns Hatoful Gambit. */
  pigeons?: Partial<Record<Color, true>>;
}

export interface CardLooks {
  /** Mastery 5: the gold accent on top of a Style. Only ever set where that Style is set. */
  gold?: GoldLooks;
  lava?: LavaLook;
  mines?: MinesLook;
  /** By the side that owns YEET. */
  yeet?: Partial<Record<Color, YeetLook>>;
  /** The viewer's own cloak look. */
  cloak?: CloakLook;
  /** By the side that owns Hatoful Gambit. */
  pigeons?: Partial<Record<Color, PigeonLook>>;
}

/** Each side's Style per card, as the match panel gets them. */
export type CardStyles = Partial<Record<Color, Record<string, string>>>;

/** Each side's Mastery level per card, as the match panel gets them. */
export type CardMastery = Partial<Record<Color, Record<string, number>>>;

/** The Mastery level where a card's Style turns gold (with the gold frame and title). */
export const GOLD_MASTERY = 5;

const LOOK_OF: Record<string, string> = {
  'style:lava_magma': 'magma',
  'style:lava_cold': 'cold',
  'style:mines_classic': 'classic',
  'style:mines_flowers': 'flowers',
  'style:yeet_windup': 'windup',
  'style:yeet_barge': 'barge',
  'style:cloak_shimmer': 'shimmer',
  'style:cloak_smoke': 'smoke',
  'style:hatoful_rock': 'rock',
  'style:hatoful_wood': 'wood',
};

const COLORS: readonly Color[] = ['white', 'black'];

function lookFor<T extends string>(styles: CardStyles, color: Color, cardId: string): T | undefined {
  const id = styles[color]?.[cardId];
  return id ? (LOOK_OF[id] as T | undefined) : undefined;
}

function isGold(mastery: CardMastery | undefined, color: Color, cardId: string): boolean {
  return (mastery?.[color]?.[cardId] ?? 0) >= GOLD_MASTERY;
}

/** The drafter of a card in play: its source side, or the first side with a Style for it when the card has no single owner. */
function drafterLook<T extends string>(state: GameState, styles: CardStyles, cardId: string): { look: T; color: Color } | undefined {
  const mod = state.activeModifiers.find(m => m.id === cardId);
  if (!mod) return undefined;
  for (const color of mod.sourceColor ? [mod.sourceColor] : COLORS) {
    const look = lookFor<T>(styles, color, cardId);
    if (look) return { look, color };
  }
  return undefined;
}

function ownerLooks<T extends string>(state: GameState, styles: CardStyles, cardId: string): Partial<Record<Color, T>> | undefined {
  const out: Partial<Record<Color, T>> = {};
  for (const mod of state.activeModifiers) {
    if (mod.id !== cardId) continue;
    for (const color of mod.sourceColor ? [mod.sourceColor] : COLORS) {
      const look = lookFor<T>(styles, color, cardId);
      if (look) out[color] = look;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

/** The sides among `looks` whose card is at Mastery 5. */
function goldSides(looks: Partial<Record<Color, string>>, mastery: CardMastery | undefined, cardId: string): Partial<Record<Color, true>> | undefined {
  const out: Partial<Record<Color, true>> = {};
  for (const color of COLORS) if (looks[color] && isGold(mastery, color, cardId)) out[color] = true;
  return Object.keys(out).length ? out : undefined;
}

/**
 * The Styles to draw on this board. `viewer` is the side looking at it; with
 * no viewer (a shared screen) no cloak Style is drawn, as no cloak is shown.
 */
export function cardLooks(state: GameState, styles: CardStyles | undefined, viewer: Color | null, mastery?: CardMastery): CardLooks {
  if (!styles) return {};
  const looks: CardLooks = {};
  const gold: GoldLooks = {};
  const lava = drafterLook<LavaLook>(state, styles, MODIFIER_IDS.floorIsLava);
  if (lava) {
    looks.lava = lava.look;
    if (isGold(mastery, lava.color, MODIFIER_IDS.floorIsLava)) gold.lava = true;
  }
  const mines = drafterLook<MinesLook>(state, styles, MODIFIER_IDS.minesweeper);
  if (mines) {
    looks.mines = mines.look;
    if (isGold(mastery, mines.color, MODIFIER_IDS.minesweeper)) gold.mines = true;
  }
  const yeet = ownerLooks<YeetLook>(state, styles, MODIFIER_IDS.yeet);
  if (yeet) {
    looks.yeet = yeet;
    const sides = goldSides(yeet, mastery, MODIFIER_IDS.yeet);
    if (sides) gold.yeet = sides;
  }
  const pigeons = ownerLooks<PigeonLook>(state, styles, MODIFIER_IDS.hatofulGambit);
  if (pigeons) {
    looks.pigeons = pigeons;
    const sides = goldSides(pigeons, mastery, MODIFIER_IDS.hatofulGambit);
    if (sides) gold.pigeons = sides;
  }
  if (viewer && state.activeModifiers.some(m => m.id === MODIFIER_IDS.invisibilityCloak && (m.sourceColor == null || m.sourceColor === viewer))) {
    const cloak = lookFor<CloakLook>(styles, viewer, MODIFIER_IDS.invisibilityCloak);
    if (cloak) {
      looks.cloak = cloak;
      if (isGold(mastery, viewer, MODIFIER_IDS.invisibilityCloak)) gold.cloak = true;
    }
  }
  if (Object.keys(gold).length) looks.gold = gold;
  return looks;
}

/** A stable key, so the board redraws only when a look changes. */
export function looksKey(looks: CardLooks): string {
  return JSON.stringify(looks);
}

/** '#rrggbb' to the number Phaser wants. */
export function hex(color: string): number {
  return parseInt(color.slice(1), 16);
}

/**
 * The colours of each look. The board scene and the Scrapbook previews both
 * read these, so a preview always matches the board. No cyan or teal: those
 * mean fog.
 */
export const LAVA_LOOKS: Record<LavaLook, {
  bed: string; bedAlpha: number; hot: string; mid: string; rim: string; glyph: string;
  nextFill: string; nextLine: string; nextEdge?: string; frost?: string; burst: [string, string, string];
}> = {
  magma: {
    bed: '#2a0e04', bedAlpha: 0.55, hot: '#ffdd78', mid: '#ff6b18', rim: '#ff8429', glyph: 'rgba(255,216,130,0.95)',
    nextFill: '#ff7a1a', nextLine: '#e8660c', burst: ['#961e0a', '#f06018', '#ffd678'],
  },
  // Royal blue, not cyan (fog), with a white-hot core and a frost edge.
  cold: {
    bed: '#0a1446', bedAlpha: 0.75, hot: '#dfe6ff', mid: '#3550f0', rim: '#c3cfff', glyph: 'rgba(226,234,255,0.95)',
    nextFill: '#4a63f0', nextLine: '#a9bbff', nextEdge: '#101c5c', frost: '#f2f6ff', burst: ['#16217a', '#4a63f0', '#eef3ff'],
  },
};

export const MINES_LOOKS: Record<MinesLook, { disc: string; petal: string; blast: [string, string, string]; bit: string; petals: boolean }> = {
  classic: { disc: '#0c1f3a', petal: '#cbd5e1', blast: ['#b8400e', '#f06018', '#ffe6a0'], bit: '#3a2818', petals: false },
  flowers: { disc: '#3a1230', petal: '#f9a8d4', blast: ['#9d174d', '#ec4899', '#fde2f0'], bit: '#f9a8d4', petals: true },
};

/** Minesweeper clue colours by count, light enough to read on the dark disc (flat and 3D boards). */
export const MINE_COLORS: Record<number, string> = { 0: '#c8d2e6', 1: '#8ec5ff', 2: '#8fe08f', 3: '#ff9a8a', 4: '#d7a8ff' };

export const YEET_LOOKS: Record<YeetLook, { trail: string; edge: string }> = {
  windup: { trail: '#93c5fd', edge: '#1e3a8a' },
  barge: { trail: '#fcd34d', edge: '#78350f' },
};

export const CLOAK_LOOKS: Record<CloakLook, { mark: string; edge: string }> = {
  shimmer: { mark: '#c4b5fd', edge: '#2e1065' },
  smoke: { mark: '#d1d5db', edge: '#374151' },
};

/**
 * Hatoful Gambit with no Style: the hop ring is yellow over a dark edge. Yellow
 * reads in protan, deutan and tritan vision and stays off cyan and teal (fog).
 */
export const PIGEON_HOP_LOOK = { ring: '#facc15', edge: '#1e293b' } as const;

export const PIGEON_LOOKS: Record<PigeonLook, { ring: string; edge: string }> = {
  rock: { ring: '#cbd5e1', edge: '#1e293b' },
  wood: { ring: '#f9a8d4', edge: '#500724' },
};

/**
 * Mastery 5 gold: an accent added on top of a Style (a rim, a star, a perch, a tag),
 * never a change to the Style's own colours, glyph or shape. Gold alone is only about
 * 1.4:1 on light squares, so it always sits on the dark edge: edge on squares is 5:1
 * or more, gold on the edge 8.6:1. Not plain yellow rings: that is the no-Style hop ring.
 */
export const GOLD_LOOK = { gold: '#f2c230', edge: '#3b2604' } as const;
