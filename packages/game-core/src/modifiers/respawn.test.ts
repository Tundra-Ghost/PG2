import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState, Piece, Square } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { RESPAWN_EVERY, RESPAWN_MAX, getRespawnPreview, pawnsOwed, respawnSquare } from './definitions/respawn';
import { getValidOptions, pickBlocker } from '../draft/rules';
import { createOnlineDraft, draftPick } from '../draft/online';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';
import { makeEmptyState, makePiece, move } from './testHelpers';

const RESPAWN = MODIFIER_IDS.respawn;
const implemented = () => new Set(modifierRegistry.getAll().map(def => def.id));
const card = (id: string) => ALL_MODIFIERS.find(c => c.id === id)!;

function withRespawn(pieces: Piece[]): GameState {
  return chessEngine.beginTurn(chessEngine.activateDraftModifiers(makeEmptyState(pieces), [{ id: RESPAWN, sourceColor: 'white' }]));
}

const play = (state: GameState, from: Square, to: Square) =>
  chessEngine.applyMove({ ...state, positionHistory: {} }, move(from, to, state.turn));

/** Kings step back and forth until the round number reaches `round`, White to move. */
function playToRound(state: GameState, round: number): GameState {
  const steps: Record<string, Square> = { a1: 'b1', b1: 'a1', h8: 'g8', g8: 'h8' };
  while (state.flags.fullMoveNumber < round || state.turn !== 'white') {
    const king = [...state.pieces.values()].find(p => p.type === 'king' && p.color === state.turn)!;
    state = play(state, king.square, steps[king.square]);
  }
  return state;
}

const pawnsOf = (state: GameState, color: 'white' | 'black') =>
  [...state.pieces.values()].filter(p => p.type === 'pawn' && p.color === color).map(p => p.square).sort();

