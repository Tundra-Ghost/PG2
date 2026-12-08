import type { Color } from '@pigeon-chess/game-core';
import {
  BOARD_THEME_IDS,
  DEFAULT_SKINS,
  MOVE_EFFECT_IDS,
  PIECE_SET_IDS,
  normalizeSkins,
  type BoardThemeId,
  type MoveEffectId,
  type PieceMix,
  type PieceSetId,
  type CompanionId,
  type SkinChoice,
} from '../gameCoreLite';
import geraldPlain from '../assets/characters/gerald/south.png';
import geraldCorporate from '../assets/characters/gerald-corporate/south.png';
import geraldGoth from '../assets/characters/gerald-goth/south.png';
import { ASCII_ART } from './asciiArt';
import { CLOCKWORK_ART } from './clockworkArt';
import { CRAYON_ART } from './crayonArt';
import { FUNGAL_ART } from './fungalArt';
import { INK_ART } from './inkArt';
import { PARCHMENT_ART } from './parchmentArt';
import { GERALDS_CROWN_KING, PIGEON_ART } from './pigeonArt';

/**
 * The skin pack registry (#245). A pack changes looks only, never rules, and
 * every pack is free: there is nothing to unlock. To add a pack, add its id to
 * `packages/game-core/src/cosmetics/skins.ts` (so the server accepts it) and
 * its entry here. `packs.test.ts` checks the two lists match and that every
 * piece set stays readable on every board theme.
 */

/** Colours baked into a piece SVG. The art uses currentColor for `stroke` and CSS variables for the rest. */
export interface PiecePalette {
  stroke: string;
  fill: string;
  hatch: string;
  /** 1 shows the cross-hatching, 0 hides it. */
  xhatch: '0' | '1';
  /** Hats, crowns and helmets. Falls back to `fill`. */
  accent?: string;
  /** ASCII Set: the lit glyphs on the body cells, and the shaded ones. */
  glyph?: string;
  glyphDim?: string;
  /** Phosphor: colour bands that roll through the glyphs, each [shaded, lit]. */
  phosphor?: [string, string][];
  /**
   * The outline's width on the board (the art's own is 2 of 48). A light side drawn small on a
   * light square needs a slightly bolder outline to keep its shape. Icons in the page keep the art's.
   */
  boardStrokeWidth?: string;
}

export interface PieceSetPack {
  id: PieceSetId;
  name: string;
  blurb: string;
  palette: Record<Color, PiecePalette>;
  /** Outline width in the 48x48 art. The classic art uses 2. */
  strokeWidth?: number;
  /** Art for some piece types. Types it leaves out use the classic art in this set's colours. */
  art?: Record<string, string>;
  /**
   * False for a set whose pieces break the classic silhouettes (a joke set): it can
   * only be used whole, never mixed per type (docs/progression.md 3.1). Default true.
   */
  mixable?: boolean;
  /**
   * Animated pixel sprites for the six chess pieces (skins/pigeonSprites.ts): the board
   * plays their sheets and menus show the still pose. Other types use `art` or the classic art.
   */
  sprites?: boolean;
}

export interface BoardThemePack {
  id: BoardThemeId;
  name: string;
  blurb: string;
  light: string;
  dark: string;
  /** The frame around the board. Always dark: the legend and labels sit on it. */
  frame: string;
  border: string;
  /** Rank and file labels on the frame. */
  label: string;
  /** A Mythic board's decoration, drawn outside the frame (BoardDecor). */
  decor?: 'gerald' | 'moon';
  /** Mythic: an animated touch that stops with Reduce Motion (docs/progression.md section 4). */
  mythic?: boolean;
  /** Terminal: faint characters and grid lines drawn over the squares. Still, never animated. */
  glyphs?: boolean;
  /** Legal move dots and rings, when the page's own colour would not show on these squares. */
  legal?: string;
}

export interface MoveEffectPack {
  id: MoveEffectId;
  name: string;
  blurb: string;
}

const CLASSIC_PALETTE: Record<Color, PiecePalette> = {
  // White: a bolder outline on the board, so the cream pieces keep 3:1 when drawn small (3D, phones).
  white: { stroke: '#18120a', fill: '#f2ead8', hatch: 'rgba(24,18,10,0.85)', xhatch: '0', boardStrokeWidth: '2.6' },
  black: { stroke: '#c8a870', fill: '#4a3420', hatch: 'rgba(18,12,5,0.7)', xhatch: '1' },
};

