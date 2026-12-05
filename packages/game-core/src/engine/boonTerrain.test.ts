import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import type { Color, GameState, Square } from './types';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { MATCH_BOONS } from './boons';
import { withBoons, withBoonTerrain } from './boonRules';
import { cardSquares, crumbFeathers, placeTerrain, terrainOf, withTerrain } from './boonTerrain';
import { replayFrames, startReplayState } from '../replay/replay';
import { MODIFIER_IDS } from '../modifiers/ids';
import { fileIndex, rankIndex } from './board';
import { oppositeSquare } from '../modifiers/definitions/vent-tiles';

const { picnicBlanket, breadcrumbTrail, wetPaint } = MATCH_BOONS;
const ALL = [{ id: picnicBlanket }, { id: breadcrumbTrail }, { id: wetPaint }];

const start = (seed: number, color: Color, cards: string[] = []) =>
  color === 'white'
    ? startReplayState(`t${seed}`, seed, cards, [], {}, undefined, undefined, { white: ALL })
    : startReplayState(`t${seed}`, seed, [], cards, {}, undefined, undefined, { black: ALL });

const nearAKing = (state: GameState, sq: Square) => [...state.pieces.values()].some(p =>
  p.type === 'king' && Math.abs(fileIndex(p.square) - fileIndex(sq)) <= 1 && Math.abs(rankIndex(p.square) - rankIndex(sq)) <= 1);

/** A custom board with `terrain` set by hand for White. */
function withHandTerrain(pieces: Parameters<typeof makeEmptyState>[0], terrain: Parameters<typeof withTerrain>[2], turn: Color = 'black'): GameState {
  const state = withBoons(makeEmptyState(pieces), { white: ALL });
  return { ...withTerrain(state, 'white', terrain), turn };
}

describe('Terrain Boon placement', () => {
  it('puts each Boon on its rank, the same for the same seed, never next to a King', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const color of ['white', 'black'] as const) {
        const state = start(seed, color);
        const t = terrainOf(state, color)!;
        const own = (n: number) => (color === 'white' ? n : 7 - n);
        expect(rankIndex(t.blanket!)).toBe(own(2));
        expect(t.paint).toHaveLength(2);
        for (const sq of t.paint!) expect(rankIndex(sq)).toBe(own(3));
        expect(t.crumbs).toHaveLength(3);
        for (const sq of t.crumbs!) expect(color === 'white' ? rankIndex(sq) >= 4 : rankIndex(sq) < 4).toBe(true);
        for (const sq of [t.blanket!, ...t.paint!, ...t.crumbs!]) expect(nearAKing(state, sq)).toBe(false);
        expect(terrainOf(start(seed, color), color)).toEqual(t);
      }
    }
  });

  it('never uses a square a card uses', () => {
    // Floor Is Lava and vents put tiles on the board at setup.
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const state = start(seed, 'white', [MODIFIER_IDS.floorIsLava, MODIFIER_IDS.ventTiles]);
      const used = cardSquares(state);
      const t = terrainOf(state, 'white')!;
      for (const sq of [t.blanket, ...(t.paint ?? []), ...(t.crumbs ?? [])].filter(Boolean)) expect(used.has(sq!)).toBe(false);
    }
  });

  it('stays off squares a card fixes in its rules, and off vent exits', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const round = terrainOf(start(seed, 'white', [MODIFIER_IDS.magicRoundabout]), 'white')!;
      for (const sq of [...(round.paint ?? []), ...(round.crumbs ?? [])]) expect(['d4', 'e4', 'd5', 'e5']).not.toContain(sq);
      const tide = start(seed, 'white', [MODIFIER_IDS.tideGoesIn]);
      const t = terrainOf(tide, 'white')!;
      expect(t.paint).toBeUndefined();
      for (const sq of t.crumbs ?? []) expect(['4', '5']).not.toContain(sq[1]);
      const vents = start(seed, 'white', [MODIFIER_IDS.ventTiles]);
      const exits = [...vents.tiles].filter(([, tile]) => tile.isVent).map(([sq]) => oppositeSquare(sq));
      const v = terrainOf(vents, 'white')!;
      for (const sq of [...(v.paint ?? []), ...(v.crumbs ?? []), v.blanket]) expect(exits).not.toContain(sq);
    }
  });

  it('a Boon with no free square does nothing, and the feed says so', () => {
    // Kings on b3, e3 and h3 leave no square on rank 3 that is not next to a King.
    const pieces = [makePiece('king', 'white', 'b3'), makePiece('king', 'black', 'e3'), makePiece('king', 'black', 'h3')];
    const state = withBoons(makeEmptyState(pieces), { white: [{ id: picnicBlanket }] });
    expect(placeTerrain(state, 'white').failed).toEqual([picnicBlanket]);
    const after = withBoonTerrain(state);
    expect(terrainOf(after, 'white')?.blanket).toBeUndefined();
    expect(after.eventHistory.some(e => e.modifierId === picnicBlanket && /does nothing/.test(e.message))).toBe(true);
  });
});

