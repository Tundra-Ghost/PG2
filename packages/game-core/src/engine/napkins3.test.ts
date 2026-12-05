import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { applyReplayAction, startReplayState } from '../replay/replay';
import { MATCH_NAPKINS as N, withNapkins } from './napkins';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { MODIFIER_IDS } from '../modifiers/ids';
import { buildMove } from './gameLoop';
import type { Color, GameState, Piece, Square } from './types';

const board = (pieces: Piece[], side: Color = 'white', boss = false) => withNapkins(makeEmptyState(pieces), side, { boss });
const mv = (state: GameState, from: Square, to: Square): GameState | null =>
  applyReplayAction(state, { t: 'move', move: { ...buildMove(state, from, to), playerColor: state.turn } });
const nap = (state: GameState, id: string, targets: string[] = []): GameState | null => applyReplayAction(state, { t: 'napkin', id, targets: targets as Square[] });
const at = (state: GameState, sq: Square) => state.pieces.get(sq);
const kings = [makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')];

describe('Rare Match Napkins N13 to N15', () => {
  it('N13 Double Espresso: one extra quiet pawn step, then Viktor still moves', () => {
    const s = withNapkins(startReplayState('e', 5, [], []), 'white');
    const sipped = nap(s, N.doubleEspresso, ['e2', 'e4'])!;
    expect(at(sipped, 'e4')?.type).toBe('pawn');
    expect(sipped.turn).toBe('white');
    const after = mv(sipped, 'd2', 'd4')!;
    expect(after.turn).toBe('black');
    // No capture, no promotion, no check, only forward.
    const t = board([...kings, makePiece('pawn', 'white', 'b7'), makePiece('pawn', 'white', 'c3'), makePiece('pawn', 'black', 'd4'), makePiece('rook', 'white', 'h1')]);
    expect(nap(t, N.doubleEspresso, ['b7', 'b8'])).toBeNull();
    expect(nap(t, N.doubleEspresso, ['c3', 'd4'])).toBeNull();
    expect(nap(t, N.doubleEspresso, ['c3', 'c2'])).toBeNull();
    const checker = board([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'e5'), makePiece('pawn', 'white', 'd3'), makePiece('rook', 'white', 'h1')]);
    expect(nap(checker, N.doubleEspresso, ['d3', 'd4'])).toBeNull();
  });

  it('N14 Back From Lunch: the latest captured knight or bishop comes home; uses the move; never in a boss fight', () => {
    let s = withNapkins(startReplayState('l', 8, [], []), 'white');
    for (const [f, t] of [['g1', 'f3'], ['e7', 'e5'], ['f3', 'e5'], ['d8', 'f6'], ['d2', 'd3'], ['f6', 'e5']] as [Square, Square][]) s = mv(s, f, t)!;
    // White's f3 knight was taken on e5. The g1 square is empty.
    const back = nap(s, N.backFromLunch, ['g1'])!;
    expect(at(back, 'g1')).toMatchObject({ type: 'knight', color: 'white' });
    expect(back.turn).toBe('black');
    expect(nap(s, N.backFromLunch, ['b1'])).toBeNull();
    expect(nap(s, N.backFromLunch, ['c1'])).toBeNull();
    expect(nap(withNapkins({ ...s, napkins: undefined }, 'white', { boss: true }), N.backFromLunch, ['g1'])).toBeNull();
    // Nothing captured yet.
    expect(nap(withNapkins(startReplayState('l', 8, [], []), 'white'), N.backFromLunch, ['g1'])).toBeNull();
  });

  it('N15 Promotion Slip: a pawn on the 6th rank or beyond becomes a Knight or Bishop; never check', () => {
    const s = board([...kings, makePiece('pawn', 'white', 'b6'), makePiece('pawn', 'white', 'c5'), makePiece('pawn', 'white', 'g6')]);
    const slipped = nap(s, N.promotionSlip, ['b6', 'N'])!;
    expect(at(slipped, 'b6')?.type).toBe('knight');
    expect(slipped.turn).toBe('black');
    expect(at(nap(s, N.promotionSlip, ['b6', 'B'])!, 'b6')?.type).toBe('bishop');
    expect(nap(s, N.promotionSlip, ['c5', 'N'])).toBeNull();
    expect(nap(s, N.promotionSlip, ['b6', 'Q'])).toBeNull();
    // A knight on g6 would check h8.
    expect(nap(s, N.promotionSlip, ['g6', 'N'])).toBeNull();
    // Black's 6th rank is the 3rd.
    const black = board([...kings, makePiece('pawn', 'black', 'd3')], 'black');
    black.turn = 'black';
    expect(at(nap(black, N.promotionSlip, ['d3', 'B'])!, 'd3')?.type).toBe('bishop');
  });

  it('review fixes: fog, tempo tokens, fresh pieces', () => {
    // Promotion Slip waits in fog: its check test would show a hidden King.
    const fog = board([...kings, makePiece('pawn', 'white', 'b6')]);
    fog.activeModifiers = [{ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null }];
    expect(nap(fog, N.promotionSlip, ['b6', 'N'])).toBeNull();
    // Double Espresso with a tempo token in hand would be three moves.
    const tempo = board([...kings, makePiece('pawn', 'white', 'c3'), makePiece('rook', 'white', 'h1')]);
    tempo.tempoTokens = { white: 1, black: 0 };
    expect(nap(tempo, N.doubleEspresso, ['c3', 'c4'])).toBeNull();
    // Back From Lunch: a fresh piece, none of the old marks.
    let s = withNapkins(startReplayState('l', 8, [], []), 'white');
    for (const [f, t] of [['g1', 'f3'], ['e7', 'e5'], ['f3', 'e5'], ['d8', 'f6'], ['d2', 'd3'], ['f6', 'e5']] as [Square, Square][]) s = mv(s, f, t)!;
    const record = s.moveHistory[s.moveHistory.length - 1];
    record.pieceCaptured = { ...record.pieceCaptured!, isTraitor: true } as Piece;
    const back = at(nap(s, N.backFromLunch, ['g1'])!, 'g1')!;
    expect(back.isTraitor).toBeUndefined();
    expect(back.id).not.toBe(record.pieceCaptured!.id);
  });
});