describe('MOD-E021 Respawn', () => {
  it('gives a lost pawn back on d2 at the start of round 9, shown during round 8', () => {
    let state = withRespawn([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'd2'),
      makePiece('pawn', 'white', 'e2'),
      makePiece('king', 'black', 'h8'),
      makePiece('bishop', 'black', 'g5'),
    ]);
    // Black's bishop takes d2 (White's king steps first).
    state = play(state, 'a1', 'b1');
    state = play(state, 'g5', 'd2');
    expect(pawnsOwed(state, 'white')).toBe(1);
    expect(pawnsOwed(state, 'black')).toBe(0);
    // Take the bishop back off d2 so the square is free again.
    state = play(state, 'b1', 'c1');
    state = play(state, 'h8', 'g8');
    state = play(state, 'c1', 'd2');
    state = play(state, 'g8', 'h8');
    // The kings shuffle on.
    const steps: Record<string, Square> = { d2: 'd1', d1: 'd2', h8: 'g8', g8: 'h8' };
    while (state.flags.fullMoveNumber < RESPAWN_EVERY) {
      const king = [...state.pieces.values()].find(p => p.type === 'king' && p.color === state.turn)!;
      state = play(state, king.square, steps[king.square]);
    }
    expect(state.flags.fullMoveNumber).toBe(8);
    // The King stands on d2 and a pawn on e2, so the preview names c2.
    expect(state.pieces.get('d2')?.type).toBe('king');
    expect(getRespawnPreview(state)).toEqual(['c2']);
    while (state.flags.fullMoveNumber < RESPAWN_EVERY + 1) {
      const king = [...state.pieces.values()].find(p => p.type === 'king' && p.color === state.turn)!;
      state = play(state, king.square, steps[king.square]);
    }
    // The square in front of the King was free when shown; it is used unless now taken.
    const back = state.eventHistory.filter(e => e.modifierId === RESPAWN);
    expect(back).toHaveLength(1);
    expect(back[0].message).toMatch(/White pawn is back/);
    expect(pawnsOwed(state, 'white')).toBe(0);
    expect(pawnsOf(state, 'white')).toHaveLength(2);
    expect(getRespawnPreview(state)).toEqual([]);
  });

  it('does nothing when no pawn was lost', () => {
    let state = withRespawn([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'd2'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'black', 'e7')]);
    state = playToRound(state, RESPAWN_EVERY + 1);
    expect(state.eventHistory.some(e => e.modifierId === RESPAWN)).toBe(false);
    expect(pawnsOf(state, 'white')).toEqual(['d2']);
  });

  it('uses the next free square in the order when the first is taken', () => {
    const state = withRespawn([
      makePiece('king', 'white', 'a1'),
      makePiece('knight', 'white', 'd2'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect(respawnSquare(state, 'white')).toBe('e2');
    expect(respawnSquare(state, 'black')).toBe('d7');
  });

  it('never places a pawn that gives check, and skips that round if no square is safe', () => {
    // Black king on d3: a White pawn on c2 or e2 would check it.
    const state = withRespawn([
      makePiece('king', 'white', 'a1'),
      makePiece('knight', 'white', 'd2'),
      makePiece('king', 'black', 'd3'),
    ]);
    expect(respawnSquare(state, 'white')).toBe('f2');
    // Fill everything but c2 and e2: nothing is safe.
    const full = withRespawn([
      makePiece('king', 'white', 'a1'),
      ...(['a2', 'b2', 'd2', 'f2', 'g2', 'h2'] as Square[]).map(sq => makePiece('knight', 'white', sq)),
      makePiece('king', 'black', 'd3'),
    ]);
    expect(respawnSquare(full, 'white')).toBeNull();
  });

  it('never respawns on Lava or other tiles', () => {
    const state = withRespawn([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')]);
    state.tiles.set('d2', { square: 'd2', effects: [{ type: 'lava', turnsRemaining: 3 }] });
    state.tiles.set('e2', { square: 'e2', effects: [], isClosed: true, isVoid: true });
    expect(respawnSquare(state, 'white')).toBe('c2');
  });

  it('a returned pawn may make its two-square first move', () => {
    let state = withRespawn([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'h3'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'g8'),
    ]);
    // The rook takes h3 (kings out of the way first).
    state = play(state, 'a1', 'b1');
    state = play(state, 'g8', 'g3');
    state = play(state, 'b1', 'a1');
    state = play(state, 'g3', 'h3');
    state = play(state, 'a1', 'b1');
    // The rook leaves so nothing is in the way.
    state = play(state, 'h3', 'h4');
    const steps: Record<string, Square> = { a1: 'b1', b1: 'a1', h8: 'g8', g8: 'h8' };
    while (state.flags.fullMoveNumber < RESPAWN_EVERY + 1 || state.turn !== 'white') {
      const king = [...state.pieces.values()].find(p => p.type === 'king' && p.color === state.turn)!;
      state = play(state, king.square, steps[king.square]);
    }
    expect(state.pieces.get('d2')).toMatchObject({ type: 'pawn', color: 'white' });
    expect(chessEngine.getLegalMoves(state, 'd2')).toContain('d4');
  });

  it('gives back at most 4 pawns per side', () => {
    // Rooks keep it from being a dead draw (King against King).
    let state = withRespawn([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'a5'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'h5')]);
    // Six White pawns that were "lost": learn them, then remove them.
    const ids = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
    ids.forEach((id, i) => state.pieces.set(`${'abcdef'[i]}3` as Square, makePiece('pawn', 'white', `${'abcdef'[i]}3` as Square, id)));
    state = chessEngine.beginTurn(state);
    for (const sq of ['a3', 'b3', 'c3', 'd3', 'e3', 'f3'] as Square[]) state.pieces.delete(sq);
    expect(pawnsOwed(state, 'white')).toBe(6);
    state = playToRound(state, RESPAWN_EVERY * 6 + 1);
    expect(pawnsOf(state, 'white')).toHaveLength(RESPAWN_MAX);
    expect(pawnsOwed(state, 'white')).toBe(2);
    expect(getRespawnPreview(state)).toEqual([]);
  });

  it('counts a bribed pawn as lost (interaction: Everyone Has A Price changes sides)', () => {
    let state = withRespawn([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'c4', 'white-pawn'),
      makePiece('king', 'black', 'h8'),
    ]);
    state = chessEngine.beginTurn(state);
    // The pawn joins Black, keeping its id.
    state.pieces.set('c4', { ...state.pieces.get('c4')!, color: 'black' });
    expect(pawnsOwed(state, 'white')).toBe(1);
    expect(pawnsOwed(state, 'black')).toBe(0);
  });

  it('a promoted pawn is not lost while it is on the board', () => {
    let state = withRespawn([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'b7'),
      makePiece('king', 'black', 'h8'),
    ]);
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('b7', 'b8', 'white', { promotion: 'queen' }));
    expect(state.pieces.get('b8')?.type).toBe('queen');
    expect(pawnsOwed(state, 'white')).toBe(0);
  });

  it('cannot be in a match with Death And Taxes, whoever drafts it', () => {
    const ids = implemented();
    const mine = getValidOptions([MODIFIER_IDS.deathAndTaxes], [], ids).map(c => c.id);
    expect(mine).not.toContain(RESPAWN);
    const theirs = getValidOptions([], [MODIFIER_IDS.deathAndTaxes], ids).map(c => c.id);
    expect(theirs).not.toContain(RESPAWN);
    expect(pickBlocker(card(RESPAWN), [], [MODIFIER_IDS.deathAndTaxes], ids)).toBe('Does not work with Death And Taxes, already in this match.');
  });

  it('is not offered in Ranked or in 2v1, but is in casual online rooms', () => {
    const ids = implemented();
    expect(getValidOptions([], [], ids, { online: true }).map(c => c.id)).toContain(RESPAWN);
    expect(getValidOptions([], [], ids, { online: true, ranked: true }).map(c => c.id)).not.toContain(RESPAWN);
    expect(pickBlocker(card(RESPAWN), [], [], ids, 'Your opponent', { ranked: true })).toBe('Not in Ranked yet.');
    expect(getValidOptions([], [], ids, { twoVsOneSeat: 'A' }).map(c => c.id)).not.toContain(RESPAWN);

    const ranked = createOnlineDraft({ ranked: true });
    expect(draftPick(ranked, 'white', RESPAWN)).toEqual({ ok: false, error: 'Not in Ranked yet.' });
    expect(draftPick(createOnlineDraft(), 'white', RESPAWN).ok).toBe(true);
  });
});

