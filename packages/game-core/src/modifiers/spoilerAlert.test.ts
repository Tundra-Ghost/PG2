import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState, Piece } from '../engine/types';
import { redactForViewer } from '../net/redact';
import { getChickBotMove, listBotMoves } from '../engine/bot';
import './index';
import { MODIFIER_IDS } from './ids';
import { SPOILER_CHANCE_STEP, SPOILER_START_CHANCE, getSpoilerBinding, getSpoilerChances, getSpoilerMarks, needsSpoilerMark, withBotSpoiler } from './definitions/spoiler-alert';
import { makeEmptyState, makePiece, move } from './testHelpers';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const ID = MODIFIER_IDS.spoilerAlert;

/** These tests check the mark itself, which every move made on rules version 1; version 2 tests pass their own rules. */
function start(pieces: Piece[], extra: { id: string; sourceColor: 'white' | 'black' | null }[] = [], rules: Record<string, number> | undefined = { [ID]: 1 }): GameState {
  const base = makeEmptyState(pieces);
  if (rules) base.rules = rules;
  return chessEngine.beginTurn(chessEngine.activateDraftModifiers(base, [{ id: ID, sourceColor: null }, ...extra]));
}

const army = () => [makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('knight', 'white', 'b1'),
  makePiece('rook', 'white', 'h1'), makePiece('knight', 'black', 'g8'), makePiece('pawn', 'black', 'a7')];

