import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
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
    expect(getFakeMoveHints(state, 'g1', chessEngine.getLegalMoves(state, 'g1'))).toEqual([]);

    state.activeModifiers = [{ id: MODIFIER_IDS.recalculating, name: 'Recalculating…', activeFor: 'both', sourceColor: null }];
    const real = chessEngine.getLegalMoves(state, 'g1');
    const fakes = getFakeMoveHints(state, 'g1', real);
    expect(fakes.length).toBeGreaterThanOrEqual(1);
    expect(fakes.length).toBeLessThanOrEqual(2);
    for (const sq of fakes) {
      expect(real).not.toContain(sq);
      expect(state.pieces.get(sq)?.color).not.toBe('white');
    }
    expect(getFakeMoveHints(state, 'g1', real)).toEqual(fakes);
  });
});

const CARD = { id: MODIFIER_IDS.recalculating, name: 'Recalculating…', activeFor: 'both' as const, sourceColor: null };

function withCard(state: GameState, rules?: Record<string, number>): GameState {
  return { ...state, activeModifiers: [CARD], ...(rules ? { rules } : {}) };
}

describe('Recalculating… rules version 2: a fake dot costs the turn', () => {
  it('passes the turn, says RECALCULATING…, and counts as the move', () => {
    const state = withCard(chessEngine.getInitialState());
    const fake = fakeMoveHintsFor(state, 'g1')[0];
    expect(fake).toBeDefined();
    expect(canPickFakeHint(state, 'g1', fake)).toBe(true);
    const next = pickFakeHint(state, 'g1', fake);
    expect(next.turn).toBe('black');
    expect(next.pieces.get('g1')?.type).toBe('knight');
    expect(ownMovesMade(next).white).toBe(1);
    expect(next.eventHistory[next.eventHistory.length - 1]?.message).toMatch(/^RECALCULATING…/);
  });

  it('never passes for a real move', () => {
    const state = withCard(chessEngine.getInitialState());
    expect(canPickFakeHint(state, 'g1', 'f3')).toBe(false);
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
    const fake = fakeMoveHintsFor(state, 'g1')[0];
    expect(recalculatingCostsTurn(state)).toBe(false);
    expect(canPickFakeHint(state, 'g1', fake)).toBe(false);
    expect(applyReplayAction(state, { t: 'recalc', from: 'g1', to: fake })).toBeNull();
  });

  it('2v1 keeps "choose again" (its team rooms have no fake-dot action yet)', () => {
    const state = withCard(createTwoVsOneState(1));
    expect(recalculatingCostsTurn(state)).toBe(false);
  });

  it('a replayed pick must be a square a fake dot can sit on', () => {
    const state = withCard(chessEngine.getInitialState());
    expect(canPickFakeHint(state, 'g1', 'g5')).toBe(false); // 4 squares away
    expect(canPickFakeHint(state, 'g1', 'e2')).toBe(false); // own pawn
    expect(applyReplayAction(state, { t: 'recalc', from: 'g1', to: 'a8' })).toBeNull();
  });

  it('a card that forbids passing (a touched piece) means choose again', () => {
    const touchCard = { id: MODIFIER_IDS.commitmentIssues, name: 'Commitment Issues', activeFor: 'both' as const, sourceColor: null };
    const base = { ...chessEngine.getInitialState(), activeModifiers: [CARD, touchCard] };
    const state = touchPiece(base, 'g1');
    expect(state.pieces.get('g1')?.isTouched).toBe(true);
    const fake = fakeMoveHintsFor(state, 'g1')[0]!;
    expect(fake).toBeDefined();
    expect(canPickFakeHint(state, 'g1', fake)).toBe(false);
    expect(pickFakeHint(state, 'g1', fake)).toBe(state);
  });

  it('only the side to move, only its own piece', () => {
    const state = withCard(chessEngine.getInitialState());
    expect(canPickFakeHint(state, 'g8', fakeMoveHintsFor(state, 'g8')[0] ?? 'h5')).toBe(false);
  });

  it('replays as recorded', () => {
    const state = withCard(chessEngine.getInitialState());
    const fake = fakeMoveHintsFor(state, 'g1')[0];
    const next = applyReplayAction(state, { t: 'recalc', from: 'g1', to: fake });
    expect(next?.turn).toBe('black');
  });
});