export const PIECE_SETS: Record<PieceSetId, PieceSetPack> = {
  classic: {
    id: 'classic',
    name: 'Engraved',
    blurb: 'The original pieces, drawn like an old chess book.',
    palette: CLASSIC_PALETTE,
  },
  tournament: {
    id: 'tournament',
    name: 'Tournament',
    blurb: 'Plain white and black pieces with bold outlines. Easy to read on a small screen.',
    strokeWidth: 2.6,
    palette: {
      white: { stroke: '#0d1b2a', fill: '#ffffff', hatch: 'rgba(0,0,0,0)', xhatch: '0' },
      black: { stroke: '#f4f7fb', fill: '#10161f', hatch: 'rgba(0,0,0,0)', xhatch: '0' },
    },
  },
  pigeon: {
    id: 'pigeon',
    name: 'Full Pigeon Set',
    blurb: 'The whole flock. Each pigeon wears its piece: a crown, a mitre, a tower, a horse helmet.',
    art: PIGEON_ART,
    palette: {
      white: { stroke: '#1d1a16', fill: '#efe8da', hatch: 'rgba(29,26,22,0.55)', xhatch: '0', accent: '#e2b23c' },
      black: { stroke: '#ece4d4', fill: '#34323c', hatch: 'rgba(236,228,212,0.45)', xhatch: '1', accent: '#8e2f45' },
    },
  },
  crayon: {
    id: 'crayon',
    name: 'Crayon Set',
    blurb: 'Wren drew every piece in crayon. The shapes are the classic ones, a little wobbly.',
    art: CRAYON_ART,
    palette: {
      white: { stroke: '#1b2a44', fill: '#fff8e6', hatch: 'rgba(27,42,68,0.5)', xhatch: '0' },
      black: { stroke: '#f6ecd2', fill: '#2a2f45', hatch: 'rgba(246,236,210,0.45)', xhatch: '0' },
    },
  },
  clockwork: {
    id: 'clockwork',
    name: 'Clockwork Set',
    blurb: 'Wind-up pieces from the Clocktower, with brass gears and clock faces. The King ticks when nervous.',
    art: CLOCKWORK_ART,
    palette: {
      white: { stroke: '#1d1a16', fill: '#f3ead6', hatch: 'rgba(29,26,22,0.5)', xhatch: '0', accent: '#c08e2c' },
      black: { stroke: '#efe4cc', fill: '#2b2520', hatch: 'rgba(239,228,204,0.45)', xhatch: '0', accent: '#7a5418' },
    },
  },
  fungal: {
    id: 'fungal',
    name: 'Fungal Set',
    blurb: 'Grown, not carved, in the Old Palm House. Mushroom caps, shelf fungus and roots. Viktor washes his hands after.',
    art: FUNGAL_ART,
    palette: {
      white: { stroke: '#1e1a14', fill: '#f2e8d4', hatch: 'rgba(30,26,20,0.5)', xhatch: '0', accent: '#c8603e' },
      black: { stroke: '#efe4cc', fill: '#30261f', hatch: 'rgba(239,228,204,0.45)', xhatch: '0', accent: '#7a2c20' },
    },
  },
  house_parchment: {
    id: 'house_parchment',
    name: 'House Parchment',
    blurb: 'The White Court, inked on old score sheets: King Coo-ward in his cape, Queen Featherine, Bishop Pecksniff and the rest.',
    art: PARCHMENT_ART,
    palette: {
      white: { stroke: '#2a1c10', fill: '#f2e4c4', hatch: 'rgba(42,28,16,0.55)', xhatch: '0', accent: '#b08a3e' },
      black: { stroke: '#f0e2c2', fill: '#2e2418', hatch: 'rgba(240,226,194,0.45)', xhatch: '1', accent: '#6e2a24' },
    },
  },
  ink_murmuration: {
    id: 'ink_murmuration',
    name: 'The Ink Murmuration',
    blurb: 'The Black Flock in brush ink, each on a pool of ink with the murmuration lifting off it: Emperor Coo-lius, Queen Coo-leopatra, Friar Tuck-in and the rest.',
    art: INK_ART,
    palette: {
      white: { stroke: '#16131e', fill: '#efeae0', hatch: 'rgba(22,19,30,0.5)', xhatch: '0', accent: '#a888d8' },
      black: { stroke: '#ece8f4', fill: '#1a1724', hatch: 'rgba(236,232,244,0.45)', xhatch: '1', accent: '#6a3c8e' },
    },
  },
  pigeon_pixel: {
    id: 'pigeon_pixel',
    name: 'Pigeon Set',
    blurb: 'Pixel pigeons who breathe, hop and peck. White faces you, Black faces away. The king panics in check.',
    sprites: true,
    palette: {
      white: { stroke: '#1d1a16', fill: '#efe8da', hatch: 'rgba(29,26,22,0.55)', xhatch: '0', accent: '#e2b23c' },
      black: { stroke: '#ece4d4', fill: '#34323c', hatch: 'rgba(236,228,212,0.45)', xhatch: '1', accent: '#8e2f45' },
    },
  },
  geralds_crown: {
    id: 'geralds_crown',
    name: "Gerald's Crown",
    blurb: "One piece: the Flock's King. Gerald, crown slightly askew. It goes in your set as the King.",
    // Only the King is ever owned (piece:geralds_crown:king); other types would fall back to the classic art.
    art: { king: GERALDS_CROWN_KING },
    palette: {
      white: { stroke: '#1d1a16', fill: '#efe8da', hatch: 'rgba(29,26,22,0.55)', xhatch: '0', accent: '#e2b23c' },
      black: { stroke: '#ece4d4', fill: '#34323c', hatch: 'rgba(236,228,212,0.45)', xhatch: '1', accent: '#8e2f45' },
    },
  },
  ascii: {
    id: 'ascii',
    name: 'ASCII Set',
    blurb: 'Every piece is typed out in characters: amber on cream for White, cyan on navy for Black. The letters shimmer slowly.',
    art: ASCII_ART,
    palette: {
      white: { stroke: '#1c1006', fill: '#f4e2b8', hatch: 'rgba(28,16,6,0.5)', xhatch: '0', glyph: '#d8922e', glyphDim: '#6e3c0c' },
      black: { stroke: '#d4e8ff', fill: '#0e1a30', hatch: 'rgba(212,232,255,0.45)', xhatch: '0', glyph: '#8ee0ff', glyphDim: '#3a78b0' },
    },
  },
  phosphor: {
    id: 'phosphor',
    name: 'Phosphor Set',
    blurb: 'The ASCII Set on an old monitor: its characters roll through amber, green and cyan, with faint scanlines. Pale screen for White, dark screen for Black.',
    art: ASCII_ART,
    palette: {
      white: {
        stroke: '#0c140f', fill: '#e4eee0', hatch: 'rgba(12,20,15,0.5)', xhatch: '0', glyph: '#16752f', glyphDim: '#0c4a1e',
        phosphor: [['#5a3000', '#9a5400'], ['#0c4a1e', '#16752f'], ['#083f50', '#0c6680']],
      },
      black: {
        stroke: '#bfe8cc', fill: '#07100c', hatch: 'rgba(191,232,204,0.45)', xhatch: '0', glyph: '#66ff94', glyphDim: '#1f7a3c',
        phosphor: [['#b07818', '#ffc35a'], ['#2fa055', '#7dffa8'], ['#2a90ad', '#86ecff']],
      },
    },
  },
};

