import type { Color } from '@pigeon-chess/game-core';
import { ASCII_BOX, ASCII_COLS, ASCII_FRAMES, ASCII_GLYPHS, ASCII_OUTLINE, ASCII_ROWS, ASCII_TONES, asciiCells } from './asciiArt';
import { piecePaletteFor } from './packs';

/**
 * The ASCII Set on the board: one sprite sheet per piece type and side, with
 * ASCII_FRAMES frames of the idle loop. Glyphs are drawn once into an atlas
 * per side and size, then copied cell by cell, so building a sheet never lays
 * out text. The board only switches frames, about 10 times a second.
 */

const FONT = "'DM Mono', ui-monospace, monospace";

/** The sets drawn from characters: the ASCII Set and its Mythic Phosphor variant. */
export const ASCII_SETS: readonly string[] = ['ascii', 'phosphor'];
export const isAsciiSet = (set: string | undefined): boolean => ASCII_SETS.includes(set ?? '');

/**
 * Glyph colours for each tone, shade to light. `band` picks one of a Phosphor
 * set's colour bands; without it, the set's own glyph colours.
 */
export function asciiTones(color: Color, set = 'ascii', band?: number): string[] {
  const p = piecePaletteFor(set, color);
  const pair = band !== undefined ? p.phosphor?.[band] : undefined;
  const dim = pair?.[0] ?? p.glyphDim ?? p.stroke;
  const bright = pair?.[1] ?? p.glyph ?? p.fill;
  return Array.from({ length: ASCII_TONES }, (_, i) => mix(dim, bright, i / (ASCII_TONES - 1)));
}

/**
 * Phosphor: the band a cell is in on a frame. The bands roll down the piece,
 * so each character steps through amber, green and cyan once per loop.
 */
