import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import { applyReplayAction, startReplayState } from '../replay/replay';
import type { ReplayAction } from '../replay/record';
import { MATCH_NAPKINS as N, napkinBlocker, withNapkins } from './napkins';
import { getVisibleSquares } from './visibility';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { buildMove } from './gameLoop';
import type { Color, GameState, Square } from './types';

const start = (side: Color | undefined = 'white') => withNapkins(startReplayState('n', 1234, [], []), side);
const mv = (state: GameState, from: Square, to: Square): GameState | null =>
  applyReplayAction(state, { t: 'move', move: { ...buildMove(state, from, to), playerColor: state.turn } });
const nap = (state: GameState, id: string, targets: Square[] = []): GameState | null => applyReplayAction(state, { t: 'napkin', id, targets });
const legal = (state: GameState, from: Square) => chessEngine.getLegalMoves(state, from);

function play(state: GameState, actions: ReplayAction[]): GameState {
  for (const a of actions) {
    const next = applyReplayAction(state, a);
    if (!next) throw new Error(`does not apply: ${JSON.stringify(a)}`);
    state = next;
  }
  return state;
}

describe('Match Napkins in the engine', () => {
  it('only in a Story match that turns them on', () => {
    expect(nap(startReplayState('n', 1, [], []), N.pepTalk, ['e2'])).toBeNull();
    expect(nap(start(), N.pepTalk, ['e2'])).not.toBeNull();
  });

  it('one per match, on your turn, never while in check', () => {
    const s = start();
    const once = nap(s, N.pepTalk, ['e2'])!;
    expect(once.turn).toBe('white');
    expect(nap(once, N.fogLifter)).toBeNull();
    expect(nap(once, N.pepTalk, ['d2'])).toBeNull();
    // Black's turn.
    expect(nap(mv(s, 'e2', 'e4')!, N.pepTalk, ['d2'])).toBeNull();
    // White in check.
    const checked = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('rook', 'black', 'e8'), makePiece('king', 'black', 'a8'), makePiece('pawn', 'white', 'a2')]);
    const inCheck = withNapkins(checked, 'white');
    expect(napkinBlocker(inCheck)).toBe('Not while in check.');
    expect(nap(inCheck, N.pepTalk, ['a2'])).toBeNull();
  });

  it('never touches a King, never takes a bad target', () => {
    const s = start();
    expect(nap(s, N.umbrella, ['e1'])).toBeNull();
    expect(nap(s, N.shoelaceTie, ['e8'])).toBeNull();
    expect(nap(s, N.shoelaceTie, ['e2'])).toBeNull();
    expect(nap(s, N.pepTalk, ['g1'])).toBeNull();
    expect(nap(s, N.pepTalk, ['e7'])).toBeNull();
    expect(nap(s, N.umbrella, [])).toBeNull();
    expect(nap(s, 'napkin:ration-card', [])).toBeNull();
  });

  it('N1 Pep Talk: one extra square forward on its next move, path clear, no promotion', () => {
    const s = start();
    const pepped = nap(s, N.pepTalk, ['e2'])!;
    expect(legal(pepped, 'e2')).toContain('e5');
    expect(legal(s, 'e2')).not.toContain('e5');
    const after = mv(pepped, 'e2', 'e5')!;
    expect(after.pieces.get('e5')?.type).toBe('pawn');
    // No en passant from a Pep Talk step.
    expect(after.flags.enPassantSquare).toBeNull();
    // Played but unused this turn: gone once the turn passes.
    const unused = mv(nap(s, N.pepTalk, ['d2'])!, 'g1', 'f3')!;
    const back = mv(unused, 'g8', 'f6')!;
    expect(legal(back, 'd2')).not.toContain('d5');
    // A blocked path gives nothing; never onto the last rank.
    const near = withNapkins(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'white', 'c6'), makePiece('pawn', 'white', 'b3'), makePiece('knight', 'black', 'b5')]), 'white');
    expect(legal(nap(near, N.pepTalk, ['c6'])!, 'c6')).toEqual(['c7']);
    expect(legal(nap(near, N.pepTalk, ['b3'])!, 'b3')).toEqual(['b4']);
  });

  it('N2 Shoelace Tie: the enemy piece cannot move on its next move, then can', () => {
    const s = mv(mv(start(), 'e2', 'e4')!, 'g8', 'f6')!;
    const tied = nap(s, N.shoelaceTie, ['f6'])!;
    const black = mv(tied, 'd2', 'd3')!;
    expect(mv(black, 'f6', 'e4')).toBeNull();
    expect(mv(black, 'f6', 'g4')).toBeNull();
    expect(chessEngine.validateMove(black, { from: 'f6', to: 'g4', playerColor: 'black' }).reason).toBe('Its shoelaces are tied.');
    const freed = mv(mv(black, 'd7', 'd6')!, 'b1', 'c3')!;
    expect(mv(freed, 'f6', 'g4')).not.toBeNull();
  });

  it('N2 Shoelace Tie never holds a piece its side needs against check', () => {
    // Black's only answer to check is the tied rook.
    const base = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'e7'), makePiece('pawn', 'black', 'g7'), makePiece('pawn', 'black', 'h7')]);
    const tied = nap(withNapkins(base, 'white'), N.shoelaceTie, ['e7'])!;
    const mate = mv(tied, 'd1', 'd8')!;
    expect(mate.status).toBe('active');
    expect(mv(mate, 'e7', 'e8')).not.toBeNull();
  });

  it('N4 Umbrella: the piece cannot be captured on the enemy\'s next move', () => {
    let s = play(start(), []);
    s = mv(mv(mv(s, 'e2', 'e4')!, 'd7', 'd5')!, 'b1', 'c3')!;
    s = mv(s, 'g8', 'f6')!;
    const covered = nap(s, N.umbrella, ['e4'])!;
    const next = mv(covered, 'a2', 'a3')!;
    expect(mv(next, 'd5', 'e4')).toBeNull();
    expect(mv(next, 'f6', 'e4')).toBeNull();
    expect(mv(next, 'd5', 'd4')).not.toBeNull();
    // The cover ends when White's next turn starts.
    const later = mv(mv(next, 'h7', 'h6')!, 'a3', 'a4')!;
    expect(mv(later, 'd5', 'e4')).not.toBeNull();
  });

  it('N4 Umbrella only covers a piece under attack right now, by a piece Viktor can see', () => {
    expect(nap(start(), N.umbrella, ['e2'])).toBeNull();
    const attacked = withNapkins(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'd4'), makePiece('pawn', 'black', 'e5'), makePiece('king', 'black', 'h8')]), 'white');
    expect(nap(attacked, N.umbrella, ['d4'])).not.toBeNull();
    // A defended but unattacked piece does not count.
    const safe = withNapkins(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'd4'), makePiece('pawn', 'white', 'c3'), makePiece('king', 'black', 'h8')]), 'white');
    expect(nap(safe, N.umbrella, ['d4'])).toBeNull();
    // An attacker hidden in the dark does not count, so the answer gives nothing away.
    const dark = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'b1'), makePiece('rook', 'black', 'b8'), makePiece('king', 'black', 'h8')]);
    dark.activeModifiers = [{ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null }];
    expect(nap(withNapkins(dark, 'white'), N.umbrella, ['b1'])).toBeNull();
  });

  it('Umbrella reads the board as Viktor sees it: a ghost attacks, a piece in the dark does not block', () => {
    // A ghost knight looks real, so it counts as an attacker: refusing would expose it.
    const ghost = withNapkins(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('bishop', 'white', 'd4'), { ...makePiece('knight', 'black', 'c6'), isGhost: true }, makePiece('king', 'black', 'h8')]), 'white');
    expect(nap(ghost, N.umbrella, ['d4'])).not.toBeNull();
    // The rook on b8 is in sight; the knight on b4 stands in the dark. Viktor sees an attack on b1, so the Umbrella is allowed.
    const dark = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('knight', 'white', 'b1'), makePiece('rook', 'white', 'a7'), makePiece('rook', 'black', 'b8'), makePiece('knight', 'black', 'b4'), makePiece('king', 'black', 'h8')]);
    dark.activeModifiers = [{ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null }];
    const view = getVisibleSquares(withNapkins(dark, 'white'), 'white')!;
    expect(view.has('b8')).toBe(true);
    expect(view.has('b4')).toBe(false);
    expect(nap(withNapkins(dark, 'white'), N.umbrella, ['b1'])).not.toBeNull();
  });

  it('N4 Umbrella also turns away en passant', () => {
    let s = start();
    s = mv(mv(mv(s, 'a2', 'a3')!, 'd7', 'd5')!, 'a3', 'a4')!;
    s = mv(s, 'd5', 'd4')!;
    s = mv(s, 'e2', 'e4')!;
    expect(mv(s, 'd4', 'e3')).not.toBeNull();
    // An attacked e pawn under the Umbrella double-steps past the d4 pawn: no en passant.
    const board = () => withNapkins(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e2'), makePiece('pawn', 'black', 'd4'), makePiece('bishop', 'black', 'h5'), makePiece('king', 'black', 'h8')]), 'white');
    expect(mv(mv(board(), 'e2', 'e4')!, 'd4', 'e3')).not.toBeNull();
    const t = mv(nap(board(), N.umbrella, ['e2'])!, 'e2', 'e4')!;
    expect(mv(t, 'd4', 'e3')).toBeNull();
  });

  it('N6 Fog Lifter: everything shows this turn and the enemy\'s next, only with fog', () => {
    expect(nap(start(), N.fogLifter)).toBeNull();
    const base = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'white', 'b2'), makePiece('pawn', 'black', 'g7')]);
    base.activeModifiers = [{ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null }];
    const fogged = withNapkins(base, 'white');
    expect(getVisibleSquares(fogged, 'white')).not.toBeNull();
    const lifted = nap(fogged, N.fogLifter)!;
    expect(getVisibleSquares(lifted, 'white')).toBeNull();
    // Black still has fog.
    expect(getVisibleSquares(lifted, 'black')).not.toBeNull();
    const theirTurn = mv(lifted, 'b2', 'b3')!;
    expect(getVisibleSquares(theirTurn, 'white')).toBeNull();
    const mine = mv(theirTurn, 'g7', 'g6')!;
    expect(getVisibleSquares(mine, 'white')).not.toBeNull();
  });

  it('a Napkin does not use the move, and replays the same', () => {
    const actions: ReplayAction[] = [{ t: 'move', move: { from: 'e2', to: 'e4', playerColor: 'white' } }, { t: 'move', move: { from: 'g8', to: 'f6', playerColor: 'black' } }, { t: 'napkin', id: N.shoelaceTie, targets: ['f6'] }, { t: 'move', move: { from: 'd2', to: 'd4', playerColor: 'white' } }];
    const a = play(start(), actions);
    const b = play(start(), JSON.parse(JSON.stringify(actions)));
    expect(a.turn).toBe('black');
    expect([...a.pieces.values()].map(p => p.square).sort()).toEqual([...b.pieces.values()].map(p => p.square).sort());
    // Piece ids are fresh per game; the effect itself is the same.
    const shape = (st: GameState) => st.napkins!.effects.map(e => `${e.id}:${e.at}`);
    expect(shape(a)).toEqual(shape(b));
    expect(a.napkins?.played).toBe(N.shoelaceTie);
  });

  it('Umbrella never helps make checkmate: it lapses while its side is in check', () => {
    // White covers the rook, then checks with it; Black's only answer is to take it.
    // The c5 bishop attacks the g1 rook, so the Umbrella may cover it.
    const base = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'g1'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'black', 'h7'), makePiece('knight', 'black', 'f6'), makePiece('bishop', 'black', 'c5')]);
    const covered = nap(withNapkins(base, 'white'), N.umbrella, ['g1'])!;
    const check = mv(covered, 'g1', 'g8')!;
    expect(check.status).toBe('active');
    expect(mv(check, 'h8', 'g8')).not.toBeNull();
  });

  it('Shoelace Tie and Umbrella never cost a whole turn', () => {
    // Black's only movable piece is the tied knight: the tie lapses.
    const lone = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'h2'), makePiece('king', 'black', 'h8'), makePiece('rook', 'white', 'g1'), makePiece('rook', 'white', 'b7'), makePiece('knight', 'black', 'a8')]);
    const tied = nap(withNapkins(lone, 'white'), N.shoelaceTie, ['a8'])!;
    const after = mv(tied, 'h2', 'h3')!;
    expect(after.turn).toBe('black');
    expect(mv(after, 'a8', 'c7')).not.toBeNull();
  });

  it('one per match even after Ctrl+Z', () => {
    let s = withNapkins(startReplayState('z', 7, [MODIFIER_IDS.ctrlZ], []), 'white');
    s = mv(mv(s, 'e2', 'e4')!, 'e7', 'e5')!;
    s = mv(nap(s, N.shoelaceTie, ['e5'])!, 'g1', 'f3')!;
    s = mv(s, 'b8', 'c6')!;
    const undone = applyReplayAction(s, { t: 'undo' });
    expect(undone).not.toBeNull();
    expect(undone!.napkins?.played).toBe(N.shoelaceTie);
    expect(nap(undone!, N.fogLifter)).toBeNull();
    expect(nap(undone!, N.pepTalk, ['d2'])).toBeNull();
  });

  it('Fog Lifter is refused in a boss fight: a boss\'s fog is a boss effect', () => {
    const base = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'white', 'b2')]);
    base.activeModifiers = [{ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null }];
    expect(nap(withNapkins(base, 'white', { boss: true }), N.fogLifter)).toBeNull();
    expect(nap(withNapkins(base, 'white'), N.fogLifter)).not.toBeNull();
  });
});