export const BOARD_THEMES: Record<BoardThemeId, BoardThemePack> = {
  harbour: {
    id: 'harbour',
    name: 'Harbour',
    blurb: 'Blue and white, like the rest of the game.',
    light: '#e3eaf3',
    dark: '#7d9cc2',
    frame: '#1d3a5f',
    border: '#2963a6',
    label: '#c4defb',
  },
  walnut: {
    id: 'walnut',
    name: 'Walnut',
    blurb: 'A worn wooden club board.',
    light: '#ecd9b4',
    dark: '#a97b4f',
    frame: '#2b1a0c',
    border: '#6b4524',
    label: '#f0d9b0',
  },
  park: {
    id: 'park',
    name: 'Park Bench',
    blurb: 'Green and cream, for games in the park.',
    light: '#e9efd9',
    dark: '#86a36a',
    frame: '#1f3a26',
    border: '#3f6b45',
    label: '#d4ecd0',
  },
  playroom: {
    id: 'playroom',
    name: "Wren's Playroom",
    blurb: 'Drawing paper and a peach crayon, on a purple carpet.',
    light: '#fff6e0',
    dark: '#d98c6a',
    frame: '#3b2a4a',
    border: '#e8b84a',
    label: '#fbe9c8',
  },
  glasshouse: {
    id: 'glasshouse',
    name: 'The Glasshouse',
    blurb: 'A mossy frame and damp slate squares. Still clearly light and dark.',
    light: '#e2e6da',
    dark: '#4a5e54',
    frame: '#1c3020',
    border: '#5a8a46',
    label: '#dcebc8',
  },
  mirror_hall: {
    id: 'mirror_hall',
    name: 'Hall of Mirrors',
    blurb: 'A silver frame, slate and pearl squares. No cyan anywhere, so the fog stays easy to read.',
    light: '#e6e8ef',
    dark: '#545a74',
    frame: '#1e1a30',
    border: '#c9cddc',
    label: '#ecebf6',
  },
  sanctum: {
    id: 'sanctum',
    name: 'The Sanctum',
    blurb: 'Inlaid stone and a feather border. The sheen stays in the frame, so the squares read as plainly as Harbour.',
    light: '#e7e3d8',
    dark: '#4e5266',
    frame: '#201d2b',
    border: '#9fb4c8',
    label: '#ece9f3',
  },
  terminal: {
    id: 'terminal',
    name: 'Terminal',
    blurb: 'A dark grid with faint green characters, like an old computer screen. Made for the ASCII Set.',
    light: '#344b3f',
    dark: '#0e1613',
    frame: '#05090a',
    border: '#3fbf6a',
    label: '#a8f0bf',
    glyphs: true,
    legal: '#7dffa8',
  },
  gilded_gerald: {
    id: 'gilded_gerald',
    name: 'Gilded Gerald',
    blurb: 'Cream and gold, and Gerald in gold at the corner. He is unbearable about it.',
    light: '#f6ecd0',
    dark: '#c09a48',
    frame: '#2a1f0e',
    border: '#e2b23c',
    label: '#f3d98a',
    decor: 'gerald',
    mythic: true,
  },
  moonlit_park: {
    id: 'moonlit_park',
    name: 'Moonlit Park',
    blurb: 'The park after closing: pale moonlight and deep blue, a crescent and a few stars.',
    light: '#d6dff0',
    dark: '#2e4366',
    frame: '#0f1a2e',
    border: '#c9d3e6',
    label: '#d6dff0',
    decor: 'moon',
    mythic: true,
  },
};

