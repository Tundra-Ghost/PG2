import { describe, expect, it } from 'vitest';
import { BOARD_THEME_IDS, MOVE_EFFECT_IDS, PIECE_SET_IDS } from '../gameCoreLite';
import { BOARD_THEMES, MOVE_EFFECTS, PIECE_SETS, boardSkinsFor, boardTheme, matchSkins, pieceSet, replaySkins, sideSkinFor, teamSkins } from './packs';
import { PIECE_TYPES, pieceSvg, pieceSvgMarkup } from './pieceSvg';

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('skin pack registry', () => {
  it('has a pack for every id the server accepts, and no others', () => {
    expect(Object.keys(PIECE_SETS).sort()).toEqual([...PIECE_SET_IDS].sort());
    expect(Object.keys(BOARD_THEMES).sort()).toEqual([...BOARD_THEME_IDS].sort());
    expect(Object.keys(MOVE_EFFECTS).sort()).toEqual([...MOVE_EFFECT_IDS].sort());
    for (const [id, pack] of [...Object.entries(PIECE_SETS), ...Object.entries(BOARD_THEMES), ...Object.entries(MOVE_EFFECTS)]) {
      expect(pack.id).toBe(id);
      expect(pack.name.length).toBeGreaterThan(0);
      expect(pack.blurb).not.toMatch(/—/);
    }
  });

  it('falls back to the defaults for unknown ids', () => {
    expect(pieceSet('gold').id).toBe('classic');
    expect(boardTheme(undefined).id).toBe('harbour');
  });

  it('uses one choice for both sides in local games', () => {
    const skins = boardSkinsFor({ pieces: 'pigeon', board: 'park', move: 'ripple' });
    expect(skins).toEqual({ board: 'park', white: { pieces: 'pigeon', move: 'ripple' }, black: { pieces: 'pigeon', move: 'ripple' } });
  });

  it('draws every piece type in every set, with no CSS variables left in the canvas version', () => {
    for (const set of PIECE_SET_IDS) {
      for (const type of PIECE_TYPES) {
        expect(pieceSvg(set, type)).toBeTruthy();
        for (const color of ['white', 'black'] as const) {
          const svg = pieceSvgMarkup(set, type, color, 128)!;
          expect(svg).not.toMatch(/var\(|currentColor/);
          expect(svg).toContain('width="128"');
        }
      }
    }
  });

  it('gives the Full Pigeon Set its own art for the six chess pieces', () => {
    const svgs = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].map(type => pieceSvg('pigeon', type));
    expect(new Set(svgs).size).toBe(6);
    for (const svg of svgs) expect(svg).not.toBe(pieceSvg('classic', 'king'));
  });
});

