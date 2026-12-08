import type { Color } from '@pigeon-chess/game-core';
import { pieceSet, type PiecePalette } from './packs';

// The classic art: one 48x48 SVG per piece type, coloured by CSS variables.
const files = import.meta.glob('../assets/pieces/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const CLASSIC = new Map(
  Object.entries(files).map(([path, svg]) => [path.slice(path.lastIndexOf('/') + 1, -4), svg]),
);

/** Every piece type with art. Sets that leave a type out use the classic drawing. */
export const PIECE_TYPES = [...CLASSIC.keys()];

export function hasClassicArt(type: string): boolean {
  return CLASSIC.has(type);
}

/**
 * One piece's SVG in a set, still using currentColor and the --pc-* variables.
 * Null when no set has art for the type.
 */
export function pieceSvg(setId: string, type: string): string | null {
  const set = pieceSet(setId);
  const svg = set.art?.[type] ?? CLASSIC.get(type);
  if (!svg) return null;
  return set.strokeWidth ? svg.replace('stroke-width="2"', `stroke-width="${set.strokeWidth}"`) : svg;
}

export function piecePalette(setId: string, color: Color): PiecePalette {
  return pieceSet(setId).palette[color];
}

/** CSS variables that colour a piece SVG drawn in the page. */
export function paletteStyle(palette: PiecePalette): Record<string, string> {
  return {
    '--pc-stroke': palette.stroke,
    '--pc-fill': palette.fill,
    '--pc-hatch': palette.hatch,
    '--pc-xhatch': palette.xhatch,
    '--pc-accent': palette.accent ?? palette.fill,
    '--pc-glyph': palette.glyph ?? palette.fill,
    '--pc-glyph-dim': palette.glyphDim ?? palette.fill,
  };
}

/** The SVG with one side's colours baked in, sized in pixels: a canvas cannot read CSS variables. */
export function pieceSvgMarkup(setId: string, type: string, color: Color, size: number): string | null {
  const svg = pieceSvg(setId, type);
  if (!svg) return null;
  const c = piecePalette(setId, color);
  // A side's bolder board outline (the set's own width otherwise; see PiecePalette.boardStrokeWidth).
  // Only the root <svg>'s width: inner parts with their own width keep it.
  const outlined = c.boardStrokeWidth ? svg.replace(/(<svg[^>]*?)stroke-width="[\d.]+"/, `$1stroke-width="${c.boardStrokeWidth}"`) : svg;
  return outlined
    // Before currentColor: an accent that falls back to the stroke (Gerald's neck line on Gerald's Crown).
    .split('var(--pc-accent,currentColor)').join(c.accent ?? c.stroke)
    .split('currentColor').join(c.stroke)
    .split('var(--pc-accent,var(--pc-fill))').join(c.accent ?? c.fill)
    .split('var(--pc-glyph,var(--pc-fill))').join(c.glyph ?? c.fill)
    .split('var(--pc-glyph-dim,var(--pc-fill))').join(c.glyphDim ?? c.fill)
    .split('var(--pc-fill)').join(c.fill)
    .split('var(--pc-hatch)').join(c.hatch)
    .split('var(--pc-xhatch,0)').join(c.xhatch)
    // Some browsers will not draw an SVG to a canvas without a pixel size.
    .replace('<svg ', `<svg width="${size}" height="${size}" `);
}
