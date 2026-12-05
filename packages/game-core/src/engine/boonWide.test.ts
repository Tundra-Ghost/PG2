import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import type { Color, GameState, Square } from './types';
import { move } from '../modifiers/testHelpers';
import { MATCH_BOONS } from './boons';
import { replayFrames, startReplayState } from '../replay/replay';
import type { ReplayAction } from '../replay/record';
import { MODIFIER_IDS } from '../modifiers/ids';
import { TWO_VS_ONE_READY, WIDE_BOARD_READY, wideBoardReady } from '../draft/rules';
import { positionKey } from './gameLoop';

const { foldingLeaf, bothLeavesOut, knightSchool } = MATCH_BOONS;

const at = (state: GameState, sq: string) => {
  const p = state.pieces.get(sq as Square);
  return p ? `${p.color} ${p.type}` : null;
};
const play = (state: GameState, from: Square, to: Square, extra = {}) => {
  const m = move(from, to, state.turn, extra);
  expect(chessEngine.validateMove(state, m).valid).toBe(true);
  return chessEngine.applyMove(state, m);
};
const start = (color: Color, ids: string[], cards: string[] = []) =>
  startReplayState('w', 7, color === 'white' ? cards : [], color === 'white' ? [] : cards, {}, undefined, undefined, { [color]: ids.map(id => ({ id })) });

describe('B1 Folding Leaf', () => {
  it('adds the i file: pawns for both, a Knight for Viktor only', () => {
    const state = start('white', [foldingLeaf]);
    expect(state.board).toEqual({ files: 9, ranks: 8 });
    expect(at(state, 'i2')).toBe('white pawn');
    expect(at(state, 'i7')).toBe('black pawn');
    expect(at(state, 'i1')).toBe('white knight');
    expect(at(state, 'i8')).toBeNull();
    expect(state.positionHistory).toEqual({ [positionKey(state)]: 1 });
    expect(state.eventHistory.some(e => e.modifierId === foldingLeaf && /9 files/.test(e.message))).toBe(true);
  });

  it('mirrors for Black: the Knight goes on i8', () => {
    const state = start('black', [foldingLeaf]);
    expect(at(state, 'i8')).toBe('black knight');
    expect(at(state, 'i1')).toBeNull();
    expect(at(state, 'i2')).toBe('white pawn');
  });

  it('castles as normal on both sides, for both players', () => {
    let state = start('white', [foldingLeaf]);
    for (const [from, to] of [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['g8', 'f6'], ['f1', 'e2'], ['f8', 'e7']] as const) state = play(state, from, to);
    expect(chessEngine.getLegalMoves(state, 'e1')).toContain('g1');
    state = play(state, 'e1', 'g1', { isCastle: 'kingside' });
    expect(at(state, 'f1')).toBe('white rook');
    expect(at(state, 'g1')).toBe('white king');
    state = play(state, 'e8', 'g8', { isCastle: 'kingside' });
    expect(at(state, 'f8')).toBe('black rook');
    // The i1 knight never acts as a rook.
    expect(at(state, 'i1')).toBe('white knight');
  });

  it('the new Knight can carry a Piece Boon', () => {
    const state = startReplayState('w', 7, [], [], {}, undefined, undefined, { white: [{ id: foldingLeaf }, { id: knightSchool, target: 'i1' }] });
    expect(state.boons?.white?.pieces[knightSchool]).toBe(state.pieces.get('i1')!.id);
  });

  it('does nothing when a card in the match needs the normal board, and the feed says so', () => {
    expect(wideBoardReady([MODIFIER_IDS.crabRave])).toBe(true);
    expect(wideBoardReady([MODIFIER_IDS.floorIsLava])).toBe(false);
    const state = start('white', [foldingLeaf], [MODIFIER_IDS.floorIsLava]);
    expect(state.board).toBeUndefined();
    expect(state.pieces.has('i2' as Square)).toBe(false);
    expect(state.eventHistory.some(e => e.modifierId === foldingLeaf && /does nothing/.test(e.message))).toBe(true);
    expect(start('white', [foldingLeaf], [MODIFIER_IDS.crabRave]).board?.files).toBe(9);
  });

  it('the wide-board list is frozen apart from the 2v1 list, so replays never change', () => {
    // Every frozen card is 2v1-ready today; the 2v1 list may grow without touching this one.
    for (const id of WIDE_BOARD_READY) expect(TWO_VS_ONE_READY).toContain(id);
  });
});

describe('B2 Both Leaves Out', () => {
  it('adds i and j: pawns for both, a Knight and a Bishop for Viktor', () => {
    const state = start('white', [bothLeavesOut]);
    expect(state.board).toEqual({ files: 10, ranks: 8 });
    expect(['i2', 'j2', 'i7', 'j7'].map(sq => at(state, sq))).toEqual(['white pawn', 'white pawn', 'black pawn', 'black pawn']);
    expect(at(state, 'i1')).toBe('white knight');
    expect(at(state, 'j1')).toBe('white bishop');
    expect(at(state, 'i8')).toBeNull();
    expect(at(state, 'j8')).toBeNull();
  });

  it('replays exactly, with the j file in play', () => {
    const ply = (from: string, to: string, color: Color): ReplayAction => ({ t: 'move', move: move(from as Square, to as Square, color) });
    const actions = [ply('i2', 'i4', 'white'), ply('j7', 'j5', 'black'), ply('j1', 'h3', 'white'), ply('i7', 'i6', 'black')];
    const boons = { white: [{ id: bothLeavesOut }] };
    const frames = replayFrames('wide', 3, { white: [], black: [] }, actions.slice(0, 4), {}, undefined, undefined, boons)!;
    expect(frames).not.toBeNull();
    expect(at(frames[frames.length - 1], 'h3')).toBe('white bishop');
    // Without the Boon the same record does not apply.
    expect(replayFrames('wide', 3, { white: [], black: [] }, actions.slice(0, 4))).toBeNull();
  });
});
