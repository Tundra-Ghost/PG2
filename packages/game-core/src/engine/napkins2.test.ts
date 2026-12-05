import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { applyReplayAction, startReplayState } from '../replay/replay';
import { MATCH_NAPKINS as N, stageWhisperOn, withNapkins } from './napkins';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { MODIFIER_IDS } from '../modifiers/ids';
import { buildMove } from './gameLoop';
import type { Color, GameState, Piece, Square } from './types';

const start = (side: Color = 'white') => withNapkins(startReplayState('n2', 99, [], []), side);
const board = (pieces: Piece[], side: Color = 'white') => withNapkins(makeEmptyState(pieces), side);
const mv = (state: GameState, from: Square, to: Square): GameState | null =>
  applyReplayAction(state, { t: 'move', move: { ...buildMove(state, from, to), playerColor: state.turn } });
const nap = (state: GameState, id: string, targets: Square[] = []): GameState | null => applyReplayAction(state, { t: 'napkin', id, targets });
const at = (state: GameState, sq: Square) => state.pieces.get(sq);
const kings = [makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')];

describe('Match Napkins N3, N5, N7 to N10', () => {
  it('N3 Stage Whisper: on for this turn only, does not use the move', () => {
    const s = nap(start(), N.stageWhisper)!;
    expect(stageWhisperOn(s)).toBe(true);
    expect(s.turn).toBe('white');
    const after = mv(s, 'e2', 'e4')!;
    expect(stageWhisperOn(after)).toBe(false);
    expect(stageWhisperOn(mv(after, 'e7', 'e5')!)).toBe(false);
    expect(nap(start(), N.stageWhisper, ['e2'])).toBeNull();
  });

  it('N5 Sidestep: an attacked piece steps left or right; uses the move', () => {
    const s = board([...kings, makePiece('knight', 'white', 'd4'), makePiece('pawn', 'black', 'e5'), makePiece('bishop', 'white', 'b2')]);
    const stepped = nap(s, N.sidestep, ['d4', 'c4'])!;
    expect(at(stepped, 'c4')?.type).toBe('knight');
    expect(stepped.turn).toBe('black');
    expect(nap(s, N.sidestep, ['d4', 'd5'])).toBeNull();
    expect(nap(s, N.sidestep, ['d4', 'b4'])).toBeNull();
    // Not attacked: no sidestep.
    expect(nap(s, N.sidestep, ['b2', 'c2'])).toBeNull();
  });

  it('N7 Pogo Stick: jump over a next-door piece in a straight line, no capture', () => {
    const s = board([...kings, makePiece('rook', 'white', 'd4'), makePiece('pawn', 'black', 'd5'), makePiece('pawn', 'white', 'e5'), makePiece('pawn', 'black', 'd7')]);
    const up = nap(s, N.pogoStick, ['d4', 'd6'])!;
    expect(at(up, 'd6')?.type).toBe('rook');
    expect(at(up, 'd5')?.type).toBe('pawn');
    expect(up.turn).toBe('black');
    const diag = nap(s, N.pogoStick, ['d4', 'f6'])!;
    expect(at(diag, 'f6')?.type).toBe('rook');
    // Nothing to jump over, or a piece on the landing square.
    expect(nap(s, N.pogoStick, ['d4', 'b4'])).toBeNull();
    expect(nap(s, N.pogoStick, ['d4', 'd2'])).toBeNull();
    expect(nap(s, N.pogoStick, ['d4', 'e6'])).toBeNull();
  });

  it('N8 Quick Swap: two of your pieces next to each other; never a King', () => {
    // The bishop lands on c3, aimed at h8: the black King stands on g8 so it is not check.
    const s = board([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'g8'), makePiece('knight', 'white', 'c3'), makePiece('bishop', 'white', 'd3'), makePiece('rook', 'white', 'f3')]);
    const swapped = nap(s, N.quickSwap, ['c3', 'd3'])!;
    expect(at(swapped, 'c3')?.type).toBe('bishop');
    expect(at(swapped, 'd3')?.type).toBe('knight');
    expect(swapped.turn).toBe('black');
    expect(nap(s, N.quickSwap, ['c3', 'f3'])).toBeNull();
    // Never diagonal: up, down, left or right only.
    const diagonal = board([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('knight', 'white', 'c3'), makePiece('rook', 'white', 'd4')]);
    expect(nap(diagonal, N.quickSwap, ['c3', 'd4'])).toBeNull();
    const withKing = board([makePiece('king', 'white', 'b1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'white', 'c1')]);
    expect(nap(withKing, N.quickSwap, ['b1', 'c1'])).toBeNull();
  });

  it('N9 Pocket Pawn: a new pawn on an empty square of your 2nd rank', () => {
    const s = board([...kings, makePiece('pawn', 'white', 'b2')]);
    const added = nap(s, N.pocketPawn, ['e2'])!;
    expect(at(added, 'e2')).toMatchObject({ type: 'pawn', color: 'white' });
    expect(added.turn).toBe('black');
    expect(nap(s, N.pocketPawn, ['b2'])).toBeNull();
    expect(nap(s, N.pocketPawn, ['e3'])).toBeNull();
    const black = board([...kings], 'black');
    black.turn = 'black';
    expect(at(nap(black, N.pocketPawn, ['c7'])!, 'c7')?.color).toBe('black');
  });

  it('never gives check, never leaves your King in check', () => {
    // Pocket Pawn on f2 would check a King on g3? Pawns check diagonally forward: a King on e3 is checked by d2/f2.
    const s = board([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'e3')]);
    expect(nap(s, N.pocketPawn, ['f2'])).toBeNull();
    expect(nap(s, N.pocketPawn, ['h2'])).not.toBeNull();
    // A pinned bishop may not sidestep off the pin.
    const pinned = board([makePiece('king', 'white', 'e1'), makePiece('bishop', 'white', 'e2'), makePiece('rook', 'black', 'e8'), makePiece('king', 'black', 'a8'), makePiece('knight', 'black', 'f4')]);
    expect(nap(pinned, N.sidestep, ['e2', 'd2'])).toBeNull();
    // Pogo onto a square that gives check.
    const pogo = board([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'c4'), makePiece('pawn', 'white', 'c5'), makePiece('king', 'black', 'h6')]);
    expect(nap(pogo, N.pogoStick, ['c4', 'c6'])).toBeNull();
  });

  it('a rook that leaves its corner loses castling', () => {
    const s = board([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'h1'), makePiece('knight', 'white', 'g1'), makePiece('king', 'black', 'e8')]);
    s.flags.castlingRights.white = { kingSide: true, queenSide: false };
    const swapped = nap(s, N.quickSwap, ['g1', 'h1'])!;
    expect(swapped.flags.castlingRights.white.kingSide).toBe(false);
  });

  it('N10 Fresh Ink: a card on cooldown is ready again; does not use the move', () => {
    const rook = { ...makePiece('rook', 'white', 'd1'), abilityCooldowns: { 'MOD-C001': 3, 'MOD-C002': 1 } };
    const s = board([...kings, rook]);
    const inked = nap(s, N.freshInk, ['d1'])!;
    expect(at(inked, 'd1')?.abilityCooldowns).toEqual({ 'MOD-C001': 0, 'MOD-C002': 1 });
    expect(inked.turn).toBe('white');
    expect(nap(board([...kings, makePiece('rook', 'white', 'd1')]), N.freshInk, ['d1'])).toBeNull();
  });

  it('off-board or oddly written squares are refused', () => {
    const s = board([...kings, makePiece('knight', 'white', 'h4'), makePiece('pawn', 'black', 'g5')]);
    expect(nap(s, N.sidestep, ['h4', 'i4' as Square])).toBeNull();
    expect(nap(s, N.pocketPawn, ['z2' as Square])).toBeNull();
    expect(nap(s, N.pocketPawn, ['e02' as Square])).toBeNull();
  });

  it('a piece that cannot move now cannot be moved by a Napkin', () => {
    // The knight on e2 is pinned to its King: it has no move.
    const s = board([makePiece('king', 'white', 'e1'), makePiece('knight', 'white', 'e2'), makePiece('bishop', 'white', 'd2'), makePiece('rook', 'black', 'e8'), makePiece('king', 'black', 'a8'), makePiece('bishop', 'black', 'g4')]);
    expect(nap(s, N.quickSwap, ['e2', 'd2'])).toBeNull();
  });

  it('a pawn never regains its double step, and the 50-move count restarts', () => {
    const s = board([...kings, makePiece('pawn', 'white', 'c4'), makePiece('knight', 'white', 'c3')]);
    s.flags.halfMoveClock = 30;
    expect(nap(s, N.pogoStick, ['c4', 'c2'])).toBeNull();
    const added = nap(board([...kings]), N.pocketPawn, ['d2'])!;
    expect(added.flags.halfMoveClock).toBe(0);
    const jumped = nap(s, N.pogoStick, ['c3', 'c5'])!;
    expect(jumped.flags.halfMoveClock).toBe(31);
  });

  it('board Napkins and Stage Whisper wait while something is hidden; Stage Whisper never in a boss fight', () => {
    const fog = board([...kings, makePiece('knight', 'white', 'd4'), makePiece('pawn', 'black', 'e5'), makePiece('rook', 'white', 'c4'), makePiece('pawn', 'white', 'c5')]);
    fog.activeModifiers = [{ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null }];
    expect(nap(fog, N.sidestep, ['d4', 'd3'])).toBeNull();
    expect(nap(fog, N.pocketPawn, ['e2'])).toBeNull();
    expect(nap(fog, N.stageWhisper)).toBeNull();
    expect(nap(fog, N.quickSwap, ['c4', 'd4'])).toBeNull();
    expect(nap(withNapkins(startReplayState('b', 3, [], []), 'white', { boss: true }), N.stageWhisper)).toBeNull();
  });
});
