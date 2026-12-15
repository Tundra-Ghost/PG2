import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getChickBotMove } from '../engine/bot';
import { getValidPromotionTypes } from '../engine/gameLoop';
import type { GameState, Square } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { TRAITOR_EARLIEST_TURN } from './definitions/traitor';
import { rulesVersion } from '../engine/rulesVersions';
import { makeEmptyState, makePiece, move } from './testHelpers';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const REJECT = MODIFIER_IDS.rejectQueen;
const TRAITOR = MODIFIER_IDS.traitor;

describe('MOD-E007 Reject Queen, Embrace Knight', () => {
  function promotionState(): GameState {
    return chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'a1'),
        makePiece('pawn', 'white', 'b7'),
        makePiece('king', 'black', 'h1'),
        makePiece('rook', 'black', 'c8'),
        makePiece('pawn', 'black', 'h5'),
      ]),
      [{ id: REJECT, sourceColor: 'white' }],
    );
  }

  it('forbids queen promotion for the owner only', () => {
    const state = promotionState();
    expect(chessEngine.validateMove(state, move('b7', 'b8', 'white', { promotion: 'queen' }))).toEqual({
      valid: false,
      reason: 'Reject Queen: promote to a knight, bishop or rook.',
    });
    expect(getValidPromotionTypes(state, 'b7', 'b8')).toEqual(['rook', 'bishop', 'knight']);
  });

  it('counts underpromotion as a valid move and the bot uses it', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'b7'),
      makePiece('pawn', 'white', 'a2'),
      makePiece('pawn', 'black', 'a3'),
      makePiece('king', 'black', 'h1'),
      makePiece('pawn', 'black', 'h2'),
    ]);
    const owned = chessEngine.activateDraftModifiers(state, [{ id: REJECT, sourceColor: 'white' }]);
    expect(chessEngine.hasAnyValidMove(owned)).toBe(true);
    expect(getChickBotMove(owned, 'white', undefined, BEST)?.promotion).toBe('rook');
  });

  it('gives the promoted piece one chain capture on its next capture', () => {
    let state = promotionState();
    state.pieces.set('d8', makePiece('knight', 'black', 'd8'));
    state.pieces.delete('c8');
    state.pieces.set('d6', makePiece('pawn', 'black', 'd6'));

    state = chessEngine.applyMove(state, move('b7', 'b8', 'white', { promotion: 'rook' }));
    expect(state.pieces.get('b8')?.hasPromotionChain).toBe(true);
    state = chessEngine.applyMove(state, move('h5', 'h4', 'black'));

    // Rb8xd8, then chains d8xd6.
    state = chessEngine.applyMove(state, move('b8', 'd8', 'white'));
    expect(state.pieces.get('d6')).toMatchObject({ type: 'rook', color: 'white', hasPromotionChain: false });
    expect(state.pieces.has('d8')).toBe(false);
    expect(state.eventHistory[state.eventHistory.length - 1]?.modifierId).toBe(REJECT);
  });
});