describe('MOD-D019 Spoiler Alert', () => {
  it('the mark binds the next move, and both players see it', () => {
    let state = start(army());
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'h1' }));
    expect(getSpoilerMarks(state, 'black')).toEqual([{ square: 'h1', color: 'white' }]);
    expect(getSpoilerMarks(state, 'white')).toEqual([{ square: 'h1', color: 'white' }]);
    state = chessEngine.applyMove(state, move('g8', 'f6', 'black', { spoiler: 'a7' }));
    expect(getSpoilerBinding(state, 'white')?.square).toBe('h1');
    const wrong = chessEngine.validateMove(state, move('c3', 'd5', 'white'));
    expect(wrong.valid).toBe(false);
    expect(wrong.reason).toMatch(/rook on h1/);
    expect(chessEngine.validateMove(state, move('h1', 'h4', 'white')).valid).toBe(true);
  });

  it('a mark must be one of your own pieces', () => {
    const state = start(army());
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white', { spoiler: 'g8' })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white', { spoiler: 'h8' })).valid).toBe(false);
  });

  it('a move with no mark marks the piece that moved', () => {
    let state = start(army());
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(getSpoilerMarks(state, 'white')).toEqual([{ square: 'c3', color: 'white' }]);
  });

  it('in check, the mark is cancelled', () => {
    const state = start([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('knight', 'white', 'b1'), makePiece('rook', 'black', 'e5')]);
    state.modifierState = { ...state.modifierState, [ID]: { white: 'white-knight-b1' } };
    expect(chessEngine.isInCheck(state, 'white')).toBe(true);
    expect(getSpoilerBinding(state, 'white')).toBeNull();
    expect(chessEngine.validateMove(state, move('e1', 'd1', 'white')).valid).toBe(true);
  });

  it('if the marked piece has no legal move, any move is allowed', () => {
    let state = start([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('pawn', 'white', 'a2'),
      makePiece('pawn', 'black', 'a3'), makePiece('knight', 'white', 'g1')]);
    // The a2 pawn is blocked by a3.
    state = chessEngine.applyMove(state, move('g1', 'f3', 'white', { spoiler: 'a2' }));
    state = chessEngine.applyMove(state, move('e8', 'd8', 'black'));
    expect(getSpoilerBinding(state, 'white')).toBeNull();
    expect(chessEngine.validateMove(state, move('f3', 'g5', 'white')).valid).toBe(true);
  });

  it('bots obey the mark', () => {
    let state = start(army());
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'b1' }));
    state = chessEngine.applyMove(state, move('g8', 'f6', 'black', { spoiler: 'a7' }));
    state = chessEngine.applyMove(state, move('c3', 'd5', 'white'));
    const moves = listBotMoves(state, 'black');
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every(m => m.from === 'a7')).toBe(true);
  });

  it('online, an enemy mark on a piece out of sight is not sent', () => {
    let state = start(army(), [{ id: MODIFIER_IDS.darkAndScared, sourceColor: null }]);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'h1' }));
    const seen = redactForViewer(state, 'black');
    expect(getSpoilerMarks(state, 'black')).toEqual([]);
    expect((seen.modifierState[ID] as Record<string, string>).white).toBeUndefined();
    expect((redactForViewer(state, 'white').modifierState[ID] as Record<string, string>).white).toBe('white-rook-h1');
  });

  it('Peer Pressure is judged first: a mark it would block gives way', () => {
    const state = start([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('pawn', 'white', 'd4'),
      makePiece('knight', 'black', 'e5'), makePiece('rook', 'white', 'a1')], [{ id: MODIFIER_IDS.peerPressure, sourceColor: 'white' }]);
    state.modifierState = { ...state.modifierState, [ID]: { white: 'white-rook-a1' } };
    expect(getSpoilerBinding(state, 'white')).toBeNull();
    expect(chessEngine.validateMove(state, move('d4', 'e5', 'white')).valid).toBe(true);
  });

  it('online, an enemy move is sent without its mark', () => {
    let state = start(army());
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'h1' }));
    expect(redactForViewer(state, 'black').moveHistory[0].move.spoiler).toBeUndefined();
    expect(redactForViewer(state, 'white').moveHistory[0].move.spoiler).toBe('h1');
  });

  it('bot moves carry a mark of a piece already on the board', () => {
    const state = start(army());
    const botMove = getChickBotMove(state, 'white', undefined, BEST);
    expect(botMove?.spoiler).toBeDefined();
    expect([...state.pieces.values()].some(p => p.square === botMove!.spoiler && p.color === 'white')).toBe(true);
    expect(chessEngine.validateMove(state, botMove!).valid).toBe(true);
  });

  it('castling counts as a King move', () => {
    const state = start([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'h1'), makePiece('king', 'black', 'e8'), makePiece('pawn', 'white', 'a2')]);
    state.flags.castlingRights.white.kingSide = true;
    state.modifierState = { ...state.modifierState, [ID]: { white: 'white-rook-h1' } };
    expect(chessEngine.validateMove(state, move('e1', 'g1', 'white', { isCastle: 'kingside' })).valid).toBe(false);
    state.modifierState = { ...state.modifierState, [ID]: { white: 'white-king-e1' } };
    expect(chessEngine.validateMove(state, move('e1', 'g1', 'white', { isCastle: 'kingside' })).valid).toBe(true);
  });

  // #238: a non-free ability is a move, so the mark sent with it is stored.
  it('stores the mark sent with an ability move', () => {
    let state = start([makePiece('king', 'white', 'd4'), makePiece('king', 'black', 'h8'), makePiece('knight', 'white', 'b1'),
      makePiece('pawn', 'black', 'a7')], [{ id: MODIFIER_IDS.runForrestRun, sourceColor: 'white' }]);
    state = chessEngine.applyMove(state, move('d4', 'd6', 'white', { ability: MODIFIER_IDS.runForrestRun, spoiler: 'b1' }));
    expect(state.pieces.get('d6')?.type).toBe('king');
    expect(getSpoilerMarks(state, 'white')).toEqual([{ square: 'b1', color: 'white' }]);
  });

  // #238: Forgive Me turns a confessing piece's move into a declaration; the mark must survive.
  it('keeps the mark when Forgive Me turns the move into a declaration', () => {
    // Forgive Me first in draft order, so it rewrites the move before Spoiler Alert stores the mark.
    const base = makeEmptyState([makePiece('king', 'white', 'a1'),
      makePiece('bishop', 'white', 'c1'), makePiece('rook', 'white', 'b2'), makePiece('king', 'black', 'h8'),
      makePiece('knight', 'black', 'f4'), makePiece('pawn', 'black', 'a7')]);
    base.rules = { [ID]: 1 };
    let state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(base,
      [{ id: MODIFIER_IDS.forgiveMe, sourceColor: 'white' }, { id: ID, sourceColor: null }]));
    state = chessEngine.applyMove(state, move('c1', 'f4', 'white', { ability: MODIFIER_IDS.forgiveMe, spoiler: 'b2' }));
    expect(getSpoilerMarks(state, 'white').filter(mark => mark.color === 'white')).toEqual([{ square: 'b2', color: 'white' }]);
    state = chessEngine.applyMove(state, move('f4', 'e6', 'black', { spoiler: 'a7' }));
    expect(state.pieces.get('f4')?.type).toBe('knight');
    expect(getSpoilerMarks(state, 'black').filter(mark => mark.color === 'black')).toEqual([{ square: 'a7', color: 'black' }]);
  });
});

