import stoneAtlas from '../../assets/boards/marble.webp';
import Phaser from 'phaser';
import type { Color } from '@pigeon-chess/game-core';
import { CAPTURE_POP_MS, fakeDotSqueeze, FEATHER_PUFF_MS, FIZZLE_POP_MS, FIZZLE_SWELL_MS, isCaptureRemoval, HIT_MS, NOPE_AT_MS, NOPE_MS, PROMOTE_FLASH_MS, PROMOTE_MS, REFUSE_EDGE_FADE_MS, REFUSE_EDGE_WAIT_MS, REFUSE_MS, REMOVE_MS, newSpoilerMarks, TAP_LIFT_MS, TAP_SETTLE_MS, tapLiftLook } from './moveFeel';
import { SPRITES } from '../../characters';
import { movesWithHop, shownLook, type HouseMark, type SquareView } from '../Board/boardView';
import { getPieceMarkers } from '../Piece/pieceMarkers';
import { PIECE_GLYPHS, PIECE_TEXTURE_PX, PIECE_TYPES, pieceTextureKey, renderPieceCanvas } from './pieceTextures';
import { motionScale, prefersCalm } from '../../settings';
import { boardTheme, DEFAULT_BOARD_SKINS, geraldSprite, pieceSet, piecePaletteFor, sideSkinFor, type BoardSkins, type SideSkin } from '../../skins/packs';
import { LAZY_SPRITE_TYPES, bottomOf, facingFor, hasFacing, hasPigeonSprite, pickLoop, pigeonSheet, HOME_FACING, type Facing, sideOf, sidedState, spriteFrame, spriteFrameAt, type SheetMeta, type Side, type SpriteAnim, type SpriteState } from '../../skins/pigeonSprites';
import { pieceSetFor, setsInUse } from '../../gameCoreLite';
import { LAVA_LOOKS, MINES_LOOKS, MINE_COLORS, YEET_LOOKS, CLOAK_LOOKS, PIGEON_LOOKS, PIGEON_HOP_LOOK, GOLD_LOOK, hex, looksKey, type CardLooks } from '../../skins/cardLooks';
import { ASCII_BOX, ASCII_COLS, ASCII_FRAMES, ASCII_GLYPHS, ASCII_ROWS, ASCII_TONES, asciiCells, hasAsciiArt } from '../../skins/asciiArt';
import { IdleSleep } from './idleSleep';
import { ASCII_SHEET_COLS, asciiFontReady, glyphAtlas, isAsciiSet, renderAsciiSheet } from '../../skins/asciiCanvas';
import { stripeSegments } from './stripes';

/** The Spoiler Alert mark's gold (its ring and its ping). */
const SPOILER_GOLD = 0xf2b233;

/** Square size the scene is laid out at; the canvas scales to fit. */
export const CELL = 80;
/** The app's phone layouts: narrow portrait, or a short landscape phone. */
const PHONE_MEDIA = '(max-width: 720px), (orientation: landscape) and (max-height: 520px)';
/** A rare piece type's Pigeon Set sheet, kept apart from the set's stand-in texture. */
const lazySheetKey = (key: string) => `${key}:sheet`;
const PIECE_PX = 64;
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const CHESS_GLYPH = /[\u2654-\u265F]/;

// Draw order, bottom to top.
const DEPTH = { squares: 0, screen: 0.5, tiles: 1, pulse: 2, storm: 2.4, tileIcons: 2.5, fog: 2.8, pieces: 3, badges: 4, marks: 5, dropRing: 5.5, bursts: 6, held: 7 };
/** A dragged piece grows a little, so it reads as lifted. */
const LIFT = 1.15;
/** How long a dropped piece waits on its new square for the game to confirm the move. */
const LAND_HOLD_MS = 1500;
const MOVE_MS = 140;
/** A Pigeon hops instead of sliding (Margaret, Hatoful hops): a short arc, then a little landing squash. */
const HOP_MS = 240;
const HOP_SQUASH_MS = 90;
/** 2v1: a seat tag fades out over this long when its piece goes. */
const SEAT_TAG_FADE_MS = 180;
/** 2v1 seat tag size, in board pixels. */
const SEAT_TAG_PX = 20;
const BURST_MS = 500;
/** ASCII Set: frame size of its sprite sheets, and how often the idle loop steps (about 10 fps). */
const ASCII_PX = 128;
const ASCII_TICK_MS = 100;
/** ASCII Set: a taken piece's characters scatter for this long. */
const SCATTER_MS = 300;
/** Pigeon Set: how often its sprites pick their frame (25 fps covers every row's rate). */
const SPRITE_TICK_MS = 40;

/**
 * Pigeon Set: the one clock its loops and one-shots run on. Not the scene clock,
 * which stops while the board loop sleeps, so a start set then would jump.
 */
const spriteNow = () => performance.now();

/** Check: the King's square flashes red once and the King flinches. */
const CHECK_MS = 320;
/** Check and mate: the one red pulse on the King's square, fading to its still red. */
const CHECK_PULSE_MS = 360;
/** Mate: the King tips over onto its side, starting as the mating piece lands. Done by about 560 ms. */
const MATE_MS = 420;
const MATE_ANGLE = -90;
/**
 * 3D board: how high a piece is off its square, in squares (sprite data). The
 * flat board draws a hop by moving y up the screen; on the 3D board (threeD)
 * y stays on the square and this lifts the standing piece instead. See raise().
 */
export const LIFT_KEY = 'lift3d';
/** 3D board: true while a piece is thrown (YEET), so the 3D view can leave a trail along its arc. */
export const TRAIL_KEY = 'trail3d';
/** 3D board: a Knight jumps in a low arc (the flat board just slides it), as high as this share of a square. */
const KNIGHT_ARC = 0.3;
/** 3D board: a YEETed piece flies in a high arc for this long (the flat board slides it in MOVE_MS). */
const THROW_MS = 280;

/** 3D board: a card event's bits that fly up off the table (the flat board draws them lying down). */
export interface Fx3D {
  kind: 'debris' | 'embers';
  /** Board pixels, the square's centre. */
  x: number;
  y: number;
  colors: number[];
}

interface Theme {
  frame: number;
  light: number;
  dark: number;
  selected: [number, number];
  lastMove: [number, number];
  check: [number, number];
  legal: [number, number];
}

/** Reads a theme colour (hex or rgb/rgba) from the page's CSS variables. */
function cssColor(name: string, fallback: string): [number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)$/.exec(raw);
  if (rgb) {
    const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map(Number);
    return [(r << 16) | (g << 8) | b, rgb[4] ? Number(rgb[4]) : 1];
  }
  return [Phaser.Display.Color.HexStringToColor(raw).color, 1];
}

/** Square colours come from the board theme (#245); highlights from the page's CSS. */
function readTheme(board: BoardSkins['board']): Theme {
  const pack = boardTheme(board);
  return {
    frame: Phaser.Display.Color.HexStringToColor(pack.frame).color,
    light: Phaser.Display.Color.HexStringToColor(pack.light).color,
    dark: Phaser.Display.Color.HexStringToColor(pack.dark).color,
    selected: cssColor('--sq-selected', 'rgba(200, 151, 58, 0.40)'),
    lastMove: cssColor('--sq-last-move', 'rgba(155, 199, 0, 0.35)'),
    check: cssColor('--sq-check', 'rgba(184, 50, 40, 0.65)'),
    legal: pack.legal ? [Phaser.Display.Color.HexStringToColor(pack.legal).color, 0.8] : cssColor('--sq-legal-dot', 'rgba(200, 151, 58, 0.60)'),
  };
}