describe('MOD-B006 They Were The Traitor (rules version 1: any non-king piece)', () => {
  function traitorState(): GameState {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'e1'),
        makePiece('queen', 'white', 'd2'),
        makePiece('rook', 'white', 'h1'),
        makePiece('king', 'black', 'e8'),
        makePiece('rook', 'black', 'a8'),
      ]),
      [{ id: TRAITOR, sourceColor: 'white' }],
    );
    state.flags.castlingRights.white = { kingSide: true, queenSide: false };
    // Old games (replays, saves, Story proofs) keep version 1, where the Queen and rooks could defect.
    state.rules = { [TRAITOR]: 1 };
    return state;
  }

  /** Tries seeds until the piece on `square` is warned as the traitor. */
  function warnTraitor(state: GameState, square = 'd2'): GameState {
    for (let seed = 1; seed < 400; seed++) {
      const next = chessEngine.beginTurn({ ...state, prngState: seed });
      if (next.pieces.get(square as Square)?.isTraitor) return next;
    }
    throw new Error('no traitor warned');
  }

  it('never fires before move 11', () => {
    const state = traitorState();
    for (let seed = 1; seed < 50; seed++) {
      const next = chessEngine.beginTurn({ ...state, prngState: seed });
      expect(Array.from(next.pieces.values()).some(p => p.isTraitor)).toBe(false);
    }
  });

  it('warns on a random non-king piece, not always the most valuable', () => {
    const base = traitorState();
    base.turnNumber = TRAITOR_EARLIEST_TURN;
    const picked = new Set<string>();
    for (let seed = 1; seed < 200; seed++) {
      const next = chessEngine.beginTurn({ ...base, prngState: seed });
      const marked = Array.from(next.pieces.values()).filter(p => p.isTraitor);
      expect(marked.length).toBeLessThanOrEqual(1);
      for (const p of marked) {
        expect(p.color).toBe('white');
        expect(p.type).not.toBe('king');
        picked.add(p.type);
      }
    }
    expect([...picked].sort()).toEqual(['queen', 'rook']);
  });

  it('picks pawns only when nothing else is left, and never a Ghost', () => {
    const base = traitorState();
    base.turnNumber = TRAITOR_EARLIEST_TURN;
    base.pieces.set('a2', makePiece('pawn', 'white', 'a2'));
    base.pieces.set('d2', { ...base.pieces.get('d2')!, isGhost: true });
    for (let seed = 1; seed < 200; seed++) {
      const next = chessEngine.beginTurn({ ...base, prngState: seed });
      for (const p of next.pieces.values()) if (p.isTraitor) expect(p.square).toBe('h1');
    }
    base.pieces.delete('h1');
    base.pieces.delete('d2');
    const pawn = warnTraitor(base, 'a2');
    expect(pawn.pieces.get('a2')?.isTraitor).toBe(true);
  });

  it('the warned piece defects on the owner next turn', () => {
    const base = traitorState();
    base.turnNumber = TRAITOR_EARLIEST_TURN;
    let state = warnTraitor(base);
    expect(state.pieces.get('d2')?.isTraitor).toBe(true);
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toContain('defects next turn');

    state = chessEngine.applyMove(state, move('e1', 'f1', 'white'));
    state = chessEngine.applyMove(state, move('a8', 'a7', 'black'));

    expect(state.pieces.get('d2')).toMatchObject({ type: 'queen', color: 'black', isTraitor: false });
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toBe(
      "White's queen was The Traitor. 2 pieces remain.",
    );
  });

  it('only defects once per match', () => {
    const base = traitorState();
    base.turnNumber = TRAITOR_EARLIEST_TURN;
    let state = warnTraitor(base);
    state = chessEngine.applyMove(state, move('h1', 'h2', 'white'));
    state = chessEngine.applyMove(state, move('a8', 'a7', 'black'));
    for (let i = 0; i < 10; i++) {
      state = chessEngine.applyMove(state, move(i % 2 ? 'h3' : 'h2', i % 2 ? 'h2' : 'h3', 'white'));
      state = chessEngine.applyMove(state, move(i % 2 ? 'a6' : 'a7', i % 2 ? 'a7' : 'a6', 'black'));
      if (state.status !== 'active') break;
    }
    expect(Array.from(state.pieces.values()).filter(p => p.color === 'white')).toHaveLength(2);
  });

  it('starts over if the traitor is captured before it defects', () => {
    const base = traitorState();
    base.turnNumber = TRAITOR_EARLIEST_TURN;
    base.pieces.set('d7', makePiece('rook', 'black', 'd7'));
    let state = warnTraitor(base);
    state = chessEngine.applyMove(state, move('h1', 'h2', 'white'));
    state = chessEngine.applyMove(state, move('d7', 'd2', 'black'));
    expect(state.pieces.get('d2')?.color).toBe('black');
    expect(Array.from(state.pieces.values()).some(p => p.isTraitor)).toBe(false);
    expect(state.modifierState[TRAITOR]).toMatchObject({ white: { phase: 'waiting' } });
  });

  it('a defecting home rook takes its castling right with it', () => {
    const base = traitorState();
    base.turnNumber = TRAITOR_EARLIEST_TURN;
    base.pieces.delete('d2');
    base.pieces.set('a2', makePiece('pawn', 'white', 'a2'));
    let state = warnTraitor(base, 'h1');
    expect(state.pieces.get('h1')?.isTraitor).toBe(true);
    state = chessEngine.applyMove(state, move('a2', 'a3', 'white'));
    expect(state.flags.castlingRights.white.kingSide).toBe(true);
    state = chessEngine.applyMove(state, move('a8', 'a7', 'black'));
    expect(state.pieces.get('h1')?.color).toBe('black');
    expect(state.flags.castlingRights.white.kingSide).toBe(false);
  });
});