describe('MOD-D019 Spoiler Alert, rules version 2: a mark only when your Spoiler fires', () => {
  /** A v2 game; `chance` presets each side's Spoiler chance (100 always fires, 0 never). */
  function v2(chance?: { white?: number; black?: number }, pieces = army()): GameState {
    const base = makeEmptyState(pieces);
    base.rules = { [ID]: 2 };
    const state = chessEngine.activateDraftModifiers(base, [{ id: ID, sourceColor: null }]);
    if (chance) state.modifierState[ID] = { roll: { chance } };
    return chessEngine.beginTurn(state);
  }
  const fires = (state: GameState) => state.eventHistory.filter(e => e.modifierId === ID).length;

  it('shows both chances on the status line, starting at 10% each', () => {
    const state = v2({ white: 0, black: 0 });
    expect(getSpoilerChances(state)).toEqual({ white: { chance: 5, due: false }, black: { chance: 0, due: false } });
    expect(getSpoilerChances(start(army()))).toBeNull();
    const fresh = chessEngine.activateDraftModifiers(Object.assign(makeEmptyState(army()), { rules: { [ID]: 2 } }), [{ id: ID, sourceColor: null }]);
    expect(getSpoilerChances(fresh)).toEqual({ white: { chance: SPOILER_START_CHANCE, due: false }, black: { chance: SPOILER_START_CHANCE, due: false } });
  });

  it('with no Spoiler, any piece moves, nothing is marked, and the chance grows by 5', () => {
    let state = v2({ white: 0, black: 0 });
    expect(needsSpoilerMark(state, move('b1', 'c3', 'white'))).toBe(false);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(getSpoilerMarks(state, 'white')).toEqual([]);
    state = chessEngine.applyMove(state, move('g8', 'f6', 'black'));
    // White moved once with no Spoiler (0 → 5), and has now rolled again (5 → 10).
    expect(getSpoilerChances(state)?.white.chance).toBe(2 * SPOILER_CHANCE_STEP);
    expect(chessEngine.validateMove(state, move('h1', 'h2', 'white')).valid).toBe(true);
    expect(fires(state)).toBe(0);
  });

  it('when it fires: it is announced, the move must mark, the mark binds one move, and the chance resets', () => {
    let state = v2({ white: 100, black: 0 });
    expect(fires(state)).toBe(1);
    const fired = state.eventHistory[state.eventHistory.length - 1]!;
    expect(fired.message).toBe('White marks a piece.');
    // #1201: one whole line under the board at 360, even with a long player name in place of the side.
    expect(`${fired.title}: ${fired.message.replace('White', 'x'.repeat(20))}`.length).toBeLessThanOrEqual(50);
    expect(getSpoilerChances(state)?.white).toEqual({ chance: SPOILER_START_CHANCE, due: true });
    expect(needsSpoilerMark(state, move('b1', 'c3', 'white'))).toBe(true);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'h1' }));
    expect(getSpoilerMarks(state, 'black')).toEqual([{ square: 'h1', color: 'white' }]);
    expect(getSpoilerChances(state)?.white.due).toBe(false);
    state = chessEngine.applyMove(state, move('g8', 'f6', 'black'));
    // White's turn: the mark binds, whatever this turn's roll did.
    expect(getSpoilerBinding(state, 'white')?.square).toBe('h1');
    expect(chessEngine.validateMove(state, move('c3', 'd5', 'white')).valid).toBe(false);
  });

  it('a bound move with no new Spoiler uses the mark up', () => {
    let state = v2({ white: 100, black: 0 });
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'h1' }));
    // From now on White never fires.
    (state.modifierState[ID] as { roll: { chance: Record<string, number> } }).roll.chance.white = -100;
    state = chessEngine.applyMove(state, move('g8', 'f6', 'black'));
    expect(getSpoilerChances(state)?.white.due).toBe(false);
    state = chessEngine.applyMove(state, move('h1', 'h2', 'white'));
    expect(getSpoilerMarks(state, 'white')).toEqual([]);
    state = chessEngine.applyMove(state, move('f6', 'g8', 'black'));
    expect(getSpoilerBinding(state, 'white')).toBeNull();
    expect(chessEngine.validateMove(state, move('c3', 'd5', 'white')).valid).toBe(true);
  });

  it('a turn rolls once, even if it starts twice (a reload)', () => {
    const state = v2({ white: 50, black: 0 });
    const again = chessEngine.beginTurn(state);
    expect(again.prngState).toBe(state.prngState);
    expect(getSpoilerChances(again)).toEqual(getSpoilerChances(state));
  });

  it('the rolls are seeded: the same seed gives the same Spoilers', () => {
    const play = () => {
      let state = v2();
      for (let i = 0; i < 12 && state.status === 'active'; i++) {
        const color = state.turn;
        const [from, to] = color === 'white' ? (i % 4 === 0 ? ['h1', 'h2'] : ['h2', 'h1']) : (i % 4 === 1 ? ['g8', 'f6'] : ['f6', 'g8']);
        const bound = getSpoilerBinding(state, color);
        const m = bound ? move(bound.square, chessEngine.getLegalMoves(state, bound.square)[0], color) : move(from as never, to as never, color);
        state = chessEngine.applyMove({ ...state, positionHistory: {} }, m);
      }
      return state.eventHistory.filter(e => e.modifierId === ID).map(e => e.ply);
    };
    expect(play()).toEqual(play());
  });

  it('online, both sides see both chances and who owes a mark', () => {
    const state = v2({ white: 100, black: 0 });
    const view = redactForViewer(state, 'black');
    expect(getSpoilerChances(view)).toEqual(getSpoilerChances(state));
  });

  it('a side that owes a mark keeps owing it after a pass, and does not roll again', () => {
    let state = v2({ white: 100, black: 0 });
    const before = state.prngState;
    state = chessEngine.passTurn(state);
    // Black's turn, then back to White: White still owes the mark and did not re-roll.
    state = chessEngine.applyMove(state, move('g8', 'f6', 'black'));
    expect(getSpoilerChances(state)?.white).toEqual({ chance: SPOILER_START_CHANCE, due: true });
    expect(state.eventHistory.filter(e => e.modifierId === ID && e.color === 'white')).toHaveLength(1);
    expect(before).not.toBe(0);
  });

  it('bots add no mark when nothing is owed', () => {
    const state = v2({ white: 0, black: 0 });
    expect(withBotSpoiler(state, move('b1', 'c3', 'white'))?.spoiler).toBeUndefined();
    const due = v2({ white: 100, black: 0 });
    expect(withBotSpoiler(due, move('b1', 'c3', 'white'))?.spoiler).toBeDefined();
  });

  it('a client or reconnecting view never rolls again: its beginTurn keeps the server\'s rolls', () => {
    let state = v2();
    for (let i = 0; i < 30 && state.status === 'active'; i++) {
      for (const side of ['white', 'black'] as const) {
        const view = chessEngine.beginTurn(redactForViewer(state, side));
        expect(getSpoilerChances(view), `ply ${i}, ${side}`).toEqual(getSpoilerChances(state));
      }
      const color = state.turn;
      const bound = getSpoilerBinding(state, color);
      const pieces = [...state.pieces.values()].filter(p => p.color === color && (!bound || p.id === bound.id));
      const from = pieces.find(p => chessEngine.getLegalMoves(state, p.square).length > 0);
      if (!from) break;
      const m = withBotSpoiler(state, move(from.square, chessEngine.getLegalMoves(state, from.square)[0], color))!;
      state = chessEngine.applyMove({ ...state, positionHistory: {} }, m);
    }
  });
});