describe('MOD-E021 Respawn timing and checks', () => {
  it('brings back one pawn even if the turn start runs twice', () => {
    let state = withRespawn([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'a5'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'h5')]);
    state.pieces.set('c3', makePiece('pawn', 'white', 'c3', 'lost1'));
    state.pieces.set('d3', makePiece('pawn', 'white', 'd3', 'lost2'));
    state = chessEngine.beginTurn(state);
    state.pieces.delete('c3');
    state.pieces.delete('d3');
    state = playToRound(state, RESPAWN_EVERY + 1);
    state = chessEngine.beginTurn(state);
    expect(pawnsOf(state, 'white')).toEqual(['d2']);
    expect(state.eventHistory.filter(e => e.modifierId === RESPAWN)).toHaveLength(1);
  });

  it('never places a Black pawn where it checks White, who moves next', () => {
    // White king on d6: a Black pawn on c7 or e7 would check it; d7 is taken.
    const state = withRespawn([makePiece('king', 'white', 'd6'), makePiece('knight', 'black', 'd7'), makePiece('king', 'black', 'h8')]);
    expect(respawnSquare(state, 'black')).toBe('f7');
  });
});

describe('MOD-E021 Respawn preview online', () => {
  it('keeps the preview the server worked out, and only sends squares the viewer can see', async () => {
    const { redactForViewer } = await import('../net/redact');
    let state = withRespawn([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'a5'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'black', 'd7', 'bp')]);
    state = chessEngine.beginTurn(state);
    state.pieces.delete('d7');
    state = playToRound(state, RESPAWN_EVERY);
    expect(getRespawnPreview(state)).toEqual(['d7']);
    const view = redactForViewer(state, 'white');
    expect(getRespawnPreview(view)).toEqual(['d7']);
    // The ledger itself stays on the server.
    expect(JSON.stringify(view.modifierState[RESPAWN])).not.toContain('seen');
  });
});