describe('MOD-B006 They Were The Traitor (rules version 2: knights and bishops)', () => {
  function minorState(extra: Array<ReturnType<typeof makePiece>> = []): GameState {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'e1'),
        makePiece('queen', 'white', 'd1'),
        makePiece('rook', 'white', 'a1'),
        makePiece('rook', 'white', 'h1'),
        makePiece('king', 'black', 'e8'),
        makePiece('rook', 'black', 'a8'),
        ...extra,
      ]),
      [{ id: TRAITOR, sourceColor: 'white' }],
    );
    state.turnNumber = TRAITOR_EARLIEST_TURN;
    return state;
  }

  /** The types marked as traitor over many seeds. */
  function pickedTypes(state: GameState): Set<string> {
    const picked = new Set<string>();
    for (let seed = 1; seed < 300; seed++) {
      const next = chessEngine.beginTurn({ ...state, prngState: seed });
      const marked = Array.from(next.pieces.values()).filter(p => p.isTraitor);
      expect(marked.length).toBeLessThanOrEqual(1);
      for (const p of marked) picked.add(p.isAmazon ? 'amazon' : p.type);
    }
    return picked;
  }

  it('today\'s games are on version 2 or later', () => {
    expect(rulesVersion(minorState(), TRAITOR)).toBeGreaterThanOrEqual(2);
  });

  it('picks only a knight or a bishop: never the Queen or a rook', () => {
    const state = minorState([makePiece('knight', 'white', 'b1'), makePiece('bishop', 'white', 'c1'), makePiece('pawn', 'white', 'a2')]);
    expect([...pickedTypes(state)].sort()).toEqual(['bishop', 'knight']);
  });

  it('other light pieces count; rook stand-ins, an Amazon and the Bodyguard never do', () => {
    const state = minorState([
      makePiece('archbishop', 'white', 'c1'),
      makePiece('pigeon', 'white', 'b1'),
      makePiece('camel', 'white', 'f1'),
      makePiece('elephant', 'white', 'g1'),
      makePiece('nightrider', 'white', 'a3'),
      makePiece('chancellor', 'white', 'b2'),
      makePiece('cannon', 'white', 'c2'),
      makePiece('grasshopper', 'white', 'f2'),
      makePiece('bodyguard', 'white', 'g3'),
      { ...makePiece('queen', 'white', 'g2'), isAmazon: true },
    ]);
    expect([...pickedTypes(state)].sort()).toEqual(['archbishop', 'camel', 'elephant', 'nightrider', 'pigeon']);
  });

  it('The Bodyguard: never the traitor, even when it is the last non-pawn piece; a pawn goes instead', () => {
    const state = minorState([makePiece('bodyguard', 'white', 'f1'), makePiece('pawn', 'white', 'a2')]);
    expect([...pickedTypes(state)]).toEqual(['pawn']);
    const alone = minorState([makePiece('bodyguard', 'white', 'f1')]);
    expect(pickedTypes(alone).size).toBe(0);
    // Old games (rules version 1) could still pick it.
    expect(pickedTypes({ ...alone, rules: { [TRAITOR]: 1 } }).has('bodyguard')).toBe(true);
  });

  it('with no knight or bishop left, a pawn is picked, still never the Queen or a rook', () => {
    const state = minorState([makePiece('pawn', 'white', 'a2'), makePiece('pawn', 'white', 'h2')]);
    expect([...pickedTypes(state)]).toEqual(['pawn']);
  });

  it('King safety: with only the King, Queen and rooks left, nothing is picked and the search goes on', () => {
    const state = minorState();
    expect(pickedTypes(state).size).toBe(0);
    for (let seed = 1; seed < 50; seed++) {
      const next = chessEngine.beginTurn({ ...state, prngState: seed });
      expect(next.pieces.get('e1')).toMatchObject({ type: 'king', color: 'white' });
      expect(Array.from(next.pieces.values()).filter(p => p.color === 'white')).toHaveLength(4);
    }
  });

  it('a warned knight defects on the owner\'s next turn, and the rooks keep their castling rights', () => {
    const base = minorState([makePiece('knight', 'white', 'b1')]);
    base.flags.castlingRights.white = { kingSide: true, queenSide: true };
    let state: GameState | null = null;
    for (let seed = 1; seed < 400 && !state; seed++) {
      const next = chessEngine.beginTurn({ ...base, prngState: seed });
      if (next.pieces.get('b1')?.isTraitor) state = next;
    }
    expect(state).not.toBeNull();
    state = chessEngine.applyMove(state!, move('h1', 'h2', 'white'));
    state = chessEngine.applyMove(state, move('a8', 'a7', 'black'));
    expect(state.pieces.get('b1')).toMatchObject({ type: 'knight', color: 'black', isTraitor: false });
    expect(state.flags.castlingRights.white.queenSide).toBe(true);
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toBe("White's knight was The Traitor. 4 pieces remain.");
  });
});

