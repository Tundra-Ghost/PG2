/**
 * The ASCII Set: every piece is drawn from characters on a small grid, like
 * the animated ASCII clownfish in docs/art/feedback/2026-12-03. A brightness
 * ramp shapes the body (lit from the top left, denser inside), slashes and
 * bars trace the edges, and a slow wave of glyph changes runs through it.
 *
 * Readability (docs/progression.md 3.1): each character sits on a solid cell
 * in the side's fill colour, with an outline around the whole silhouette, so
 * White is a light body with a dark outline and Black the reverse on any
 * board. The grids keep the classic landmarks: the King's cross, the Queen's
 * crown points, the Rook's battlements, the Bishop's mitre and slit, the
 * Knight's head and the Pawn's round top.
 *
 * The same cells feed two renderers: a static SVG for the page (PieceArt) and
 * an animated sprite sheet for the Phaser board (asciiCanvas.ts).
 */

export const ASCII_COLS = 14;
export const ASCII_ROWS = 16;
/** Frames in one idle loop. The board steps them at about 10 fps. */
export const ASCII_FRAMES = 16;

/** '#' is body, '.' is empty. 14 columns by 16 rows, the base on the bottom two rows. */
export const ASCII_MASKS: Record<string, string[]> = {
  king: [
    '......##......',
    '....######....',
    '......##......',
    '......##......',
    '..###.##.###..',
    '.############.',
    '.############.',
    '..##########..',
    '...########...',
    '..##########..',
    '....######....',
    '....######....',
    '...########...',
    '..##########..',
    '.############.',
    '.############.',
  ],
  queen: [
    '.#....##....#.',
    '.##..####..##.',
    '..#..####..#..',
    '..##..##..##..',
    '..##########..',
    '...########...',
    '...########...',
    '....######....',
    '...########...',
    '....######....',
    '....######....',
    '...########...',
    '...########...',
    '..##########..',
    '.############.',
    '.############.',
  ],
  rook: [
    '..............',
    '.###.####.###.',
    '.###.####.###.',
    '.############.',
    '..##########..',
    '...########...',
    '...########...',
    '...########...',
    '...########...',
    '...########...',
    '...########...',
    '..##########..',
    '..##########..',
    '..##########..',
    '.############.',
    '.############.',
  ],
  bishop: [
    '......##......',
    '.....####.....',
    '....###.##....',
    '...###.####...',
    '...##.#####...',
    '...########...',
    '....######....',
    '.....####.....',
    '...########...',
    '.....####.....',
    '....######....',
    '....######....',
    '...########...',
    '..##########..',
    '.############.',
    '.############.',
  ],
  knight: [
    '.......##.....',
    '......####....',
    '.....######...',
    '....##.#####..',
    '...#########..',
    '..###########.',
    '.####..######.',
    '.###...######.',
    '......#######.',
    '.....#######..',
    '....########..',
    '...#########..',
    '...#########..',
    '..##########..',
    '.############.',
    '.############.',
  ],
  pawn: [
    '..............',
    '..............',
    '......##......',
    '.....####.....',
    '....######....',
    '....######....',
    '.....####.....',
    '....######....',
    '.....####.....',
    '.....####.....',
    '....######....',
    '....######....',
    '...########...',
    '..##########..',
    '.############.',
    '.############.',
  ],
};

/** Body glyphs from faint to dense. */
export const ASCII_RAMP = [':', '-', '=', '+', '*', 'o', '0', '8', '$', '%', '#', '@'] as const;
/** Edge glyphs. They trace the outline and never change with the wave. */
export const ASCII_EDGES = ['|', '/', '\\', '_', '^'] as const;
/** Used by the Typed Trail move effect only. */
export const ASCII_EXTRAS = ['.', '>', '[', ']'] as const;
export const ASCII_GLYPHS: readonly string[] = [...ASCII_RAMP, ...ASCII_EDGES, ...ASCII_EXTRAS];
/** Colour tones per side, from shade to light. */
export const ASCII_TONES = 4;

export interface AsciiCell {
  col: number;
  row: number;
  glyph: string;
  /** 0 (shade) to ASCII_TONES - 1 (light). */
  tone: number;
}

export function hasAsciiArt(type: string): boolean {
  return type in ASCII_MASKS;
}

function filled(mask: string[], col: number, row: number): boolean {
  return mask[row]?.[col] === '#';
}

/** The edge glyph for a body cell next to empty space, or null for an inner cell. */
function edgeGlyph(mask: string[], col: number, row: number): string | null {
  const up = filled(mask, col, row - 1);
  const down = filled(mask, col, row + 1);
  const left = filled(mask, col - 1, row);
  const right = filled(mask, col + 1, row);
  if (up && down && left && right) return null;
  if (!left && !right) return '|';
  if (!up && !down) return '_';
  if (!up && !left) return '/';
  if (!up && !right) return '\\';
  if (!down && !left) return '\\';
  if (!down && !right) return '/';
  if (!left || !right) return '|';
  return up ? '_' : '^';
}

