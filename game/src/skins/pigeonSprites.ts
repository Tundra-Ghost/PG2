import type { Color } from '@pigeon-chess/game-core';

/**
 * The Pigeon Set: twelve animated pixel pigeons made in PixelLab
 * (docs/art/sprite-list.md section 3). Each piece and side has one sheet in
 * the art direction 5.4 layout, one row per state. White faces south (towards
 * the viewer) and Black faces north. Sheets are packed from the raw 64x64
 * frames in art/pieces/pigeon_pixel by game/scripts/pack-pigeon-set.py.
 */

export const SPRITE_STATES = ['idle', 'selected', 'move', 'capture', 'hit', 'blocked', 'check', 'move-e', 'move-w', 'capture-e', 'capture-w'] as const;
export type SpriteState = (typeof SPRITE_STATES)[number];

interface Rect { x: number; y: number; w: number; h: number }
export interface SheetState { row: number; fps: number; loop: boolean; frames: Rect[] }
export interface SheetMeta { image: string; frameSize: number; direction: string; states: Partial<Record<SpriteState, SheetState>> }

const images = import.meta.glob('../assets/pieces/sprites/*.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const metas = import.meta.glob('../assets/pieces/sprites/*.json', { import: 'default', eager: true }) as Record<string, SheetMeta>;

const byName = (path: string) => path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '');
const URLS = new Map(Object.entries(images).map(([path, url]) => [byName(path), url]));
const METAS = new Map(Object.entries(metas).map(([path, meta]) => [byName(path), meta]));

/** White faces the viewer, Black faces away, on the web board. */
const FACING: Record<Color, 's' | 'n'> = { white: 's', black: 'n' };

/** The piece types with a sheet. Other types use the classic art in the set's colours. */
export const PIGEON_SPRITE_TYPES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn', 'chancellor', 'royal_guard', 'pigeon'] as const;

/** Screen side a piece moves towards: east is right, west is left. */
export type Side = 'e' | 'w';

/**
 * A move goes sideways when it covers more files than ranks on screen. The
 * pigeon then turns to face where it is going: east right, west left.
 * Straight up or down, and true diagonals, keep the home facing.
 */
export function sideOf(dx: number, dy: number): Side | null {
  if (Math.abs(dx) <= Math.abs(dy) || dx === 0) return null;
  return dx > 0 ? 'e' : 'w';
}

/** The row to play: the sideways version (`move-e`) when the sheet has it, else the plain one. */
export function sidedState(meta: SheetMeta, state: SpriteState, side: Side | null): SpriteState {
  if (!side || (state !== 'move' && state !== 'capture')) return state;
  const sided = `${state}-${side}` as SpriteState;
  return meta.states[sided] ? sided : state;
}

/** Types whose sheet loads only once one is on the board (most games never have them). */
export const LAZY_SPRITE_TYPES: readonly string[] = ['chancellor', 'royal_guard', 'pigeon'];

/**
 * The loop a pigeon plays while nothing else is happening: a King in check
 * panics, a picked piece stands proud, a picked piece with nowhere to go
 * shuffles, stuck, and the rest breathe.
 */
export function pickLoop(view: { isInCheck: boolean; isSelected: boolean; isStuck?: boolean }, shownType: string): SpriteState {
  if (view.isInCheck && shownType === 'king') return 'check';
  if (view.isSelected) return view.isStuck ? 'blocked' : 'selected';
  return 'idle';
}

export function hasPigeonSprite(type: string): boolean {
  return (PIGEON_SPRITE_TYPES as readonly string[]).includes(type);
}

/** One piece's sheet: the image URL and its frame layout. Null for a type with no sheet. */
export function pigeonSheet(type: string, color: Color): { url: string; meta: SheetMeta } | null {
  const name = `${type}-${color}-${FACING[color]}`;
  const url = URLS.get(name);
  const meta = METAS.get(name);
  return url && meta ? { url, meta } : null;
}

/** The still pose (idle frame 0), for menus and the Scrapbook. */
export function pigeonStill(type: string, color: Color): string | null {
  return hasPigeonSprite(type) ? URLS.get(`${type}-${color}`) ?? null : null;
}

/** Frame name in the board texture: `idle:0`, `check:3`. */
export const spriteFrame = (state: SpriteState, index: number) => `${state}:${index}`;

/** One pigeon's running animation: its loop, a one-shot on top, when that started, and where its loop starts (0 to 1). */
export interface SpriteAnim {
  base: SpriteState;
  once: SpriteState | null;
  start: number;
  offset: number;
}

/**
 * The frame a pigeon shows at `now` (ms). A one-shot plays once, then the
 * pigeon goes back to its loop from the start (the anim is updated in place).
 * `still` (Reduce Motion, or a frozen piece) always gives the still pose.
 * A state the sheet does not have falls back to idle.
 */
export function spriteFrameAt(meta: SheetMeta, anim: SpriteAnim, now: number, still: boolean): string {
  if (still || !meta.states.idle) return spriteFrame('idle', 0);
  const loopState: SpriteState = meta.states[anim.base] ? anim.base : 'idle';
  if (anim.once && !meta.states[anim.once]) anim.once = null;
  let state: SpriteState = anim.once ?? loopState;
  let row = meta.states[state]!;
  let step = Math.floor(((now - anim.start) / 1000) * row.fps);
  if (anim.once && step >= row.frames.length) {
    anim.once = null;
    anim.start = now;
    state = loopState;
    row = meta.states[state]!;
    step = 0;
  }
  const n = row.frames.length;
  const index = row.loop ? (Math.max(0, step) + Math.floor(anim.offset * n)) % n : Math.min(Math.max(0, step), n - 1);
  return spriteFrame(state, index);
}
