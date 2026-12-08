import { describe, expect, it } from 'vitest';
import './index';
import { MODIFIER_IDS } from './ids';
import { CAMO_MOVES, CAMO_MOVES_V1, camouflageDef, getCamouflageCountdown } from './definitions/camouflage';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { chessEngine } from '../engine/ChessEngine';
import { getHiddenPieceIds, getVisibleSquares } from '../engine/visibility';
import { botView } from '../engine/bot';
import { getValidOptions } from '../draft/rules';
import type { GameState, Square } from '../engine/types';

const card = { id: MODIFIER_IDS.camouflage, name: 'Camouflage', activeFor: 'both' as const, sourceColor: 'white' as const };

/** White's rook on a1 sits still while the King walks. */
function setup(): GameState {
  const state = makeEmptyState([
    makePiece('king', 'white', 'h1'),
    makePiece('rook', 'white', 'a1'),
    makePiece('pawn', 'white', 'a4'),
    makePiece('king', 'black', 'h8'),
    makePiece('rook', 'black', 'b8'),
  ]);
  state.activeModifiers = [card];
  return camouflageDef.onActivate!(state);
}

/** White's King steps h1-g1 and back; Black's rook never repeats a square (no threefold) and never attacks a1 or a4. */
const walk: Square[] = ['h1', 'g1', 'h1', 'g1', 'h1', 'g1', 'h1', 'g1', 'h1', 'g1', 'h1', 'g1'];
const back: Square[] = ['b8', 'c8', 'd8', 'e8', 'e7', 'd7', 'c7', 'b7', 'b6', 'c6', 'd6', 'e6'];
const N = CAMO_MOVES;

function play(state: GameState, rounds: number): GameState {
  let s = state;
  for (let i = 0; i < rounds; i++) {
    s = chessEngine.applyMove(s, move(walk[i], walk[i + 1], 'white'));
    s = chessEngine.applyMove(s, move(back[i], back[i + 1], 'black'));
  }
  return s;
}

