import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState, Piece, Square } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { MOLE_EVERY, capturesToNextMole, getMoleCaptures } from './definitions/whack-a-mole';
import { getValidOptions, pickBlocker } from '../draft/rules';
import { createOnlineDraft, draftPick } from '../draft/online';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';
import { withStreak, getStreak } from '../engine/streak';
import { makeEmptyState, makePiece, move } from './testHelpers';

const MOLE = MODIFIER_IDS.whackAMole;
const implemented = () => new Set(modifierRegistry.getAll().map(def => def.id));
const card = ALL_MODIFIERS.find(c => c.id === MOLE)!;

function withMole(pieces: Piece[], owner: 'white' | 'black' = 'white'): GameState {
  return chessEngine.beginTurn(chessEngine.activateDraftModifiers(withStreak(makeEmptyState(pieces), 'on'), [{ id: MOLE, sourceColor: owner }]));
}

const play = (state: GameState, from: Square, to: Square) => {
  const m = move(from, to, state.turn);
  expect(chessEngine.validateMove(state, m).valid, `${from}-${to}`).toBe(true);
  return chessEngine.applyMove({ ...state, positionHistory: {} }, m);
};

const blackPawns = (state: GameState) =>
  [...state.pieces.values()].filter(p => p.color === 'black' && p.type === 'pawn').map(p => p.square).sort();

/** White's rook eats Black's 8th rank, one piece per White move. */
const ROW = () => [
  makePiece('king', 'white', 'a1'),
  makePiece('rook', 'white', 'h2'),
  makePiece('king', 'black', 'e5'),
  makePiece('knight', 'black', 'h3'),
  makePiece('bishop', 'black', 'h4'),
  makePiece('knight', 'black', 'h6'),
];

describe('MOD-B021 Whack-A-Mole', () => {
  it('gives the opponent a pawn on d7 on every 3rd capture', () => {
    let state = withMole(ROW());
    state = play(state, 'h2', 'h3');
    state = play(state, 'e5', 'e6');
    state = play(state, 'h3', 'h4');
    expect(capturesToNextMole(state, 'white')).toBe(1);
    expect(blackPawns(state)).toEqual([]);
    state = play(state, 'e6', 'e5');
    state = play(state, 'h4', 'h6');
    expect(getMoleCaptures(state, 'white')).toBe(MOLE_EVERY);
    expect(blackPawns(state)).toEqual(['d7']);
    expect(state.eventHistory[state.eventHistory.length - 1]).toMatchObject({ modifierId: MOLE, squares: ['d7'] });
    // The new pawn is a normal enemy piece: taking it counts for the streak and the card.
    expect(getStreak(state, 'white')).toBe(3);
  });

  it('only counts the owner\'s captures', () => {
    let state = withMole([...ROW(), makePiece('rook', 'black', 'b8'), makePiece('pawn', 'white', 'b2')]);
    state = play(state, 'a1', 'a2');
    state = play(state, 'b8', 'b2');
    expect(getMoleCaptures(state, 'white')).toBe(0);
    expect(getMoleCaptures(state, 'black')).toBe(0);
  });

  it('never counts Ghosts', () => {
    let state = withMole([...ROW(), { ...makePiece('queen', 'black', 'h7'), isGhost: true }]);
    state = play(state, 'h2', 'h3');
    state = play(state, 'e5', 'd5');
    state = play(state, 'h3', 'h4');
    state = play(state, 'd5', 'e5');
    state = play(state, 'h4', 'h6');
    state = play(state, 'e5', 'd5');
    state = play(state, 'h6', 'h7');
    expect(getMoleCaptures(state, 'white')).toBe(3);
  });

  it('never gives check, and skips that time when no square is safe', () => {
    // Only c7 is free on Black's second rank, and a pawn there would check the White King on d6.
    let state = withMole([
      makePiece('king', 'white', 'd6'),
      makePiece('rook', 'white', 'h2'),
      makePiece('king', 'black', 'a5'),
      makePiece('knight', 'black', 'h3'),
      makePiece('bishop', 'black', 'h4'),
      makePiece('knight', 'black', 'h6'),
      ...(['a7', 'b7', 'd7', 'e7', 'f7', 'g7', 'h7'] as Square[]).map(sq => makePiece('pawn', 'white', sq, `wall-${sq}`)),
    ]);
    state = play(state, 'h2', 'h3');
    state = play(state, 'a5', 'b5');
    state = play(state, 'h3', 'h4');
    state = play(state, 'b5', 'a5');
    state = play(state, 'h4', 'h6');
    expect(state.pieces.has('c7')).toBe(false);
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toMatch(/No pawn pops up/);
    expect(chessEngine.isInCheck(state, 'white')).toBe(false);
  });

  it('is only offered where the streak is on: not Ranked, Practice or by default', () => {
    const ids = implemented();
    expect(getValidOptions([], [], ids).map(c => c.id)).not.toContain(MOLE);
    expect(getValidOptions([], [], ids, { streakOn: true }).map(c => c.id)).toContain(MOLE);
    expect(getValidOptions([], [], ids, { streakOn: true, ranked: true }).map(c => c.id)).not.toContain(MOLE);
    expect(pickBlocker(card, [], [], ids)).toBe('Not offered in this mode yet.');
    expect(getValidOptions([], [], ids, { streakOn: true, twoVsOneSeat: 'A' }).map(c => c.id)).not.toContain(MOLE);
    expect(draftPick(createOnlineDraft(), 'white', MOLE).ok).toBe(true);
    expect(draftPick(createOnlineDraft({ ranked: true }), 'white', MOLE)).toEqual({ ok: false, error: 'Not in Ranked yet.' });
  });

  it('works with Respawn: both add pawns on the second rank (interaction)', () => {
    let state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(withStreak(makeEmptyState(ROW()), 'on'), [
      { id: MOLE, sourceColor: 'white' },
      { id: MODIFIER_IDS.respawn, sourceColor: 'black' },
    ]));
    state = play(state, 'h2', 'h3');
    state = play(state, 'e5', 'e6');
    state = play(state, 'h3', 'h4');
    state = play(state, 'e6', 'e5');
    state = play(state, 'h4', 'h6');
    expect(blackPawns(state)).toEqual(['d7']);
  });

  it('keeps the enemy id lists on the server', async () => {
    const { redactForViewer } = await import('../net/redact');
    let state = withMole(ROW());
    state = play(state, 'h2', 'h3');
    const view = redactForViewer(state, 'black');
    expect(JSON.stringify(view.modifierState[MOLE])).not.toContain('enemies');
    expect(getMoleCaptures(view, 'white')).toBe(1);
  });

  it('pieces the Storm takes are nobody\'s capture, the same as for the streak', () => {
    let state = withMole([makePiece('king', 'white', 'e2'), makePiece('king', 'black', 'e7'), makePiece('rook', 'black', 'h8'), makePiece('rook', 'black', 'a8')]);
    state.activeModifiers = [...state.activeModifiers, { id: MODIFIER_IDS.stormClosesIn, name: 'The Storm Closes In', activeFor: 'both', sourceColor: null }];
    state.moveHistory = Array.from({ length: 15 }, () => ({ move: move('a2', 'a3', 'white'), pieceMoved: makePiece('pawn', 'white', 'a2'), notation: 'a3' }));
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('e2', 'e3', 'white'));
    expect(state.pieces.has('h8')).toBe(false);
    expect(getMoleCaptures(state, 'white')).toBe(0);
  });
});
