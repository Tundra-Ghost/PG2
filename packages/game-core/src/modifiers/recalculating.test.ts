import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { fromFen } from '../vectors/perft';
import { MODIFIER_IDS } from './ids';
import { canPickFakeHint, fakeMoveHintsFor, getFakeMoveHints, pickFakeHint, recalculatingCostsTurn } from './definitions/recalculating';
import { applyReplayAction } from '../replay/replay';
import { touchPiece } from './definitions/commitment-issues';
import { ownMovesMade } from '../engine/ownMoves';
import { createTwoVsOneState } from '../modes/twoVsOneSetup';
import { makeEmptyState, makePiece } from './testHelpers';
import type { GameState } from '../engine/types';

describe('Recalculating…', () => {
  it('adds 1 or 2 stable fake dots that are never real moves', () => {
    const state = chessEngine.getInitialState();
    expect(getFakeMoveHints(state, 'e2', chessEngine.getLegalMoves(state, 'e2'))).toEqual([]);

    state.activeModifiers = [{ id: MODIFIER_IDS.recalculating, name: 'Recalculating…', activeFor: 'both', sourceColor: null }];
    const real = chessEngine.getLegalMoves(state, 'e2');
    const fakes = getFakeMoveHints(state, 'e2', real);
    expect(fakes.length).toBeGreaterThanOrEqual(1);
    expect(fakes.length).toBeLessThanOrEqual(2);
    for (const sq of fakes) {
      expect(real).not.toContain(sq);
      expect(state.pieces.get(sq)?.color).not.toBe('white');
    }
    expect(getFakeMoveHints(state, 'e2', real)).toEqual(fakes);
  });

  it('fake dots follow the piece\'s own move shape', () => {
    const state = withCard(chessEngine.getInitialState());
    // A pawn's fakes are its diagonals; the queen's are blocked squares on her lines.
    for (const sq of fakeMoveHintsFor(state, 'e2')) expect(['d3', 'f3']).toContain(sq);
    for (let seed = 0; seed < 40; seed++) {
      const s = { ...state, prngState: seed };
      const fakes = fakeMoveHintsFor(s, 'd1');
      expect(fakes.length).toBeGreaterThanOrEqual(1);
      for (const sq of fakes) expect(['d3', 'd4', 'b3', 'a4', 'f3', 'g4']).toContain(sq);
    }
    // A Ghost pawn keeps its diagonal fakes.
    const ghost = new Map(state.pieces);
    ghost.set('e2', { ...state.pieces.get('e2')!, isGhost: true });
    const ghostFakes = fakeMoveHintsFor({ ...state, pieces: ghost }, 'e2');
    expect(ghostFakes.length).toBeGreaterThanOrEqual(1);
    for (const sq of ghostFakes) expect(['d3', 'f3']).toContain(sq);
    // A knight with every free jump real shows no fake dot.
    expect(fakeMoveHintsFor(state, 'g1')).toEqual([]);
  });

  it('the Coach lesson position shows only squares past your own pieces as fake dots', () => {
    const state = withCard(fromFen('4k3/p7/8/8/8/3P4/8/3QK3 w - -'));
    for (let seed = 0; seed < 20; seed++) {
      const fakes = fakeMoveHintsFor({ ...state, prngState: seed }, 'd1');
      expect(fakes.length).toBeGreaterThanOrEqual(1);
      for (const sq of fakes) expect(['d4', 'f1', 'g1']).toContain(sq);
    }
  });
});

const CARD = { id: MODIFIER_IDS.recalculating, name: 'Recalculating…', activeFor: 'both' as const, sourceColor: null };

function withCard(state: GameState, rules?: Record<string, number>): GameState {
  return { ...state, activeModifiers: [CARD], ...(rules ? { rules } : {}) };
}