describe('piece set readability', () => {
  // Mixed sets (docs/progression.md 3.1): colour is fixed by side, so any White
  // piece stands apart from any Black piece, whichever sets they come from.
  it('mixed sets: White is a light body with a dark outline, Black the reverse, across every pair of sets', () => {
    const sets = Object.values(PIECE_SETS);
    for (const set of sets) {
      expect(luminance(set.palette.white.fill)).toBeGreaterThan(luminance(set.palette.white.stroke));
      expect(luminance(set.palette.black.fill)).toBeLessThan(luminance(set.palette.black.stroke));
      for (const other of sets) {
        expect(contrast(set.palette.white.fill, other.palette.black.fill), `${set.id} white vs ${other.id} black`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  for (const set of Object.values(PIECE_SETS)) {
    it(`${set.name}: outline stands out from the body, and white stands apart from black`, () => {
      for (const side of [set.palette.white, set.palette.black]) {
        expect(contrast(side.fill, side.stroke)).toBeGreaterThanOrEqual(3);
        if (side.accent) expect(contrast(side.accent, side.stroke)).toBeGreaterThanOrEqual(3);
      }
      expect(contrast(set.palette.white.fill, set.palette.black.fill)).toBeGreaterThanOrEqual(3);
    });

    for (const theme of Object.values(BOARD_THEMES)) {
      it(`${set.name} reads on ${theme.name} squares`, () => {
        for (const side of [set.palette.white, set.palette.black]) {
          for (const square of [theme.light, theme.dark]) {
            // The body or its outline must stand out from the square.
            expect(Math.max(contrast(side.fill, square), contrast(side.stroke, square))).toBeGreaterThanOrEqual(3);
          }
        }
      });
    }
  }

  for (const theme of Object.values(BOARD_THEMES)) {
    it(`${theme.name}: light and dark squares differ, and labels read on the frame`, () => {
      expect(contrast(theme.light, theme.dark)).toBeGreaterThanOrEqual(1.8);
      expect(contrast(theme.label, theme.frame)).toBeGreaterThanOrEqual(4.5);
      if (theme.legal) for (const square of [theme.light, theme.dark]) expect(contrast(theme.legal, square)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe('two players on one board', () => {
  const own = { pieces: 'classic', board: 'walnut', move: 'glide' } as const;
  const theirs = { pieces: 'pigeon', board: 'park', move: 'ripple' } as const;

  it("online: the opponent's pieces and move effect, on the viewer's board", () => {
    expect(matchSkins(own, 'white', { white: { ...own, pieces: 'tournament' }, black: theirs }, true)).toEqual({
      board: 'walnut',
      white: { pieces: 'classic', move: 'glide' },
      black: { pieces: 'pigeon', move: 'ripple' },
    });
  });

  it("online: the viewer's own packs when the opponent sent none or the viewer turned it off", () => {
    expect(matchSkins(own, 'white', { white: null, black: null }, true)).toEqual(boardSkinsFor(own));
    expect(matchSkins(own, 'white', { black: theirs }, false)).toEqual(boardSkinsFor(own));
    expect(matchSkins(own, 'white', null, true)).toEqual(boardSkinsFor(own));
  });

  it('replays: the packs the players had', () => {
    const had = { white: { ...own, pieces: 'tournament' }, black: theirs };
    expect(replaySkins(own, had, 'white', true)).toEqual({
      board: 'walnut',
      white: { pieces: 'tournament', move: 'glide' },
      black: { pieces: 'pigeon', move: 'ripple' },
    });
    // Off: your own seat still shows what you had; the other side shows yours.
    expect(replaySkins(own, had, 'white', false).black).toEqual({ pieces: 'classic', move: 'glide' });
    expect(replaySkins(own, had, 'white', false).white).toEqual({ pieces: 'tournament', move: 'glide' });
    expect(replaySkins(own, undefined, null, true)).toEqual(boardSkinsFor(own));
    expect(replaySkins(own, { white: { pieces: 'bogus' } }, null, true).white).toEqual({ pieces: 'classic', move: 'glide' });
  });
});

describe('2v1 skins (#245, #256)', () => {
  const own = { pieces: 'classic', board: 'walnut', move: 'glide' } as const;
  const partner = { pieces: 'pigeon', board: 'park', move: 'feathers' } as const;

  it('shows the partner\'s pieces on their pieces, yours on yours and the bot\'s', () => {
    const skins = teamSkins(own, 'A', { A: { ...own, pieces: 'tournament' }, B: partner }, true);
    expect(skins.board).toBe('walnut');
    expect(sideSkinFor(skins, 'white', 'B')).toEqual({ pieces: 'pigeon', move: 'feathers' });
    expect(sideSkinFor(skins, 'white', 'A')).toEqual({ pieces: 'classic', move: 'glide' });
    expect(sideSkinFor(skins, 'black', 'bot')).toEqual({ pieces: 'classic', move: 'glide' });
  });

  it('uses your own packs when the partner sent none or you turned them off', () => {
    expect(sideSkinFor(teamSkins(own, 'A', { A: null, B: null }, true), 'white', 'B')).toEqual({ pieces: 'classic', move: 'glide' });
    expect(sideSkinFor(teamSkins(own, 'A', { B: partner }, false), 'white', 'B')).toEqual({ pieces: 'classic', move: 'glide' });
  });
});

describe('board outline on light classic pieces', () => {
  it('draws the classic light pieces with a bolder outline on the board, the dark ones with the art\'s', () => {
    for (const type of ['king', 'rook', 'knight', 'pawn']) {
      expect(pieceSvgMarkup('classic', type, 'white', 96)).toMatch(/<svg[^>]*stroke-width="2\.6"/);
      expect(pieceSvgMarkup('classic', type, 'black', 96)).toMatch(/<svg[^>]*stroke-width="2"/);
    }
  });

  it('keeps the art\'s outline in the page (icons)', () => {
    expect(pieceSvg('classic', 'king')).toMatch(/<svg[^>]*stroke-width="2"/);
  });
});