/** WCAG contrast ratio of two 0xRRGGBB colours. */
export function contrast(a: number, b: number): number {
  const lum = (c: number) => {
    const ch = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * Mastery 5 gold: a four-point star, gold on a dark edge so it reads on every
 * square (gold alone is too faint on light squares). Still, never animated.
 */
function goldStar(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
  for (const [grow, color] of [[1.45, hex(GOLD_LOOK.edge)], [1, hex(GOLD_LOOK.gold)]] as const) {
    const R = r * grow, w = r * 0.34 * grow;
    g.fillStyle(color, 1);
    g.fillTriangle(x - w, y, x + w, y, x, y - R);
    g.fillTriangle(x - w, y, x + w, y, x, y + R);
    g.fillTriangle(x, y - w, x, y + w, x - R, y);
    g.fillTriangle(x, y - w, x, y + w, x + R, y);
  }
}

/**
 * Diagonal stripes in one square, kept inside it by half the line width (stripes.ts).
 * `width` is the width just set with lineStyle (Phaser keeps no public copy of it).
 */
function stripes(g: Phaser.GameObjects.Graphics, x: number, y: number, spacing: number, slope: 1 | -1, width: number) {
  for (const [x0, y0, x1, y1] of stripeSegments(CELL, spacing, slope, width / 2)) {
    g.lineBetween(x + x0, y + y0, x + x1, y + y1);
  }
}

/** The set, side and type of an ASCII or Phosphor texture ('piece-ascii-white-king'), or null for any other. */
function asciiPiece(key: string): { set: string; color: Color; type: string } | null {
  const m = /^piece-(ascii|phosphor)-(white|black)-(\w+)$/.exec(key);
  return m && hasAsciiArt(m[3]) ? { set: m[1], color: m[2] as Color, type: m[3] } : null;
}

/** A soft radial blob, built from stacked circles. */
/** Fungal spots on an Infected tile: [x, y, radius] as fractions of a cell. */
/** Smoke puffs in one cell: [x, y, radius] as fractions of a cell. */
const SMOKE_PUFFS: [number, number, number][] = [[0.3, 0.35, 0.24], [0.68, 0.3, 0.2], [0.5, 0.68, 0.26], [0.85, 0.75, 0.16]];
const SPORES: [number, number, number][] = [[0.28, 0.3, 0.16], [0.7, 0.42, 0.13], [0.42, 0.74, 0.14], [0.8, 0.8, 0.09]];

function glow(g: Phaser.GameObjects.Graphics, cx: number, cy: number, radius: number, color: number, alpha: number) {
  const steps = 6;
  for (let i = steps; i >= 1; i--) {
    g.fillStyle(color, alpha / steps).fillCircle(cx, cy, (radius * i) / steps);
  }
}

/**
 * The board as a Phaser scene. It draws whatever SquareViews React hands it;
 * clicks, rules and tooltips stay in React and game-core.
 */
/** Fog of war on one square: dark, with a faint grain so the board still reads. */
function fogFill(g: Phaser.GameObjects.Graphics, x: number, y: number): Phaser.GameObjects.Graphics {
  g.fillStyle(0x07060a, 0.86).fillRect(x, y, CELL, CELL);
  g.fillStyle(0x2a2440, 0.25).fillCircle(x + CELL * 0.3, y + CELL * 0.35, CELL * 0.22);
  g.fillStyle(0x2a2440, 0.18).fillCircle(x + CELL * 0.7, y + CELL * 0.65, CELL * 0.26);
  return g;
}

export class BoardScene extends Phaser.Scene {
  private views: SquareView[] = [];
  /** Board theme, and each side's piece set and move effect (#245). Looks only. */
  private skins: BoardSkins = DEFAULT_BOARD_SKINS;
  /** Card Styles (Mastery 2): looks only, same shapes and timing as the base looks. */
  private looks: CardLooks = {};
  private lookKey = '{}';
  /** Piece sets whose textures are loaded or loading. */
  private loadedSets = new Set<string>();
  /** Squares per row on screen: 8 on a standard board, more on a wide one (2v1). */
  private columns = 8;
  private ready = false;
  /** 3D view: leave tall things out of the flat picture (setStandUp). */
  private standUp = false;
  /** 3D view: this flat board is the 3D board's table top (setThreeD). Motion and looks may differ for 3D. */
  private threeDView = false;
  private inlays: Phaser.GameObjects.Image[] = [];
  private squareLayer!: Phaser.GameObjects.Graphics;
  private tileLayer!: Phaser.GameObjects.Graphics;
  private pulseLayer!: Phaser.GameObjects.Graphics;
  /** Storm warning corners: over the pulsing stripes, so they stay still and whole. */
  private stormLayer!: Phaser.GameObjects.Graphics;
  private fogLayer!: Phaser.GameObjects.Graphics;
  private markLayer!: Phaser.GameObjects.Graphics;
  private badgeLayer!: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.GameObject[] = [];
  private pieceSprites = new Map<string, Phaser.GameObjects.Image>();
  /** 2v1: pieces drawn frozen last time, so a change can animate. */
  private frozenIds = new Set<string>();
  /** 2v1: the freeze or thaw fade running on each piece. */
  private fadeTweens = new Map<string, Phaser.Tweens.Tween>();
  /** Pigeon Set: for each sheet's first key, the texture that holds it now and the way it faces. */
  private sheets = new Map<string, { key: string; facing: Facing }>();
  /** Pigeon hops in flight, by sprite. */
  private hops = new Map<Phaser.GameObjects.Image, { tween: Phaser.Tweens.Tween; x: number; y: number; texture: string }>();
  /** Hatoful Gambit Style: a hopping Pigeon's perch, hidden until it lands. */
  private perchWaits = new Map<Phaser.GameObjects.Image, Phaser.GameObjects.Image>();
  private geraldSprites = new Map<string, Phaser.GameObjects.Image>();
  /** 2v1 seat tags, keyed by piece id, so a tag rides with its piece. */
  private seatTags = new Map<string, Phaser.GameObjects.Container>();
  /** MOD-A016: Gerald's statue, a grey Gerald on a stone plinth. */
  private statueSprite: Phaser.GameObjects.Image | null = null;
  /** Terminal board: faint characters and grid lines over the squares, one still image. */
  private screenImage: Phaser.GameObjects.Image | null = null;
  private screenFontWait = false;
  /** Fog cards: the squares hidden at the last redraw, for this board shape, so a change can fade. */
  private wasHidden: { shape: string; squares: Set<string> } | null = null;
  private fogShape = '';
  /** Fog fading in or out on a square, and whether it has finished. */
  private fogFades = new Map<string, { g: Phaser.GameObjects.Graphics; way: 'in' | 'out'; x: number; y: number; done: boolean }>();
  /** Burst keys already played, so a redraw never replays a flash. */
  private playedBursts = new Set<string>();
  /** Chess cue keys already played (check, mate, promotion, castling, en passant). */
  private playedCues = new Set<string>();
  /** Turns running on a piece (a shake, or a mated King tipping over), so a redraw leaves them be. */
  private turns = new Map<Phaser.GameObjects.Image, { tween: Phaser.Tweens.Tween; kind: 'shake' | 'mate' }>();
  /** Pigeon Set: frame layouts by texture key, and each pigeon's running animation. */
  private spriteSheets = new Map<string, SheetMeta>();
  private spriteAnims = new Map<Phaser.GameObjects.Image, SpriteAnim>();
  /** Pigeon Set: 2v1 frozen pigeons hold their still pose. */
  private stillSprites = new Set<Phaser.GameObjects.Image>();
  /** Reduce Motion: the device setting or the in-game one, read live so a mid-match toggle applies. */
  /** Set by the 3D board: card event bits to stand up (never called with Reduce Motion: bursts do not play). */
  onFx3d: ((fx: Fx3D) => void) | null = null;
  private get calm(): boolean {
    return prefersCalm() || this.snapping;
  }
  /** True during a redraw that places everything at once (the 3D board turns the camera instead). */
  private snapping = false;
  private pulseTween: Phaser.Tweens.Tween | null = null;
  /** A piece the player is dragging, or one just dropped that waits for the move to land. */
  private held: { pieceId: string; square: string; x: number; y: number; until?: number } | null = null;
  private dropRing!: Phaser.GameObjects.Graphics;
  /** Tapped pieces lifting or settling: how far up (0 to 1) and the tween moving it. */
  private tapLifts = new Map<Phaser.GameObjects.Image, { k: number; to: number; tween: Phaser.Tweens.Tween | null }>();
  /** Selected pieces still busy (gliding home from a drag, landing, fading): they lift once they come to rest. */
  private tapWanted = new Map<Phaser.GameObjects.Image, { pieceId: string; cx: number; cy: number }>();

  constructor() {
    super('board');
    this.piecesReady = new Promise(resolve => {
      this.markPiecesReady = resolve;
    });
  }

  /** Texture loads started so far: the first picture waits for these (piecesReady). */
  private loading: Promise<void>[] = [];
  /** Set once create() has listed what the first picture waits for. */
  private firstPictureAsked = false;
  private markPiecesReady: () => void = () => {};
  /**
   * Resolves once the first picture has every piece on its own image, so the board can stay
   * hidden until then instead of showing empty squares (#967).
   */
  readonly piecesReady: Promise<void>;

  preload() {
    this.load.spritesheet('stone', stoneAtlas, {frameWidth:128,frameHeight:128});
    this.load.image('gerald', SPRITES.gerald);
    // Gerald's companion skins (Settings > Looks): each side's Gerald wears its player's choice.
    for (const companion of ['corporate', 'goth'] as const) {
      const look = geraldSprite(companion);
      this.load.image(look.key, look.url);
    }
  }

  /**
   * Piece images are drawn to canvases here rather than through Phaser's SVG
   * loader, so one browser quirk cannot leave the board empty. Until a piece's
   * texture is ready, the board shows a glyph for it.
   */
  private loadPieceTextures(set: string) {
    if (this.loadedSets.has(set)) return;
    this.loadedSets.add(set);
    const jobs: Promise<void>[] = [];
    const ascii = isAsciiSet(set);
    // ASCII sheets are built one at a time, a task each, so loading never holds up a frame for long.
    let asciiQueue = ascii ? asciiFontReady() : Promise.resolve();
    const sprites = pieceSet(set).sprites === true;
    for (const type of PIECE_TYPES) {
      for (const color of ['white', 'black'] as Color[]) {
        if (sprites && hasPigeonSprite(type) && !LAZY_SPRITE_TYPES.includes(type)) {
          // The facing this board needs, so a game holds one sheet per piece.
          jobs.push(this.addSpriteSheet(set, type, color, undefined, facingFor(color, this.bottom)));
          continue;
        }
        if (ascii && hasAsciiArt(type)) {
          asciiQueue = asciiQueue.then(() => new Promise<void>(resolve => setTimeout(() => {
            try {
              this.addAsciiSheet(set, type, color);
            } catch (error) {
              // One failed sheet leaves that piece on the classic stand-in; the rest still load.
              console.warn(`ASCII piece failed to build: ${type} ${color}`, error);
            } finally {
              resolve();
            }
          }, 0)));
          continue;
        }
        jobs.push(renderPieceCanvas(type, color, PIECE_TEXTURE_PX, set).then(canvas => {
          const key = pieceTextureKey(type, color, set);
          if (!canvas) console.warn(`Piece image failed to load: ${key}`);
          else if (this.sys.isActive() && !this.textures.exists(key)) this.textures.addCanvas(key, canvas);
        }));
      }
    }
    jobs.push(asciiQueue);
    const loaded = Promise.all(jobs).then(() => {
      if (!this.sys.isActive()) return;
      // Pieces on a stand-in texture take the new one in place, so a drag or a glide is not interrupted.
      this.redraw();
    });
    this.loading.push(loaded);
  }

  /**
   * ASCII Set: the piece's idle loop as one texture with a frame per step
   * ('0' first, so a plain setTexture shows the still frame).
   */
  private addAsciiSheet(set: string, type: string, color: Color) {
    if (!this.sys.isActive()) return;
    const key = pieceTextureKey(type, color, set);
    if (this.textures.exists(key)) return;
    const sheet = renderAsciiSheet(type, color, ASCII_PX, set);
    if (!sheet) return;
    const texture = this.textures.addCanvas(key, sheet);
    if (!texture) return;
    for (let f = 0; f < ASCII_FRAMES; f++) {
      texture.add(String(f), 0, (f % ASCII_SHEET_COLS) * ASCII_PX, Math.floor(f / ASCII_SHEET_COLS) * ASCII_PX, ASCII_PX, ASCII_PX);
    }
    this.glyphTexture(color, set);
  }

  /**
   * Pigeon Set: one piece's sheet as a texture with a named frame per state
   * and step ('idle:0' first, so a plain setTexture shows the still pose).
   */
  private addSpriteSheet(set: string, type: string, color: Color, key = pieceTextureKey(type, color, set), facing: Facing = HOME_FACING[color], base = key): Promise<void> {
    const sheet = pigeonSheet(type, color, facing);
    if (!sheet) return Promise.resolve();
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        if (this.sys.isActive() && !this.textures.exists(key)) {
          const texture = this.textures.addImage(key, img);
          if (texture) {
            // Idle first: Phaser shows a texture's first added frame by default.
            const states = Object.entries(sheet.meta.states).sort(([a], [b]) => (a === 'idle' ? -1 : b === 'idle' ? 1 : 0));
            for (const [state, row] of states) {
              row.frames.forEach((r, i) => texture.add(spriteFrame(state as SpriteState, i), 0, r.x, r.y, r.w, r.h));
            }
            this.spriteSheets.set(key, sheet.meta);
            this.sheets.set(base, { key, facing: sheet.meta.direction[0] === 'n' ? 'n' : 's' });
          }
        }
        resolve();
      };
      img.onerror = () => {
        // That piece stays on the classic stand-in; the rest still load.
        console.warn(`Pigeon Set sheet failed to load: ${type} ${color}`);
        resolve();
      };
      img.src = sheet.url;
    });
  }

  /**
   * Pigeon Set: each pigeon plays its loop (idle, selected, or check for a
   * King in check) and one-shots on top (move, capture, hit), then goes back
   * to its loop. Idle loops start at a random step so the board never bobs in
   * time. Reduce Motion holds every pigeon on its still pose. Phaser stops its
   * clock while the tab is hidden, so this stops too.
   */
  private stepSprites(now = spriteNow()): boolean {
    if (typeof document !== 'undefined' && document.hidden) return false;
    const calm = this.calm;
    let changed = false;
    for (const [sprite, anim] of this.spriteAnims) {
      if (!sprite.active) {
        this.spriteAnims.delete(sprite);
        this.stillSprites.delete(sprite);
        continue;
      }
      const meta = this.spriteSheets.get(sprite.texture.key);
      if (!meta) continue;
      const name = spriteFrameAt(meta, anim, now, calm || this.stillSprites.has(sprite));
      if (sprite.frame.name !== name && sprite.texture.has(name)) {
        sprite.setFrame(name, false, false);
        changed = true;
      }
    }
    return changed;
  }

  /** Pigeon Set: the loop a pigeon plays while nothing else is happening. */
  private setSpriteLoop(sprite: Phaser.GameObjects.Image, base: SpriteState, still = false) {
    if (still) this.stillSprites.add(sprite);
    else this.stillSprites.delete(sprite);
    const anim = this.spriteAnims.get(sprite);
    if (!anim) {
      this.spriteAnims.set(sprite, { base, once: null, start: spriteNow(), offset: Math.random() });
    } else if (anim.base !== base) {
      anim.base = base;
      if (!anim.once) anim.start = spriteNow();
    }
  }

  /**
   * Pigeon Set: a one-shot (move, capture, hit). Never with Reduce Motion.
   * A sideways move or capture plays the east or west row when the sheet has one.
   */
  private playSprite(sprite: Phaser.GameObjects.Image, state: SpriteState, side: Side | null = null) {
    const meta = this.spriteSheets.get(sprite.texture.key);
    if (this.calm || !meta) return;
    const anim = this.spriteAnims.get(sprite) ?? { base: 'idle' as SpriteState, once: null, start: 0, offset: Math.random() };
    anim.once = sidedState(meta, state, side);
    anim.start = spriteNow();
    this.spriteAnims.set(sprite, anim);
  }

  /** Pigeon Set: the piece that moved in strikes when it lands on a square just taken. */
  private strikeAfterCapture(sprite: Phaser.GameObjects.Image, x: number, y: number) {
    if (!this.spriteSheets.has(sprite.texture.key)) return;
    const check = () => {
      const taken = this.lastRemoved;
      if (!sprite.active || !taken || taken.x !== x || taken.y !== y || this.time.now - taken.at > 600) return;
      this.lastRemoved = null;
      this.playSprite(sprite, 'capture', this.spriteSides.get(sprite) ?? null);
    };
    check();
    // The taken piece is removed later in the same redraw: look again next tick.
    this.time.delayedCall(0, check);
  }

  /** Pigeon Set: a small puff of dust where a pigeon was taken. Under the pieces, gone in 300 ms. */
  private playDust(x: number, y: number) {
    const puffs: [number, number, number][] = [[-0.22, 0.24, 0.1], [0.2, 0.26, 0.09], [0, 0.3, 0.12], [-0.08, 0.16, 0.07], [0.12, 0.14, 0.06]];
    for (const [dx, dy, r] of puffs) {
      const puff = this.add.circle(x + dx * CELL * 0.5, y + dy * CELL, r * CELL, 0xd8d0c0, 0.75).setDepth(DEPTH.pieces - 0.2);
      this.tweens.add({
        targets: puff,
        x: x + dx * CELL * 1.3,
        y: y + dy * CELL - CELL * 0.08,
        scale: 1.6,
        alpha: 0,
        duration: 300,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
  }

  /**
   * One side's loose glyphs, ringed in its outline colour: a taken ASCII
   * piece's characters and the Typed Trail. Made on first use.
   */
  private glyphTexture(color: Color, set = 'ascii'): string | null {
    const key = `${set}-glyphs-${color}`;
    if (this.textures.exists(key)) return key;
    const atlas = glyphAtlas(color, 22, 26, true, set);
    const glyphs = this.textures.addCanvas(key, atlas.canvas);
    if (!glyphs) return null;
    for (const glyph of ASCII_GLYPHS) {
      for (let tone = 0; tone < ASCII_TONES; tone++) {
        const [gx, gy] = atlas.at(glyph, tone);
        glyphs.add(`${glyph}${tone}`, 0, gx, gy, atlas.cellW, atlas.cellH);
      }
    }
    return key;
  }

  /**
   * ASCII Set idle loop: every ASCII piece steps one frame, offset by where it
   * stands, so a slow wave runs across the board from the top left. Reduce
   * Motion holds every piece on frame 0. Phaser stops its clock while the tab
   * is hidden, so this stops too.
   */
  private asciiTick = 0;
  private stepAscii(): boolean {
    const calm = this.calm;
    if (!calm) this.asciiTick = (this.asciiTick + 1) % ASCII_FRAMES;
    let changed = false;
    for (const sprite of this.pieceSprites.values()) {
      if (!asciiPiece(sprite.texture.key) || sprite.texture.frameTotal <= 2) continue;
      const offset = Math.round((sprite.x + sprite.y) / (CELL * 0.75));
      const frame = calm ? 0 : (((this.asciiTick - offset) % ASCII_FRAMES) + ASCII_FRAMES) % ASCII_FRAMES;
      if (sprite.frame.name !== String(frame)) {
        sprite.setFrame(String(frame), false, false);
        changed = true;
      }
    }
    return changed;
  }

  /** The texture for a piece in a set. Until that set has loaded, the classic one stands in. */
  private textureFor(set: string, type: string, color: Color): string | null {
    const key = pieceTextureKey(type, color, set);
    // A rare type's sheet, once it has loaded; until then the set's stand-in below.
    for (const base of [lazySheetKey(key), key]) {
      if (this.sheets.has(base)) return this.faced(base, set, type, color);
    }
    if (this.textures.exists(key)) return key;
    const classic = pieceTextureKey(type, color);
    return this.textures.exists(classic) ? classic : null;
  }

  /**
   * Pigeon Set: the armies face each other. Sheets first load in the facing the
   * board needs. If the board turns later (a flip, a replay seat), a side whose
   * sheet now faces the wrong way gets its other-facing sheet, loaded the first
   * time it is needed; until then, or when that facing was never drawn, the
   * loaded sheet stands in.
   */
  private faced(base: string, set: string, type: string, color: Color): string {
    const sheet = this.sheets.get(base)!;
    const facing = facingFor(color, this.bottom);
    if (facing === sheet.facing || !hasFacing(type, color, facing)) return sheet.key;
    const next = `${base}:${facing}`;
    if (!this.lazyRequested.has(next)) {
      this.lazyRequested.add(next);
      const old = sheet.key;
      void this.addSpriteSheet(set, type, color, next, facing, base).then(() => {
        if (this.sys.isActive() && this.textures.exists(next)) this.swapWhenStill(old);
      });
    }
    return sheet.key;
  }

  /**
   * After a turned board loads a sheet: switch pieces once none is moving, so
   * no glide or hop restarts halfway. Then free the old sheet (about 4 MB) once
   * nothing shows it, so a game holds one sheet per piece however often it turns.
   */
  /** Is any piece gliding or hopping to its square? (The 3D board waits for this before a cup lifts.) */
  piecesMoving(): boolean {
    return [...this.pieceSprites.values()].some(sprite => this.isMoving(sprite));
  }

  private swapWhenStill(old: string) {
    if (!this.sys.isActive()) return;
    if ([...this.pieceSprites.values()].some(sprite => this.isMoving(sprite))) {
      this.time.delayedCall(80, () => this.swapWhenStill(old));
      return;
    }
    this.redraw();
    const inUse = this.children.list.some(child => (child as Phaser.GameObjects.Image).texture?.key === old);
    if (inUse || [...this.sheets.values()].some(sheet => sheet.key === old)) return;
    this.textures.remove(old);
    this.spriteSheets.delete(old);
    // A faced key can load again if the board turns back; a first key stays requested (its base entry points elsewhere now).
    if (old.endsWith(':n') || old.endsWith(':s')) this.lazyRequested.delete(old);
  }

  /** The colour at the bottom of the screen: White unless the board is turned for Black. */
  private get bottom(): Color {
    return bottomOf(this.views.map(view => view.square));
  }

  /** Changes the board theme or a side's pieces. A new piece set loads its textures first. */
  setSkins(skins: BoardSkins) {
    this.wake();
    this.skins = skins;
    if (!this.ready) return;
    this.loadSkinTextures(skins);
    this.redraw();
  }

  /** Changes the card Styles drawn. Redraws only when a look changes. */
  setLooks(looks: CardLooks) {
    this.wake();
    const key = looksKey(looks);
    if (key === this.lookKey) return;
    this.looks = looks;
    this.lookKey = key;
    if (this.ready) this.redraw();
  }

  /** Every piece set on the board: each side's and, in 2v1, each friend's. */
  private loadSkinTextures(skins: BoardSkins) {
    for (const side of [skins.white, skins.black, ...Object.values(skins.seats ?? {})]) {
      if (side) for (const set of setsInUse(side)) this.loadPieceTextures(set);
    }
  }

  /**
   * Idle sleep (the 2D board, for phone batteries): once nothing has moved for
   * a few frames the Phaser loop stops, so a still board draws nothing. Every
   * public change (a new position, a drag, a drop, a refusal, skins, looks) and
   * every texture or redraw wakes it at once. While it sleeps, Pigeon and ASCII
   * idle loops still step on a timer, and a frame is drawn only when one of
   * them changed. Off by default: the 3D board drives its own copy every frame.
   */
  private idleSleep = false;
  private readonly sleeper = new IdleSleep(() => (this.idleSleep ? this.game?.loop : undefined));
  private tickEvents: Phaser.Time.TimerEvent[] = [];
  private sleepTimer: ReturnType<typeof setTimeout> | null = null;
  private lastAsciiStep = 0;

  enableIdleSleep() {
    this.idleSleep = true;
  }

  /** Is the loop asleep? (Tests and the board's measurements.) */
  get sleeping(): boolean {
    return this.idleSleep && this.game?.loop ? !this.game.loop.running : false;
  }

  /** Something may change the picture: run frames again until it settles. */
  wake() {
    this.stopSleepTicks();
    this.sleeper.wake((this.game as unknown as { pendingDestroy?: boolean } | undefined)?.pendingDestroy === true);
  }

  update() {
    if (!this.idleSleep || !this.game.loop.running) return;
    const busy = this.needsFrames();
    // With Reduce Motion the idle loops get no sleep ticks: set them still now, in a frame that still renders.
    if (!busy && this.calm) {
      this.stepAscii();
      this.stepSprites();
    }
    if (this.sleeper.frame(busy)) this.startSleepTicks();
  }

  /** Tweens (the warning pulse only when something pulses), timers other than the idle loops, or loads. */
  private needsFrames(): boolean {
    if (this.tweens.getTweens().some(t => t !== this.pulseTween || this.pulseLayer.commandBuffer.length > 0)) return true;
    if (this.load.isLoading()) return true;
    // Phaser has no public list of a clock's timers; these two arrays hold them (3.90).
    const clock = this.time as unknown as { _active?: Phaser.Time.TimerEvent[]; _pendingInsertion?: Phaser.Time.TimerEvent[] };
    if (!clock._active || !clock._pendingInsertion) return true;
    return [...clock._active, ...clock._pendingInsertion].some(event => !this.tickEvents.includes(event));
  }

  /** While asleep: step the idle loops on a timer and draw one frame when a piece changed. */
  private startSleepTicks() {
    if (this.sleepTimer !== null || this.calm) return;
    const sprites = this.spriteAnims.size > 0;
    const ascii = [...this.pieceSprites.values()].some(sprite => asciiPiece(sprite.texture.key) && sprite.texture.frameTotal > 2);
    if (!sprites && !ascii) return;
    this.sleepTimer = setTimeout(() => {
      this.sleepTimer = null;
      if (!this.sys.isActive() || !this.sleeping) return;
      const now = spriteNow();
      let changed = sprites && this.stepSprites(now);
      if (ascii && now - this.lastAsciiStep >= ASCII_TICK_MS) {
        this.lastAsciiStep = now;
        changed = this.stepAscii() || changed;
      }
      if (changed) this.game.step(now, 0);
      this.startSleepTicks();
    }, sprites ? SPRITE_TICK_MS : ASCII_TICK_MS);
  }

  private stopSleepTicks() {
    if (this.sleepTimer === null) return;
    clearTimeout(this.sleepTimer);
    this.sleepTimer = null;
  }

  create() {
    this.squareLayer = this.add.graphics().setDepth(DEPTH.squares);
    this.tileLayer = this.add.graphics().setDepth(DEPTH.tiles);
    this.fogLayer = this.add.graphics().setDepth(DEPTH.fog);
    this.pulseLayer = this.add.graphics().setDepth(DEPTH.pulse);
    this.stormLayer = this.add.graphics().setDepth(DEPTH.storm);
    this.badgeLayer = this.add.graphics().setDepth(DEPTH.badges);
    this.markLayer = this.add.graphics().setDepth(DEPTH.marks);
    this.dropRing = this.add.graphics().setDepth(DEPTH.dropRing);
    // Flashes already on screen when the board opens are not replayed.
    for (const view of this.views) if (view.burst) this.playedBursts.add(`${view.burst.key}:${view.square}`);
    for (const view of this.views) if (view.cue) this.playedCues.add(`${view.cue.key}:${view.square}`);
    this.ready = true;
    this.loadPieceTextures('classic');
    this.loadSkinTextures(this.skins);
    this.tickEvents = [
      this.time.addEvent({ delay: ASCII_TICK_MS, loop: true, callback: () => this.stepAscii() }),
      this.time.addEvent({ delay: SPRITE_TICK_MS, loop: true, callback: () => this.stepSprites() }),
    ];
    // A texture added from a load that finishes while the loop sleeps still gets drawn.
    this.textures.on(Phaser.Textures.Events.ADD, this.wake, this);
    // Turning a phone (or crossing the phone width) redraws, so storm brackets take their size at once.
    const phoneMedia = typeof window !== 'undefined' ? window.matchMedia?.(PHONE_MEDIA) : undefined;
    const onPhoneChange = () => {
      this.wake();
      this.redraw();
    };
    phoneMedia?.addEventListener?.('change', onPhoneChange);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.liftWhenRested, this);
    // Stopping a scene emits SHUTDOWN. Destroying its game can go straight
    // to DESTROY, leaving an external media listener pointing at a dead loop.
    const release = () => {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, release);
      this.events.off(Phaser.Scenes.Events.DESTROY, release);
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.liftWhenRested, this);
      this.textures.off(Phaser.Textures.Events.ADD, this.wake, this);
      phoneMedia?.removeEventListener?.('change', onPhoneChange);
      this.stopSleepTicks();
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, release);
    this.events.once(Phaser.Scenes.Events.DESTROY, release);
    this.redraw();
    // Loads started from here on (a later skin change) do not hold the first picture.
    this.firstPictureAsked = true;
    void Promise.all(this.loading).then(() => this.markPiecesReady());
  }

  /**
   * 3D view: thin marks drawn on squares get thicker (stroke) and stripes wider apart (stripe),
   * because a tilted board shows far squares at a fraction of their size. 1 and 1 on the flat
   * board, so the 2D picture is unchanged. Set by the 3D board (look3d.ts TILTED_LOOK).
   */
  private tilt = { stroke: 1, stripe: 1 };
  setTiltLook(look: { stroke: number; stripe: number }) {
    this.wake();
    this.tilt = { ...look };
    // Before the scene is created there is nothing to redraw; its first draw uses the new look.
    if (this.squareLayer) this.redraw();
  }

  /**
   * 3D view (dev prototype): the sprites that stand up on a 3D board. The
   * 3D renderer hides them from this flat picture and draws them itself, so
   * every move, hop and fade here still drives them.
   */
  standingSprites(): Phaser.GameObjects.Image[] {
    return [...this.pieceSprites.values(), ...this.geraldSprites.values(), ...(this.statueSprite ? [this.statueSprite] : [])];
  }

  /**
   * 3D view: this flat board draws the 3D board's table top, and its sprites
   * stand up there. Use this, not setStandUp, for "3D is on" (motion, looks).
   */
  setThreeD(on: boolean) {
    this.threeDView = on;
  }

  get threeD(): boolean {
    return this.threeDView;
  }

  /**
   * 3D view: tall things stand up as 3D shapes there (Board3D/look3d.ts), so the
   * flat picture leaves them out: walls, hedges, the open vent, the statue's
   * plinth, the square counters, Minesweeper clues and the sneeze and infected-reach badges. The statue's Gerald still stands up as a sprite.
   */
  setStandUp(on: boolean) {
    this.wake();
    if (this.standUp === on) return;
    this.standUp = on;
    if (this.ready) this.redraw();
  }

  /**
   * 3D view: is anything in the flat picture moving? Tweens that only move
   * standing sprites do not count (the 3D view draws those itself), and the
   * warning pulse always runs, so it counts only when something pulses.
   */
  isAnimating(): boolean {
    const standing = new Set<unknown>(this.standingSprites());
    return this.tweens.getTweens().some(t => {
      if (t === this.pulseTween) return this.pulseLayer.commandBuffer.length > 0;
      // A counter tween has no targets and may drive anything: it counts.
      const targets = (t.targets ?? []) as unknown[];
      return targets.length === 0 || !targets.every(target => standing.has(target));
    });
  }

  /** The square drawn at this cell (screen order), as last set. */
  viewAt(cell: number): SquareView | undefined {
    return this.views[cell];
  }

  /**
   * `snap`: place every piece at once, with no glide or effects. The 3D board
   * uses it when the board turns round: the camera turns instead, so pieces
   * gliding across to their new squares would cross the board twice.
   */
  setBoard(views: SquareView[], columns = 8, snap = false) {
    this.wake();
    this.views = views;
    this.columns = columns;
    if (!this.ready) return;
    this.snapping = snap;
    try {
      this.redraw();
    } finally {
      this.snapping = false;
    }
  }

  /**
   * Drag to move: the piece on `square` follows the pointer at (x, y) in scene
   * units. `over` is the square under the pointer; it gets a ring when it is a
   * legal target. Rules stay in React: this only draws.
   */
  dragPiece(square: string, x: number, y: number, over: number | null) {
    this.wake();
    if (!this.ready) return;
    const pieceId = this.views.find(view => view.square === square)?.piece?.id;
    const sprite = pieceId ? this.pieceSprites.get(pieceId) : undefined;
    this.held = pieceId ? { pieceId, square, x, y } : null;
    // A held piece's seat tag hides until the piece is back on a square.
    const tag = pieceId ? this.seatTags.get(pieceId) : undefined;
    if (tag) {
      this.stopFollowing(tag);
      tag.setVisible(false);
    }
    if (sprite) {
      this.stopTweens(sprite);
      // A tapped piece picked up for a drag: the drag's own lift takes over.
      this.tapLifts.get(sprite)?.tween?.remove();
      if (this.tapLifts.delete(sprite)) sprite.setOrigin(0.5, 0.5);
      const size = this.calm ? PIECE_PX : PIECE_PX * LIFT;
      sprite.setPosition(x, y).setDepth(DEPTH.held).setDisplaySize(size, size);
    }
    this.drawDropRing(over);
  }

  /**
   * Ends a drag. With `land`, the piece settles on that square's centre and
   * waits there for the move to come back (online it goes to the server first).
   * Without it, the piece goes back to its own square.
   */
  dropPiece(land: number | null) {
    this.wake();
    if (!this.ready) return;
    const held = this.held;
    this.drawDropRing(null);
    if (!held) return;
    const sprite = this.pieceSprites.get(held.pieceId);
    if (land === null || !sprite) {
      this.held = null;
      if (sprite) sprite.setDisplaySize(PIECE_PX, PIECE_PX);
      this.redraw();
      return;
    }
    const x = (land % this.columns) * CELL + CELL / 2;
    const y = Math.floor(land / this.columns) * CELL + CELL / 2;
    this.held = { ...held, x, y, until: Date.now() + LAND_HOLD_MS };
    sprite.setDisplaySize(PIECE_PX, PIECE_PX).setDepth(DEPTH.pieces + 0.5);
    if (this.calm) sprite.setPosition(x, y);
    else this.tweens.add({ targets: sprite, x, y, duration: 90, ease: 'Quad.easeOut' });
    // If the move never lands (refused online), the piece goes home.
    this.time.delayedCall(LAND_HOLD_MS + 20, () => {
      if (this.held?.until !== undefined && Date.now() >= this.held.until) {
        this.held = null;
        this.redraw();
      }
    });
  }

  private drawDropRing(over: number | null) {
    const ring = this.dropRing.clear();
    if (over === null || !this.views[over]?.isLegalTarget) return;
    const theme = readTheme(this.skins.board);
    const x = (over % this.columns) * CELL;
    const y = Math.floor(over / this.columns) * CELL;
    ring.fillStyle(theme.legal[0], Math.min(1, theme.legal[1] * 0.45)).fillRect(x, y, CELL, CELL);
    ring.lineStyle(4, theme.legal[0], 1).strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
  }

  /** Lava and storm warnings breathe, like their CSS versions, unless motion is reduced. */
  private syncPulse() {
    // Reduce Motion only: a board turning round (snapping) keeps its warning pulse.
    if (prefersCalm()) {
      if (this.pulseTween) {
        this.pulseTween.remove();
        this.pulseTween = null;
        this.pulseLayer.setAlpha(1);
      }
    } else if (!this.pulseTween) {
      this.pulseTween = this.tweens.add({ targets: this.pulseLayer, alpha: 0.55, duration: 750, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /**
   * Terminal board: one still image of faint characters and grid lines for
   * the whole board, drawn once per board shape. Faint enough that every
   * highlight, dot and piece reads over it.
   */
  private syncScreen() {
    this.wake();
    const pack = boardTheme(this.skins.board);
    if (!pack.glyphs) {
      this.screenImage?.setVisible(false);
      return;
    }
    const rows = Math.max(1, Math.ceil(this.views.length / this.columns));
    // Closed squares (puzzles) stay plain frame, so the shape is part of the key.
    const closed = this.views.map(view => (view.isClosed ? 1 : 0)).join('');
    const key = `terminal-screen-${this.columns}x${rows}-${closed.includes('1') ? closed : 'open'}`;
    if (!this.textures.exists(key)) {
      // Drawn once and kept, so wait for the mono font rather than bake in a fallback.
      if (!this.screenFontWait && !document.fonts.check(`500 12px ${MONO}`)) {
        this.screenFontWait = true;
        void document.fonts.ready.then(() => {
          if (this.sys.isActive()) this.syncScreen();
        });
        this.screenImage?.setVisible(false);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = CELL * this.columns;
      canvas.height = CELL * rows;
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = pack.border;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      // Each open square's edge, so closed squares keep their plain frame.
      for (let i = 0; i < this.columns * rows; i++) {
        if (this.views[i]?.isClosed) continue;
        ctx.strokeRect((i % this.columns) * CELL + 0.5, Math.floor(i / this.columns) * CELL + 0.5, CELL - 1, CELL - 1);
      }
      ctx.fillStyle = pack.label;
      ctx.font = `500 12px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const glyphs = '.:-=+*01';
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < this.columns * rows; i++) {
        if (this.views[i]?.isClosed) continue;
        const x = (i % this.columns) * CELL;
        const y = Math.floor(i / this.columns) * CELL;
        for (let gy = 0; gy < 4; gy++) {
          for (let gx = 0; gx < 4; gx++) {
            if (rand() > 0.38) continue;
            ctx.globalAlpha = 0.1 + rand() * 0.1;
            ctx.fillText(glyphs[Math.floor(rand() * glyphs.length)], x + CELL * (0.125 + gx * 0.25), y + CELL * (0.125 + gy * 0.25));
          }
        }
      }
      this.textures.addCanvas(key, canvas);
    }
    if (!this.screenImage) this.screenImage = this.add.image(0, 0, key).setOrigin(0).setDepth(DEPTH.screen);
    else if (this.screenImage.texture.key !== key) this.screenImage.setTexture(key);
    this.screenImage.setVisible(true);
  }

  /** Spoiler marks on the last picture; null before the first. */
  private shownSpoilers: Set<string> | null = null;

  private redraw() {
    this.wake();
    // Animation Speed (Settings): every tween on this board runs at this rate. Timers that are
    // not motion (idle loops, the dropped-piece hold) keep their own time, and so does the
    // warning pulse (its own timeScale cancels the board's, so it breathes as the page's does).
    this.tweens.timeScale = 1 / motionScale();
    this.syncPulse();
    if (this.pulseTween) this.pulseTween.timeScale = motionScale();
    this.syncScreen();
    const theme = readTheme(this.skins.board);
    const enamel = this.threeD && this.skins.board === 'harbour' && !document.body.classList.contains('high-contrast');
    for (const inlay of this.inlays) inlay?.setVisible(false);
    if (enamel) {
      theme.light = 0xe3c8a3;
      theme.dark = 0x423837;
      theme.legal = [0xffc344,1];
      theme.lastMove = [0xc88528,.86];
      theme.selected = [0xffb629,1];
    }
    const g = this.squareLayer.clear();
    const tiles = this.tileLayer.clear();
    const fog = this.fogLayer.clear();
    const pulse = this.pulseLayer.clear();
    this.stormLayer.clear();
    const marks = this.markLayer.clear();
    const badges = this.badgeLayer.clear();
    for (const label of this.labels) label.destroy();
    this.labels = [];
    const seenPieces = new Set<string>();
    const seenGerald = new Set<string>();
    const seenTags = new Set<string>();
    let seenStatue = false;
    const cues: [SquareView, number, number][] = [];

    this.fogShape = `${this.columns}x${this.views.length}`;
    /** Spoiler Alert marks drawn this time, by square: a new one gets a ping (below). */
    const spoilerMarks = new Map<string, [number, number]>();
    this.views.forEach((view, index) => {
      const x = (index % this.columns) * CELL;
      const y = Math.floor(index / this.columns) * CELL;
      const cx = x + CELL / 2;
      const cy = y + CELL / 2;

      // A highlight replaces the square colour and is
      // tinted over the dark frame, not over the square.
      const overlay = view.isInCheck ? theme.check : view.isSelected ? theme.selected : view.isLastMove ? theme.lastMove : null;
      if (view.isClosed) {
        // Outside this board's shape: the frame with faint hatching, so it
        // never reads as a dark square.
        g.fillStyle(0x070503, 1).fillRect(x, y, CELL, CELL);
        g.lineStyle(1, 0xc8973a, 0.12);
        // Width 0: a faint 1px hatch can't spill, and unclipped it runs on across closed squares.
        stripes(g, x, y, 10, 1, 0);
        return;
      }
      if (overlay) {
        g.fillStyle(theme.frame, 1).fillRect(x, y, CELL, CELL);
        g.fillStyle(overlay[0], overlay[1]).fillRect(x, y, CELL, CELL);
      } else {
        g.fillStyle(view.isLight ? theme.light : theme.dark, 1).fillRect(x, y, CELL, CELL);
      }

      if (enamel) {
        if (!overlay && this.textures.exists('stone')) {
          // Alternate crops of the two stones so veins run across the tiles.
          const frame = (index % 4) + (Math.floor(index / this.columns) % 4)*8
            + (view.isFrozenZone ? 36 : view.isLight ? 0 : 4);
          const tile = this.inlays[index] ??= this.add.image(cx,cy,'stone',frame).setDisplaySize(CELL,CELL).setDepth(.25);
          tile.setFrame(frame).setPosition(cx,cy).setVisible(true).setAlpha(view.isFrozenZone ? (view.isLight ? .27 : .92) : view.isLight ? .30 : .70);
        }
        g.fillStyle(0xffffff,.24).fillRect(x,y,CELL,1.6);
        g.fillStyle(0x291519,.18).fillRect(x,y+CELL-2,CELL,2).fillRect(x,y,1,CELL);
      }
      this.drawTile(view, x, y, tiles, pulse, view.isLight ? theme.light : theme.dark);
      if (view.statue) {
        seenStatue = true;
        this.drawStatue(tiles, x, y);
      }
      // Fog of war: dark, with a faint grain so the board still reads.
      if (view.isHidden) {
        // A square fogging over fades its fog in (fog cards); the static fog takes over once it is done.
        if (!this.fogFade(view.square, x, y, 'in')) fogFill(fog, x, y);
        this.drawFogMarks(index, x, y);
      } else {
        this.fogFade(view.square, x, y, 'out');
      }
      if (view.blindSpot) this.drawBlindSpotEdges(index, x, y);
      if (view.smoke) this.drawSmoke(x, y);
      if (view.ice) this.drawIce(x, y);
      if (view.tide) this.drawTide(view.tide, x, y);
      if (view.cropCircle) this.drawCrop(view.cropCircle, x, y);
      if (view.fairyRing) this.drawFairyRing(view.fairyRing.active, x, y);
      if (view.portal) this.drawPortal(view.portal, cx, cy);
      for (const flow of view.flow ?? []) this.drawFlow(flow, cx, cy);
      if (view.lavaNext) this.drawLavaNext(x, y);
      if (view.lit) this.drawLit(x, y);
      // Drawn over the fog: they are about squares you cannot see.
      if (view.footprint) this.drawFootprints(x, y);
      if (view.forecast) this.drawForecast(x, y);
      if (view.taxed) this.drawTaxed(x, y);
      if (view.respawnNext) this.drawRespawnNext(cx, cy);
      if (view.wall && !this.standUp) this.drawWall(x, y);
      if (view.hedge !== undefined && !this.standUp) this.drawHedge(view.hedge, x, y);
      if (view.houseBarrier === 'crayon') this.drawCrayonWall(x, y);
      if (view.houseBarrier === 'ghost') this.drawGhostPawn(x, y);
      if (view.houseSquare) this.drawHouseSquare(view.houseSquare, x, y, !!view.piece || !!view.houseBarrier);
      if (view.compost) this.drawCompost(x, y);
      if (view.seedling !== undefined) this.drawSeedling(view.seedling, x, y);
      // Drawn over the fog: both players always see the flock (like the eye).
      if (view.flock) this.drawFlock(view.flock, x, y);
      if (view.confession) this.drawConfession(view.confession, cx, cy);
      if (view.spoiler) {
        this.drawSpoiler(cx, cy);
        // By side and square: another side's mark landing where one stood is a new mark.
        spoilerMarks.set(`${view.spoiler}:${view.square}`, [cx, cy]);
      }
      if (view.mirrorEdge) this.drawMirrorEdge(view.mirrorEdge === 'right' ? x + CELL : x, y);
      // Drawn over the fog: both players always see the eye and the Roomba.
      if (view.surveillance) this.drawEye(cx, cy);
      if (view.roomba) this.drawRoomba(view.roomba, cx, cy);
      if (view.quake) this.drawQuake(view.quake, cx, cy);
      if (view.burst) this.playBurst(view, cx, cy);
      // Played once the pieces are placed, so a cue can find the piece it moves.
      if (view.cue) cues.push([view, cx, cy]);

      if (view.isLegalTarget) {
        if (enamel) {
          marks.lineStyle(7,0x211624,.9);
          marks.strokeCircle(cx,cy,view.piece || view.statue ? CELL/2 - 4 : CELL*.15);
        }
        marks.fillStyle(theme.legal[0], theme.legal[1]);
        marks.lineStyle(4, theme.legal[0], theme.legal[1]);
        if (view.piece || view.statue) marks.strokeCircle(cx, cy, CELL / 2 - 4);
        else marks.fillCircle(cx, cy, CELL * 0.15);
        // A dot means legal, not safe. A flame-coloured warning on its own
        // dark field survives both the accessibility palette and the tilt.
        if (view.tileEffects.includes('lava')) {
          marks.fillStyle(0x170d0a, 1).fillCircle(cx, cy, 15);
          marks.lineStyle(3, 0xffd788, 1).strokeCircle(cx, cy, 15);
          marks.fillStyle(0xffdfa1, 1).fillRect(cx - 2.5, cy - 10, 5, 12).fillCircle(cx, cy + 7, 3);
        }
      }

      if (!view.piece) return;
      const piece = view.piece;
      const worn = getPieceMarkers(piece);
      // Keyed by piece id so a piece keeps its sprite as it moves (ready for tweens later).
      seenPieces.add(piece.id);
      // Shell Game: the opponent's cups are drawn as cups.
      const shown = shownLook(view) ?? piece.type;
      // Hatoful Gambit Style: a perch under each Pigeon of the side that owns the card.
      const perchLook = shown === 'pigeon' ? this.looks.pigeons?.[piece.color] : undefined;
      const perch = perchLook ? this.drawPerch(perchLook, cx, y, Boolean(this.looks.gold?.pigeons?.[piece.color])) : undefined;
      // Invisibility Cloak Style: only on the viewer's own hidden pieces (view.unseen), so the opponent never sees it.
      if (view.unseen && this.looks.cloak) this.drawCloak(this.looks.cloak, x, y, Boolean(this.looks.gold?.cloak));
      const side = sideSkinFor(this.skins, piece.color, piece.seat);
      this.loadLazySheet(pieceSetFor(side, shown), shown, piece.color);
      const texture = this.textureFor(pieceSetFor(side, shown), shown, piece.color);
      // The piece's sprite, so Gerald can ride its hop (below).
      let mount: Phaser.GameObjects.Image | undefined;
      if (!texture) {
        this.labels.push(
          this.add.text(cx, cy, PIECE_GLYPHS[shown] ?? '?', {
            fontFamily: 'serif',
            fontSize: '52px',
            color: piece.color === 'white' ? '#f2ead8' : '#2a1c0e',
            stroke: piece.color === 'white' ? '#18120a' : '#c8a870',
            strokeThickness: 3,
          }).setOrigin(0.5).setDepth(DEPTH.pieces).setAlpha(view.ghost ? 0.55 : 1),
        );
      } else {
        let sprite = this.pieceSprites.get(piece.id);
        if (!sprite) {
          sprite = this.add.image(0, 0, texture).setDepth(DEPTH.pieces).setDisplaySize(PIECE_PX, PIECE_PX);
          if (this.threeD) this.cameras.main.ignore(sprite);
          this.pieceSprites.set(piece.id, sprite);
        }
        mount = sprite;
        this.takenSides.set(sprite, { color: piece.color, pieces: side.pieces });
        const held = this.held;
        const holding = held && held.pieceId === piece.id && held.square === view.square
          && (held.until === undefined || Date.now() < held.until);
        if (holding) {
          // Dragged, or dropped and waiting: stay where the player put it.
          if (held.until === undefined) sprite.setPosition(held.x, held.y).setDepth(DEPTH.held);
        } else {
          const dropped = held?.pieceId === piece.id;
          if (dropped) this.held = null;
          this.noteSquare(sprite, index);
          this.placeSprite(sprite, cx, cy, texture, piece.color, side, !dropped, movesWithHop(view), shown === 'knight', view.burst?.kind === 'yeet' && !!view.burst.from);
        }
        // A hopping Pigeon's perch waits for it to land (hopSprite shows it). Reduce Motion never hops, so it shows at once.
        if (perch && this.hops.has(sprite)) {
          perch.setAlpha(0);
          this.perchWaits.set(sprite, perch);
        } else {
          this.perchWaits.delete(sprite);
        }
        this.syncTapLift(sprite, piece.id, cx, cy, view.isSelected && !holding && !view.frozenPiece && !this.spriteSheets.has(texture));
        // Pigeon Set: a King in check panics, a picked piece stands proud, the rest breathe.
        // 2v1: a frozen pigeon holds still. A piece gliding to a new look (a promotion) keeps playing until it lands.
        if (this.spriteSheets.has(texture)) {
          this.setSpriteLoop(sprite, pickLoop(view, shown), view.frozenPiece === true);
        } else if (!this.spriteSheets.has(sprite.texture.key)) {
          this.spriteAnims.delete(sprite);
          this.stillSprites.delete(sprite);
        }
        // A mated King lies on its side; any other piece stands up (a replay can step back).
        this.settleTurn(sprite, view);
        // Your own Ghosts are faded; the opponent sees them solid.
        // 2v1: frozen pieces turn icy and pale, with a short freeze or thaw unless motion is reduced.
        const frozen = view.frozenPiece === true;
        const alpha = view.ghost ? 0.55 : frozen ? 0.7 : 1;
        const wasFrozen = this.frozenIds.has(piece.id);
        if (frozen) {
          this.frozenIds.add(piece.id);
          sprite.setTint(0xb8dcff);
        } else {
          this.frozenIds.delete(piece.id);
          sprite.clearTint();
        }
        if (frozen !== wasFrozen) {
          // A freeze and a thaw close together must not race: drop the old fade first.
          this.fadeTweens.get(piece.id)?.remove();
          this.fadeTweens.delete(piece.id);
          if (!this.calm) {
            this.fadeTweens.set(piece.id, this.tweens.add({ targets: sprite, alpha: { from: frozen ? 1 : 0.7, to: alpha }, duration: 220, ease: 'Quad.easeOut', onComplete: () => this.fadeTweens.delete(piece.id) }));
          } else {
            sprite.setAlpha(alpha);
          }
        } else if (!this.fadeTweens.has(piece.id)) {
          sprite.setAlpha(alpha);
        }
      }
      // A red glow under Traitors and Berserkers. Drawn as shapes, not WebGL
      // effects: some phone browsers render those effects as solid boxes.
      if (worn.traitor) glow(tiles, cx, cy, CELL * 0.46, 0xff2828, 0.75);
      else if (view.tell === 0) glow(tiles, cx, cy, CELL * 0.44, 0x3ad0ff, 0.7);
      else if (worn.berserker) glow(tiles, cx, cy, CELL * 0.42, 0xd64a2c, 0.6);

      if (worn.gerald) {
        seenGerald.add(piece.id);
        const look = geraldSprite(side.companion).key;
        let bird = this.geraldSprites.get(piece.id);
        if (bird && bird.texture.key !== look) bird.setTexture(look);
        if (!bird) {
          bird = this.add.image(0, 0, look).setDepth(DEPTH.badges);
          bird.setScale((CELL * 0.62) / bird.width);
          bird.setData('to', `${x + CELL * 0.19},${y + CELL * 0.16}`);
          this.geraldSprites.set(piece.id, bird);
          // He lands from above, like the DOM version.
          if (this.calm) {
            bird.setPosition(x + CELL * 0.19, y + CELL * 0.16);
          } else {
            // He drops from a little above his seat (kept as lift, so on the 3D board he falls, not slides).
            const seatY = y + CELL * 0.16;
            const drop = CELL * 0.14;
            bird.setPosition(x + CELL * 0.19, seatY).setAlpha(0);
            this.raise(bird, seatY, drop);
            // Tweens his alpha (so killing his tweens stops it) and follows it down.
            const landing = bird;
            this.tweens.add({
              targets: landing,
              alpha: 1,
              duration: 280,
              ease: 'Cubic.easeOut',
              onUpdate: () => {
                const k = 1 - landing.alpha;
                this.raise(landing, seatY, drop * k);
              },
              onComplete: () => landing.setData(LIFT_KEY, 0).setY(seatY),
            });
          }
        } else {
          // He rides along with his piece instead of jumping ahead of it.
          const bx = x + CELL * 0.19;
          const by = y + CELL * 0.16;
          const to = `${bx},${by}`;
          if (bird.getData('to') !== to) {
            bird.setData('to', to);
            this.tweens.killTweensOf(bird);
            bird.setData(LIFT_KEY, 0);
            bird.setAlpha(1);
            if (this.calm) bird.setPosition(bx, by);
            // A hop, or on the 3D board any move that lifts (a Knight's arc, a throw): he rides it.
            else if (mount && (this.hops.has(mount) || (this.threeD && this.isMoving(mount)))) this.rideHop(bird, mount, cx, cy, bx - cx, by - cy);
            else this.tweens.add({ targets: bird, x: bx, y: by, duration: MOVE_MS, ease: 'Quad.easeOut' });
          }
        }
      }

      // 2v1 (#313): the seat letter in the bottom-left corner. Yours is a solid
      // navy tag, your friend's is white with a navy edge, so the two differ by
      // letter and by fill, never by hue alone, on any piece set.
      // The tag rides with its piece (#313): it follows the sprite's own
      // move, so it never reaches the new square before the piece does.
      if (view.seatBadge) {
        seenTags.add(piece.id);
        this.placeSeatTag(piece.id, view.seatBadge.seat, view.seatBadge.mine, x + 3, y + CELL - 3 - SEAT_TAG_PX, cx, cy);
      }

      // Sus: a ? badge so the owner knows which piece is disguised.
      // Invisibility Cloak, Camouflage: a ○ badge on the owner's piece the opponent cannot see.
      const badgeMarks = [...worn.marks, ...(view.susAs ? ['?'] : []), ...(view.unseen ? ['○'] : []), ...(view.cup === 'own' ? ['U'] : []), ...(view.tell ? [String(view.tell)] : []), ...(view.napkinMark ? [view.napkinMark] : [])];
      // House Rules: the rule's own telegraph on the piece (a sash, a frost ring, a fort...), in the enemy's colour.
      if (view.housePiece) this.drawHousePiece(badges, view.housePiece, x, y, badgeMarks.length);
      badgeMarks.forEach((mark, i) => {
        // Two-character marks (an Egg's count) get a wider badge.
        const bw = mark.length > 1 ? 26 : 18;
        const bx = x + CELL - 3 - bw;
        const by = y + 3 + i * 20;
        const hot = mark === 'B' ? 0x8a2410 : mark === '!' ? 0xc41e1e : 0xf5e8c0;
        badges.fillStyle(hot, 0.97).fillRect(bx, by, bw, 18);
        badges.lineStyle(1, 0x18120a, 0.5).strokeRect(bx, by, bw, 18);
        this.labels.push(
          this.add.text(bx + bw / 2, by + 9, mark, {
            // Chess glyphs (the Amazon's ♞) draw small in the mono font, so they get a size up.
            fontFamily: CHESS_GLYPH.test(mark) ? 'serif' : MONO,
            fontSize: CHESS_GLYPH.test(mark) ? '20px' : '12px',
            color: hot === 0xf5e8c0 ? '#18120a' : '#fff2de',
          }).setOrigin(0.5).setDepth(DEPTH.marks),
        );
      });
    });

    this.wasHidden = { shape: this.fogShape, squares: new Set(this.views.filter(view => view.isHidden).map(view => view.square)) };
    for (const [view, cx, cy] of cues) this.playCue(view, cx, cy);
    // Spoiler Alert: a mark that comes into view rings once in its gold, so both players see which
    // piece must move next (placed, or coming out of fog or the dark). Not on the first picture;
    // none with Reduce Motion. A snapped board (turning round) rings it on its next picture.
    if (!this.snapping) {
      for (const key of newSpoilerMarks(this.shownSpoilers, spoilerMarks.keys())) {
        if (this.calm) break;
        const [cx, cy] = spoilerMarks.get(key)!;
        this.playRing(cx, cy, SPOILER_GOLD);
      }
      this.shownSpoilers = new Set(spoilerMarks.keys());
    }

    for (const [id, sprite] of this.pieceSprites) {
      if (!seenPieces.has(id)) {
        this.pieceSprites.delete(id);
        this.tapLifts.get(sprite)?.tween?.remove();
        if (this.tapLifts.delete(sprite)) sprite.setOrigin(0.5, 0.5);
        this.tapWanted.delete(sprite);
        const at = this.spriteSquares.get(sprite);
        this.removeSprite(sprite, isCaptureRemoval(at === undefined ? undefined : this.views[at]));
      }
    }
    for (const [id, tag] of this.seatTags) {
      if (!seenTags.has(id)) {
        this.seatTags.delete(id);
        this.removeSeatTag(tag);
      }
    }
    for (const [id, bird] of this.geraldSprites) {
      if (!seenGerald.has(id)) {
        this.geraldSprites.delete(id);
        this.removeGerald(bird);
      }
    }
    if (!seenStatue && this.statueSprite) {
      this.statueSprite.destroy();
      this.statueSprite = null;
    }
  }

  /**
   * 2v1 (#313): a seat letter in the piece's bottom-left corner. Yours is a
   * solid navy tag, your friend's is white with a navy edge, so the two
   * differ by letter and by fill, never by hue alone. While the piece's
   * sprite moves, the tag copies its position each frame after the tween
   * steps, so both land together. Reduce Motion: it is just placed.
   */
  private placeSeatTag(id: string, seat: string, mine: boolean, bx: number, by: number, cx: number, cy: number) {
    const look = `${seat}:${mine}`;
    let tag = this.seatTags.get(id);
    if (!tag || tag.getData('look') !== look) {
      if (tag) this.stopFollowing(tag);
      tag?.destroy();
      const box = this.add.graphics();
      box.fillStyle(mine ? 0x1f5590 : 0xffffff, 0.97).fillRect(0, 0, SEAT_TAG_PX, SEAT_TAG_PX);
      box.lineStyle(2, 0x0d233c, 0.95).strokeRect(0, 0, SEAT_TAG_PX, SEAT_TAG_PX);
      const letter = this.add.text(SEAT_TAG_PX / 2, SEAT_TAG_PX / 2, seat, {
        fontFamily: MONO, fontSize: '15px', fontStyle: 'bold', color: mine ? '#ffffff' : '#0d233c',
      }).setOrigin(0.5);
      // Badge depth, like the old drawn tag: a capture ring stays on top of it.
      tag = this.add.container(bx, by, [box, letter]).setDepth(DEPTH.badges);
      tag.setData('look', look);
      this.seatTags.set(id, tag);
    }
    // Hidden while its piece is held in a drag or waits to land.
    tag.setVisible(this.held?.pieceId !== id);
    const to = `${bx},${by}`;
    if (tag.getData('to') === to) return;
    tag.setData('to', to);
    this.stopFollowing(tag);
    const sprite = this.pieceSprites.get(id);
    const moving = sprite && (sprite.x !== cx || sprite.y !== cy) && this.isMoving(sprite);
    if (this.calm || !sprite || !moving) {
      tag.setPosition(bx, by);
      return;
    }
    // Copy the sprite after its tween has stepped this frame (postupdate), so
    // the tag is never a frame ahead of or behind the piece.
    const dx = bx - cx;
    const dy = by - cy;
    const follow = () => {
      if (!tag!.active) {
        this.stopFollowing(tag!);
        return;
      }
      if (sprite.active && this.isMoving(sprite)) {
        tag!.setPosition(sprite.x + dx, sprite.y + dy);
        return;
      }
      tag!.setPosition(bx, by);
      this.stopFollowing(tag!);
    };
    tag.setData('follow', follow);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
    follow();
  }

  /** Stops a seat tag copying its piece's move. */
  private stopFollowing(tag: Phaser.GameObjects.Container) {
    const follow = tag.getData('follow') as (() => void) | undefined;
    if (follow) this.events.off(Phaser.Scenes.Events.POST_UPDATE, follow);
    tag.setData('follow', undefined);
  }

  /** A seat tag goes with its piece: it fades with the piece's own removal. */
  private removeSeatTag(tag: Phaser.GameObjects.Container) {
    this.stopFollowing(tag);
    this.tweens.killTweensOf(tag);
    if (this.calm) {
      tag.destroy();
      return;
    }
    this.tweens.add({ targets: tag, alpha: 0, duration: SEAT_TAG_FADE_MS, onComplete: () => tag.destroy() });
  }

  /** Gerald flies off: he rises and fades, the reverse of his landing. */
  private removeGerald(bird: Phaser.GameObjects.Image) {
    this.tweens.killTweensOf(bird);
    bird.setData(LIFT_KEY, 0);
    if (this.calm) {
      bird.destroy();
      return;
    }
    // He rises (kept as lift, so on the 3D board he flies up, not away across the board).
    const seatY = bird.y;
    const rise = CELL * 0.14;
    // From wherever his fade stands (a landing cut short), so he never jumps.
    const from = bird.alpha || 1;
    this.tweens.add({
      targets: bird,
      alpha: 0,
      duration: 200,
      ease: 'Cubic.easeIn',
      onUpdate: () => {
        const k = 1 - bird.alpha / from;
        this.raise(bird, seatY, rise * k);
      },
      onComplete: () => bird.destroy(),
    });
  }

  /** MOD-A016: a stone plinth with a grey Gerald on top. */
  private drawStatue(tiles: Phaser.GameObjects.Graphics, x: number, y: number) {
    const cx = x + CELL / 2;
    if (!this.standUp) {
      tiles.fillStyle(0x6e6a64, 1).fillRect(x + CELL * 0.18, y + CELL * 0.66, CELL * 0.64, CELL * 0.2);
      tiles.fillStyle(0x8e8a82, 1).fillRect(x + CELL * 0.24, y + CELL * 0.58, CELL * 0.52, CELL * 0.1);
      tiles.lineStyle(2, 0x2a2622, 0.8).strokeRect(x + CELL * 0.18, y + CELL * 0.66, CELL * 0.64, CELL * 0.2);
    }
    if (!this.statueSprite) {
      this.statueSprite = this.add.image(0, 0, 'gerald').setDepth(DEPTH.pieces);
      this.statueSprite.setScale((CELL * 0.6) / this.statueSprite.width).setTint(0xb4b0a8);
    }
    this.statueSprite.setPosition(cx, y + CELL * 0.36);
  }

  private drawTile(
    view: SquareView,
    x: number,
    y: number,
    tiles: Phaser.GameObjects.Graphics,
    pulse: Phaser.GameObjects.Graphics,
    squareColor: number,
  ) {
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    if (view.isFrozenZone) tiles.fillStyle(0x96cdff, 0.2).fillRect(x, y, CELL, CELL);
    // 2v1: a frozen piece (its friend is out) sits on ice.
    if (view.frozenPiece) {
      tiles.fillStyle(0x96cdff, 0.35).fillRect(x, y, CELL, CELL);
      tiles.lineStyle(3, 0x5fa8e8, 0.9).strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
    }
    if (view.isShaft) {
      glow(tiles, cx, cy, CELL * 0.6, 0x1e1812, 0.9);
      tiles.fillStyle(0x050403, 1).fillCircle(cx, cy, CELL * 0.3);
    }
    if (view.ventOpen) {
      // An open vent: a dark grate that pieces may cross or land on. The 3D board stands its
      // own raised rim around it (look3d.ts), so there only the grate is drawn (3D audit).
      const r = CELL * 0.3;
      tiles.fillStyle(0x1e1812, 0.55).fillCircle(cx, cy, r);
      if (!this.standUp) {
        // A light rim under the dark ring, so the grate reads on dark squares and night skins.
        tiles.lineStyle(6, 0xf5e8c0, 0.75).strokeCircle(cx, cy, r);
        tiles.lineStyle(3, 0x0b0907, 0.9).strokeCircle(cx, cy, r);
      }
      tiles.lineStyle(2, 0x0b0907, 0.8);
      for (const dy of [-0.5, 0, 0.5]) {
        const half = Math.sqrt(1 - dy * dy) * r * 0.85;
        tiles.lineBetween(cx - half, cy + dy * r, cx + half, cy + dy * r);
      }
    }
    if (view.storm === 'active') {
      // A solid dark base first: the 3D board draws this picture with Phaser's canvas renderer,
      // which skips gradient fills, and without it a lost square was a pale smudge (3D audit).
      tiles.fillStyle(0x20242f, 1).fillRect(x, y, CELL, CELL);
      tiles.fillGradientStyle(0x2a2f3d, 0x2a2f3d, 0x161922, 0x161922, 1).fillRect(x, y, CELL, CELL);
      glow(tiles, x + CELL * 0.3, y + CELL * 0.35, CELL * 0.32, 0x96a0be, 0.55);
      glow(tiles, x + CELL * 0.7, y + CELL * 0.6, CELL * 0.36, 0x7882a5, 0.5);
    } else if (view.storm === 'warning') {
      pulse.lineStyle(5 * this.tilt.stroke, 0x788cbe, 0.5);
      stripes(pulse, x, y, 11 * this.tilt.stripe, -1, 5 * this.tilt.stroke);
      // A piece covers most of the stripes, so the corners carry the warning too: still,
      // solid brackets over the stripes, navy or light, whichever stands out on this square.
      this.drawStormCorners(x, y, squareColor);
    }
    if (view.isSwamp) {
      tiles.fillStyle(0x5c8c3c, 0.32).fillRect(x, y, CELL, CELL);
      this.labels.push(
        this.add.text(x + 5, y + CELL - 4, '≈', { fontFamily: MONO, fontSize: '15px', color: 'rgba(196,230,150,0.85)' })
          .setOrigin(0, 1).setDepth(DEPTH.tileIcons),
      );
    }
    if (view.mineClue !== undefined && !this.standUp) {
      // Minesweeper: a dark pill in the top-left corner (piece badges use the top-right) with the number of mines touching this square.
      // In 3D it stands up as a badge instead (look3d.ts).
      const r = CELL * 0.15;
      const px = x + r + 3, py = y + r + 3;
      const goldMines = Boolean(this.looks.gold?.mines);
      if (this.looks.mines === 'flowers') {
        // Flower Field: the same dark disc and number, with petals round it.
        // Mastery 5 gold: two of the five petals gold on a dark edge; the rest stay pink.
        const look = MINES_LOOKS.flowers;
        const half = Math.ceil(r * 1.6);
        this.stamp(goldMines ? 'look:flower:gold' : 'look:flower', half * 2, half * 2, g => {
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (Math.PI * 2 * i) / 5;
            const px2 = half + Math.cos(a) * r * 0.95, py2 = half + Math.sin(a) * r * 0.95;
            if (goldMines && (i === 1 || i === 4)) {
              g.fillStyle(hex(GOLD_LOOK.edge), 1).fillCircle(px2, py2, r * 0.5 + 1.5);
              g.fillStyle(hex(GOLD_LOOK.gold), 1).fillCircle(px2, py2, r * 0.5);
            } else {
              g.fillStyle(hex(look.petal), 0.95).fillCircle(px2, py2, r * 0.5);
            }
          }
          g.fillStyle(hex(look.disc), 0.95).fillCircle(half, half, r);
        }, px, py, DEPTH.tiles);
      } else {
        tiles.fillStyle(0x0c1f3a, 0.85).fillCircle(px, py, r);
        if (goldMines) {
          // Classic, Mastery 5 gold: a gold ring on a dark edge round the same disc, kept inside the square.
          tiles.lineStyle(4, hex(GOLD_LOOK.edge), 1).strokeCircle(px, py, r + 1);
          tiles.lineStyle(2, hex(GOLD_LOOK.gold), 1).strokeCircle(px, py, r + 1);
        }
      }
      this.labels.push(
        this.add.text(px, py, String(view.mineClue), { fontFamily: MONO, fontSize: '14px', fontStyle: 'bold', color: MINE_COLORS[view.mineClue] ?? '#ffffff' })
          .setOrigin(0.5, 0.5).setDepth(DEPTH.tileIcons),
      );
    }
    if (view.noFlyZone) {
      tiles.lineStyle(6, 0xd64034, 0.22);
      stripes(tiles, x, y, 12, 1, 6);
    }
    if (view.quietZone) {
      const inset = CELL * 0.04;
      tiles.fillStyle(0xaa6ee6, 0.18).fillRect(x + inset, y + inset, CELL - inset * 2, CELL - inset * 2);
      tiles.lineStyle(2, 0xdcaaff, 0.85).strokeRect(x + inset, y + inset, CELL - inset * 2, CELL - inset * 2);
    }
    if (view.tileEffects.includes('infected')) {
      tiles.fillStyle(0x4e5a22, 0.45).fillRect(x, y, CELL, CELL);
      for (const [sx, sy, r] of SPORES) {
        glow(tiles, x + CELL * sx, y + CELL * sy, CELL * r, 0xb4d25a, 0.7);
      }
      this.labels.push(
        this.add.text(x + 5, y + 3, '✱', { fontFamily: MONO, fontSize: '13px', color: 'rgba(214,240,140,0.95)' })
          .setOrigin(0, 0).setDepth(DEPTH.tileIcons),
      );
    }
    if (view.pigeonHop) {
      // Dashed ring with a target dot: a Pigeon lands here next move. Yellow over a dark edge,
      // or a Hatoful Gambit Style's colour over its edge, so it reads on every square.
      const steps = 12;
      const style = this.looks.pigeons?.[view.pigeonHop];
      const look = style ? PIGEON_LOOKS[style] : PIGEON_HOP_LOOK;
      // Mastery 5 gold: the ring keeps its Style colour; a gold star takes the target dot's place.
      const goldHop = Boolean(style && this.looks.gold?.pigeons?.[view.pigeonHop]);
      this.stamp(`look:hop:${style ?? 'base'}${goldHop ? ':gold' : ''}${this.tilt.stroke === 1 ? '' : `:x${this.tilt.stroke}`}`, CELL, CELL, g => {
        for (const [width, color] of [[6, hex(look.edge)], [3, hex(look.ring)]] as const) {
          g.lineStyle(width * this.tilt.stroke, color, 0.95);
          for (let i = 0; i < steps; i += 2) {
            g.beginPath();
            g.arc(CELL / 2, CELL / 2, CELL * 0.36, (i / steps) * Math.PI * 2, ((i + 1) / steps) * Math.PI * 2);
            g.strokePath();
          }
        }
        if (goldHop) {
          goldStar(g, CELL / 2, CELL / 2, CELL * 0.09);
        } else {
          g.fillStyle(hex(look.edge), 0.95).fillCircle(CELL / 2, CELL / 2, CELL * 0.08);
          g.fillStyle(hex(look.ring), 0.9).fillCircle(CELL / 2, CELL / 2, CELL * 0.06);
        }
      }, cx, cy, DEPTH.tiles);
    }
    if (view.crownOrder) {
      const inset = CELL * 0.12;
      const size = CELL - inset * 2;
      for (let i = 0; i < 4; i++) {
        // Dashed gold frame: two dashes per side.
        const t = (i % 2) * (size / 2);
        tiles.lineStyle(3 * this.tilt.stroke, 0xc8902a, 1);
        tiles.lineBetween(x + inset + t + 4, y + inset, x + inset + t + size / 2 - 4, y + inset);
        tiles.lineBetween(x + inset + t + 4, y + CELL - inset, x + inset + t + size / 2 - 4, y + CELL - inset);
        tiles.lineBetween(x + inset, y + inset + t + 4, x + inset, y + inset + t + size / 2 - 4);
        tiles.lineBetween(x + CELL - inset, y + inset + t + 4, x + CELL - inset, y + inset + t + size / 2 - 4);
      }
      this.labels.push(
        this.add.text(cx, cy, '♔', { fontFamily: 'serif', fontSize: '34px', color: 'rgba(200,144,42,0.8)' })
          .setOrigin(0.5).setDepth(DEPTH.tileIcons),
      );
    }
    if (view.sneezeIn !== undefined && !this.standUp) {
      // Bless You: moves left before a sneeze, top-left (the top-right is for other badges). Red when it is the next one.
      // In 3D it stands up by the piece instead (look3d.ts).
      this.labels.push(
        this.add.text(x + 5, y + 3, String(view.sneezeIn), {
          fontFamily: MONO, fontSize: '13px', fontStyle: 'bold',
          color: '#ffffff', backgroundColor: view.sneezeIn === 1 ? 'rgba(170,24,20,0.95)' : 'rgba(20,33,61,0.85)',
          padding: { x: 3, y: 1 },
        }).setOrigin(0, 0).setDepth(DEPTH.badges),
      );
    }
    if (view.infectedReach !== undefined && !this.standUp) {
      // In 3D it stands up by the piece instead (look3d.ts).
      this.labels.push(
        this.add.text(x + CELL - 5, y + 3, String(view.infectedReach), {
          fontFamily: MONO, fontSize: '13px', fontStyle: 'bold', color: '#e6f5a0', backgroundColor: 'rgba(30,36,10,0.85)',
          padding: { x: 3, y: 1 },
        }).setOrigin(1, 0).setDepth(DEPTH.badges),
      );
    }
    if (view.tileEffects.includes('lava')) {
      const inset = CELL * 0.1;
      const size = CELL - inset * 2;
      // A solid cracked bed is dangerous even at the dimmest point of the pulse.
      // A selected piece or King in check keeps its square tint through the rock.
      const style = this.looks.lava ?? 'magma';
      const look = LAVA_LOOKS[style];
      const lit = view.isInCheck || view.isSelected;
      tiles.fillStyle(hex(look.bed), lit ? 0.5 : look.bedAlpha).fillRect(x + inset, y + inset, size, size);
      // Reuse one texture per palette. Rotate by square, stable between turns.
      const fissures = this.stamp(`lava:fissures:${style}`, CELL, CELL, g => {
        const seam = (width: number, points: number[]) => {
          for (const [scale, color, alpha] of [[2.7, look.mid, 0.36], [1.4, look.mid, 1], [0.7, look.hot, 1]] as const) {
            g.lineStyle(width * scale, hex(color), alpha);
            g.beginPath().moveTo(points[0], points[1]);
            for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
            g.strokePath();
          }
        };
        seam(4, [9, 54, 27, 47, 33, 35, 49, 32, 57, 16, 70, 11]);
        seam(3, [24, 10, 22, 22, 33, 35]);
        seam(3, [27, 47, 39, 57, 41, 70]);
        seam(2, [10, 27, 22, 22]);
        seam(3, [49, 32, 56, 43, 70, 46]);
        seam(2, [39, 57, 51, 54, 56, 43]);
      }, cx, cy, DEPTH.tiles);
      fissures.setAngle(((view.square.charCodeAt(0) + 3 * view.square.charCodeAt(1)) % 4) * 90);
      glow(pulse, cx, cy, CELL * 0.4, hex(look.mid), 0.43);
      // Outer glow, then the hot rim.
      for (let i = 4; i >= 1; i--) {
        pulse.lineStyle(i * 3, hex(look.rim), 0.12).strokeRect(x + inset, y + inset, size, size);
      }
      pulse.lineStyle(3, hex(look.rim), 0.95).strokeRect(x + inset, y + inset, size, size);
      if (look.frost) {
        // Cold Lava: a frost edge, short white ticks in from each corner.
        const f = hex(look.frost);
        const l = x + inset, t = y + inset, r = l + size, b = t + size, k = CELL * 0.12;
        pulse.lineStyle(2, f, 0.95);
        for (const [px, py, dx, dy] of [[l, t, 1, 1], [r, t, -1, 1], [r, b, -1, -1], [l, b, 1, -1]] as const) {
          pulse.lineBetween(px, py, px + dx * k, py + dy * k);
          pulse.lineBetween(px + dx * k * 0.5, py, px + dx * k * 0.5, py + dy * k * 0.35);
          pulse.lineBetween(px, py + dy * k * 0.5, px + dx * k * 0.35, py + dy * k * 0.5);
        }
      }
      if (this.looks.gold?.lava) {
        // Mastery 5 gold: a still rim inside the hot rim and inside Cold Lava's frost ticks (they end
        // 0.12 of a square in from each corner), so every base marking stays; and a star in the top-right corner.
        this.stamp('look:gold:lava', CELL, CELL, g => {
          const i2 = inset + CELL * 0.15, s2 = CELL - i2 * 2;
          g.lineStyle(4, hex(GOLD_LOOK.edge), 1).strokeRect(i2, i2, s2, s2);
          g.lineStyle(2, hex(GOLD_LOOK.gold), 1).strokeRect(i2, i2, s2, s2);
          goldStar(g, CELL - i2 - 2, i2 + 2, CELL * 0.07);
        }, x + CELL / 2, y + CELL / 2, DEPTH.tileIcons);
      }
      this.labels.push(
        // The legend's ▲, big enough to read on a phone (3D audit), with a dark edge on any square.
        // 17 px, tucked into the corner, so Cold Lava's frost ticks and a King's sash stay clear.
        this.add.text(x + CELL - 3, y + CELL - 1, '▲', { fontFamily: MONO, fontSize: '17px', color: look.glyph, stroke: '#140802', strokeThickness: 3 })
          .setOrigin(1, 1).setDepth(DEPTH.tileIcons),
      );
    }
  }

  /**
   * A tapped piece lifts: it grows to TAP_LIFT and draws over its neighbours, then settles when
   * it is put down again on the same square. A piece that moves off just glides (placeSprite).
   * Runs after placeSprite, which resets the size on every redraw. Never with Reduce Motion, on a
   * Pigeon Set sheet (it has its own picked loop) or while dragged. Timing follows Animation Speed.
   */
  private syncTapLift(sprite: Phaser.GameObjects.Image, pieceId: string, cx: number, cy: number, selected: boolean) {
    const lift = this.tapLifts.get(sprite);
    const resting = sprite.x === cx && sprite.y === cy && !this.hops.has(sprite);
    const apply = (k: number) => {
      const { size, originY } = tapLiftLook(k, PIECE_PX);
      sprite.setDisplaySize(size, size).setDepth(k > 0 ? DEPTH.pieces + 0.3 : DEPTH.pieces).setOrigin(0.5, originY);
    };
    const stop = () => {
      lift?.tween?.remove();
      this.tapLifts.delete(sprite);
      if (sprite.active) sprite.setOrigin(0.5, 0.5);
    };
    if (this.calm) {
      this.tapWanted.delete(sprite);
      stop();
      return;
    }
    // Selected but not settled yet (a drag let go gliding home, a landing squash, a fade):
    // lift when it comes to rest (liftWhenRested), not on some later unrelated redraw.
    if (selected && (!resting || (!lift && this.tweens.isTweening(sprite)))) {
      if (!resting) stop();
      this.tapWanted.set(sprite, { pieceId, cx, cy });
      return;
    }
    this.tapWanted.delete(sprite);
    if (!resting) {
      // Moving off: placeSprite already put it at its plain size.
      stop();
      return;
    }
    const target = selected ? 1 : 0;
    const from = lift?.k ?? 0;
    if (from === target && !lift?.tween) {
      if (target === 0) stop();
      else apply(1);
      return;
    }
    // Already heading there: keep that tween, just put back the size placeSprite reset.
    if (lift?.tween && lift.to === target) {
      apply(lift.k);
      return;
    }
    lift?.tween?.remove();
    const entry: { k: number; to: number; tween: Phaser.Tweens.Tween | null } = { k: from, to: target, tween: null };
    this.tapLifts.set(sprite, entry);
    apply(from);
    entry.tween = this.tweens.addCounter({
      from,
      to: target,
      duration: (target ? TAP_LIFT_MS : TAP_SETTLE_MS) * Math.abs(target - from),
      ease: target ? 'Back.easeOut' : 'Quad.easeOut',
      onUpdate: tween => {
        // Picked up for a drag, gone, or sent off to another square: the lift no longer owns its size.
        if (!sprite.active || this.held?.pieceId === pieceId || sprite.x !== cx || sprite.y !== cy) {
          tween.remove();
          if (this.tapLifts.get(sprite) === entry) this.tapLifts.delete(sprite);
          if (sprite.active) sprite.setOrigin(0.5, 0.5);
          return;
        }
        entry.k = tween.getValue() ?? target;
        apply(entry.k);
      },
      onComplete: () => {
        entry.tween = null;
        entry.k = target;
        if (target === 0 && this.tapLifts.get(sprite) === entry) this.tapLifts.delete(sprite);
      },
    });
  }

  /** Each frame: a selected piece that has come to rest on its square lifts now. */
  private liftWhenRested() {
    for (const [sprite, want] of this.tapWanted) {
      if (!sprite.active || this.held?.pieceId === want.pieceId) {
        this.tapWanted.delete(sprite);
        continue;
      }
      if (sprite.x !== want.cx || sprite.y !== want.cy || this.hops.has(sprite) || this.tweens.isTweening(sprite)) continue;
      this.tapWanted.delete(sprite);
      this.syncTapLift(sprite, want.pieceId, want.cx, want.cy, true);
    }
  }

  /**
   * Pieces glide to their new square instead of jumping. A new look (a pawn
   * promoting) shows when the piece lands, not before it sets off.
   */
  /** `fromSquare` is false after a drag: the sprite already sits where it was dropped, not where it took off. */
  private placeSprite(sprite: Phaser.GameObjects.Image, x: number, y: number, texture: string, color: Color, side: SideSkin, fromSquare = true, hop = false, arc = false, thrown = false) {
    // A redraw while a Pigeon is mid-hop to this same square lets the hop finish: restarting it would jump twice.
    const flying = this.hops.get(sprite);
    if (flying && flying.x === x && flying.y === y && flying.texture === texture && !this.calm) return;
    // Already resting on this square and still settling (a hop's landing squash): let it finish, so a
    // redraw (the opponent's reply, a tap) never cuts the landing short.
    if (!this.calm && sprite.x === x && sprite.y === y && sprite.texture.key === texture && (sprite.depth === DEPTH.pieces || this.tapLifts.has(sprite)) && this.tweens.isTweening(sprite)) return;
    this.stopTweens(sprite);
    // A piece let go after a drag shrinks back from its lifted size.
    if (sprite.displayWidth !== PIECE_PX) sprite.setDisplaySize(PIECE_PX, PIECE_PX);
    const restyle = () => {
      if (sprite.texture.key !== texture) sprite.setTexture(texture).setDisplaySize(PIECE_PX, PIECE_PX);
    };
    const fresh = sprite.x === 0 && sprite.y === 0;
    if (this.calm || fresh || (sprite.x === x && sprite.y === y)) {
      sprite.setPosition(x, y).setDepth(DEPTH.pieces);
      restyle();
      // A dragged piece already sits on its square (online, the move comes back later).
      if (!this.calm && !fresh) {
        this.reformAfterCapture(sprite, x, y);
        this.strikeAfterCapture(sprite, x, y);
      }
      return;
    }
    // Pigeon Set: the pigeon hops as it goes.
    // A Pigeon on its own hop arc already hops; its sheet's hop on top would bounce twice.
    if (fromSquare && !hop) this.playSprite(sprite, 'move', this.spriteSides.get(sprite) ?? null);
    sprite.setDepth(DEPTH.pieces + 0.5);
    const effect = side.move;
    if (effect === 'feathers' && fromSquare) this.playFeathers(sprite.x, sprite.y, color, side.pieces);
    if (effect === 'feather_storm' && fromSquare) this.playFeatherStorm(sprite.x, sprite.y, x, y, color, side.pieces);
    if (effect === 'ascii_trail') this.playTypedTrail(sprite.x, sprite.y, x, y, color);
    // A dragged Pigeon was already carried there by hand, so it only hops when it moves on its own or by a tap.
    if (hop && fromSquare) {
      this.hopSprite(sprite, x, y, texture, () => {
        sprite.setDepth(DEPTH.pieces);
        restyle();
        if (effect === 'ripple' && sprite.active) this.playRipple(x, y, color, side.pieces);
        this.reformAfterCapture(sprite, x, y);
        this.strikeAfterCapture(sprite, x, y);
      });
      return;
    }
    // 3D board only: a Knight's glide rises and falls, and a YEETed piece flies high.
    // The flat board never reads the lift.
    const throwing = thrown && fromSquare && this.threeD;
    const reach = Math.hypot(x - sprite.x, y - sprite.y);
    const arcHeight = throwing ? Math.min(CELL * 1.6, CELL * 0.6 + reach * 0.18) : fromSquare && this.threeD ? CELL * (arc ? KNIGHT_ARC : .16) : 0;
    this.tweens.add({
      targets: sprite,
      x,
      y,
      duration: throwing ? THROW_MS : this.threeD ? 220 : MOVE_MS,
      ease: throwing ? 'Sine.easeInOut' : 'Quad.easeOut',
      onUpdate: arcHeight ? tween => sprite.setData(LIFT_KEY, (Math.sin(Math.PI * tween.progress) * arcHeight) / CELL).setData(TRAIL_KEY, throwing) : undefined,
      onComplete: () => {
        sprite.setData(LIFT_KEY, 0).setData(TRAIL_KEY, false);
        sprite.setDepth(DEPTH.pieces);
        restyle();
        if (effect === 'ripple' && sprite.active) this.playRipple(x, y, color, side.pieces);
        this.reformAfterCapture(sprite, x, y);
        this.strikeAfterCapture(sprite, x, y);
      },
    });
  }

  /**
   * Margaret's hop (tower-1.md): a Pigeon hops to its square in a low arc,
   * a touch bigger at the top, and lands with a small squash. 240 ms plus a
   * 90 ms squash, transform only. Skipped with Reduce Motion (placeSprite
   * never tweens then). Input never waits for it: a new move kills the tween.
   */
  private hopSprite(sprite: Phaser.GameObjects.Image, x: number, y: number, texture: string, landed: () => void) {
    const fromX = sprite.x;
    const fromY = sprite.y;
    const sx = sprite.scaleX;
    const sy = sprite.scaleY;
    const distance = Math.hypot(x - fromX, y - fromY);
    // A longer hop goes a little higher, never more than half a square.
    const height = Math.min(CELL * 0.5, CELL * 0.22 + distance * 0.12);
    const ease = Phaser.Math.Easing.Quadratic.InOut;
    const hop = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: HOP_MS,
      onUpdate: tween => {
        if (!sprite.active) return;
        const t = tween.getValue() ?? 0;
        const k = ease(t);
        const lift = Math.sin(Math.PI * t);
        sprite.setX(fromX + (x - fromX) * k);
        this.raise(sprite, fromY + (y - fromY) * k, lift * height);
        sprite.setScale(sx * (1 + 0.1 * lift), sy * (1 + 0.1 * lift));
      },
      onComplete: () => {
        this.hops.delete(sprite);
        const perch = this.perchWaits.get(sprite);
        this.perchWaits.delete(sprite);
        if (!sprite.active) return;
        sprite.setData(LIFT_KEY, 0);
        sprite.setPosition(x, y).setScale(sx, sy);
        // Land first (a new look is sized there), then squash from that size.
        landed();
        // Hatoful Gambit Style: the perch fades in under the landing squash.
        if (perch?.active) this.tweens.add({ targets: perch, alpha: 1, duration: HOP_SQUASH_MS, ease: 'Quad.easeOut' });
        const lx = sprite.scaleX;
        const ly = sprite.scaleY;
        this.tweens.add({
          targets: sprite,
          scaleX: { from: lx * 1.12, to: lx },
          scaleY: { from: ly * 0.86, to: ly },
          duration: HOP_SQUASH_MS,
          ease: 'Quad.easeOut',
        });
      },
    });
    this.hops.set(sprite, { tween: hop, x, y, texture });
  }

  /**
   * Gerald on a hopping piece hops too: he keeps his seat (dx, dy from its centre)
   * on the sprite's arc. A cut hop (a drag, a new move) puts him back on his seat.
   */
  private rideHop(bird: Phaser.GameObjects.Image, seat: Phaser.GameObjects.Image, toX: number, toY: number, dx: number, dy: number) {
    const bx = toX + dx;
    const by = toY + dy;
    this.tweens.add({
      targets: bird,
      alpha: 1,
      // Long enough for the longest ride (a throw); he sits still once his piece lands.
      duration: Math.max(HOP_MS, THROW_MS),
      onUpdate: () => {
        const riding = seat.active && this.isMoving(seat);
        bird.setData(LIFT_KEY, riding ? (seat.getData(LIFT_KEY) ?? 0) : 0);
        if (!riding) bird.setPosition(bx, by);
        else bird.setPosition(seat.x + dx, seat.y + dy);
      },
      onComplete: () => bird.setData(LIFT_KEY, 0).setPosition(bx, by),
    });
  }

  /**
   * Raises a sprite `px` board pixels off its spot at `baseY`: up the screen on the
   * flat board, or as lift on the 3D board, where y stays on its square.
   */
  private raise(sprite: Phaser.GameObjects.Image, baseY: number, px: number) {
    if (this.threeD) sprite.setData(LIFT_KEY, px / CELL).setY(baseY);
    else sprite.setData(LIFT_KEY, 0).setY(baseY - px);
  }

  /** True while a sprite glides or hops to its square. */
  private isMoving(sprite: Phaser.GameObjects.Image) {
    return this.tweens.isTweening(sprite) || this.hops.has(sprite);
  }

  /** Stops a sprite's tweens, its hop included (a hop tweens a counter, not the sprite). */
  private stopTweens(sprite: Phaser.GameObjects.Image) {
    this.tweens.killTweensOf(sprite);
    sprite.setData(LIFT_KEY, 0).setData(TRAIL_KEY, false);
    const hop = this.hops.get(sprite);
    if (hop) {
      hop.tween.remove();
      this.hops.delete(sprite);
    }
    // A cut hop never lands, so its perch shows now.
    const perch = this.perchWaits.get(sprite);
    if (perch?.active) perch.setAlpha(1);
    this.perchWaits.delete(sprite);
  }

  /**
   * Move effect (#245): a few feathers drift up from the square a piece left.
   * Drawn under the pieces, gone in 260 ms, and skipped with Reduce Motion
   * (placeSprite never tweens then). Input never waits for it.
   */
  private playFeathers(x: number, y: number, color: Color, pieceSet: string) {
    const palette = piecePaletteFor(pieceSet, color);
    const fill = Phaser.Display.Color.HexStringToColor(palette.fill).color;
    const edge = Phaser.Display.Color.HexStringToColor(palette.stroke).color;
    const drift: [number, number, number][] = [[-0.22, -0.3, -30], [0.2, -0.34, 25], [-0.05, -0.42, 5], [0.28, -0.12, 50]];
    for (const [dx, dy, angle] of drift) {
      const g = this.add.graphics().setDepth(DEPTH.pieces - 0.2).setPosition(x, y).setAngle(angle);
      g.fillStyle(fill, 1).fillEllipse(0, 0, CELL * 0.1, CELL * 0.22);
      g.lineStyle(1.5, edge, 0.9).strokeEllipse(0, 0, CELL * 0.1, CELL * 0.22);
      g.lineBetween(0, -CELL * 0.1, 0, CELL * 0.11);
      this.tweens.add({
        targets: g,
        x: x + dx * CELL,
        y: y + dy * CELL,
        angle: angle + 40,
        alpha: 0,
        duration: 260,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
    }
  }

  /**
   * Mythic move effect, Feather Storm: feathers swirl along the path behind the
   * piece and a few gold flecks burst where it lands. Under the pieces, about
   * 320 ms, skipped with Reduce Motion (placeSprite never tweens then).
   */
  private playFeatherStorm(fromX: number, fromY: number, toX: number, toY: number, color: Color, pieceSet: string) {
    const palette = piecePaletteFor(pieceSet, color);
    const fill = Phaser.Display.Color.HexStringToColor(palette.fill).color;
    const edge = Phaser.Display.Color.HexStringToColor(palette.stroke).color;
    const gold = 0xe2b23c;
    const count = 9;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const px = fromX + (toX - fromX) * t;
      const py = fromY + (toY - fromY) * t;
      const side = i % 2 ? 1 : -1;
      const angle = (i * 47) % 360;
      const g = this.add.graphics().setDepth(DEPTH.pieces - 0.2).setPosition(px, py).setAngle(angle).setAlpha(0);
      g.fillStyle(i % 3 === 0 ? gold : fill, 1).fillEllipse(0, 0, CELL * 0.08, CELL * 0.2);
      g.lineStyle(1.2, edge, 0.9).strokeEllipse(0, 0, CELL * 0.08, CELL * 0.2);
      this.tweens.add({
        targets: g,
        alpha: { from: 1, to: 0 },
        x: px + side * CELL * 0.22,
        y: py - CELL * (0.18 + 0.08 * (i % 3)),
        angle: angle + side * 140,
        delay: Math.round(t * MOVE_MS * 0.8),
        duration: 240,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fleck = this.add.graphics().setDepth(DEPTH.pieces - 0.2).setPosition(toX, toY).setAlpha(0);
      fleck.fillStyle(gold, 1).fillCircle(0, 0, CELL * 0.035);
      this.tweens.add({
        targets: fleck,
        alpha: { from: 1, to: 0 },
        x: toX + Math.cos(a) * CELL * 0.42,
        y: toY + Math.sin(a) * CELL * 0.42,
        delay: MOVE_MS,
        duration: 200,
        ease: 'Quad.easeOut',
        onComplete: () => fleck.destroy(),
      });
    }
  }

  /**
   * Move effect, Typed Trail: characters print along the path behind the
   * piece, dimmer towards the start, then fade; brackets close around the
   * landing square. About 300 ms, under the pieces, skipped with Reduce
   * Motion (placeSprite never tweens then). Glyphs are ringed in the side's
   * outline colour, so they read on any square.
   */
  private playTypedTrail(fromX: number, fromY: number, toX: number, toY: number, color: Color) {
    const texture = this.glyphTexture(color);
    if (!texture) return;
    const steps = Math.max(3, Math.min(8, Math.round(Math.hypot(toX - fromX, toY - fromY) / (CELL * 0.4))));
    const trail = ['.', ':', '-', '=', '+', '*', '#', '>'];
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const glyph = trail[Math.round((i / Math.max(1, steps - 1)) * (trail.length - 1))];
      const g = this.add.image(fromX + (toX - fromX) * t, fromY + (toY - fromY) * t, texture, `${glyph}${Math.min(ASCII_TONES - 1, 1 + Math.floor(t * ASCII_TONES))}`)
        .setDepth(DEPTH.pieces - 0.2).setScale(0.6).setAlpha(0);
      this.tweens.chain({
        targets: g,
        tweens: [
          { alpha: 1, duration: 30, delay: Math.round(t * MOVE_MS) },
          { alpha: 0, duration: 220, ease: 'Quad.easeIn' },
        ],
        onComplete: () => g.destroy(),
      });
    }
    for (const [glyph, side] of [['[', -1], [']', 1]] as const) {
      const g = this.add.image(toX + side * CELL * 0.5, toY, texture, `${glyph}${ASCII_TONES - 1}`)
        .setDepth(DEPTH.pieces - 0.2).setScale(1.1).setAlpha(0);
      this.tweens.chain({
        targets: g,
        tweens: [
          { alpha: 1, x: toX + side * CELL * 0.4, duration: 90, delay: MOVE_MS, ease: 'Quad.easeOut' },
          { alpha: 0, duration: 170, delay: 40, ease: 'Quad.easeIn' },
        ],
        onComplete: () => g.destroy(),
      });
    }
  }

  /** Move effect (#245): a ring spreads from the landing square, 220 ms. */
  private playRipple(x: number, y: number, color: Color, pieceSet: string) {
    const palette = piecePaletteFor(pieceSet, color);
    const ring = Phaser.Display.Color.HexStringToColor(color === 'white' ? palette.fill : palette.stroke).color;
    const shade = Phaser.Display.Color.HexStringToColor(color === 'white' ? palette.stroke : palette.fill).color;
    const g = this.add.graphics().setDepth(DEPTH.pieces - 0.2).setPosition(x, y);
    g.lineStyle(5, shade, 0.5).strokeCircle(0, 0, CELL * 0.36);
    g.lineStyle(3, ring, 0.95).strokeCircle(0, 0, CELL * 0.36);
    g.setScale(0.7);
    this.tweens.add({ targets: g, scale: 1.3, alpha: 0, duration: 220, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  }

  /** A taken or removed piece pops, shrinks and fades on its square (about 210 ms), under the piece that moves in. */
  private removeSprite(sprite: Phaser.GameObjects.Image, taken = false) {
    // A Pigeon taken mid-hop is put down on its square first. Any piece goes back to its normal
    // size first (a landing squash, a held piece's lift, a promotion's grow), so the pop is even.
    const flying = this.hops.get(sprite);
    this.stopTweens(sprite);
    if (flying) sprite.setPosition(flying.x, flying.y);
    sprite.setDisplaySize(PIECE_PX, PIECE_PX);
    if (this.calm) {
      sprite.destroy();
      return;
    }
    if (taken && this.threeD) {
      this.onFx3d?.({kind:'debris',x:sprite.x,y:sprite.y,colors:[0xffdb88,0xff9532,0xfff3cc]});
    }
    this.lastRemoved = { x: sprite.x, y: sprite.y, at: this.time.now };
    const side = taken ? this.takenSides.get(sprite) : undefined;
    if (this.spriteSheets.has(sprite.texture.key)) {
      // Pigeon Set: the pigeon flinches and fades; taken, a few feathers puff up, else a little dust.
      this.playSprite(sprite, 'hit');
      if (side) this.playFeatherPuff(sprite.x, sprite.y, side.color, side.pieces);
      else this.playDust(sprite.x, sprite.y);
      sprite.setDepth(DEPTH.pieces - 0.1);
      this.tweens.add({ targets: sprite, alpha: 0, delay: HIT_MS * 0.45, duration: HIT_MS * 0.55, ease: 'Quad.easeIn', onComplete: () => sprite.destroy() });
      return;
    }
    const ascii = asciiPiece(sprite.texture.key);
    if (ascii) {
      // ASCII Set: the piece's characters scatter instead.
      this.scatterGlyphs(sprite.x, sprite.y, ascii.type, ascii.color, 'out', ascii.set);
      sprite.setDepth(DEPTH.pieces - 0.1);
      this.tweens.add({ targets: sprite, alpha: 0, duration: 90, ease: 'Quad.easeIn', onComplete: () => sprite.destroy() });
      return;
    }
    // Every other set: taken, a quick pop and a tiny feather puff; either way it shrinks and fades.
    sprite.setDepth(DEPTH.pieces - 0.1);
    if (side) this.playFeatherPuff(sprite.x, sprite.y, side.color, side.pieces);
    const sx = sprite.scaleX;
    const sy = sprite.scaleY;
    const fade = { alpha: 0, scaleX: sx * 0.6, scaleY: sy * 0.6, duration: REMOVE_MS, ease: 'Quad.easeIn' };
    this.tweens.chain({
      targets: sprite,
      tweens: side ? [{ scaleX: sx * 1.12, scaleY: sy * 1.12, duration: CAPTURE_POP_MS, ease: 'Quad.easeOut' }, fade] : [fade],
      onComplete: () => sprite.destroy(),
    });
  }

  /**
   * A taken piece's feather puff: three small feathers in its side's colours fly out and fade.
   * Over the taken piece and under the one that takes it, 220 ms, scaled by Animation Speed (the scene's time scale). Never with
   * Reduce Motion (removeSprite returns first).
   */
  private playFeatherPuff(x: number, y: number, color: Color, pieceSet: string) {
    const palette = piecePaletteFor(pieceSet, color);
    const fill = Phaser.Display.Color.HexStringToColor(palette.fill).color;
    const edge = Phaser.Display.Color.HexStringToColor(palette.stroke).color;
    const puff: [number, number, number][] = [[-0.42, -0.2, -50], [0.42, -0.24, 45], [0.04, -0.46, 10]];
    for (const [dx, dy, angle] of puff) {
      // Over the taken piece, under the piece that takes it.
      const g = this.add.graphics().setDepth(DEPTH.pieces - 0.05).setPosition(x, y).setAngle(angle).setScale(0.8);
      g.fillStyle(fill, 1).fillEllipse(0, 0, CELL * 0.13, CELL * 0.28);
      g.lineStyle(2, edge, 0.95).strokeEllipse(0, 0, CELL * 0.13, CELL * 0.28);
      g.lineBetween(0, -CELL * 0.13, 0, CELL * 0.14);
      this.tweens.add({
        targets: g,
        x: x + dx * CELL,
        y: y + dy * CELL,
        angle: angle + 35,
        scale: 1,
        alpha: { from: 1, to: 0, ease: 'Quad.easeIn' },
        duration: FEATHER_PUFF_MS,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
    }
  }

  /**
   * ASCII Set: after a capture, the piece that moved in re-forms from its
   * characters. The taken piece may be removed just before or just after the
   * mover lands (a glide, or a drag that already sits there), so both ways check.
   */
  private reformAfterCapture(sprite: Phaser.GameObjects.Image, x: number, y: number) {
    const ascii = asciiPiece(sprite.texture.key);
    if (!ascii) return;
    const check = () => {
      const taken = this.lastRemoved;
      if (!sprite.active || !taken || taken.x !== x || taken.y !== y || this.time.now - taken.at > 600) return;
      this.lastRemoved = null;
      this.scatterGlyphs(x, y, ascii.type, ascii.color, 'in', ascii.set);
    };
    check();
    // The taken piece is removed later in the same redraw: look again next tick.
    this.time.delayedCall(0, check);
  }

  /** Where a piece was last taken, so the piece moving in can re-form there (ASCII Set). */
  private lastRemoved: { x: number; y: number; at: number } | null = null;
  /** Pigeon Set: the side (east or west) each pigeon last moved towards, or null for up, down and diagonals. */
  private spriteSides = new WeakMap<Phaser.GameObjects.Image, Side | null>();
  /** The side each piece sprite was last shown as, so a taken piece's feather puff takes its colours. */
  private takenSides = new WeakMap<Phaser.GameObjects.Image, { color: Color; pieces: string }>();
  /** Pigeon Set: the screen square (index in the views) each pigeon was last drawn on. */
  private spriteSquares = new WeakMap<Phaser.GameObjects.Image, number>();
  /** Rare types' sheets already asked for (texture keys). */
  private lazyRequested = new Set<string>();

  /**
   * Pigeon Set: when a piece changes square, which way it went on screen, from
   * the squares (so a drag or a late online move turns the same as a tap).
   * A redraw on the same square keeps the side for the strike on landing.
   */
  private noteSquare(sprite: Phaser.GameObjects.Image, index: number) {
    const was = this.spriteSquares.get(sprite);
    this.spriteSquares.set(sprite, index);
    if (was === undefined || was === index) return;
    const cols = this.columns;
    this.spriteSides.set(sprite, sideOf((index % cols) - (was % cols), Math.floor(index / cols) - Math.floor(was / cols)));
  }

  /** Chancellor, Royal Guard and Pigeon sheets load the first time one is on the board. */
  private loadLazySheet(set: string, type: string, color: Color) {
    if (!LAZY_SPRITE_TYPES.includes(type) || pieceSet(set).sprites !== true || !hasPigeonSprite(type)) return;
    const key = lazySheetKey(pieceTextureKey(type, color, set));
    if (this.lazyRequested.has(key)) return;
    this.lazyRequested.add(key);
    const job = this.addSpriteSheet(set, type, color, key, facingFor(color, this.bottom)).then(() => {
      if (this.sys.isActive() && this.textures.exists(key)) this.redraw();
    });
    // A sheet the first picture needs holds piecesReady too, so the board's placeholder never
    // hands over to a stand-in (#967).
    if (!this.firstPictureAsked) this.loading.push(job);
  }

  /**
   * ASCII Set: a piece's characters fly apart (`out`, a taken piece) or fly in
   * and settle (`in`, the piece that took it re-forming). About 300 ms, drawn
   * just under the pieces. Never runs with Reduce Motion.
   */
  private scatterGlyphs(x: number, y: number, type: string, color: Color, way: 'out' | 'in', set = 'ascii') {
    const texture = this.glyphTexture(color, set);
    if (!texture) return;
    const cells = asciiCells(type, 0);
    if (!cells.length) return;
    const cw = (PIECE_PX * ASCII_BOX.w) / ASCII_COLS;
    const ch = (PIECE_PX * ASCII_BOX.h) / ASCII_ROWS;
    const left = x - PIECE_PX / 2 + PIECE_PX * ASCII_BOX.x;
    const top = y - PIECE_PX / 2 + PIECE_PX * ASCII_BOX.y;
    const count = way === 'out' ? 18 : 10;
    for (let i = 0; i < count; i++) {
      // Spread evenly through the piece, not random, so every capture looks alike.
      const cell = cells[Math.floor(((i + 0.5) * cells.length) / count)];
      const hx = left + (cell.col + 0.5) * cw;
      const hy = top + (cell.row + 0.5) * ch;
      const angle = Math.atan2(hy - y, hx - x) + ((i % 3) - 1) * 0.35;
      const reach = CELL * (0.32 + 0.08 * (i % 4));
      const fx = hx + Math.cos(angle) * reach;
      const fy = hy + Math.sin(angle) * reach - CELL * 0.08;
      const glyph = this.add.image(way === 'out' ? hx : fx, way === 'out' ? hy : fy, texture, `${cell.glyph}${cell.tone}`)
        .setDepth(DEPTH.pieces - 0.05)
        .setScale(0.6)
        .setAlpha(way === 'out' ? 1 : 0);
      this.tweens.add({
        targets: glyph,
        x: way === 'out' ? fx : hx,
        y: way === 'out' ? fy : hy,
        alpha: way === 'out' ? 0 : { from: 0.9, to: 0 },
        angle: way === 'out' ? ((i % 5) - 2) * 25 : 0,
        duration: way === 'out' ? SCATTER_MS : 200,
        ease: way === 'out' ? 'Quad.easeOut' : 'Quad.easeIn',
        onComplete: () => glyph.destroy(),
      });
    }
  }

  /**
   * A refused move, or a tap on a frozen piece: the piece shakes its head and
   * the square it could not reach gets a red edge that fades. About 220 ms.
   * The shake is a turn, so the trip home after a drag never fights it.
   * Reduce Motion: nothing moves; the piece still goes home, and a refused rule shows its notice.
   */
  refuse(square: string, to?: string) {
    this.wake();
    if (!this.ready || this.calm) return;
    const id = this.views.find(view => view.square === square)?.piece?.id;
    const sprite = id ? this.pieceSprites.get(id) : undefined;
    if (sprite) this.turnSprite(sprite, 'shake', REFUSE_MS, t => Math.sin(t * Math.PI * 3) * 12 * (1 - t));
    const target = to ? this.views.findIndex(view => view.square === to) : -1;
    if (target < 0) return;
    const x = (target % this.columns) * CELL;
    const y = Math.floor(target / this.columns) * CELL;
    const edge = this.add.graphics().setDepth(DEPTH.bursts);
    edge.lineStyle(4, readTheme(this.skins.board).check[0], 1).strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
    this.tweens.add({ targets: edge, alpha: 0, delay: REFUSE_EDGE_WAIT_MS, duration: REFUSE_EDGE_FADE_MS, ease: 'Quad.easeIn', onComplete: () => edge.destroy() });
  }

  /**
   * Recalculating…: a fake dot was picked. The dot on `to` swells, pops into four sparks and is
   * gone, and the piece on `from` shakes its head. Done by about 380 ms (moveFeel.ts); the board
   * passes the turn just after. Reduce Motion: nothing plays.
   */
  fizzle(from: string, to: string) {
    this.wake();
    if (!this.ready || this.calm) return;
    // Capped at Relaxed speed (moveFeel.ts): every part plays a touch quicker, in step.
    const k = fakeDotSqueeze(motionScale());
    const target = this.views.findIndex(view => view.square === to);
    if (target >= 0) {
      const cx = (target % this.columns) * CELL + CELL / 2;
      const cy = Math.floor(target / this.columns) * CELL + CELL / 2;
      const legal = readTheme(this.skins.board).legal;
      const dot = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy);
      dot.fillStyle(legal[0], legal[1]).fillCircle(0, 0, CELL * 0.15);
      this.tweens.chain({
        targets: dot,
        tweens: [
          { scale: 1.3, duration: FIZZLE_SWELL_MS * k, ease: 'Quad.easeOut' },
          { scale: 0.2, alpha: 0, duration: FIZZLE_POP_MS * k, ease: 'Quad.easeIn' },
        ],
        onComplete: () => dot.destroy(),
      });
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        const spark = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy).setAlpha(0);
        spark.fillStyle(legal[0], 1).fillRect(-3, -3, 6, 6);
        this.tweens.add({
          targets: spark,
          x: cx + Math.cos(a) * CELL * 0.3,
          y: cy + Math.sin(a) * CELL * 0.3,
          alpha: { from: 1, to: 0 },
          scale: { from: 1, to: 0.4 },
          delay: FIZZLE_SWELL_MS * k,
          duration: FIZZLE_POP_MS * k,
          ease: 'Quad.easeOut',
          onComplete: () => spark.destroy(),
        });
      }
    }
    const id = this.views.find(view => view.square === from)?.piece?.id;
    const sprite = id ? this.pieceSprites.get(id) : undefined;
    if (sprite) this.turnSprite(sprite, 'shake', NOPE_MS * k, t => Math.sin(t * Math.PI * 4) * 10 * (1 - t), NOPE_AT_MS * k);
  }

  /** Turns a piece over time (a shake, or a mated King tipping over). Counted, not tweened on the sprite, so a glide never cancels it. */
  private turnSprite(sprite: Phaser.GameObjects.Image, kind: 'shake' | 'mate', duration: number, angleAt: (t: number) => number, delay = 0) {
    this.turns.get(sprite)?.tween.remove();
    const tween = this.tweens.addCounter({
      from: 0,
      to: 1,
      delay,
      duration,
      onUpdate: tw => {
        if (sprite.active) sprite.setAngle(angleAt(tw.getValue() ?? 0));
      },
      onComplete: () => {
        this.turns.delete(sprite);
        if (sprite.active) sprite.setAngle(angleAt(1));
      },
    });
    this.turns.set(sprite, { tween, kind });
  }

  /** A mated King lies on its side; every other piece stands up, also when a replay steps back. */
  private settleTurn(sprite: Phaser.GameObjects.Image, view: SquareView) {
    const mate = view.cue?.kind === 'mate';
    const turning = this.turns.get(sprite);
    if (turning) {
      if (mate || turning.kind === 'shake') return;
      turning.tween.remove();
      this.turns.delete(sprite);
    }
    // A mate not played yet tips over in playCue.
    if (mate && !this.calm && !this.playedCues.has(`${view.cue!.key}:${view.square}`)) return;
    const want = mate ? MATE_ANGLE : 0;
    if (sprite.angle !== want) sprite.setAngle(want);
  }

  /**
   * A chess moment on this square, played once:
   * - check: the King's square flashes red once, then keeps its still red; the King flinches (360 ms, no loop);
   * - mate: the same one flash, and the King tips over and stays down (done by about 560 ms);
   * - promotion: once the pawn lands, a gold flash and the new piece grows a little and settles (240 ms);
   * - castling: the rook hops over the King instead of sliding through it;
   * - en passant: a red ring where the taken pawn stood, linked to the pawn that took it.
   * Reduce Motion: nothing plays; the still red square shows check, and a mated King is simply shown on its side.
   */
  private playCue(view: SquareView, cx: number, cy: number) {
    const cue = view.cue!;
    const id = `${cue.key}:${view.square}`;
    if (this.playedCues.has(id)) return;
    this.playedCues.add(id);
    const sprite = view.piece ? this.pieceSprites.get(view.piece.id) : undefined;
    if (this.calm) {
      sprite?.setAngle(cue.kind === 'mate' ? MATE_ANGLE : 0);
      return;
    }
    const red = readTheme(this.skins.board).check[0];
    if (cue.kind === 'check') {
      this.playSquarePulse(cx, cy, red);
      if (sprite) this.turnSprite(sprite, 'shake', CHECK_MS, t => Math.sin(t * Math.PI * 4) * 9 * (1 - t));
    } else if (cue.kind === 'mate') {
      this.playSquarePulse(cx, cy, red);
      const fall = Phaser.Math.Easing.Bounce.Out;
      // Start as the mating piece lands: a glide, or a Pigeon's hop and squash.
      const hopping = [...this.hops.keys()].some(other => other !== sprite);
      if (sprite) this.turnSprite(sprite, 'mate', MATE_MS, t => MATE_ANGLE * fall(t), hopping ? HOP_MS + HOP_SQUASH_MS : MOVE_MS);
    } else if (cue.kind === 'promote') {
      // Wait for the pawn to land: a glide, or a Pigeon's hop and squash.
      // An empty tween, so the wait runs on the same clock and speed as the glide it waits for.
      const wait = sprite && this.hops.has(sprite) ? HOP_MS + HOP_SQUASH_MS : MOVE_MS;
      this.tweens.addCounter({ from: 0, to: 1, delay: wait, duration: 0, onComplete: () => this.playPromote(sprite, cx, cy) });
    } else if (cue.kind === 'castle') {
      // A rook mid freeze or thaw fade (2v1) keeps its plain glide, so the fade is not cut short.
      const piece = view.piece;
      if (sprite && piece && this.tweens.isTweening(sprite) && !this.hops.has(sprite) && !this.fadeTweens.has(piece.id)) {
        this.stopTweens(sprite);
        sprite.setDepth(DEPTH.pieces + 0.6);
        const side = sideSkinFor(this.skins, piece.color, piece.seat);
        this.hopSprite(sprite, cx, cy, sprite.texture.key, () => {
          sprite.setDepth(DEPTH.pieces);
          // The landing the glide would have had.
          if (side.move === 'ripple' && sprite.active) this.playRipple(cx, cy, piece.color, side.pieces);
        });
        // A rook Gerald sits on: he hops over the King with it.
        const bird = this.geraldSprites.get(piece.id);
        if (bird) {
          this.tweens.killTweensOf(bird);
          bird.setData(LIFT_KEY, 0);
          bird.setAlpha(1);
          const x = cx - CELL / 2;
          const y = cy - CELL / 2;
          this.rideHop(bird, sprite, cx, cy, x + CELL * 0.19 - cx, y + CELL * 0.16 - cy);
        }
      }
    } else if (cue.kind === 'enPassant') {
      this.playRing(cx, cy, red);
      const link = cue.link ? this.views.findIndex(v => v.square === cue.link) : -1;
      if (link >= 0) {
        const lx = (link % this.columns) * CELL + CELL / 2;
        const ly = Math.floor(link / this.columns) * CELL + CELL / 2;
        const line = this.add.graphics().setDepth(DEPTH.bursts);
        line.lineStyle(4, red, 0.9).lineBetween(cx, cy, cx + (lx - cx) * 0.7, cy + (ly - cy) * 0.7);
        this.tweens.add({ targets: line, alpha: 0, delay: 120, duration: 320, ease: 'Quad.easeIn', onComplete: () => line.destroy() });
      }
    }
  }

  /**
   * One red flash over a square, on top of its still red highlight, fading out once.
   * Speed scales with Animation Speed (the scene's time scale). Never loops.
   */
  private playSquarePulse(cx: number, cy: number, color: number) {
    const flash = this.add.graphics().setDepth(DEPTH.pulse).setPosition(cx, cy);
    flash.fillStyle(color, 0.75).fillRect(-CELL / 2, -CELL / 2, CELL, CELL);
    flash.setAlpha(0);
    this.tweens.chain({
      targets: flash,
      tweens: [
        { alpha: 1, duration: 80, ease: 'Quad.easeOut' },
        { alpha: 0, duration: CHECK_PULSE_MS - 80, ease: 'Quad.easeIn' },
      ],
      onComplete: () => flash.destroy(),
    });
  }

  /** A ring that grows out from a square's centre and fades. Under 450 ms. */
  private playRing(cx: number, cy: number, color: number, delay = 0) {
    const ring = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy);
    ring.lineStyle(5, color, 1).strokeCircle(0, 0, CELL * 0.4);
    ring.setScale(0.6).setAlpha(0);
    this.tweens.chain({
      targets: ring,
      delay,
      tweens: [
        { scale: 0.95, alpha: 1, duration: 90, ease: 'Quad.easeOut' },
        { scale: 1.4, alpha: 0, duration: 320, ease: 'Quad.easeIn' },
      ],
      onComplete: () => ring.destroy(),
    });
  }

  /** Promotion: a gold flash with a few sparks, and the new piece pops up a little. */
  private playPromote(sprite: Phaser.GameObjects.Image | undefined, cx: number, cy: number) {
    const flash = this.add.graphics().setDepth(DEPTH.pieces - 0.2).setPosition(cx, cy);
    glow(flash, 0, 0, CELL * 0.55, 0xc8973a, 0.55);
    glow(flash, 0, 0, CELL * 0.32, 0xf0c040, 0.8);
    flash.setScale(0.5);
    this.tweens.add({ targets: flash, scale: 1.2, alpha: 0, duration: PROMOTE_FLASH_MS, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      const spark = this.add.rectangle(cx, cy, 6, 6, 0xf0c040).setAngle(45).setDepth(DEPTH.bursts);
      this.tweens.add({
        targets: spark,
        x: cx + Math.cos(a) * CELL * 0.55,
        y: cy + Math.sin(a) * CELL * 0.55,
        alpha: 0,
        duration: PROMOTE_MS,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
    if (!sprite?.active || this.isMoving(sprite)) return;
    // A piece picked up for a drag keeps its lifted size.
    const held = () => !!this.held && this.pieceSprites.get(this.held.pieceId) === sprite;
    // A tapped piece grows from, and settles back to, its lifted size.
    const rest = () => tapLiftLook(this.tapLifts.get(sprite)?.k ?? 0, PIECE_PX).size;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: PROMOTE_MS,
      onUpdate: tw => {
        if (!sprite.active || this.isMoving(sprite) || held()) return;
        const size = rest() * (1 + 0.22 * Math.sin(Math.PI * (tw.getValue() ?? 0)));
        sprite.setDisplaySize(size, size);
      },
      onComplete: () => {
        if (sprite.active && !this.isMoving(sprite) && !held()) sprite.setDisplaySize(rest(), rest());
      },
    });
  }

  /** A one-shot flash where a modifier just struck. */
  private playBurst(view: SquareView, cx: number, cy: number) {
    const burst = view.burst!;
    const id = `${burst.key}:${view.square}`;
    if (this.playedBursts.has(id)) return;
    this.playedBursts.add(id);
    if (this.calm) return;

    const g = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy);
    const half = CELL / 2;
    if (burst.kind === 'lava') {
      const [outer, mid, core] = LAVA_LOOKS[this.looks.lava ?? 'magma'].burst;
      glow(g, 0, 0, half * 1.1, hex(outer), 0.6);
      glow(g, 0, 0, half * 0.8, hex(mid), 0.85);
      glow(g, 0, 0, half * 0.4, hex(core), 0.95);
      this.onFx3d?.({ kind: 'embers', x: cx, y: cy, colors: [hex(outer), hex(mid), hex(core)] });
    } else if (burst.kind === 'berserker') {
      glow(g, 0, 0, half * 1.1, 0xc8141e, 0.5);
      glow(g, 0, 0, half * 0.6, 0xff7878, 0.55);
      g.lineStyle(3, 0xd21e28, 0.9).strokeRect(-half + 1.5, -half + 1.5, CELL - 3, CELL - 3);
    } else if (burst.kind === 'infection') {
      glow(g, 0, 0, half * 1.1, 0x3c4a14, 0.5);
      glow(g, 0, 0, half * 0.7, 0xb4d25a, 0.8);
    } else if (burst.kind === 'storm') {
      glow(g, 0, 0, half * 1.1, 0x283258, 0.4);
      glow(g, 0, 0, half * 0.7, 0x8c96dc, 0.6);
      glow(g, 0, 0, half * 0.35, 0xebf0ff, 0.9);
    } else if (burst.kind === 'yeet') {
      // The same gold flash as any card event, plus the owner's Style trail on the landing square.
      g.lineStyle(3, 0xc8973a, 1).strokeRect(-half + 1.5, -half + 1.5, CELL - 3, CELL - 3);
      const style = burst.color ? this.looks.yeet?.[burst.color] : undefined;
      // Mastery 5 gold: three gold stars round the landing square, in the same flash.
      if (style && burst.color && this.looks.gold?.yeet?.[burst.color]) {
        for (const [sx, sy, sr] of [[-0.38, -0.38, 0.1], [0.4, 0.3, 0.075], [0.05, 0.44, 0.06]] as const) goldStar(g, CELL * sx, CELL * sy, CELL * sr);
      }
      if (style && burst.from) this.playYeetTrail(style, burst.from, cx, cy);
    } else if (burst.kind !== 'event') {
      // Board mutations with their own motion (each under 600 ms).
      g.destroy();
      const play = { freeze: this.playFreeze, splash: this.playSplash, blast: this.playBlast, flock: this.playFlock, smoke: this.playSmoke, quake: this.playQuake }[burst.kind];
      play.call(this, view, cx, cy);
      return;
    } else {
      g.lineStyle(3, 0xc8973a, 1).strokeRect(-half + 1.5, -half + 1.5, CELL - 3, CELL - 3);
    }
    g.setScale(0.4).setAlpha(0);
    this.tweens.chain({
      targets: g,
      tweens: [
        { scale: 1.15, alpha: 1, duration: BURST_MS * 0.18, ease: 'Quad.easeOut' },
        { scale: 1.35, alpha: 0, duration: BURST_MS * 0.82, ease: 'Quad.easeIn' },
      ],
      onComplete: () => g.destroy(),
    });
  }

  /**
   * Let It Go and Winter Is Coming: frost. A pale flash and a snowflake that
   * turns a little as it grows and fades. 480 ms.
   */
  private playFreeze(_view: SquareView, cx: number, cy: number) {
    const flash = this.add.rectangle(cx, cy, CELL, CELL, 0xd8eefa, 0.55).setDepth(DEPTH.bursts);
    this.tweens.add({ targets: flash, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    const flake = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy);
    const r = CELL * 0.34;
    flake.lineStyle(4, 0x0c3a78, 0.55);
    for (let i = 0; i < 3; i++) this.spoke(flake, (Math.PI / 3) * i, r);
    flake.lineStyle(2, 0xf4fbff, 1);
    for (let i = 0; i < 3; i++) this.spoke(flake, (Math.PI / 3) * i, r);
    flake.setScale(0.3).setAngle(-20);
    this.tweens.chain({
      targets: flake,
      tweens: [
        { scale: 1, angle: 0, duration: 200, ease: 'Back.easeOut' },
        { alpha: 0, scale: 1.08, duration: 280, ease: 'Quad.easeIn' },
      ],
      onComplete: () => flake.destroy(),
    });
  }

  /** One line of a snowflake through the centre, with a small fork at each end. */
  private spoke(g: Phaser.GameObjects.Graphics, a: number, r: number) {
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r;
    g.lineBetween(-dx, -dy, dx, dy);
    for (const end of [1, -1]) {
      const ex = dx * end * 0.62;
      const ey = dy * end * 0.62;
      for (const turn of [0.6, -0.6]) {
        g.lineBetween(ex, ey, ex + Math.cos(a + turn) * r * 0.3 * end, ey + Math.sin(a + turn) * r * 0.3 * end);
      }
    }
  }

  /**
   * Tide Goes In: water rises up the square as the tide comes in, or drains
   * down as it goes out, with a ripple. 520 ms. Clipped to the square.
   */
  private playSplash(view: SquareView, cx: number, cy: number) {
    const rising = view.tide === 'active';
    const half = CELL / 2;
    // The warning round: only a ripple, where the water will come.
    if (view.tide !== 'warning') this.playWater(rising, cx, cy, half);
    const ripple = this.add.ellipse(cx, cy + CELL * 0.12, CELL * 0.3, CELL * 0.12).setStrokeStyle(3, 0xd8eefa, 0.95).setDepth(DEPTH.bursts);
    this.tweens.add({ targets: ripple, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 420, delay: rising ? 120 : 0, ease: 'Quad.easeOut', onComplete: () => ripple.destroy() });
  }

  /** The water of a tide coming in (rising up the square) or going out (draining down it). */
  private playWater(rising: boolean, cx: number, cy: number, half: number) {
    const water = this.add.rectangle(cx, cy + half, CELL, CELL, 0x1a5fb4, 0.5).setOrigin(0.5, 1).setDepth(DEPTH.bursts);
    if (rising) {
      water.setScale(1, 0);
      this.tweens.chain({
        targets: water,
        tweens: [
          { scaleY: 1, duration: 260, ease: 'Sine.easeOut' },
          { alpha: 0, duration: 260, ease: 'Quad.easeIn' },
        ],
        onComplete: () => water.destroy(),
      });
    } else {
      this.tweens.add({ targets: water, scaleY: 0, alpha: 0.15, duration: 420, ease: 'Sine.easeIn', onComplete: () => water.destroy() });
    }
  }

  /**
   * Minesweeper: a mine goes off. A hot core, a shock ring and a few bits of
   * dirt thrown out. 500 ms. Nothing shakes, so the board stays readable.
   */
  private playBlast(_view: SquareView, cx: number, cy: number) {
    // Flower Field keeps the same core, ring and timing; the colours turn pink and the dirt turns to petals.
    const look = MINES_LOOKS[this.looks.mines ?? 'classic'];
    const core = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy);
    glow(core, 0, 0, CELL * 0.5, hex(look.blast[0]), 0.95);
    glow(core, 0, 0, CELL * 0.32, hex(look.blast[1]), 1);
    glow(core, 0, 0, CELL * 0.16, hex(look.blast[2]), 1);
    core.setScale(0.3);
    this.tweens.chain({
      targets: core,
      tweens: [
        { scale: 1.1, duration: 90, ease: 'Quad.easeOut' },
        { scale: 1.3, alpha: 0, duration: 260, ease: 'Quad.easeIn' },
      ],
      onComplete: () => core.destroy(),
    });
    const ring = this.add.circle(cx, cy, CELL * 0.3).setStrokeStyle(5, hex(look.blast[0]), 1).setDepth(DEPTH.bursts);
    this.onFx3d?.({ kind: 'debris', x: cx, y: cy, colors: [hex(look.bit), hex(look.blast[0]), hex(look.blast[1])] });
    this.tweens.add({ targets: ring, scale: 2.2, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7 + 0.3;
      const bit = (look.petals
        ? this.add.ellipse(cx, cy, 10, 6, hex(look.bit))
        : this.add.rectangle(cx, cy, 6, 6, hex(look.bit))).setAngle(i * 25).setDepth(DEPTH.bursts);
      this.tweens.add({
        targets: bit,
        x: cx + Math.cos(a) * CELL * 0.6,
        y: cy + Math.sin(a) * CELL * 0.6 + CELL * 0.12,
        angle: i * 25 + 120,
        alpha: 0,
        duration: 480,
        ease: 'Cubic.easeOut',
        onComplete: () => bit.destroy(),
      });
    }
  }

  /**
   * The Birds: three birds drop in as a flock lands, fly up and away as it
   * leaves, or wheel round the square the round before. About 520 ms.
   */
  private playFlock(view: SquareView, cx: number, cy: number) {
    const spots = [[-0.2, -0.16], [0.18, -0.06], [-0.06, 0.2]] as const;
    spots.forEach(([dx, dy], i) => {
      const bird = this.add.graphics().setDepth(DEPTH.bursts);
      const w = CELL * 0.13;
      bird.lineStyle(4, 0x14181f, 1);
      bird.beginPath();
      bird.moveTo(-w, -w * 0.4);
      bird.lineTo(0, w * 0.2);
      bird.lineTo(w, -w * 0.4);
      bird.strokePath();
      const x = cx + dx * CELL;
      const y = cy + dy * CELL;
      const delay = i * 50;
      if (view.flock === 'active') {
        bird.setPosition(x - CELL * 0.3, y - CELL * 0.7).setAlpha(0);
        this.tweens.chain({
          targets: bird,
          tweens: [
            { x, y, alpha: 1, duration: 300, delay, ease: 'Quad.easeOut' },
            { alpha: 0, duration: 160, ease: 'Linear' },
          ],
          onComplete: () => bird.destroy(),
        });
      } else if (view.flock === 'warning') {
        const turn = this.tweens.addCounter({
          from: 0,
          to: 1,
          delay,
          duration: 460,
          onUpdate: tw => {
            const t = tw.getValue() ?? 0;
            const a = Math.PI * 2 * t + i * 2.1;
            bird.setPosition(cx + Math.cos(a) * CELL * 0.28, cy + Math.sin(a) * CELL * 0.18).setAlpha(Math.sin(Math.PI * t));
          },
          onComplete: () => bird.destroy(),
        });
        bird.setAlpha(0).once('destroy', () => turn.remove());
      } else {
        bird.setPosition(x, y);
        this.tweens.add({ targets: bird, x: x + CELL * 0.35, y: y - CELL * 0.8, alpha: 0, duration: 460, delay, ease: 'Quad.easeIn', onComplete: () => bird.destroy() });
      }
    });
  }

  /** What's In The Cloud, Bro: grey puffs billow out and settle into the smoke. 550 ms. */
  private playSmoke(_view: SquareView, cx: number, cy: number) {
    const puffs = [[-0.18, -0.12, 0.2], [0.16, -0.16, 0.18], [0.12, 0.16, 0.22], [-0.14, 0.18, 0.17]] as const;
    puffs.forEach(([dx, dy, r], i) => {
      const puff = this.add.circle(cx + dx * CELL * 0.4, cy + dy * CELL * 0.4, r * CELL, 0x9a9490, 0.85).setScale(0.4).setDepth(DEPTH.bursts);
      this.tweens.add({
        targets: puff,
        x: cx + dx * CELL,
        y: cy + dy * CELL,
        scale: 1.2,
        alpha: 0,
        delay: i * 40,
        duration: 480,
        ease: 'Sine.easeOut',
        onComplete: () => puff.destroy(),
      });
    });
  }

  /** Shake It Off: dust kicks up and two crack lines flash across the square. 420 ms. */
  private playQuake(_view: SquareView, cx: number, cy: number) {
    this.playDust(cx, cy);
    const crack = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy);
    crack.lineStyle(3, 0x3a2818, 0.9);
    for (const row of [-0.12, 0.14]) {
      crack.beginPath();
      crack.moveTo(-CELL * 0.36, row * CELL);
      for (let k = 1; k <= 6; k++) crack.lineTo(-CELL * 0.36 + k * CELL * 0.12, row * CELL + (k % 2 ? -1 : 1) * CELL * 0.05);
      crack.strokePath();
    }
    crack.setScale(0.6, 1).setAlpha(0);
    this.tweens.chain({
      targets: crack,
      tweens: [
        { scaleX: 1, alpha: 1, duration: 100, ease: 'Quad.easeOut' },
        { alpha: 0, duration: 300, ease: 'Quad.easeIn' },
      ],
      onComplete: () => crack.destroy(),
    });
  }

  /**
   * Fog cards: fog rolls in over a square that just went dark and lifts off
   * one that just came into view, in about 250 ms, instead of snapping.
   * Returns true while a fade-in stands in for the square's static fog.
   * Nothing fades on the first draw, on a new board shape, or with Reduce Motion.
   */
  private fogFade(square: string, x: number, y: number, way: 'in' | 'out'): boolean {
    const running = this.fogFades.get(square);
    // A fade drawn where this square used to be (a flip or a new board shape) is dropped.
    if (running && (running.x !== x || running.y !== y)) {
      running.g.destroy();
      this.fogFades.delete(square);
    } else if (running) {
      if (running.way === way && !running.done) return way === 'in';
      // Finished, or turned round mid-fade: the static fog (or none) takes over.
      running.g.destroy();
      this.fogFades.delete(square);
      if (running.way === way) return false;
    }
    const before = this.wasHidden;
    if (this.calm || !before || before.shape !== this.fogShape) return false;
    const changed = way === 'in' ? !before.squares.has(square) : before.squares.has(square);
    if (!changed) return false;
    const g = fogFill(this.add.graphics().setDepth(DEPTH.fog), x, y);
    const fade = { g, way, x, y, done: false };
    this.fogFades.set(square, fade);
    g.setAlpha(way === 'in' ? 0 : 1);
    this.tweens.add({
      targets: g,
      alpha: way === 'in' ? 1 : 0,
      duration: way === 'in' ? 240 : 280,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        fade.done = true;
        // A lifted fog is gone; a fog that rolled in stays until the next redraw draws it for good.
        if (way === 'out' && this.fogFades.get(square) === fade) {
          g.destroy();
          this.fogFades.delete(square);
        }
      },
    });
    return way === 'in';
  }

  /**
   * Marks fog as fog on every board and frame (art direction 2.5: cyan and
   * teal mean hidden). Two faint teal wisps on each hidden square, and a cyan
   * edge on each side that meets a square you can see, so the fog never reads
   * as a dark square, even on dark boards.
   */
  private drawFogMarks(index: number, x: number, y: number) {
    const g = this.fogLayer;
    g.lineStyle(2, 0x3fb8b0, 0.32);
    g.beginPath().arc(x + CELL * 0.34, y + CELL * 0.4, CELL * 0.16, Math.PI * 1.05, Math.PI * 1.85).strokePath();
    g.beginPath().arc(x + CELL * 0.66, y + CELL * 0.68, CELL * 0.18, Math.PI * 1.1, Math.PI * 1.9).strokePath();
    const col = index % this.columns;
    const seen = (i: number) => i >= 0 && i < this.views.length && this.views[i] !== undefined && !this.views[i].isHidden && !this.views[i].isClosed;
    g.lineStyle(3, 0x6fe6dc, 0.95);
    if (index >= this.columns && seen(index - this.columns)) g.lineBetween(x, y + 1.5, x + CELL, y + 1.5);
    if (seen(index + this.columns)) g.lineBetween(x, y + CELL - 1.5, x + CELL, y + CELL - 1.5);
    if (col > 0 && seen(index - 1)) g.lineBetween(x + 1.5, y, x + 1.5, y + CELL);
    if (col < this.columns - 1 && seen(index + 1)) g.lineBetween(x + CELL - 1.5, y, x + CELL - 1.5, y + CELL);
  }

  /** Known Unknowns: a dashed violet line around the viewer's Blind Spot. */
  private drawBlindSpotEdges(index: number, x: number, y: number) {
    const col = index % this.columns;
    const inSpot = (i: number) => i >= 0 && i < this.views.length && this.views[i]?.blindSpot === true;
    const g = this.fogLayer;
    g.lineStyle(3 * this.tilt.stroke, 0x9a7ad8, 0.95);
    const dashed = (x1: number, y1: number, x2: number, y2: number) => {
      const steps = 4;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 0.6) / steps;
        g.lineBetween(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0, x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1);
      }
    };
    if (!inSpot(index - this.columns)) dashed(x, y + 1.5, x + CELL, y + 1.5);
    if (!inSpot(index + this.columns)) dashed(x, y + CELL - 1.5, x + CELL, y + CELL - 1.5);
    if (col === 0 || !inSpot(index - 1)) dashed(x + 1.5, y, x + 1.5, y + CELL);
    if (col === this.columns - 1 || !inSpot(index + 1)) dashed(x + CELL - 1.5, y, x + CELL - 1.5, y + CELL);
  }

  /** The Birds: dark birds on a grey patch, or grey stripes a round before they land. */
  private drawFlock(kind: 'warning' | 'active', x: number, y: number) {
    const g = this.fogLayer;
    if (kind === 'warning') {
      // Solid dark stripes and a frame, so it never reads as the faint storm warning.
      g.lineStyle(4 * this.tilt.stroke, 0x1f2633, 0.8);
      stripes(g, x, y, 12 * this.tilt.stripe, 1, 4 * this.tilt.stroke);
      g.lineStyle(3 * this.tilt.stroke, 0x1f2633, 0.9).strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
      return;
    }
    g.fillStyle(0x5a6272, 0.85).fillRect(x, y, CELL, CELL);
    g.lineStyle(4, 0x14181f, 1);
    for (const [px, py, s] of [[0.32, 0.34, 0.16], [0.68, 0.44, 0.14], [0.42, 0.7, 0.15]] as const) {
      const cx = x + CELL * px;
      const cy = y + CELL * py;
      const w = CELL * s;
      g.beginPath();
      g.moveTo(cx - w, cy - w * 0.4);
      g.lineTo(cx, cy + w * 0.2);
      g.lineTo(cx + w, cy - w * 0.4);
      g.strokePath();
    }
  }

  /** Dirt Hut: a block of packed dirt with a grassy top. */
  private drawWall(x: number, y: number) {
    const g = this.tileLayer;
    const inset = CELL * 0.1;
    const size = CELL - inset * 2;
    g.fillStyle(0x6b4423, 1).fillRect(x + inset, y + inset, size, size);
    g.fillStyle(0x5c9a3a, 1).fillRect(x + inset, y + inset, size, size * 0.22);
    g.fillStyle(0x4a2e16, 1);
    for (const [px, py] of [[0.3, 0.5], [0.65, 0.42], [0.45, 0.72], [0.75, 0.75], [0.22, 0.8]] as const) {
      g.fillRect(x + CELL * px - 3, y + CELL * py - 3, 6, 6);
    }
    g.lineStyle(3, 0x2e1c0c, 1).strokeRect(x + inset, y + inset, size, size);
  }

  /**
   * The Groundskeeper's counters (Tower 3): a small cream number on a navy pill
   * in the bottom-right corner, so it never sits under a piece badge.
   */
  private keeperCount(n: number, x: number, y: number) {
    if (this.standUp) return;
    this.labels.push(
      this.add.text(x + CELL - 4, y + CELL - 3, String(n), {
        fontFamily: MONO, fontSize: '13px', fontStyle: 'bold', color: '#fff4dc', backgroundColor: 'rgba(20,33,61,0.92)',
        padding: { x: 3, y: 1 },
      }).setOrigin(1, 1).setDepth(DEPTH.badges),
    );
  }

  /**
   * The Groundskeeper's hedge: a clipped box hedge. Dark green block, leaf
   * clumps lit from the top left, a soil shadow and a navy outline, so its
   * shape reads on every board, not its colour. Its wilt count sits in the corner.
   */
  private drawHedge(rounds: number, x: number, y: number) {
    const g = this.tileLayer;
    const inset = CELL * 0.07;
    const size = CELL - inset * 2;
    g.fillStyle(0x3a2412, 1).fillRect(x + inset, y + CELL - inset - CELL * 0.1, size, CELL * 0.1);
    g.fillStyle(0x24521f, 1).fillRoundedRect(x + inset, y + inset, size, size * 0.9, 8);
    const clumps = [[0.26, 0.26], [0.5, 0.22], [0.74, 0.26], [0.3, 0.5], [0.7, 0.5], [0.5, 0.48], [0.28, 0.72], [0.5, 0.74], [0.72, 0.72]] as const;
    for (const [px, py] of clumps) g.fillStyle(0x3d7d31, 1).fillCircle(x + CELL * px, y + CELL * py, CELL * 0.13);
    for (const [px, py] of clumps) g.fillStyle(0x62ad48, 1).fillCircle(x + CELL * (px - 0.03), y + CELL * (py - 0.035), CELL * 0.065);
    g.lineStyle(4, 0x14213d, 1).strokeRoundedRect(x + inset, y + inset, size, size * 0.9, 8);
    g.lineStyle(2, 0xb9e08a, 0.9).strokeRoundedRect(x + inset + 3, y + inset + 3, size - 6, size * 0.9 - 6, 6);
    this.keeperCount(rounds, x, y);
  }

  /**
   * A seedling: a sprout on a little soil mound, with its grow count. Planned
   * rows (the Almanac) show a dashed ring and a seed only.
   */
  private drawSeedling(kind: number | 'planned', x: number, y: number) {
    const g = this.fogLayer;
    const cx = x + CELL / 2;
    if (kind === 'planned') {
      g.lineStyle(5, 0xfff4dc, 0.7);
      for (let a = 0; a < 12; a += 2) g.beginPath().arc(cx, y + CELL / 2, CELL * 0.32, (a * Math.PI) / 6, ((a + 1) * Math.PI) / 6).strokePath();
      g.lineStyle(3, 0x14213d, 0.95);
      for (let a = 0; a < 12; a += 2) g.beginPath().arc(cx, y + CELL / 2, CELL * 0.32, (a * Math.PI) / 6, ((a + 1) * Math.PI) / 6).strokePath();
      g.fillStyle(0x14213d, 0.95).fillEllipse(cx, y + CELL / 2, CELL * 0.14, CELL * 0.1);
      g.fillStyle(0xc89a5a, 1).fillEllipse(cx, y + CELL / 2, CELL * 0.09, CELL * 0.06);
      return;
    }
    const ground = y + CELL * 0.74;
    // Soil mound.
    g.fillStyle(0x14213d, 0.95).fillEllipse(cx, ground, CELL * 0.5, CELL * 0.2);
    g.fillStyle(0x6b4423, 1).fillEllipse(cx, ground, CELL * 0.44, CELL * 0.15);
    g.fillStyle(0x8a5a32, 1).fillEllipse(cx - CELL * 0.05, ground - CELL * 0.02, CELL * 0.22, CELL * 0.06);
    // Stem and two leaves, navy behind for every square colour.
    const top = y + CELL * 0.36;
    g.lineStyle(8, 0x14213d, 0.95).lineBetween(cx, ground - CELL * 0.02, cx, top);
    g.lineStyle(4, 0x4caa32, 1).lineBetween(cx, ground - CELL * 0.02, cx, top);
    for (const dir of [-1, 1]) {
      const lx = cx + dir * CELL * 0.14;
      g.fillStyle(0x14213d, 0.95).fillEllipse(lx, top, CELL * 0.3, CELL * 0.17);
      g.fillStyle(0x6cc24a, 1).fillEllipse(lx, top, CELL * 0.24, CELL * 0.11);
      g.fillStyle(0xb8ea8c, 1).fillEllipse(lx - CELL * 0.03, top - CELL * 0.02, CELL * 0.09, CELL * 0.04);
    }
    this.keeperCount(kind, x, y);
  }

  /**
   * Compost: dark crumbly soil in a brown frame with diagonal hatching in the
   * corners (texture, not colour alone). The middle stays clear for a piece.
   */
  private drawCompost(x: number, y: number) {
    const g = this.tileLayer;
    g.fillStyle(0x5a3818, 0.42).fillRect(x, y, CELL, CELL);
    g.lineStyle(3, 0x24140a, 0.85);
    for (let i = 1; i <= 3; i++) {
      const d = (CELL * i) / 9;
      g.lineBetween(x + d, y, x, y + d);
      g.lineBetween(x + CELL, y + CELL - d, x + CELL - d, y + CELL);
      g.lineBetween(x + CELL - d, y, x + CELL, y + d);
      g.lineBetween(x, y + CELL - d, x + d, y + CELL);
    }
    g.fillStyle(0x8a5a32, 1);
    for (const [px, py] of [[0.18, 0.5], [0.82, 0.46], [0.5, 0.14], [0.46, 0.86], [0.3, 0.84], [0.7, 0.16]] as const) {
      g.fillCircle(x + CELL * px, y + CELL * py, CELL * 0.035);
    }
    g.lineStyle(3, 0xc89a5a, 0.95).strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
    g.lineStyle(2, 0x24140a, 1).strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
  }

  /**
   * The Fairy Ring: one mushroom in the bottom-left corner of each square of
   * the 3 by 3 block, so the middle stays clear for a piece. Coming: a pale cap
   * and a dashed ring. Up: a red cap with white spots on a soft green glow.
   */
  private drawFairyRing(active: boolean, x: number, y: number) {
    const g = this.tileLayer;
    if (active) g.fillStyle(0xc6e89a, 0.32).fillRect(x, y, CELL, CELL);
    const r = CELL * 0.13;
    for (const [px, py] of [[0.17, 0.8]] as const) {
      const mx = x + CELL * px;
      const my = y + CELL * py;
      g.fillStyle(0x14213d, active ? 0.95 : 0.7).fillRect(mx - r * 0.45, my - r * 0.2, r * 0.9, r * 1.2);
      g.fillStyle(0xfff4dc, active ? 1 : 0.7).fillRect(mx - r * 0.25, my - r * 0.05, r * 0.5, r * 1.0);
      g.fillStyle(0x14213d, active ? 0.95 : 0.7).fillEllipse(mx, my - r * 0.2, r * 2.4, r * 1.6);
      if (active) {
        g.fillStyle(0xd8402e, 1).fillEllipse(mx, my - r * 0.25, r * 2, r * 1.2);
        g.fillStyle(0xfff4dc, 1).fillCircle(mx - r * 0.4, my - r * 0.4, r * 0.22).fillCircle(mx + r * 0.35, my - r * 0.2, r * 0.18);
      } else {
        g.fillStyle(0xe8dcc4, 0.85).fillEllipse(mx, my - r * 0.25, r * 2, r * 1.2);
      }
    }
    if (!active) {
      g.lineStyle(3, 0x14213d, 0.6);
      for (let a = 0; a < 16; a += 2) g.beginPath().arc(x + CELL / 2, y + CELL / 2, CELL * 0.42, (a * Math.PI) / 8, ((a + 1) * Math.PI) / 8).strokePath();
    }
  }

  /** Flashlight: a warm wash on the lit squares. */
  private drawLit(x: number, y: number) {
    this.tileLayer.fillStyle(0xffe27a, 0.16).fillRect(x, y, CELL, CELL);
  }

  /** Footprints: two small pale prints, readable over the fog. */
  private drawFootprints(x: number, y: number) {
    const g = this.fogLayer;
    // Tilted (3D), the prints grow a little, so they stay two prints and not two specks.
    const k = Math.min(this.tilt.stroke, 1.35);
    for (const [px, py] of [[0.38, 0.62], [0.6, 0.38]] as const) {
      g.fillStyle(0x14213d, 0.9).fillEllipse(x + CELL * px, y + CELL * py, CELL * 0.16 * k, CELL * 0.24 * k);
      g.fillStyle(0xe8e2f4, 0.95).fillEllipse(x + CELL * px, y + CELL * py, CELL * 0.11 * k, CELL * 0.19 * k);
    }
  }

  /** Crystal Ball: a small violet ball in the bottom-left corner. */
  /**
   * Crayon Wall (House Rule): a block of crayon scribble on paper. Nobody may
   * move onto or through it. Shape, not colour alone: zigzag strokes and a thick edge.
   */
  private drawCrayonWall(x: number, y: number) {
    const g = this.tileLayer;
    const inset = CELL * 0.06;
    const size = CELL - inset * 2;
    g.fillStyle(0xfff4dc, 1).fillRect(x + inset, y + inset, size, size);
    g.lineStyle(4, 0xc2410c, 0.95);
    for (let i = 0; i < 5; i++) {
      const top = y + inset + size * (0.14 + i * 0.18);
      g.beginPath();
      g.moveTo(x + inset + size * 0.1, top);
      for (let k = 1; k <= 6; k++) g.lineTo(x + inset + size * (0.1 + k * 0.133), top + (k % 2 ? size * 0.08 : 0));
      g.strokePath();
    }
    g.lineStyle(4, 0x14213d, 1).strokeRect(x + inset, y + inset, size, size);
  }

  /**
   * Imaginary Friend (House Rule): a ghost pawn that blocks the square. A pale
   * pawn shape with a dashed outline, so it never reads as a real piece.
   */
  private drawGhostPawn(x: number, y: number) {
    const g = this.tileLayer;
    const cx = x + CELL / 2;
    // A pale blue square, so the ghost reads on light and dark squares alike.
    const inset = CELL * 0.06;
    g.fillStyle(0xdbe7ff, 0.85).fillRect(x + inset, y + inset, CELL - inset * 2, CELL - inset * 2);
    // The ghost: a rounded head and body with a wavy hem, white with a navy outline and two eyes.
    const top = y + CELL * 0.2, w = CELL * 0.26, hem = y + CELL * 0.8;
    const body = [new Phaser.Math.Vector2(cx - w, hem)];
    for (let k = 0; k <= 16; k++) {
      const a = Math.PI + (k * Math.PI) / 16;
      body.push(new Phaser.Math.Vector2(cx + Math.cos(a) * w, top + w + Math.sin(a) * w));
    }
    body.push(new Phaser.Math.Vector2(cx + w, hem));
    for (let k = 1; k <= 4; k++) body.push(new Phaser.Math.Vector2(cx + w - (k * w) / 2, hem - (k % 2 ? CELL * 0.07 : 0)));
    g.fillStyle(0xffffff, 0.95).fillPoints(body, true);
    g.lineStyle(3, 0x14213d, 0.95).strokePoints(body, true);
    g.fillStyle(0x14213d, 1).fillCircle(cx - w * 0.38, top + w * 0.95, CELL * 0.035).fillCircle(cx + w * 0.38, top + w * 0.95, CELL * 0.035);
    // A dashed frame: a blocked square, not a piece.
    g.lineStyle(2, 0x14213d, 0.9);
    const l = x + inset, t = y + inset, r = x + CELL - inset, b = y + CELL - inset;
    for (let d = 0; d < CELL - inset * 2; d += 12) {
      const e = Math.min(d + 6, CELL - inset * 2);
      g.lineBetween(l + d, t, l + e, t).lineBetween(l + d, b, l + e, b).lineBetween(l, t + d, l, t + e).lineBetween(r, t + d, r, t + e);
    }
  }

  /**
   * House Rule marks take the enemy's colour (story-run-shop.md section 2.3):
   * navy with a light edge for a Black enemy, white with a navy edge for a
   * White one. Each rule also has its own shape, so colour is never the only cue.
   */
  private houseInk(enemy: Color): { main: number; edge: number; text: string } {
    return enemy === 'black' ? { main: 0x14213d, edge: 0xfff4dc, text: '#fff4dc' } : { main: 0xffffff, edge: 0x14213d, text: '#14213d' };
  }

  /** A line drawn twice, edge then ink, so it reads on light and dark squares. */
  private inked(g: Phaser.GameObjects.Graphics, ink: { main: number; edge: number }, width: number, draw: () => void) {
    g.lineStyle(width + 3, ink.edge, 1);
    draw();
    g.lineStyle(width, ink.main, 1);
    draw();
  }

  /** A small count in a square's bottom right corner (Imaginary Friend's 4, a Perennial bud's rounds), over any piece. */
  private houseCount(ink: { main: number; edge: number; text: string }, text: string, x: number, y: number) {
    const g = this.markLayer;
    const cx = x + CELL - 13, cy = y + CELL - 13;
    g.fillStyle(ink.main, 1).fillCircle(cx, cy, 10);
    g.lineStyle(2, ink.edge, 1).strokeCircle(cx, cy, 10);
    this.labels.push(this.add.text(cx, cy, text, { fontFamily: MONO, fontSize: '12px', color: ink.text }).setOrigin(0.5).setDepth(DEPTH.marks));
  }

  /**
   * A square a House Rule marks (announced or running): a dashed outline in the
   * enemy's colour. While announced, the rule's own sign too. `taken`: a piece
   * or the rule's own wall or ghost stands there, so no sign is drawn over it.
   */
  private drawHouseSquare(mark: HouseMark, x: number, y: number, taken: boolean) {
    const g = this.fogLayer;
    const ink = this.houseInk(mark.enemy);
    const inset = CELL * 0.05;
    const size = CELL - inset * 2;
    const dash = (x1: number, y1: number, x2: number, y2: number) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      for (let t = 0; t < len; t += 12) {
        const e = Math.min(t + 7, len);
        g.lineBetween(x1 + ((x2 - x1) * t) / len, y1 + ((y2 - y1) * t) / len, x1 + ((x2 - x1) * e) / len, y1 + ((y2 - y1) * e) / len);
      }
    };
    const l = x + inset, t = y + inset, r = x + inset + size, b = y + inset + size;
    const cx = x + CELL / 2;
    this.inked(g, ink, 3, () => { dash(l, t, r, t); dash(r, t, r, b); dash(r, b, l, b); dash(l, b, l, t); });
    // Running (the wall is up, the ghost stands): the board draws the real thing.
    if (mark.rounds === undefined) return;
    if (taken && mark.rule !== 'house:perennial') return;
    switch (mark.rule) {
      case 'house:crayon-wall':
        // Dashed crayon: a zigzag scribble where the wall will stand.
        this.inked(g, ink, 3, () => {
          g.beginPath();
          g.moveTo(l + size * 0.12, t + size * 0.5);
          for (let k = 1; k <= 6; k++) g.lineTo(l + size * (0.12 + k * 0.127), t + size * (k % 2 ? 0.36 : 0.64));
          g.strokePath();
        });
        break;
      case 'house:imaginary-friend':
        // A faint pawn outline and the 4 rounds it will stay.
        this.inked(g, ink, 2, () => {
          g.strokeCircle(cx, y + CELL * 0.34, CELL * 0.11);
          g.strokeTriangle(cx, y + CELL * 0.45, cx - CELL * 0.18, y + CELL * 0.76, cx + CELL * 0.18, y + CELL * 0.76);
        });
        this.houseCount(ink, '4', x, y);
        break;
      case 'house:moss-creep':
        // Moss: three bumps along the bottom.
        g.fillStyle(0x4d7c3a, 0.9);
        for (const f of [0.28, 0.5, 0.72]) g.fillCircle(x + CELL * f, y + CELL * 0.8, CELL * 0.1);
        this.inked(g, ink, 2, () => { for (const f of [0.28, 0.5, 0.72]) g.beginPath().arc(x + CELL * f, y + CELL * 0.8, CELL * 0.1, Math.PI, 0).strokePath(); });
        break;
      case 'house:perennial':
        // A bud on the home square, with the rounds until it grows.
        g.fillStyle(0x4d7c3a, 0.95).fillEllipse(cx, y + CELL * 0.42, CELL * 0.18, CELL * 0.28);
        this.inked(g, ink, 2, () => { g.lineBetween(cx, y + CELL * 0.56, cx, y + CELL * 0.78); g.strokeEllipse(cx, y + CELL * 0.42, CELL * 0.18, CELL * 0.28); });
        if (mark.rounds) this.houseCount(ink, String(mark.rounds), x, y);
        break;
      case 'house:updraft':
        // The landing square: an up arrow.
        this.inked(g, ink, 3, () => {
          g.lineBetween(cx, y + CELL * 0.75, cx, y + CELL * 0.28);
          g.lineBetween(cx - CELL * 0.15, y + CELL * 0.43, cx, y + CELL * 0.28);
          g.lineBetween(cx + CELL * 0.15, y + CELL * 0.43, cx, y + CELL * 0.28);
        });
        break;
    }
  }

  /**
   * A piece a House Rule marks: the rule's own telegraph. Blanket Fort draws a
   * fort round the piece, Stopwatch Freeze a frost ring, Diplomatic Immunity a
   * sash; the rest wear a small corner badge with the rule's sign.
   */
  private drawHousePiece(g: Phaser.GameObjects.Graphics, mark: HouseMark, x: number, y: number, under: number) {
    const ink = this.houseInk(mark.enemy);
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    switch (mark.rule) {
      case 'house:blanket-fort':
        this.inked(g, ink, 3, () => {
          g.strokeTriangle(cx, y + CELL * 0.06, x + CELL * 0.06, y + CELL * 0.94, x + CELL * 0.94, y + CELL * 0.94);
        });
        return;
      case 'house:stopwatch-freeze':
        // Frost: an icy ring with six short spikes.
        g.lineStyle(8, ink.edge, 1).strokeCircle(cx, cy, CELL * 0.43);
        g.lineStyle(5, 0x8fd3ff, 1).strokeCircle(cx, cy, CELL * 0.43);
        this.inked(g, ink, 2, () => {
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3 + Math.PI / 6;
            g.lineBetween(cx + Math.cos(a) * CELL * 0.38, cy + Math.sin(a) * CELL * 0.38, cx + Math.cos(a) * CELL * 0.48, cy + Math.sin(a) * CELL * 0.48);
          }
        });
        return;
      case 'house:diplomatic-immunity': {
        // A sash across the bottom right corner (the bottom left holds the 2v1 seat tag and swamp marks).
        const pts = [
          new Phaser.Math.Vector2(x + CELL - 2, y + CELL * 0.38),
          new Phaser.Math.Vector2(x + CELL - 2, y + CELL * 0.62),
          new Phaser.Math.Vector2(x + CELL * 0.62, y + CELL - 2),
          new Phaser.Math.Vector2(x + CELL * 0.38, y + CELL - 2),
        ];
        g.fillStyle(ink.main, 1).fillPoints(pts, true);
        g.lineStyle(2, ink.edge, 1).strokePoints(pts, true);
        return;
      }
    }
    // A round badge in the top right column, under the piece's other badges (the top left holds tile marks).
    const bx = x + CELL - 12, by = y + 12 + under * 20, r = 10;
    g.fillStyle(ink.main, 1).fillCircle(bx, by, r);
    g.lineStyle(2, ink.edge, 1).strokeCircle(bx, by, r);
    g.lineStyle(2, ink.edge, 1);
    switch (mark.rule) {
      case 'house:second-guess':
        // A clock hand.
        g.strokeCircle(bx, by, 6);
        g.lineBetween(bx, by, bx, by - 5);
        g.lineBetween(bx, by, bx + 3, by + 2);
        break;
      case 'house:graft':
        // A green bud on a stem.
        g.fillStyle(0x6aa84f, 1).fillEllipse(bx, by - 2, 8, 11);
        g.strokeEllipse(bx, by - 2, 8, 11);
        g.lineBetween(bx, by + 3, bx, by + 8);
        break;
      case 'house:point-of-order':
        // Muted: a ring with a slash.
        g.strokeCircle(bx, by, 6);
        g.lineBetween(bx - 4, by + 4, bx + 4, by - 4);
        break;
      case 'house:updraft':
        // A wing.
        g.beginPath().arc(bx + 5, by + 4, 9, Math.PI, Math.PI * 1.5).strokePath();
        g.lineBetween(bx - 4, by + 4, bx + 5, by + 4);
        break;
      case 'house:overtime':
      case 'house:murmuration-swap':
        // Moves next: an arrow up (Overtime) or both ways (Swap).
        g.lineBetween(bx, by + 6, bx, by - 6);
        g.lineBetween(bx - 4, by - 2, bx, by - 6);
        g.lineBetween(bx + 4, by - 2, bx, by - 6);
        if (mark.rule === 'house:murmuration-swap') {
          g.lineBetween(bx - 4, by + 2, bx, by + 6);
          g.lineBetween(bx + 4, by + 2, bx, by + 6);
        }
        break;
      case 'house:mirror-step':
        // A mirror: a line with a reflected tick.
        g.lineBetween(bx, by - 7, bx, by + 7);
        g.lineBetween(bx - 6, by - 3, bx - 2, by + 1);
        g.lineBetween(bx + 6, by - 3, bx + 2, by + 1);
        break;
      default:
        this.labels.push(this.add.text(bx, by, 'H', { fontFamily: MONO, fontSize: '12px', color: ink.text }).setOrigin(0.5).setDepth(DEPTH.marks));
    }
  }

  private drawForecast(x: number, y: number) {
    const g = this.fogLayer;
    const bx = x + CELL * 0.18;
    const by = y + CELL * 0.8;
    g.fillStyle(0x14213d, 0.9).fillCircle(bx, by, CELL * 0.12);
    g.fillStyle(0xb48cff, 1).fillCircle(bx, by, CELL * 0.09);
    g.fillStyle(0xffffff, 0.85).fillCircle(bx - CELL * 0.03, by - CELL * 0.03, CELL * 0.025);
  }

  /**
   * YEET Style: a trail from the square the piece left to where it landed.
   * Wind-up curls round in a spin, Shoulder Barge leaves straight speed lines.
   * Drawn over the same gold flash as the base look. 320 ms, never shown with Reduce Motion.
   */
  private playYeetTrail(style: 'windup' | 'barge', from: string, cx: number, cy: number) {
    const index = this.views.findIndex(v => v.square === from);
    // Never draw a trail out of fog: it would show where a hidden piece was.
    if (index < 0 || this.views[index]!.isHidden) return;
    const fx = (index % this.columns) * CELL + CELL / 2;
    const fy = Math.floor(index / this.columns) * CELL + CELL / 2;
    const look = YEET_LOOKS[style];
    const g = this.add.graphics().setDepth(DEPTH.bursts);
    const dx = cx - fx, dy = cy - fy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    if (style === 'windup') {
      // A curled arc of dots that grow towards the landing square, then a spin ring.
      for (const [radius, color] of [[CELL * 0.07, hex(look.edge)], [CELL * 0.05, hex(look.trail)]] as const) {
        g.fillStyle(color, 1);
        for (let i = 1; i <= 6; i++) {
          const t = i / 7;
          const bend = Math.sin(Math.PI * t) * CELL * 0.32;
          g.fillCircle(fx + dx * t + nx * bend, fy + dy * t + ny * bend, radius * (0.5 + t * 0.6));
        }
      }
      const ring = this.add.graphics().setDepth(DEPTH.bursts).setPosition(cx, cy);
      for (const [width, color] of [[6, hex(look.edge)], [3, hex(look.trail)]] as const) {
        ring.lineStyle(width, color, 1);
        ring.beginPath();
        ring.arc(0, 0, CELL * 0.4, 0, Math.PI * 1.4);
        ring.strokePath();
      }
      this.tweens.add({ targets: ring, angle: 360, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    } else {
      // Three straight speed lines behind the landing square, and an impact chevron in front.
      for (const [width, color] of [[6, hex(look.edge)], [3, hex(look.trail)]] as const) {
        g.lineStyle(width, color, 1);
        for (const off of [-0.22, 0, 0.22]) {
          const ox = nx * CELL * off, oy = ny * CELL * off;
          const back = off === 0 ? 0.15 : 0.35;
          g.lineBetween(fx + dx * back + ox, fy + dy * back + oy, cx - ux * CELL * 0.3 + ox, cy - uy * CELL * 0.3 + oy);
        }
        const tipX = cx + ux * CELL * 0.42, tipY = cy + uy * CELL * 0.42;
        for (const side of [1, -1]) {
          g.lineBetween(tipX, tipY, tipX - ux * CELL * 0.14 + nx * CELL * 0.16 * side, tipY - uy * CELL * 0.14 + ny * CELL * 0.16 * side);
        }
      }
    }
    this.tweens.add({ targets: g, alpha: 0, duration: 320, delay: 60, ease: 'Quad.easeIn', onComplete: () => g.destroy() });
  }

  /**
   * Draws a look once into a texture, then places it as an image. Images are
   * batched, so a Style costs next to nothing per frame, where the same
   * circles on a Graphics layer are drawn again every frame. The image goes
   * with the labels, so the next redraw clears it.
   */
  private stamp(key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void, x: number, y: number, depth: number): Phaser.GameObjects.Image {
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false);
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    }
    const image = this.add.image(x, y, key).setDepth(depth);
    this.labels.push(image);
    return image;
  }

  /** Hatoful Gambit Style: a small perch under the Pigeon, in the Style's colour. Under the piece, so the piece colour still reads. */
  /** Mastery 5 gold: the same perch in gold, on a solid dark edge. */
  private drawPerch(style: 'rock' | 'wood', cx: number, y: number, gold = false): Phaser.GameObjects.Image {
    const look = PIGEON_LOOKS[style];
    const w = Math.ceil(CELL * 0.64), h = Math.ceil(CELL * 0.19);
    return this.stamp(`look:perch:${style}${gold ? ':gold' : ''}`, w, h, g => {
      g.fillStyle(hex(gold ? GOLD_LOOK.edge : look.edge), gold ? 1 : 0.55).fillEllipse(w / 2, h / 2, CELL * 0.62, CELL * 0.17);
      g.fillStyle(hex(gold ? GOLD_LOOK.gold : look.ring), gold ? 1 : 0.9).fillEllipse(w / 2, h / 2 - 1, CELL * 0.54, CELL * 0.11);
    }, cx, y + CELL * 0.86, DEPTH.tiles);
  }

  /**
   * Invisibility Cloak Style, on the owner's own hidden piece only. Shimmer:
   * three small sparkles round the piece. Smoke: three soft puffs at its foot.
   * Still, so it costs nothing per frame and needs nothing for Reduce Motion.
   */
  private drawCloak(style: 'shimmer' | 'smoke', x: number, y: number, gold = false) {
    const look = CLOAK_LOOKS[style];
    this.stamp(`look:cloak:${style}${gold ? ':gold' : ''}`, CELL, CELL, g => {
      if (style === 'shimmer') {
        for (const [sx, sy, s] of [[0.16, 0.2, 1], [0.84, 0.62, 0.8], [0.18, 0.78, 0.7]] as const) {
          const px = CELL * sx, py = CELL * sy, r = CELL * 0.11 * s;
          // Mastery 5 gold: the top sparkle is a gold star; the other two keep the Style colour.
          if (gold && sx === 0.16) {
            goldStar(g, px, py, r);
            continue;
          }
          for (const [grow, color] of [[1.5, hex(look.edge)], [1, hex(look.mark)]] as const) {
            g.fillStyle(color, 1);
            g.fillTriangle(px - r * 0.3 * grow, py, px + r * 0.3 * grow, py, px, py - r * grow);
            g.fillTriangle(px - r * 0.3 * grow, py, px + r * 0.3 * grow, py, px, py + r * grow);
            g.fillTriangle(px, py - r * 0.3 * grow, px, py + r * 0.3 * grow, px - r * grow, py);
            g.fillTriangle(px, py - r * 0.3 * grow, px, py + r * 0.3 * grow, px + r * grow, py);
          }
        }
      } else {
        const puffs = [[0.3, 0.12], [0.52, 0.15], [0.74, 0.11]] as const;
        for (const [sx, r] of puffs) g.fillStyle(hex(look.edge), 0.5).fillCircle(CELL * sx, CELL * 0.84, CELL * (r + 0.025));
        for (const [sx, r] of puffs) g.fillStyle(hex(look.mark), 0.8).fillCircle(CELL * sx, CELL * 0.84, CELL * r);
        // Mastery 5 gold: a small gold star above the puffs, top left, where Shimmer's gold star sits.
        if (gold) goldStar(g, CELL * 0.16, CELL * 0.2, CELL * 0.09);
      }
    }, x + CELL / 2, y + CELL / 2, DEPTH.pulse);
  }

  /** The Floor Is Lava: a dashed square where lava goes next, in the lava Style's colour. */
  private drawLavaNext(x: number, y: number) {
    const g = this.tileLayer;
    const look = LAVA_LOOKS[this.looks.lava ?? 'magma'];
    const inset = CELL * 0.12;
    const size = CELL - inset * 2;
    g.fillStyle(hex(look.nextFill), 0.18).fillRect(x + inset, y + inset, size, size);
    const steps = 5;
    const side = (x1: number, y1: number, x2: number, y2: number) => {
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 0.55) / steps;
        g.lineBetween(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0, x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1);
      }
    };
    const l = x + inset, t = y + inset, r = x + inset + size, b = y + inset + size;
    // Unlike lethal lava, the forecast stays open. Trace the hollow key glyph
    // at the bottom right where a piece on the tile won't cover it.
    for (const [width, color] of [[6, hex(look.nextEdge ?? look.bed)], [3, hex(look.nextLine)]] as const) {
      g.lineStyle(width * this.tilt.stroke, color, 0.95);
      side(l, t, r, t);
      side(r, t, r, b);
      side(r, b, l, b);
      side(l, b, l, t);
    }
    const ax = x + CELL - 12, ay = y + CELL - 6;
    g.fillStyle(hex(look.bed), 1).fillTriangle(ax, ay - 21, ax - 12, ay + 3, ax + 12, ay + 3);
    g.lineStyle(3, hex(look.hot), 1).strokeTriangle(ax, ay - 15, ax - 8, ay, ax + 8, ay);
  }

  /** Let It Go: a pale ice wash with two short glints in the top-left corner. */
  private drawIce(x: number, y: number) {
    const g = this.tileLayer;
    g.fillStyle(0xd8eefa, 0.35).fillRect(x, y, CELL, CELL);
    g.lineStyle(3 * this.tilt.stroke, 0x0c3a78, 0.45);
    g.lineBetween(x + CELL * 0.12, y + CELL * 0.3, x + CELL * 0.3, y + CELL * 0.12);
    g.lineBetween(x + CELL * 0.12, y + CELL * 0.46, x + CELL * 0.46, y + CELL * 0.12);
  }

  /** Tide Goes In: blue water with wave lines, or just the wave lines as a warning. */
  private drawTide(kind: 'warning' | 'active', x: number, y: number) {
    const g = this.tileLayer;
    if (kind === 'active') g.fillStyle(0x1a5fb4, 0.38).fillRect(x, y, CELL, CELL);
    g.lineStyle(3 * this.tilt.stroke, 0x0c3a78, kind === 'active' ? 0.9 : 0.75);
    for (const row of [0.35, 0.65]) {
      const wy = y + CELL * row;
      g.beginPath();
      g.moveTo(x + CELL * 0.15, wy);
      for (let i = 1; i <= 4; i++) {
        g.lineTo(x + CELL * (0.15 + i * 0.175), wy + (i % 2 === 0 ? 0 : -CELL * 0.06));
      }
      g.strokePath();
    }
  }

  /** Conveyor belts and one-way squares: a faint chevron pointing the way pieces go. */
  private drawFlow(flow: 'up' | 'down' | 'left' | 'right', cx: number, cy: number) {
    const g = this.tileLayer;
    const [dx, dy] = flow === 'up' ? [0, -1] : flow === 'down' ? [0, 1] : flow === 'left' ? [-1, 0] : [1, 0];
    const len = CELL * 0.16;
    // Tip ahead of the centre, two arms swept back.
    const tx = cx + dx * len, ty = cy + dy * len;
    g.lineStyle(4, 0x0c3a78, 0.4);
    for (const side of [-1, 1]) {
      g.lineBetween(tx, ty, tx - dx * len * 1.6 + dy * side * len * 1.4, ty - dy * len * 1.6 + dx * side * len * 1.4);
    }
  }

  /** Shake It Off: an orange arrow at the edge of the square, pointing where the quake moves the piece. */
  private drawQuake({ dx, dy }: { dx: number; dy: number }, cx: number, cy: number) {
    const g = this.fogLayer;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const tip = CELL * 0.46, tail = CELL * 0.24, head = CELL * 0.1;
    const tx = cx + ux * tip, ty = cy + uy * tip;
    g.lineStyle(4, 0xb35900, 0.95);
    g.lineBetween(cx + ux * tail, cy + uy * tail, tx, ty);
    for (const side of [-1, 1]) {
      g.lineBetween(tx, ty, tx - ux * head + uy * side * head, ty - uy * head - ux * side * head);
    }
  }

  /** The Roomba: a grey disc with a light rim and a bumper on the side it is heading. */
  private drawRoomba(heading: 'up' | 'down' | 'left' | 'right', cx: number, cy: number) {
    const g = this.fogLayer;
    const r = CELL * 0.4;
    g.fillStyle(0x3b4252, 0.55).fillCircle(cx, cy, r);
    g.lineStyle(3, 0xe5e9f0, 0.8).strokeCircle(cx, cy, r);
    const [dx, dy] = heading === 'up' ? [0, -1] : heading === 'down' ? [0, 1] : heading === 'left' ? [-1, 0] : [1, 0];
    g.lineStyle(5, 0x88c0d0, 0.95);
    g.lineBetween(cx + dx * r * 0.8 - dy * r * 0.55, cy + dy * r * 0.8 - dx * r * 0.55, cx + dx * r * 0.8 + dy * r * 0.55, cy + dy * r * 0.8 + dx * r * 0.55);
  }

  /** Crop Circles: wheat-gold square with flattened rings; just the rings, dashed-looking, as a warning. */
  private drawCrop(kind: 'warning' | 'active', x: number, y: number) {
    const g = this.tileLayer;
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    if (kind === 'active') g.fillStyle(0xd9b24a, 0.42).fillRect(x, y, CELL, CELL);
    g.lineStyle(3, 0x6b4a0c, kind === 'active' ? 0.85 : 0.6);
    g.strokeCircle(cx, cy, CELL * 0.4);
    if (kind === 'active') g.strokeCircle(cx, cy, CELL * 0.22);
  }

  /** Thinking With Portals: a glowing oval ring, blue or orange, under the piece. */
  private drawPortal(kind: 'blue' | 'orange', cx: number, cy: number) {
    const g = this.tileLayer;
    const color = kind === 'blue' ? 0x1f6fe0 : 0xf07a12;
    const w = CELL * 0.84;
    const h = CELL * 0.84;
    g.fillStyle(color, 0.16).fillEllipse(cx, cy, w, h);
    // A navy outline keeps the ring clear on light and dark squares.
    g.lineStyle(7, 0x14213d, 0.85).strokeEllipse(cx, cy, w, h);
    g.lineStyle(4, color, 1).strokeEllipse(cx, cy, w, h);
  }

  /**
   * The Storm Closes In: four corner brackets on a square the storm takes soon. The core is
   * storm navy or near-white, whichever contrasts more with the square, on an edge of the other.
   */
  /** Phone layouts (the app's phone breakpoints): a square is small on screen there. */
  private phoneSized(): boolean {
    return typeof window !== 'undefined' && Boolean(window.matchMedia?.(PHONE_MEDIA).matches);
  }

  private drawStormCorners(x: number, y: number, squareColor: number) {
    const g = this.stormLayer;
    const NAVY = 0x34457a, LIGHT = 0xf4f6fb;
    const core = contrast(NAVY, squareColor) >= contrast(LIGHT, squareColor) ? NAVY : LIGHT;
    const edge = core === NAVY ? LIGHT : NAVY;
    // On a phone a square is about half its drawn size on screen, so the brackets are drawn
    // thicker and a little longer there to stay clear (3D audit; both views).
    const phone = this.phoneSized();
    const k = phone ? 1.6 : 1;
    // The wide edge line stays inside the square, also on the tilted board.
    const inset = 4 * this.tilt.stroke * k;
    const arm = CELL * (phone ? 0.3 : 0.26);
    const l = x + inset, t = y + inset, r = x + CELL - inset, b = y + CELL - inset;
    const corners: [number, number, number, number][] = [[l, t, 1, 1], [r, t, -1, 1], [l, b, 1, -1], [r, b, -1, -1]];
    for (const [width, color, alpha] of [[8, edge, 0.9], [4, core, 1]] as const) {
      g.lineStyle(width * this.tilt.stroke * k, color, alpha);
      for (const [cx, cy, dx, dy] of corners) {
        g.beginPath();
        g.moveTo(cx + dx * arm, cy);
        g.lineTo(cx, cy);
        g.lineTo(cx, cy + dy * arm);
        g.strokePath();
      }
    }
  }

  /** Death And Taxes: a dashed red frame on navy with a coin, on the pawn taxed after this move. */
  private drawTaxed(x: number, y: number) {
    const g = this.fogLayer;
    const inset = CELL * 0.08;
    const size = CELL - inset * 2;
    // A solid navy line under the red dashes keeps the frame clear on dark squares too.
    g.lineStyle(5 * this.tilt.stroke, 0x14213d, 0.9).strokeRect(x + inset, y + inset, size, size);
    g.lineStyle(3 * this.tilt.stroke, 0xe8463c, 1);
    const steps = 4;
    const side = (x1: number, y1: number, x2: number, y2: number) => {
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 0.6) / steps;
        g.lineBetween(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0, x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1);
      }
    };
    const l = x + inset, t = y + inset, r = x + inset + size, b = y + inset + size;
    side(l, t, r, t);
    side(r, t, r, b);
    side(r, b, l, b);
    side(l, b, l, t);
    // A gold coin in the bottom-left corner (badges use the top-right), so the mark reads as "tax".
    g.fillStyle(0xe0b040, 1).fillCircle(l + CELL * 0.12, b - CELL * 0.12, CELL * 0.1);
    g.lineStyle(2, 0x14213d, 1).strokeCircle(l + CELL * 0.12, b - CELL * 0.12, CELL * 0.1);
  }

  /** Respawn: a white ring with a navy edge and a plus, where a pawn comes back next round. Seen by both sides. */
  private drawRespawnNext(cx: number, cy: number) {
    const g = this.fogLayer;
    const r = CELL * 0.3;
    // Navy under white keeps it clear on light and dark squares.
    const k = this.tilt.stroke;
    g.lineStyle(7 * k, 0x14213d, 0.9).strokeCircle(cx, cy, r);
    g.lineStyle(3 * k, 0xffffff, 1).strokeCircle(cx, cy, r);
    const arm = CELL * 0.13;
    g.lineStyle(7 * k, 0x14213d, 0.9);
    g.lineBetween(cx - arm, cy, cx + arm, cy);
    g.lineBetween(cx, cy - arm, cx, cy + arm);
    g.lineStyle(3 * k, 0xffffff, 1);
    g.lineBetween(cx - arm, cy, cx + arm, cy);
    g.lineBetween(cx, cy - arm, cx, cy + arm);
  }

  /** Big Beak Is Watching: a golden eye on the Surveillance Square. */
  private drawEye(cx: number, cy: number) {
    const g = this.fogLayer;
    g.fillStyle(0xd8a838, 0.18).fillEllipse(cx, cy, CELL * 0.86, CELL * 0.5);
    g.lineStyle(3, 0xe0b040, 0.95).strokeEllipse(cx, cy, CELL * 0.86, CELL * 0.5);
    g.fillStyle(0xe0b040, 0.95).fillCircle(cx, cy, CELL * 0.14);
    g.fillStyle(0x18120a, 1).fillCircle(cx, cy, CELL * 0.06);
  }

  /** What's In The Cloud, Bro: grey puffs, seen by both sides. */
  private drawSmoke(x: number, y: number) {
    const g = this.fogLayer;
    g.fillStyle(0x9a9490, 0.28).fillRect(x, y, CELL, CELL);
    for (const [sx, sy, r] of SMOKE_PUFFS) {
      g.fillStyle(0xc8c2bc, 0.32).fillCircle(x + CELL * sx, y + CELL * sy, CELL * r);
    }
  }

  /** Forgive Me: a violet ring on the confessing piece, a dashed ghost ring where it declared. */
  /** MOD-D019 Spoiler Alert: an amber ring with a "next" tick on the marked piece. */
  private drawSpoiler(cx: number, cy: number) {
    const g = this.fogLayer;
    const r = CELL * 0.44;
    g.lineStyle(4, 0x7a4a00, 0.9).strokeCircle(cx, cy, r);
    g.lineStyle(2.5, SPOILER_GOLD, 1).strokeCircle(cx, cy, r);
    g.fillStyle(SPOILER_GOLD, 1).fillTriangle(cx + r - 2, cy - r - 2, cx + r + 8, cy - r + 4, cx + r - 2, cy - r + 10);
  }

  private drawConfession(kind: 'piece' | 'target', cx: number, cy: number) {
    const g = this.fogLayer;
    const r = CELL * 0.42;
    if (kind === 'piece') {
      g.lineStyle(3, 0xb07ae0, 0.95).strokeCircle(cx, cy, r);
      return;
    }
    g.fillStyle(0xb07ae0, 0.16).fillCircle(cx, cy, r);
    g.lineStyle(3, 0xb07ae0, 0.95);
    const dashes = 12;
    for (let i = 0; i < dashes; i++) {
      const a = (i / dashes) * Math.PI * 2;
      g.beginPath();
      g.arc(cx, cy, r, a, a + Math.PI / dashes);
      g.strokePath();
    }
  }

  /** Bandersnatch Protocol: a glowing cyan seam down the middle of the board. */
  private drawMirrorEdge(x: number, y: number) {
    const g = this.fogLayer;
    g.fillStyle(0x5ad8e6, 0.18).fillRect(x - 4, y, 8, CELL);
    g.lineStyle(2, 0x5ad8e6, 0.9).lineBetween(x, y, x, y + CELL);
  }
}