describe('B4 Picnic Blanket', () => {
  const pieces = () => [makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'c3'), makePiece('rook', 'black', 'c8'), makePiece('king', 'black', 'h8')];

  it("keeps Viktor's piece on it from capture, to round 20", () => {
    const state = withHandTerrain(pieces(), { blanket: 'c3' });
    expect(chessEngine.validateMove(state, move('c8', 'c3', 'black')).valid).toBe(false);
    const late = { ...state, flags: { ...state.flags, fullMoveNumber: 21 } };
    expect(chessEngine.validateMove(late, move('c8', 'c3', 'black')).valid).toBe(true);
  });

  it('only guards its owner\'s piece, and pieces off the blanket can be taken', () => {
    const state = withHandTerrain(pieces(), { blanket: 'c4' });
    expect(chessEngine.validateMove(state, move('c8', 'c3', 'black')).valid).toBe(true);
  });

  it('a piece on the blanket still gives check, and a check it gives that only a capture could stop is mate', () => {
    // White's queen on the blanket checks the King, and only capturing it would help.
    const pieces = [makePiece('king', 'white', 'a1'), makePiece('queen', 'white', 'g7'), makePiece('king', 'black', 'h8')];
    const state = withHandTerrain(pieces, { blanket: 'g7' }, 'black');
    expect(chessEngine.isInCheck(state, 'black')).toBe(true);
    expect(chessEngine.hasAnyValidMove(state)).toBe(false);
    expect(chessEngine.hasAnyValidMove(withHandTerrain(pieces, {}, 'black'))).toBe(true);
    // Played for real, the queen landing there is mate.
    const before = withHandTerrain([makePiece('king', 'white', 'a1'), makePiece('queen', 'white', 'g6'), makePiece('king', 'black', 'h8')], { blanket: 'g7' }, 'white');
    expect(chessEngine.applyMove(before, move('g6', 'g7', 'white')).status).toBe('checkmate');
  });
});

describe('B6 Wet Paint', () => {
  const pieces = () => [makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'e6')];

  it('enemy pieces cannot stop on it for 10 rounds, but may pass through; Kings ignore it', () => {
    const state = withHandTerrain([...pieces(), makePiece('rook', 'black', 'd8')], { paint: ['d4', 'f4'] });
    expect(chessEngine.validateMove(state, move('e6', 'f4', 'black')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('e6', 'd4', 'black')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('d8', 'd3', 'black')).valid).toBe(true);
    expect(chessEngine.validateMove(state, move('e6', 'g5', 'black')).valid).toBe(true);
    const late = { ...state, flags: { ...state.flags, fullMoveNumber: 11 } };
    expect(chessEngine.validateMove(late, move('e6', 'f4', 'black')).valid).toBe(true);
    const king = withHandTerrain([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'e5')], { paint: ['d4', 'f4'] });
    expect(chessEngine.validateMove(king, move('e5', 'd4', 'black')).valid).toBe(true);
  });

  it("does not stop Viktor's own pieces", () => {
    const state = withHandTerrain([makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'e2'), makePiece('king', 'black', 'h8')], { paint: ['d4', 'f4'] }, 'white');
    expect(chessEngine.validateMove(state, move('e2', 'f4', 'white')).valid).toBe(true);
  });
});

describe('B5 Breadcrumb Trail', () => {
  it('the first of Viktor\'s pieces to end a move on a crumb picks it up: +3 Feathers', () => {
    let state = withHandTerrain([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'e8')], { crumbs: ['d6', 'e5', 'f6'], crumbsTaken: 0 }, 'white');
    state = chessEngine.applyMove(state, move('d1', 'd6', 'white'));
    expect(crumbFeathers(state, 'white')).toBe(3);
    expect(terrainOf(state, 'white')?.crumbs).toEqual(['e5', 'f6']);
    expect(state.eventHistory.some(e => e.modifierId === breadcrumbTrail && e.color === 'white')).toBe(true);
    // The enemy never picks one up.
    state = chessEngine.applyMove(state, move('e8', 'e5', 'black'));
    expect(terrainOf(state, 'white')?.crumbs).toEqual(['e5', 'f6']);
    expect(crumbFeathers(state, 'white')).toBe(3);
  });
});

describe('Terrain Boons in replays', () => {
  it('rebuild the same squares and rules from the record', () => {
    const boons = { white: ALL };
    const a = replayFrames('tr', 9, { white: [], black: [] }, [], {}, undefined, undefined, boons)!;
    const b = replayFrames('tr', 9, { white: [], black: [] }, [], {}, undefined, undefined, boons)!;
    expect(terrainOf(a[0], 'white')).toEqual(terrainOf(b[0], 'white'));
    expect(terrainOf(a[0], 'white')?.blanket).toBeDefined();
  });

  it('a game without Boons has no terrain', () => {
    const state = startReplayState('plain', 9, [], []);
    expect(state.boons).toBeUndefined();
  });
});