export const MOVE_EFFECTS: Record<MoveEffectId, MoveEffectPack> = {
  glide: { id: 'glide', name: 'Glide', blurb: 'The piece slides to its square. Nothing else.' },
  feathers: { id: 'feathers', name: 'Feather Trail', blurb: 'A few feathers drift up where the piece took off.' },
  ripple: { id: 'ripple', name: 'Landing Ripple', blurb: 'A ring spreads out where the piece lands.' },
  ascii_trail: { id: 'ascii_trail', name: 'Typed Trail', blurb: 'Characters print along the path and fade, and brackets close around the landing square.' },
  feather_storm: { id: 'feather_storm', name: 'Feather Storm', blurb: 'Feathers swirl along the path and gold flecks burst where the piece lands.' },
};

export const PIECE_SET_LIST = PIECE_SET_IDS.map(id => PIECE_SETS[id]);
export const BOARD_THEME_LIST = BOARD_THEME_IDS.map(id => BOARD_THEMES[id]);
export const MOVE_EFFECT_LIST = MOVE_EFFECT_IDS.map(id => MOVE_EFFECTS[id]);

export function pieceSet(id: string | undefined): PieceSetPack {
  return PIECE_SETS[id as PieceSetId] ?? PIECE_SETS[DEFAULT_SKINS.pieces];
}

export function boardTheme(id: string | undefined): BoardThemePack {
  return BOARD_THEMES[id as BoardThemeId] ?? BOARD_THEMES[DEFAULT_SKINS.board];
}

export function moveEffect(id: string | undefined): MoveEffectPack {
  return MOVE_EFFECTS[id as MoveEffectId] ?? MOVE_EFFECTS[DEFAULT_SKINS.move];
}

/** What one side's pieces look like on a board. */
export interface SideSkin {
  pieces: PieceSetId;
  move: MoveEffectId;
  /** Your own chess set: other sets for some piece types (docs/progression.md section 3). */
  mix?: PieceMix;
  /** How Gerald looks on this side's pieces. Unset: plain Gerald. */
  companion?: SkinChoice['companion'];
}

/** One player's side: base set, per-type mix, move effect and Gerald. */
export function sideOf(choice: { pieces: PieceSetId; move: MoveEffectId; mix?: PieceMix; companion?: SkinChoice['companion'] }): SideSkin {
  return { pieces: choice.pieces, move: choice.move, ...(choice.mix ? { mix: { ...choice.mix } } : {}), ...(choice.companion ? { companion: choice.companion } : {}) };
}

/** Gerald's looks for Settings > Looks: plain Gerald and his companion skins (tower-5.md section 11). */
export const GERALD_LOOKS: readonly { id: CompanionId; name: string; blurb: string; sprite: string }[] = [
  { id: 'gerald', name: 'Gerald', blurb: 'Gerald as he is. Unimpressed.', sprite: geraldPlain },
  { id: 'corporate', name: 'Coo-rporate Gerald', blurb: 'A tie, a lanyard and a briefcase. Same despair.', sprite: geraldCorporate },
  { id: 'goth', name: 'Goth Gerald', blurb: 'Black cape, eyeliner, a small silver ankh.', sprite: geraldGoth },
];