describe('MOD-B006 They Were The Traitor, rules version 3: never defects into check', () => {
  function stateWith(bishopSquare: Square): GameState {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'a1'),
        makePiece('bishop', 'white', bishopSquare, 'tb'),
        makePiece('pawn', 'white', 'h2'),
        makePiece('king', 'black', 'h8'),
      ]),
      [{ id: TRAITOR, sourceColor: 'white' }],
    );
    state.turnNumber = TRAITOR_EARLIEST_TURN;
    return state;
  }

  it('never warns a piece whose defection would check its old King', () => {
    // A bishop on c3 that turned black would check the King on a1; the pawn is picked or nothing.
    const state = stateWith('c3');
    for (let seed = 1; seed < 200; seed++) {
      const next = chessEngine.beginTurn({ ...state, prngState: seed });
      expect(next.pieces.get('c3')?.isTraitor ?? false).toBe(false);
    }
  });

  it('a warned piece that would now give check stays loyal, and the search starts again', () => {
    const state = stateWith('c3');
    state.pieces.set('c3', { ...state.pieces.get('c3')!, isTraitor: true });
    state.modifierState[TRAITOR] = { white: { phase: 'warned', pieceId: 'tb' } };
    const next = chessEngine.beginTurn(state);
    expect(next.pieces.get('c3')?.color).toBe('white');
    expect(chessEngine.isInCheck(next, 'white')).toBe(false);
    expect(next.eventHistory[next.eventHistory.length - 1]?.message).toMatch(/hesitates/);
    // The mark goes and the search starts again, so the owner cannot dodge the curse for good.
    expect(next.pieces.get('c3')?.isTraitor ?? false).toBe(false);
    expect((next.modifierState[TRAITOR] as { white?: { phase: string } }).white?.phase).toBe('waiting');

    // Rules version 2 (older replays) still defects, with check.
    const old = { ...state, rules: { [TRAITOR]: 2 } };
    const oldNext = chessEngine.beginTurn(old);
    expect(oldNext.pieces.get('c3')?.color).toBe('black');
  });
});

describe('MOD-B006 They Were The Traitor, rules version 4: the search starts again only once', () => {
  function warned(hesitated?: boolean): GameState {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('bishop', 'white', 'c3', 'tb'), makePiece('pawn', 'white', 'h2'), makePiece('king', 'black', 'h8')]),
      [{ id: TRAITOR, sourceColor: 'white' }],
    );
    state.turnNumber = TRAITOR_EARLIEST_TURN;
    state.pieces.set('c3', { ...state.pieces.get('c3')!, isTraitor: true });
    state.modifierState[TRAITOR] = { white: { phase: 'warned', pieceId: 'tb', ...(hesitated ? { hesitated } : {}) } };
    return state;
  }
  const phase = (s: GameState) => (s.modifierState[TRAITOR] as { white?: { phase: string } }).white?.phase;

  it('the first hesitation restarts the search; the second ends the curse', () => {
    const first = chessEngine.beginTurn(warned());
    expect(phase(first)).toBe('waiting');
    const second = chessEngine.beginTurn(warned(true));
    expect(phase(second)).toBe('done');
    expect(second.pieces.get('c3')?.color).toBe('white');
    expect(second.eventHistory[second.eventHistory.length - 1]?.message).toMatch(/The curse ends/);
  });

  it('rules version 3 (older replays) restarts the search every time', () => {
    const old = { ...warned(true), rules: { [TRAITOR]: 3 } };
    expect(phase(chessEngine.beginTurn(old))).toBe('waiting');
  });
});

describe('MOD-B006 rules version 4: a hesitation is remembered for the whole game', () => {
  it('survives a captured marked piece and a new warning', () => {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('bishop', 'white', 'c3', 'tb'), makePiece('king', 'black', 'h8')]),
      [{ id: TRAITOR, sourceColor: 'white' }],
    );
    state.turnNumber = TRAITOR_EARLIEST_TURN;
    state.pieces.set('c3', { ...state.pieces.get('c3')!, isTraitor: true });
    state.modifierState[TRAITOR] = { white: { phase: 'warned', pieceId: 'tb' } };
    const read = (s: GameState) => (s.modifierState[TRAITOR] as { white?: { phase: string; hesitated?: boolean } }).white;
    // First hesitation: the search restarts, and the hesitation is noted.
    let next = chessEngine.beginTurn(state);
    expect(read(next)).toMatchObject({ phase: 'waiting', hesitated: true });
    // A new piece is warned, then captured before it defects: the note stays.
    next.modifierState[TRAITOR] = { white: { ...read(next), phase: 'warned', pieceId: 'gone' } };
    next = chessEngine.beginTurn(next);
    expect(read(next)).toMatchObject({ phase: 'waiting', hesitated: true });
  });
});
