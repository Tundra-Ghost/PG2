import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { listBotMoves } from '../engine/bot';
import type { Color, GameState, Piece, Square } from '../engine/types';
import './index';
import { getShooBlocker } from '../engine/gameLoop';
import { MODIFIER_IDS } from './ids';
import { isAtLunch, isLunchMove } from './definitions/lunch-break';
import { getBindingMoveRules } from './move-rules';
import { latestRulesVersion } from '../engine/rulesVersions';
import { makeEmptyState, makePiece, move, recordVector, type VectorAction } from './testHelpers';

const LUNCH = MODIFIER_IDS.lunchBreak;

/** White to play its `n`th move. */
function onMove(pieces: Piece[], n: number, extra: Array<{ id: string; sourceColor: Color }> = [], rules?: Record<string, number>): GameState {
  const state = chessEngine.activateDraftModifiers(
    makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), ...pieces]),
    [{ id: LUNCH, sourceColor: 'white' }, ...extra],
  );
  state.turnNumber = 2 * n - 1;
  if (rules) state.rules = rules;
  return state;
}

/** Old games (replays, saves, Story proofs) keep rules version 1, where the Queen went to lunch too. */
const V1 = { [MODIFIER_IDS.lunchBreak]: 1 };

const HEAVY = [makePiece('rook', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('knight', 'white', 'b1')];

describe('MOD-B016 Lunch Break', () => {
  it('on your 11th, 21st, ... move, rooks cannot move; the Queen keeps working (version 2)', () => {
    expect(latestRulesVersion(LUNCH)).toBe(2);
    for (const n of [11, 21, 31]) {
      const state = onMove(HEAVY, n);
      expect(isLunchMove(state, 'white')).toBe(true);
      const rook = chessEngine.validateMove(state, move('a1', 'a5', 'white'));
      expect(rook.valid).toBe(false);
      expect(rook.reason).toBe('Lunch Break: your rooks are at lunch. They cannot move this move.');
      expect(chessEngine.validateMove(state, move('d1', 'd5', 'white')).valid).toBe(true);
      expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(true);
    }
    for (const n of [1, 10, 12, 20]) {
      const state = onMove(HEAVY, n);
      expect(isLunchMove(state, 'white')).toBe(false);
      expect(chessEngine.validateMove(state, move('a1', 'a5', 'white')).valid).toBe(true);
    }
  });

  it('version 1 (old games): the Queen went to lunch too', () => {
    const state = onMove(HEAVY, 11, [], V1);
    expect(chessEngine.validateMove(state, move('a1', 'a5', 'white')).valid).toBe(false);
    const queen = chessEngine.validateMove(state, move('d1', 'd5', 'white'));
    expect(queen.valid).toBe(false);
    expect(queen.reason).toBe('Lunch Break: your rooks and Queen are at lunch. They cannot move this move.');
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(true);
    const sign = chessEngine.beginTurn(onMove(HEAVY, 10, [], V1)).eventHistory.filter(e => e.modifierId === LUNCH);
    expect(sign[0].message).toMatch(/rooks and Queen cannot move/);
    expect([...(sign[0].squares ?? [])].sort()).toEqual(['a1', 'd1']);
  });

  it('the sign goes up at the start of your 10th move, once, and marks only the rooks', () => {
    let state = chessEngine.beginTurn(onMove(HEAVY, 10));
    const signs = state.eventHistory.filter(e => e.modifierId === LUNCH);
    expect(signs).toHaveLength(1);
    expect(signs[0].message).toBe("Lunch next move: White's rooks cannot move, use abilities or castle on White's next move. Cancelled in check or if nothing else can move.");
    expect(signs[0].squares).toEqual(['a1']);
    state = chessEngine.beginTurn(state);
    expect(state.eventHistory.filter(e => e.modifierId === LUNCH)).toHaveLength(1);
  });

  it('counts through a real game: lunch lands on the 11th move', () => {
    let state = chessEngine.beginTurn(
      chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [{ id: LUNCH, sourceColor: 'white' }]),
    );
    const start = state;
    const actions: VectorAction[] = [];
    const files = ['a', 'b', 'c', 'd', 'h'] as const;
    for (const f of files) {
      for (const [w, b] of [[3, 6], [4, 5]] as const) {
        const pair = [move(`${f}${w - 1}` as Square, `${f}${w}` as Square, 'white'), move(`${f}${b + 1}` as Square, `${f}${b}` as Square, 'black')];
        for (const m of pair) {
          state = chessEngine.applyMove(state, m);
          actions.push({ type: 'move', move: m });
        }
      }
    }
    // The Godot port replays this game and checks the lunch sign lands on the same ply.
    recordVector('lunch-break-real-game', start, actions);
    expect(state.status).toBe('active');
    expect(isLunchMove(state, 'white')).toBe(true);
    expect(chessEngine.validateMove(state, move('a1', 'a3', 'white')).valid).toBe(false);
  });

  it('the feed says so again on the lunch move', () => {
    const state = chessEngine.beginTurn(onMove(HEAVY, 11));
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toBe("White's rooks are at lunch this move.");
  });

  it('no sign when only a Queen is left to lunch (version 2)', () => {
    const state = chessEngine.beginTurn(onMove([makePiece('queen', 'white', 'd1'), makePiece('knight', 'white', 'b1')], 10));
    expect(state.eventHistory.filter(e => e.modifierId === LUNCH)).toHaveLength(0);
  });

  it('Equivalent Exchange: the Chancellor replaced a rook, so it goes to lunch', () => {
    const state = onMove([makePiece('chancellor', 'white', 'a1'), makePiece('knight', 'white', 'b1')], 11);
    expect(chessEngine.validateMove(state, move('a1', 'a5', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(true);
  });

  it('Overseas Hire: the Cannon replaced a rook, so it goes to lunch', () => {
    const state = onMove([makePiece('cannon', 'white', 'a1'), makePiece('knight', 'white', 'b1')], 11);
    expect(chessEngine.validateMove(state, move('a1', 'a5', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(true);
  });

  it('castling is not allowed at lunch: the rook would move', () => {
    const state = onMove([makePiece('rook', 'white', 'h1'), makePiece('knight', 'white', 'b1')], 11);
    state.flags.castlingRights.white = { kingSide: true, queenSide: false };
    expect(chessEngine.validateMove(state, move('e1', 'g1', 'white', { isCastle: 'kingside' })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('e1', 'f1', 'white')).valid).toBe(true);
  });

  it('in check, lunch is cancelled', () => {
    const state = onMove([makePiece('rook', 'white', 'a5'), makePiece('rook', 'black', 'e5'), makePiece('knight', 'white', 'b1')], 11);
    expect(chessEngine.isInCheck(state, 'white')).toBe(true);
    expect(isAtLunch(state, 'white')).toBe(false);
    expect(chessEngine.validateMove(state, move('a5', 'e5', 'white')).valid).toBe(true);
  });

  it('never softlocks: if only the rooks can move, lunch is waived', () => {
    const state = onMove([makePiece('rook', 'white', 'h1')], 11);
    // The King's squares are all covered.
    state.pieces.set('d3', makePiece('rook', 'black', 'd3'));
    state.pieces.set('f3', makePiece('rook', 'black', 'f3'));
    state.pieces.set('a2', makePiece('rook', 'black', 'a2'));
    expect(chessEngine.isInCheck(state, 'white')).toBe(false);
    expect(isLunchMove(state, 'white')).toBe(true);
    expect(isAtLunch(state, 'white')).toBe(false);
    expect(chessEngine.validateMove(state, move('h1', 'h5', 'white')).valid).toBe(true);
  });

  it('shooing Gerald is still allowed at lunch', () => {
    const state = onMove([...HEAVY.slice(1), { ...makePiece('rook', 'white', 'a1'), cooldowns: { [MODIFIER_IDS.gerald]: 2 } }], 11);
    expect(getShooBlocker(state)).toBeNull();
  });

  it('only binds the owner', () => {
    const state = onMove([makePiece('rook', 'black', 'a8')], 11);
    state.turn = 'black';
    expect(chessEngine.validateMove(state, move('a8', 'a2', 'black')).valid).toBe(true);
  });

  it('bots leave the rooks alone at lunch but may move the Queen', () => {
    const moves = listBotMoves(onMove(HEAVY, 11), 'white');
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every(m => m.from !== 'a1')).toBe(true);
    expect(moves.some(m => m.from === 'd1')).toBe(true);
    const old = listBotMoves(onMove(HEAVY, 11, [], V1), 'white');
    expect(old.every(m => m.from !== 'a1' && m.from !== 'd1')).toBe(true);
  });

  it('Main Character Syndrome (version 2): the Queen works through lunch, so her demand binds too', () => {
    const state = onMove(HEAVY, 11, [{ id: MODIFIER_IDS.mainCharacterSyndrome, sourceColor: 'white' }]);
    expect(getBindingMoveRules(state, 'white').map(b => b.id)).toEqual([LUNCH, MODIFIER_IDS.mainCharacterSyndrome]);
    expect(chessEngine.validateMove(state, move('d1', 'd5', 'white')).valid).toBe(true);
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('a1', 'a5', 'white')).valid).toBe(false);
  });

  it('Main Character Syndrome (version 1): lunch wins, the Queen demand waits', () => {
    const state = onMove(HEAVY, 11, [{ id: MODIFIER_IDS.mainCharacterSyndrome, sourceColor: 'white' }], V1);
    expect(getBindingMoveRules(state, 'white').map(b => b.id)).toEqual([LUNCH]);
    expect(chessEngine.validateMove(state, move('d1', 'd5', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(true);
  });

  it('Roll For Initiative: a rook roll at lunch leaves you free', () => {
    const state = onMove(HEAVY, 11, [{ id: MODIFIER_IDS.rollForInitiative, sourceColor: 'white' }]);
    state.modifierState = { ...state.modifierState, [MODIFIER_IDS.rollForInitiative]: { roll: { color: 'white', turnNumber: state.turnNumber, type: 'rook' } } };
    expect(getBindingMoveRules(state, 'white').map(b => b.id)).toEqual([LUNCH]);
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(true);
  });
});