describe('Recalculating… rules version 2: a fake dot costs the turn', () => {
  it('passes the turn, says RECALCULATING…, and counts as the move', () => {
    const state = withCard(chessEngine.getInitialState());
    const fake = fakeMoveHintsFor(state, 'e2')[0];
    expect(fake).toBeDefined();
    expect(canPickFakeHint(state, 'e2', fake)).toBe(true);
    const next = pickFakeHint(state, 'e2', fake);
    expect(next.turn).toBe('black');
    expect(next.pieces.get('e2')?.type).toBe('pawn');
    expect(ownMovesMade(next).white).toBe(1);
    // #1155: one short line under the board, the card name once, fits at 360.
    const event = next.eventHistory[next.eventHistory.length - 1]!;
    expect(event.title).toBe('Recalculating…');
    expect(event.message).toBe('Fake square. Turn lost.');
    expect(`${event.title}: ${event.message}`.length).toBeLessThanOrEqual(45);
  });

  it('never passes for a real move', () => {
    const state = withCard(chessEngine.getInitialState());
    expect(canPickFakeHint(state, 'e2', 'e4')).toBe(false);
    // pickFakeHint itself trusts its caller: online a dot that was fake in the player's view can
    // sit on a hidden piece they could really take, and the recorded pass must still replay.
  });

  it('in check the player chooses again: no pass', () => {
    const state = withCard(makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('knight', 'white', 'b1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'e8')]));
    const fake = fakeMoveHintsFor(state, 'b1')[0] ?? 'b4';
    expect(chessEngine.isInCheck(state, 'white')).toBe(true);
    expect(canPickFakeHint(state, 'b1', fake)).toBe(false);
    expect(pickFakeHint(state, 'b1', fake)).toBe(state);
  });

  it('version 1 (older replays, saves, Story proofs) keeps "choose again"', () => {
    const state = withCard(chessEngine.getInitialState(), { [MODIFIER_IDS.recalculating]: 1 });
    const fake = fakeMoveHintsFor(state, 'e2')[0];
    expect(recalculatingCostsTurn(state)).toBe(false);
    expect(canPickFakeHint(state, 'e2', fake)).toBe(false);
    expect(applyReplayAction(state, { t: 'recalc', from: 'e2', to: fake })).toBeNull();
  });

  it('2v1 keeps "choose again" (its team rooms have no fake-dot action yet)', () => {
    const state = withCard(createTwoVsOneState(1));
    expect(recalculatingCostsTurn(state)).toBe(false);
  });

  it('a replayed pick must be a square a fake dot can sit on', () => {
    const state = withCard(chessEngine.getInitialState());
    expect(canPickFakeHint(state, 'e2', 'e6')).toBe(false); // 4 squares away
    expect(canPickFakeHint(state, 'e2', 'd2')).toBe(false); // own pawn
    expect(applyReplayAction(state, { t: 'recalc', from: 'e2', to: 'a8' })).toBeNull();
  });

  it('a card that forbids passing (a touched piece) means choose again', () => {
    const touchCard = { id: MODIFIER_IDS.commitmentIssues, name: 'Commitment Issues', activeFor: 'both' as const, sourceColor: null };
    const base = { ...chessEngine.getInitialState(), activeModifiers: [CARD, touchCard] };
    const state = touchPiece(base, 'e2');
    expect(state.pieces.get('e2')?.isTouched).toBe(true);
    const fake = fakeMoveHintsFor(state, 'e2')[0]!;
    expect(fake).toBeDefined();
    expect(canPickFakeHint(state, 'e2', fake)).toBe(false);
    expect(pickFakeHint(state, 'e2', fake)).toBe(state);
  });

  it('only the side to move, only its own piece', () => {
    const state = withCard(chessEngine.getInitialState());
    expect(canPickFakeHint(state, 'g8', fakeMoveHintsFor(state, 'g8')[0] ?? 'h5')).toBe(false);
  });

  it('a v2 pick recorded before fakes followed the move shape still replays', () => {
    const state = withCard(chessEngine.getInitialState());
    expect(applyReplayAction(state, { t: 'recalc', from: 'g1', to: 'g3' })?.turn).toBe('black');
  });

  it('replays as recorded', () => {
    const state = withCard(chessEngine.getInitialState());
    const fake = fakeMoveHintsFor(state, 'e2')[0];
    const next = applyReplayAction(state, { t: 'recalc', from: 'e2', to: fake });
    expect(next?.turn).toBe('black');
  });
});