export function phosphorBand(row: number, frame: number, bands: number): number {
  const at = row / ASCII_ROWS - frame / ASCII_FRAMES;
  return Math.floor((((at % 1) + 1) % 1) * bands) % bands;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** Waits for the mono font, a moment at most. A slow phone may still get the fallback face once; it is not cached. */
export async function asciiFontReady(): Promise<void> {
  try {
    await Promise.race([document.fonts.load(`500 16px ${FONT}`), new Promise(resolve => setTimeout(resolve, 800))]);
  } catch {
    // The fallback monospace face is fine.
  }
}

export interface GlyphAtlas {
  canvas: HTMLCanvasElement;
  cellW: number;
  cellH: number;
  /** Top-left corner of a glyph in a tone. */
  at(glyph: string, tone: number): [number, number];
}

const atlases = new Map<string, GlyphAtlas>();

/**
 * Every glyph in every tone of one side, at one cell size. Cached. `outlined`
 * rings each glyph in the side's outline colour, for glyphs that fly loose
 * over any square (a capture).
 */
export function glyphAtlas(color: Color, cellW: number, cellH: number, outlined = false, set = 'ascii', band?: number): GlyphAtlas {
  const key = `${set}:${band ?? '-'}:${color}:${cellW}:${cellH}:${outlined}`;
  const cached = atlases.get(key);
  if (cached) return cached;
  // Only kept once the real font is in, so a slow font load never sticks for the session.
  let fontIn = false;
  try {
    fontIn = document.fonts.check(`500 16px ${FONT}`);
  } catch {
    // No font API: build it each time.
  }
  const w = Math.ceil(cellW);
  const h = Math.ceil(cellH);
  const canvas = document.createElement('canvas');
  canvas.width = w * ASCII_GLYPHS.length;
  canvas.height = h * ASCII_TONES;
  const ctx = canvas.getContext('2d')!;
  // Glyphs fill the slot without spilling: anything outside it would be cut off when copied.
  const fontPx = Math.round(cellH * (outlined ? 0.8 : 1.1));
  ctx.font = `500 ${fontPx}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tones = asciiTones(color, set, band);
  if (outlined) {
    ctx.strokeStyle = piecePaletteFor(set, color).stroke;
    ctx.lineWidth = Math.max(2, cellH * 0.16);
    ctx.lineJoin = 'round';
  }
  tones.forEach((tone, t) => {
    ctx.fillStyle = tone;
    ASCII_GLYPHS.forEach((glyph, g) => {
      // '_' sits below the baseline; lift it so it lands on the slot's bottom edge.
      const y = t * h + h * 0.5 - (glyph === '_' ? fontPx * 0.3 : 0);
      if (outlined) ctx.strokeText(glyph, g * w + w / 2, y);
      ctx.fillText(glyph, g * w + w / 2, y);
    });
  });
  const index = new Map(ASCII_GLYPHS.map((glyph, i) => [glyph, i]));
  const atlas: GlyphAtlas = { canvas, cellW: w, cellH: h, at: (glyph, tone) => [(index.get(glyph) ?? 0) * w, tone * h] };
  if (fontIn) atlases.set(key, atlas);
  return atlas;
}

/** Frames per row in a sheet. */
export const ASCII_SHEET_COLS = 4;

/**
 * One piece's idle loop as a sheet of `size` x `size` frames, ASCII_SHEET_COLS
 * to a row. The outline, cells and shadow are drawn once and copied into each
 * frame; only the glyphs change. A Phosphor sheet also rolls colour bands
 * through the glyphs, and draws faint scanlines over the cells.
 */
export function renderAsciiSheet(type: string, color: Color, size: number, set = 'ascii'): HTMLCanvasElement | null {
  const base = asciiCells(type, 0);
  if (!base.length) return null;
  const palette = piecePaletteFor(set, color);
  const cw = (ASCII_BOX.w * size) / ASCII_COLS;
  const ch = (ASCII_BOX.h * size) / ASCII_ROWS;
  const x0 = ASCII_BOX.x * size;
  const y0 = ASCII_BOX.y * size;
  const pad = ASCII_OUTLINE * size;

  // The still part: outline and cells, with the same soft shadow as the other sets.
  const body = document.createElement('canvas');
  body.width = body.height = size;
  const b = body.getContext('2d')!;
  b.shadowColor = 'rgba(0, 0, 0, 0.5)';
  b.shadowBlur = size * 0.05;
  b.shadowOffsetY = size * 0.025;
  b.fillStyle = palette.stroke;
  b.beginPath();
  for (const c of base) b.rect(x0 + c.col * cw - pad, y0 + c.row * ch - pad, cw + 2 * pad, ch + 2 * pad);
  b.fill();
  b.shadowColor = 'transparent';
  b.fillStyle = palette.fill;
  b.beginPath();
  for (const c of base) b.rect(x0 + c.col * cw - 0.25, y0 + c.row * ch - 0.25, cw + 0.5, ch + 0.5);
  b.fill();

  const bands = palette.phosphor?.length ?? 0;
  if (bands) {
    // Scanlines: a faint dark line every third pixel row of the cells, drawn once.
    b.save();
    b.beginPath();
    for (const c of base) b.rect(x0 + c.col * cw, y0 + c.row * ch, cw, ch);
    b.clip();
    b.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = Math.floor(y0); y < size; y += 3) b.fillRect(0, y, size, 1);
    b.restore();
  }

  // Phosphor: one atlas per colour band. The ASCII Set: one atlas.
  const bandAtlases = bands ? palette.phosphor!.map((_, band) => glyphAtlas(color, cw, ch, false, set, band)) : [glyphAtlas(color, cw, ch, false, set)];
  const rows = Math.ceil(ASCII_FRAMES / ASCII_SHEET_COLS);
  const sheet = document.createElement('canvas');
  sheet.width = size * ASCII_SHEET_COLS;
  sheet.height = size * rows;
  const ctx = sheet.getContext('2d')!;
  for (let f = 0; f < ASCII_FRAMES; f++) {
    const fx = (f % ASCII_SHEET_COLS) * size;
    const fy = Math.floor(f / ASCII_SHEET_COLS) * size;
    ctx.drawImage(body, fx, fy);
    for (const c of asciiCells(type, f / ASCII_FRAMES)) {
      const atlas = bandAtlases[bands ? phosphorBand(c.row, f, bands) : 0];
      const [sx, sy] = atlas.at(c.glyph, c.tone);
      ctx.drawImage(atlas.canvas, sx, sy, atlas.cellW, atlas.cellH, fx + x0 + c.col * cw, fy + y0 + c.row * ch, atlas.cellW, atlas.cellH);
    }
  }
  return sheet;
}
