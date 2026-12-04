import type { Color } from '@pigeon-chess/game-core';

/**
 * The Pigeon Set: twelve animated pixel pigeons made in PixelLab
 * (docs/art/sprite-list.md section 3). Each piece and side has one sheet in
 * the art direction 5.4 layout, one row per state. White faces south (towards
 * the viewer) and Black faces north. Sheets are packed from the raw 64x64
 * frames in art/pieces/pigeon_pixel by game/scripts/pack-pigeon-set.py.
 */

export const SPRITE_STATES = ['idle', 'selected', 'move', 'capture', 'hit', 'check'] as const;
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
export const PIGEON_SPRITE_TYPES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'] as const;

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