describe('Camouflage', () => {
  it('hides a piece that stays still for 6 of the owner\'s moves', () => {
    expect(N).toBe(6);
    let s = play(setup(), N - 1);
    expect(getHiddenPieceIds(s, 'black').size).toBe(0);
    expect(getCamouflageCountdown(s, 'white-rook-a1')).toBe(1);
    s = lastMove(s, N);
    // Both reached 6 together: only one blends in (a seeded pick).
    const hidden = [...getHiddenPieceIds(s, 'black')];
    expect(hidden).toHaveLength(1);
    expect(['white-pawn-a4', 'white-rook-a1']).toContain(hidden[0]);
    expect(getHiddenPieceIds(s, 'white').size).toBe(0);
  });

  it('shows again when it moves, and must wait 6 more moves', () => {
    let s = ripe(setup(), N);
    s = withHidden(s, 'white-rook-a1');
    s = chessEngine.applyMove(s, move(back[N - 1], back[N], 'black'));
    s = chessEngine.applyMove(s, move('a1', 'a2', 'white'));
    expect(getHiddenPieceIds(s, 'black').has('white-rook-a1')).toBe(false);
    expect(getCamouflageCountdown(s, 'white-rook-a1')).toBe(N);
  });

  it('rules version 1: an enemy slide that runs into it bumps and shows it; landing on it captures', () => {
    const s = ripe(v1(setup()), CAMO_MOVES_V1);
    s.pieces.delete(back[CAMO_MOVES_V1 - 1]);
    s.pieces.set('a8', makePiece('rook', 'black', 'a8', 'black-rook-b8'));
    // Black sees an open a-file.
    expect(chessEngine.getLegalMoves(s, 'a8')).toContain('a2');
    const bumped = chessEngine.applyMove(s, move('a8', 'a2', 'black'));
    expect(bumped.turn).toBe('black');
    expect(bumped.pieces.get('a8')?.color).toBe('black');
    expect([...getHiddenPieceIds(bumped, 'black')]).toEqual(['white-rook-a1']);
    expect(getCamouflageCountdown(bumped, 'white-pawn-a4')).toBe(CAMO_MOVES_V1);
    const taken = chessEngine.applyMove(bumped, move('a8', 'a4', 'black'));
    expect(taken.pieces.get('a4')?.color).toBe('black');
  });

  it('a still piece that gives check shows, even a discovered check', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('bishop', 'white', 'a2'),
      makePiece('king', 'black', 'a8'),
    ]);
    state.activeModifiers = [card];
    state.modifierState = { [card.id]: { 'white-rook-a1': { square: 'a1', count: N, hidden: true }, 'white-bishop-a2': { square: 'a2', count: 0 } } };
    expect(getHiddenPieceIds(state, 'black').has('white-rook-a1')).toBe(true);
    const next = chessEngine.applyMove(state, move('a2', 'b3', 'white'));
    expect(chessEngine.isInCheck(next, 'black')).toBe(true);
    expect(getHiddenPieceIds(next, 'black').size).toBe(0);
    expect(getCamouflageCountdown(next, 'white-rook-a1')).toBe(N);
  });

  it('never hides the King, or a piece that shields its King from a line attack', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('knight', 'white', 'a2'),
      makePiece('pawn', 'white', 'h2'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a8'),
    ]);
    state.activeModifiers = [card];
    state.modifierState = { [card.id]: {
      'white-king-a1': { square: 'a1', count: 9, hidden: true },
      'white-knight-a2': { square: 'a2', count: 9, hidden: true },
      'white-pawn-h2': { square: 'h2', count: 9, hidden: true },
    } };
    expect([...getHiddenPieceIds(state, 'black')]).toEqual(['white-pawn-h2']);
  });

  it('a hidden piece that uses an ability shows, even if it stays put', () => {
    const state = chessEngine.activateDraftModifiers(makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'd4'),
      makePiece('bishop', 'white', 'e5'),
      makePiece('king', 'black', 'h8'),
    ]), [{ id: MODIFIER_IDS.holdMyBread, sourceColor: 'white' }, { id: card.id, sourceColor: 'white' }]);
    state.modifierState = { ...state.modifierState, [card.id]: { 'white-pawn-d4': { square: 'd4', count: N, hidden: true }, 'white-bishop-e5': { square: 'e5', count: 0 } } };
    expect(getHiddenPieceIds(state, 'black').has('white-pawn-d4')).toBe(true);
    const next = chessEngine.applyMove(state, move('d4', 'e5', 'white', { ability: MODIFIER_IDS.holdMyBread }));
    expect(getHiddenPieceIds(next, 'black').size).toBe(0);
    expect(getCamouflageCountdown(next, 'white-pawn-d4')).toBe(N);
  });

  it('counts only the owner\'s moves when both sides own it', () => {
    const both = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a8'),
    ]);
    both.activeModifiers = [card, { ...card, sourceColor: 'black' as const }];
    let s = camouflageDef.onActivate!(both);
    s = chessEngine.applyMove(s, move('h1', 'g1', 'white'));
    expect(getCamouflageCountdown(s, 'white-rook-a1')).toBe(N - 1);
    expect(getCamouflageCountdown(s, 'black-rook-a8')).toBe(N);
    s = chessEngine.applyMove(s, move('h8', 'g8', 'black'));
    expect(getCamouflageCountdown(s, 'white-rook-a1')).toBe(N - 1);
    expect(getCamouflageCountdown(s, 'black-rook-a8')).toBe(N - 1);
  });

  it('bots do not see it', () => {
    const s = withHidden(ripe(setup(), N), 'white-rook-a1');
    expect(botView(s, 'black').pieces.has('a1')).toBe(false);
  });

  it('hides only one piece at a time; when it shows, the next still piece blends in at the end of the owner\'s move', () => {
    let s = withHidden(ripe(setup(), N), 'white-rook-a1');
    expect([...getHiddenPieceIds(s, 'black')]).toEqual(['white-rook-a1']);
    // The pawn has stood still as long, but waits its turn.
    expect(getCamouflageCountdown(s, 'white-pawn-a4')).toBe(0);
    s = chessEngine.applyMove(s, move(back[N - 1], back[N], 'black'));
    s = chessEngine.applyMove(s, move(walk[N], walk[N + 1], 'white'));
    expect([...getHiddenPieceIds(s, 'black')]).toEqual(['white-rook-a1']);
    s = chessEngine.applyMove(s, move(back[N], back[N + 1], 'black'));
    // The rook moves and shows; the pawn blends in at the end of that same move.
    s = chessEngine.applyMove(s, move('a1', 'b1', 'white'));
    expect([...getHiddenPieceIds(s, 'black')]).toEqual(['white-pawn-a4']);
  });

  it('the longest-still piece blends in first', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('knight', 'white', 'b1'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.activeModifiers = [card];
    state.modifierState = { [card.id]: { 'white-rook-a1': { square: 'a1', count: N - 1 }, 'white-knight-b1': { square: 'b1', count: N + 2 } } };
    const next = chessEngine.applyMove(state, move('h1', 'g1', 'white'));
    expect([...getHiddenPieceIds(next, 'black')]).toEqual(['white-knight-b1']);
  });

  it('a hidden piece shows when an enemy piece attacks it, with an event', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('knight', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a5'),
    ]);
    state.activeModifiers = [card];
    state.turn = 'black';
    state.modifierState = { [card.id]: { 'white-knight-d4': { square: 'd4', count: N + 1, hidden: true } } };
    expect(getHiddenPieceIds(state, 'black').has('white-knight-d4')).toBe(true);
    const next = chessEngine.applyMove(state, move('a5', 'a4', 'black'));
    expect(getHiddenPieceIds(next, 'black').size).toBe(0);
    expect(getCamouflageCountdown(next, 'white-knight-d4')).toBe(N);
    expect(next.eventHistory.some(e => e.modifierId === card.id && e.message.includes('attacks it'))).toBe(true);
  });

  it('a piece under attack does not blend in', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('knight', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a4'),
    ]);
    state.activeModifiers = [card];
    state.modifierState = { [card.id]: { 'white-knight-d4': { square: 'd4', count: N + 1 } } };
    let next = chessEngine.applyMove(state, move('h1', 'g1', 'white'));
    expect(getHiddenPieceIds(next, 'black').size).toBe(0);
    // Once the rook looks away, the knight blends in at the end of White's next move.
    next = chessEngine.applyMove(next, move('a4', 'a5', 'black'));
    next = chessEngine.applyMove(next, move('g1', 'h1', 'white'));
    expect([...getHiddenPieceIds(next, 'black')]).toEqual(['white-knight-d4']);
  });

  it('a pawn push into it is a bump: the pusher moves again and the piece shows', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('knight', 'white', 'd5'),
      makePiece('king', 'black', 'h8'),
      makePiece('pawn', 'black', 'd6'),
    ]);
    state.activeModifiers = [card];
    state.turn = 'black';
    state.modifierState = { [card.id]: { 'white-knight-d5': { square: 'd5', count: N, hidden: true } } };
    const bumped = chessEngine.applyMove(state, move('d6', 'd5', 'black'));
    expect(bumped.turn).toBe('black');
    expect(bumped.pieces.get('d6')?.color).toBe('black');
    expect(getHiddenPieceIds(bumped, 'black').size).toBe(0);
  });

  it('King safety: a hidden piece that gives check always shows, and the enemy King may not step into its line', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('rook', 'white', 'e1'),
      makePiece('knight', 'white', 'e4'),
      makePiece('king', 'black', 'e8'),
    ]);
    state.activeModifiers = [card];
    state.modifierState = { [card.id]: { 'white-rook-e1': { square: 'e1', count: N + 2, hidden: true }, 'white-knight-e4': { square: 'e4', count: 0 } } };
    const next = chessEngine.applyMove(state, move('e4', 'c5', 'white'));
    expect(chessEngine.isInCheck(next, 'black')).toBe(true);
    expect(getHiddenPieceIds(next, 'black').size).toBe(0);
    expect(chessEngine.getLegalMoves(next, 'e8')).not.toContain('e7');
  });

  it('an attacker hidden by the enemy\'s Invisibility Cloak does not show it', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('knight', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a5'),
    ]);
    state.activeModifiers = [card, { id: MODIFIER_IDS.invisibilityCloak, name: 'Invisibility Cloak', activeFor: 'both' as const, sourceColor: 'black' as const }];
    state.turn = 'black';
    state.modifierState = {
      [card.id]: { 'white-knight-d4': { square: 'd4', count: N + 1, hidden: true } },
      [MODIFIER_IDS.invisibilityCloak]: { black: { pieceId: 'black-rook-a5', until: 99 } },
    };
    const next = chessEngine.applyMove(state, move('a5', 'a4', 'black'));
    // White cannot see the cloaked rook, so its attack gives nothing away.
    expect(getHiddenPieceIds(next, 'black').has('white-knight-d4')).toBe(true);
  });

  it('an attacker in fog (It\'s Dark And I\'m Scared) does not show it', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('knight', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a5'),
    ]);
    state.activeModifiers = [card, { id: MODIFIER_IDS.darkAndScared, name: 'It\'s Dark And I\'m Scared', activeFor: 'both' as const, sourceColor: null }];
    state.turn = 'black';
    state.modifierState = { [card.id]: { 'white-knight-d4': { square: 'd4', count: N + 1, hidden: true } } };
    const next = chessEngine.applyMove(state, move('a5', 'a4', 'black'));
    // a4 is 3 files from d4: White cannot see the rook, so its attack gives nothing away.
    expect(getVisibleSquares(next, 'white')?.has('a4')).toBe(false);
    expect(getHiddenPieceIds(next, 'black').has('white-knight-d4')).toBe(true);
  });

  it('a still piece shielding its King from an unseen line attack never takes the one slot; the other still piece hides', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('knight', 'white', 'e2'),
      makePiece('rook', 'white', 'a1'),
      makePiece('pawn', 'white', 'h2'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'e8'),
    ]);
    // Black's rook is cloaked, so White does not see the pin: the knight is not "under attack" for White.
    state.activeModifiers = [card, { id: MODIFIER_IDS.invisibilityCloak, name: 'Invisibility Cloak', activeFor: 'both' as const, sourceColor: 'black' as const }];
    state.modifierState = {
      [card.id]: { 'white-knight-e2': { square: 'e2', count: N + 5 }, 'white-rook-a1': { square: 'a1', count: N } },
      [MODIFIER_IDS.invisibilityCloak]: { black: { pieceId: 'black-rook-e8', until: 99 } },
    };
    const next = chessEngine.applyMove(state, move('h2', 'h3', 'white'));
    // The knight has stood still longer, but it shields the King, so the rook gets the slot.
    expect([...getHiddenPieceIds(next, 'black')]).toEqual(['white-rook-a1']);
    expect((next.modifierState[card.id] as Record<string, { hidden?: boolean }>)['white-knight-e2'].hidden).toBeUndefined();
  });

  it('a hidden piece that comes to shield its King gives up the slot: another still piece blends in', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('knight', 'white', 'e2'),
      makePiece('rook', 'white', 'a1'),
      makePiece('pawn', 'white', 'h2'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'e8'),
      makePiece('bishop', 'black', 'e5'),
    ]);
    state.activeModifiers = [card, { id: MODIFIER_IDS.invisibilityCloak, name: 'Invisibility Cloak', activeFor: 'both' as const, sourceColor: 'black' as const }];
    state.turn = 'black';
    state.modifierState = {
      [card.id]: { 'white-knight-e2': { square: 'e2', count: N + 1, hidden: true }, 'white-rook-a1': { square: 'a1', count: N } },
      [MODIFIER_IDS.invisibilityCloak]: { black: { pieceId: 'black-rook-e8', until: 99 } },
    };
    expect(getHiddenPieceIds(state, 'black').has('white-knight-e2')).toBe(true);
    // Black's bishop steps off the e-file: the cloaked rook now pins the knight, so the engine shows it.
    let next = chessEngine.applyMove(state, move('e5', 'd6', 'black'));
    expect(getHiddenPieceIds(next, 'black').has('white-knight-e2')).toBe(false);
    next = chessEngine.applyMove(next, move('h2', 'h3', 'white'));
    expect([...getHiddenPieceIds(next, 'black')]).toEqual(['white-rook-a1']);
    const table = next.modifierState[card.id] as Record<string, { count: number; hidden?: boolean }>;
    expect(table['white-knight-e2']).toEqual({ square: 'e2', count: 0 });
  });

  it('rules version 1 (old replays): every piece still for 4 moves hides and attacks do not show it', () => {
    let s = ripe(v1(setup()), CAMO_MOVES_V1);
    expect([...getHiddenPieceIds(s, 'black')].sort()).toEqual(['white-pawn-a4', 'white-rook-a1']);
    s.pieces.delete(back[CAMO_MOVES_V1 - 1]);
    s.pieces.set('a5', makePiece('rook', 'black', 'a5', 'black-rook-b8'));
    s = chessEngine.applyMove(s, move('h8', 'g8', 'black'));
    expect([...getHiddenPieceIds(s, 'black')].sort()).toEqual(['white-pawn-a4', 'white-rook-a1']);
  });

  it('cannot be drafted with Invisibility Cloak', () => {
    const ids = getValidOptions([MODIFIER_IDS.invisibilityCloak], [], new Set([MODIFIER_IDS.camouflage]), { unlimited: true }).map(c => c.id);
    expect(ids).not.toContain(MODIFIER_IDS.camouflage);
  });
});

/** Marks this piece as the owner's one hidden piece (rules version 2). */
function withHidden(s: GameState, id: string): GameState {
  const table = s.modifierState[card.id] as Record<string, { square: Square; count: number; hidden?: boolean }>;
  const next: typeof table = {};
  for (const [key, entry] of Object.entries(table)) next[key] = { square: entry.square, count: entry.count, ...(key === id ? { hidden: true } : {}) };
  return { ...s, modifierState: { ...s.modifierState, [card.id]: next } };
}

/** The same game on Camouflage rules version 1 (old replays). */
function v1(s: GameState): GameState {
  return { ...s, rules: { [card.id]: 1 } };
}

/** Plays `n` - 1 rounds, then White's `n`th move: pieces that never moved have stood still `n` moves. */
function ripe(s: GameState, n: number): GameState {
  return lastMove(play(s, n - 1), n);
}

/** White's `n`th move. */
function lastMove(s: GameState, n: number): GameState {
  return chessEngine.applyMove(s, move(walk[n - 1], walk[n], 'white'));
}
