import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getChickBotMove, getPigeonBotMove } from '../engine/bot';
import { isInCheck } from '../engine/moveGenerator';
import { getValidOptions, pickBlocker } from '../draft/rules';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';
import './index';
import { MODIFIER_IDS } from './ids';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { statuePushTarget } from '../engine/statue';
import { botPieceValue, pieceValue } from '../engine/pieceValue';
import { cordycepticSpreadDef, getInfectedReach } from './definitions/cordyceptic-spread';
import { thisIsMySwampDef } from './definitions/this-is-my-swamp';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const HOP = MODIFIER_IDS.hopscotch;
/** Games played before the change: the Grasshopper only hops. */
const V1 = { [MODIFIER_IDS.hopscotch]: 1 };

describe('MOD-E012 Hopscotch (The Grasshopper)', () => {
  it('turns one seeded rook into a Grasshopper and drops castling on that side', () => {
    const pick = (seed: number) => {
      const start = chessEngine.getInitialState();
      start.prngSeed = seed;
      start.prngState = seed;
      return chessEngine.activateDraftModifiers(start, [{ id: HOP, sourceColor: 'white' }]);
    };
    const state = pick(5);
    const hoppers = Array.from(state.pieces.values()).filter(p => p.type === 'grasshopper');
    expect(hoppers).toHaveLength(1);
    expect(hoppers[0].color).toBe('white');
    const rights = state.flags.castlingRights.white;
    expect(hoppers[0].square === 'h1' ? rights.kingSide : rights.queenSide).toBe(false);
    const square = (seed: number) => Array.from(pick(seed).pieces.values()).find(p => p.type === 'grasshopper')!.square;
    expect(new Set(Array.from({ length: 20 }, (_, i) => square(i + 1)))).toEqual(new Set(['a1', 'h1']));
  });

  it('keeps its rook moves and adds the hops (rules v2)', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('grasshopper', 'white', 'd4'),
      makePiece('pawn', 'white', 'd6'), // slide d5, hop to d7
      makePiece('pawn', 'black', 'f6'), // hop to g7 (diagonal: no slide)
      makePiece('knight', 'black', 'b4'), // slide c4, capture b4, hop to a4
      makePiece('rook', 'black', 'a4'),
      makePiece('pawn', 'white', 'd2'), // slide d3, hop to d1
      makePiece('bishop', 'white', 'g4'), // slide e4 f4; h4 is its own pawn
      makePiece('pawn', 'white', 'h4'),
      makePiece('king', 'black', 'a8'),
    ]);
    expect([...chessEngine.getLegalMoves(state, 'd4')].sort()).toEqual(['a4', 'b4', 'c4', 'd1', 'd3', 'd5', 'd7', 'e4', 'f4', 'g7']);
    const slid = chessEngine.applyMove(state, move('d4', 'b4', 'white'));
    expect(slid.pieces.get('b4')?.type).toBe('grasshopper');
    expect(slid.moveHistory[0].notation).toBe('Ghxb4');
  });

  it('moves like a rook with nothing to hop, and gives check down a rook line (rules v2)', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('grasshopper', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect([...chessEngine.getLegalMoves(state, 'a1')].sort()).toEqual(['a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1']);
    const check = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('grasshopper', 'white', 'e2'),
      makePiece('king', 'black', 'e8'),
    ]);
    expect(isInCheck(check, 'black')).toBe(true); // open file
    check.pieces.set('e6', makePiece('pawn', 'black', 'e6'));
    expect(isInCheck(check, 'black')).toBe(false); // blocked, and the hop lands on e7
  });

  it('rules v1: hops the first piece on each queen line and lands right behind it', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('grasshopper', 'white', 'd4'),
      makePiece('pawn', 'white', 'd6'), // land d7
      makePiece('pawn', 'black', 'f6'), // land g7
      makePiece('knight', 'black', 'b4'), // land a4
      makePiece('rook', 'black', 'a4'), // ... which holds an enemy: capture
      makePiece('pawn', 'white', 'd2'), // land d1
      makePiece('bishop', 'white', 'g4'), // land h4
      makePiece('pawn', 'white', 'h4'), // own piece there: no move
      makePiece('king', 'black', 'a8'),
    ]);
    state.rules = V1;
    const moves = [...chessEngine.getLegalMoves(state, 'd4')].sort();
    expect(moves).toEqual(['a4', 'd1', 'd7', 'g7']);
    const next = chessEngine.applyMove(state, move('d4', 'a4', 'white'));
    expect(next.pieces.get('a4')?.type).toBe('grasshopper');
    expect(next.pieces.get('b4')?.type).toBe('knight');
    expect(next.moveHistory[0].notation).toBe('Ghxa4');
  });

  it('rules v1: cannot move with nothing to hop, and never hops over a void square', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('grasshopper', 'white', 'a1'),
      makePiece('pawn', 'black', 'a5'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.rules = V1;
    expect(chessEngine.getLegalMoves(state, 'a1')).toEqual(['a6']);
    state.tiles.set('a3', { square: 'a3', effects: [], statue: true, isVoid: true });
    expect(chessEngine.getLegalMoves(state, 'a1')).toEqual([]);
  });

  it('rules v1: gives check by hopping, and only then', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('grasshopper', 'white', 'e2'),
      makePiece('king', 'black', 'e8'),
    ]);
    state.rules = V1;
    expect(isInCheck(state, 'black')).toBe(false); // nothing to hop
    state.pieces.set('e6', makePiece('pawn', 'black', 'e6'));
    expect(isInCheck(state, 'black')).toBe(false); // lands on e7, not e8
    state.pieces.delete('e6');
    state.pieces.set('e7', makePiece('pawn', 'black', 'e7'));
    expect(isInCheck(state, 'black')).toBe(true); // hops e7 onto the King
  });

  it('a hop may not leave its own King in check', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a4'),
      makePiece('grasshopper', 'white', 'd4'),
      makePiece('rook', 'black', 'h4'),
      makePiece('pawn', 'black', 'd5'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect(chessEngine.validateMove(state, move('d4', 'd6', 'white')).valid).toBe(false);
  });

  it('goes to lunch with Lunch Break, like the rook it replaced', () => {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'e1'),
        makePiece('grasshopper', 'white', 'a1'),
        makePiece('pawn', 'white', 'a2'),
        makePiece('knight', 'white', 'b1'),
        makePiece('king', 'black', 'e8'),
      ]),
      [{ id: MODIFIER_IDS.lunchBreak, sourceColor: 'white' }],
    );
    state.turnNumber = 2 * 11 - 1;
    expect(chessEngine.validateMove(state, move('a1', 'a3', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('b1', 'c3', 'white')).valid).toBe(true);
    state.turnNumber = 2 * 10 - 1;
    expect(chessEngine.validateMove(state, move('a1', 'a3', 'white')).valid).toBe(true);
  });

  it('This Is My Swamp: stuck for 2 moves like a leaper, then hops out', () => {
    let state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'h1'),
        makePiece('grasshopper', 'white', 'd1'),
        makePiece('pawn', 'white', 'd3'),
        makePiece('pawn', 'white', 'd5'),
        makePiece('knight', 'white', 'b1'),
        makePiece('king', 'black', 'a8'),
      ]),
      [{ id: MODIFIER_IDS.thisIsMySwamp, sourceColor: 'white' }],
    );
    state = chessEngine.applyMove(state, move('d1', 'd4', 'white'));
    for (let i = 0; i < 2; i++) {
      state = chessEngine.applyMove(state, move(i === 0 ? 'a8' : 'b8', i === 0 ? 'b8' : 'a8', 'black'));
      expect(chessEngine.validateMove(state, move('d4', 'd6', 'white')).valid).toBe(false);
      state = chessEngine.applyMove(state, move(i === 0 ? 'b1' : 'c3', i === 0 ? 'c3' : 'b1', 'white'));
    }
    state = chessEngine.applyMove(state, move('a8', 'b8', 'black'));
    expect(chessEngine.validateMove(state, move('d4', 'd6', 'white')).valid).toBe(true);
  });

  it('castling: refused through a square it hops onto, and when the castled King would be hopped', () => {
    const guarded = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('grasshopper', 'black', 'f3'),
      makePiece('pawn', 'black', 'f2'),
      makePiece('king', 'black', 'a8'),
    ]);
    guarded.flags.castlingRights.white = { kingSide: true, queenSide: false };
    expect(chessEngine.validateMove(guarded, move('e1', 'g1', 'white', { isCastle: 'kingside' })).valid).toBe(false);
    // On the back rank, after O-O the rook on f1 is a hurdle onto the King on g1.
    const rank = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('grasshopper', 'black', 'c1'),
      makePiece('king', 'black', 'a8'),
    ]);
    rank.flags.castlingRights.white = { kingSide: true, queenSide: false };
    expect(chessEngine.getLegalMoves(rank, 'e1')).not.toContain('g1');
    // With the Grasshopper off the back rank, castling is fine.
    rank.pieces.delete('c1');
    rank.pieces.set('c3', makePiece('grasshopper', 'black', 'c3'));
    expect(chessEngine.getLegalMoves(rank, 'e1')).toContain('g1');
  });

  it('bots play legal Grasshopper moves and take a free piece', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('grasshopper', 'white', 'd1'),
      makePiece('pawn', 'black', 'd6'),
      makePiece('queen', 'black', 'd7'),
      makePiece('king', 'black', 'a8'),
    ]);
    expect(getPigeonBotMove(state, 'white', { depth: 2 })).toMatchObject({ from: 'd1', to: 'd7' });
    expect(chessEngine.validateMove(state, getChickBotMove(state, 'white', () => 0, BEST)!).valid).toBe(true);
  });

  it('cannot be drafted with The Chancellor or Overseas Hire on the same side', () => {
    const built = new Set(modifierRegistry.getAll().map(def => def.id));
    const card = ALL_MODIFIERS.find(c => c.id === HOP)!;
    for (const other of [MODIFIER_IDS.chancellor, MODIFIER_IDS.overseasHire]) {
      expect(pickBlocker(card, [other], [], built)).toMatch(/Does not work with/);
      expect(getValidOptions([other], [], built).map(c => c.id)).not.toContain(HOP);
      expect(getValidOptions([], [other], built).map(c => c.id)).toContain(HOP);
    }
  });
  it('rules v2 with other cards: Swamp, Cordyceptic Spread and Monument treat its slides like a rook\'s', () => {
    // This Is My Swamp: a slide out of the Swamp is 1 square; a hop out is free.
    const swamp = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('grasshopper', 'white', 'd4'),
      makePiece('pawn', 'black', 'd6'),
      makePiece('king', 'black', 'a8'),
    ]);
    expect(thisIsMySwampDef.onPreMoveValidate!(swamp, move('d4', 'a4', 'white')).blocked).toBe(true);
    expect(thisIsMySwampDef.onPreMoveValidate!(swamp, move('d4', 'c4', 'white')).blocked).toBe(false);
    expect(thisIsMySwampDef.onPreMoveValidate!(swamp, move('d4', 'd7', 'white')).blocked).toBe(false);
    // Sliding into the Swamp does not trap it; hopping in does.
    const slideIn = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('grasshopper', 'white', 'd4'), makePiece('king', 'black', 'a8')]);
    expect(thisIsMySwampDef.onPostMove!(slideIn, move('d1', 'd4', 'white')).pieces.get('d4')?.cooldowns[MODIFIER_IDS.thisIsMySwamp]).toBeUndefined();
    const hopIn = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('pawn', 'white', 'd3'), makePiece('grasshopper', 'white', 'd4'), makePiece('king', 'black', 'a8')]);
    expect(hopIn.pieces.get('d4')).toBeTruthy();
    const trapped = thisIsMySwampDef.onPostMove!(hopIn, move('d2', 'd4', 'white'));
    expect(trapped.pieces.get('d4')?.cooldowns[MODIFIER_IDS.thisIsMySwamp]).toBeGreaterThan(0);
    // Under v1 every move is a hop, so it is always a leaper.
    swamp.rules = V1;
    expect(thisIsMySwampDef.onPreMoveValidate!(swamp, move('d4', 'd7', 'white')).blocked).toBe(false);

    // Cordyceptic Spread: slowed like the Cannon under v2, not under v1.
    let spread = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('grasshopper', 'white', 'a1'), makePiece('pawn', 'white', 'b2'), makePiece('king', 'black', 'a8')]);
    spread.activeModifiers = [{ id: MODIFIER_IDS.cordycepticSpread, name: 'The Cordyceptic Spread', activeFor: 'both', sourceColor: null }];
    spread.tiles.set('a1', { square: 'a1', effects: [{ type: 'infected', turnsRemaining: -1 }] });
    spread = cordycepticSpreadDef.onPostMove!(spread, move('b2', 'b3', 'white'));
    expect(getInfectedReach(spread, 'a1')).toBe(6);
    expect(getInfectedReach({ ...spread, rules: V1 }, 'a1')).toBeNull();

    // Monument To Gerald: pushes the statue straight like a rook under v2 only.
    const statue = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('grasshopper', 'white', 'e3'), makePiece('king', 'black', 'a8')]);
    statue.tiles.set('e4', { square: 'e4', effects: [], statue: true, isVoid: true });
    expect(statuePushTarget(statue, 'e3', 'e4')).toBe('e5');
    expect(statuePushTarget({ ...statue, rules: V1 }, 'e3', 'e4')).toBeNull();
  });
  it('rules tables keep the Grasshopper at 250; only the bots value it as a rook', () => {
    // Cards and Story house rules read pieceValue, so old games and Story proofs replay the same.
    const hopper = makePiece('grasshopper', 'white', 'a1');
    expect(pieceValue(hopper)).toBe(250);
    expect(botPieceValue(hopper)).toBe(550);
    expect(botPieceValue(makePiece('rook', 'white', 'h1'))).toBe(pieceValue(makePiece('rook', 'white', 'h1')));
  });

});