/** The sprite Gerald wears on a side's pieces. */
export function geraldSprite(companion: SkinChoice['companion']): { key: string; url: string } {
  return companion ? { key: `gerald-${companion}`, url: companion === 'goth' ? geraldGoth : geraldCorporate } : { key: 'gerald', url: geraldPlain };
}

/** Everything a board needs to draw a match: the viewer's board theme and each side's pieces and move effect. */
export interface BoardSkins {
  board: BoardThemeId;
  white: SideSkin;
  black: SideSkin;
  /** 2v1: each friend's pieces and move effect. Both friends play white, so their own seat wins over `white`. */
  seats?: Partial<Record<'A' | 'B', SideSkin>>;
}

/** The skin a piece wears: its friend's in 2v1, else its colour's. */
export function sideSkinFor(skins: BoardSkins, color: Color, seat?: string): SideSkin {
  const bySeat = seat === 'A' || seat === 'B' ? skins.seats?.[seat] : undefined;
  return bySeat ?? skins[color];
}

/** Phosphor pieces on the Terminal board: the board gets a rolling scanline (Mythic, stops with Reduce Motion). */
export function phosphorScreen(skins: BoardSkins): boolean {
  if (skins.board !== 'terminal') return false;
  const sides = [skins.white, skins.black, ...Object.values(skins.seats ?? {})].filter((side): side is SideSkin => Boolean(side));
  return sides.some(side => side.pieces === 'phosphor' || Object.values(side.mix ?? {}).includes('phosphor'));
}

/** One player's choice on both sides: local and bot games. */
export function boardSkinsFor(choice: SkinChoice): BoardSkins {
  const side = sideOf(choice);
  return { board: choice.board, white: side, black: sideOf(choice) };
}

export const DEFAULT_BOARD_SKINS: BoardSkins = boardSkinsFor(DEFAULT_SKINS);

/**
 * Two players' choices on one board: online games and replays. The board theme
 * is always the viewer's. The other side shows its player's pieces and move
 * effect, unless the viewer turned that off or the player sent none.
 */
export function matchSkins(own: SkinChoice, mine: Color | null, players: Partial<Record<Color, SkinChoice | null>> | null | undefined, showOthers: boolean): BoardSkins {
  const base = boardSkinsFor(own);
  for (const color of ['white', 'black'] as const) {
    const theirs = color === mine ? null : players?.[color];
    if (showOthers && theirs) base[color] = sideOf(theirs);
  }
  return base;
}

/**
 * 2v1 (#256): the board theme is the viewer's. Each friend's pieces show
 * that friend's packs, unless the viewer turned that off or the friend sent
 * none. The bot's pieces wear the viewer's own.
 */
export function teamSkins(own: SkinChoice, mine: 'A' | 'B' | null, friends: Partial<Record<'A' | 'B', SkinChoice | null>> | null | undefined, showOthers: boolean): BoardSkins {
  const base = boardSkinsFor(own);
  const seats: Partial<Record<'A' | 'B', SideSkin>> = {};
  for (const seat of ['A', 'B'] as const) {
    const theirs = seat === mine ? null : friends?.[seat];
    if (showOthers && theirs) seats[seat] = sideOf(theirs);
  }
  return { ...base, seats };
}

/** CSS custom properties for the board frame, so the DOM fallback and labels match the theme. */
export function boardThemeStyle(id: BoardThemeId): Record<string, string> {
  const theme = boardTheme(id);
  return {
    '--board-light-sq': theme.light,
    '--board-dark-sq': theme.dark,
    '--board-frame': theme.frame,
    '--board-border': theme.border,
    '--board-label': theme.label,
  };
}

/**
 * A replay wears the packs the players had (#245). The viewer's own seat always
 * shows what they had; the other side only when the viewer shows opponents'
 * skins. The board theme is the viewer's. Records from before skins use the
 * viewer's own choice.
 */
export function replaySkins(own: SkinChoice, recorded: Partial<Record<Color, unknown>> | null | undefined, seat: Color | null, showOthers: boolean): BoardSkins {
  const base = boardSkinsFor(own);
  for (const color of ['white', 'black'] as const) {
    const raw = recorded?.[color];
    if (!raw || (color !== seat && !showOthers)) continue;
    const had = normalizeSkins(raw);
    base[color] = sideOf(had);
  }
  return base;
}

export function piecePaletteFor(setId: string, color: Color): PiecePalette {
  return pieceSet(setId).palette[color];
}
