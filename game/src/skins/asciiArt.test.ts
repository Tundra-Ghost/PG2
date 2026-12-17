import { describe, expect, it } from 'vitest';
import { ASCII_COLS, ASCII_FRAMES, ASCII_GLYPHS, ASCII_MASKS, ASCII_ROWS, ASCII_TONES, asciiCells } from './asciiArt';
import { pieceSvgMarkup } from './pieceSvg';

describe('ASCII Set', () => {
  const types = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];

  it('has a grid for each of the six chess pieces, all the same size', () => {
    expect(Object.keys(ASCII_MASKS).sort()).toEqual([...types].sort());
    for (const type of types) {
      const mask = ASCII_MASKS[type];
      expect(mask).toHaveLength(ASCII_ROWS);
      for (const row of mask) expect(row).toMatch(new RegExp(`^[#.]{${ASCII_COLS}}$`));
    }
  });

  it('gives every piece its own silhouette', () => {
    expect(new Set(types.map(type => ASCII_MASKS[type].join())).size).toBe(6);
  });

  it('keeps the silhouette and the edges still through the whole idle loop', () => {
    for (const type of types) {
      const still = asciiCells(type, 0);
      const edges = (cells: typeof still) => cells.filter(c => '|/\\_^'.includes(c.glyph)).map(c => `${c.col},${c.row},${c.glyph}`);
      for (let f = 1; f < ASCII_FRAMES; f++) {
        const frame = asciiCells(type, f / ASCII_FRAMES);
        expect(frame.map(c => `${c.col},${c.row}`)).toEqual(still.map(c => `${c.col},${c.row}`));
        expect(edges(frame)).toEqual(edges(still));
      }
    }
  });

  it('moves: some glyphs change between frames, but only a few at a time', () => {
    for (const type of types) {
      const a = asciiCells(type, 0);
      const b = asciiCells(type, 1 / ASCII_FRAMES);
      const changed = a.filter((c, i) => c.glyph !== b[i].glyph).length;
      expect(changed).toBeGreaterThan(0);
      expect(changed / a.length).toBeLessThan(0.5);
    }
  });

  it('only uses glyphs and tones the atlas has', () => {
    for (const type of types) {
      for (let f = 0; f < ASCII_FRAMES; f++) {
        // Validate every cell, reporting the frame and offending entries
        // without constructing three separate matchers for each pixel.
        const cells = asciiCells(type, f / ASCII_FRAMES);
        const invalid = cells.filter(({ glyph, tone }) =>
          !ASCII_GLYPHS.includes(glyph) || !Number.isInteger(tone) || tone < 0 || tone >= ASCII_TONES
        );
        expect(invalid, `${type} frame ${f}`).toEqual([]);
      }
    }
  });

  it("bakes both sides' glyph colours into the canvas SVG", () => {
    expect(pieceSvgMarkup('ascii', 'king', 'white', 96)).toContain('#d8922e');
    expect(pieceSvgMarkup('ascii', 'king', 'black', 96)).toContain('#8ee0ff');
  });
});