/**
 * The cells of one piece at one point of its idle loop. `phase` runs 0 to 1
 * over the loop; 0 is the still frame Reduce Motion shows. Pure, so the SVG,
 * the board and the tests all agree.
 */
export function asciiCells(type: string, phase = 0): AsciiCell[] {
  const mask = ASCII_MASKS[type];
  if (!mask) return [];
  const cells: AsciiCell[] = [];
  const top = ASCII_RAMP.length - 1;
  for (let row = 0; row < ASCII_ROWS; row++) {
    for (let col = 0; col < ASCII_COLS; col++) {
      if (!filled(mask, col, row)) continue;
      // Light from the top left; the wave runs the same way, slowly.
      const light = 1 - (col / ASCII_COLS) * 0.55 - (row / ASCII_ROWS) * 0.35;
      const wave = Math.sin(2 * Math.PI * phase - (col * 0.5 + row * 0.38));
      const edge = edgeGlyph(mask, col, row);
      const level = Math.max(0, Math.min(1, 0.25 + 0.7 * light + 0.14 * wave));
      const tone = Math.max(0, Math.min(ASCII_TONES - 1, Math.round(level * (ASCII_TONES - 1) + (edge ? 0.4 : 0))));
      const glyph = edge ?? ASCII_RAMP[Math.max(0, Math.min(top, Math.round(level * top)))];
      cells.push({ col, row, glyph, tone });
    }
  }
  return cells;
}

/** Where the grid sits in a square piece image, as fractions of its side. */
export const ASCII_BOX = { x: 0.135, y: 0.04, w: 0.73, h: 0.875 } as const;
/** Outline width around the silhouette, as a fraction of the image side (the classic art's 2 of 48). */
export const ASCII_OUTLINE = 0.042;

/**
 * The page version: frame 0 as an SVG in the 48x48 grid, coloured by the same
 * CSS variables as every set (outline currentColor, cells --pc-fill, glyphs
 * --pc-glyph and --pc-glyph-dim).
 */
export function asciiSvg(type: string): string {
  const cells = asciiCells(type, 0);
  const cw = (ASCII_BOX.w * 48) / ASCII_COLS;
  const ch = (ASCII_BOX.h * 48) / ASCII_ROWS;
  const x0 = ASCII_BOX.x * 48;
  const y0 = ASCII_BOX.y * 48;
  const pad = ASCII_OUTLINE * 48;
  const r = (n: number) => Math.round(n * 100) / 100;
  const outline: string[] = [];
  const body: string[] = [];
  for (const c of cells) {
    const x = x0 + c.col * cw;
    const y = y0 + c.row * ch;
    outline.push(`M${r(x - pad)} ${r(y - pad)}h${r(cw + 2 * pad)}v${r(ch + 2 * pad)}h${r(-cw - 2 * pad)}Z`);
    // A hair wider than the cell, so neighbouring cells never show a seam.
    body.push(`M${r(x - 0.05)} ${r(y - 0.05)}h${r(cw + 0.1)}v${r(ch + 0.1)}h${r(-cw - 0.1)}Z`);
  }
  const text = (light: boolean) => {
    const picked = cells.filter(c => (c.tone >= ASCII_TONES / 2) === light);
    const xs = picked.map(c => r(x0 + (c.col + 0.5) * cw)).join(' ');
    const ys = picked.map(c => r(y0 + (c.row + 0.5) * ch + ch * 0.36)).join(' ');
    const glyphs = picked.map(c => (c.glyph === '<' ? '&lt;' : c.glyph === '&' ? '&amp;' : c.glyph)).join('');
    const fill = light ? 'var(--pc-glyph,var(--pc-fill))' : 'var(--pc-glyph-dim,var(--pc-fill))';
    return `<text style="fill:${fill}" stroke="none" x="${xs}" y="${ys}" text-anchor="middle" font-family="'DM Mono',ui-monospace,monospace" font-weight="500" font-size="${r(ch * 1.05)}">${glyphs}</text>`;
  };
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2">',
    `<path style="fill:currentColor" stroke="none" d="${outline.join('')}"/>`,
    `<path style="fill:var(--pc-fill)" stroke="none" d="${body.join('')}"/>`,
    text(false),
    text(true),
    '</svg>',
  ].join('');
}

/** The six chess pieces. Other types use the classic drawing in this set's colours. */
export const ASCII_ART: Record<string, string> = Object.fromEntries(Object.keys(ASCII_MASKS).map(type => [type, asciiSvg(type)]));
