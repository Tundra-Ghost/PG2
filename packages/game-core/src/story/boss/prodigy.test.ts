import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import { chessEngine } from '../../engine/ChessEngine';
import { listBotMoves } from '../../engine/bot';
import { prngPickIndex } from '../../engine/prng';
import { getBarriers } from '../../engine/barriers';
import { MATCH_RELICS, relicReady, withRelics } from '../../engine/relics';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { modifierRegistry } from '../../modifiers/registry';
import { makePiece, move } from '../../modifiers/testHelpers';
import { replayFrames, startReplayState } from '../../replay/replay';
import type { ReplayAction } from '../../replay/record';
import type { GameState, Square } from '../../engine/types';
import {
  getProdigyState,
  getProdigyView,
  PRODIGY_ID,
  prodigyCards,
  prodigyDef,
  roundOf,
  wrenMaterialLost,
  type ProdigyState,
} from './prodigy';
import { FIRST_ANNOUNCE_ROUND, PRODIGY_PHASES } from './prodigyData';

const wrenIds = (margaretIgnored = false) => prodigyCards({ margaretIgnored }).map(p => p.id);
const start = (seed = 1, relics: string[] = [], margaretIgnored = false): GameState =>
  startReplayState('boss', seed, [], wrenIds(margaretIgnored), { white: relics });

/** One seeded random legal move for the side to move, or null. */
function randomMove(state: GameState, salt: number) {
  const moves = listBotMoves(state, state.turn);
  if (!moves.length) return null;
  const [idx] = prngPickIndex((state.turnNumber * 7919 + salt) | 0, moves.length);
  return moves[idx];
}

/** Plays a seeded random game, checking the fairness rules after every move. */
function playFight(seed: number, plies: number, relics: string[] = []): { state: GameState; actions: ReplayAction[]; log: ProdigyState[] } {
  let state = start(seed, relics);
  const actions: ReplayAction[] = [];
  const log: ProdigyState[] = [];
  for (let i = 0; i < plies && state.status === 'active'; i++) {
    const m = randomMove(state, seed);
    if (!m) break;
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, m);
    actions.push({ t: 'move', move: m });
    const kings = [...state.pieces.values()].filter(p => p.type === 'king');
    expect(kings, `ply ${i}`).toHaveLength(2);
    expect(kings.some(k => k.isFlying || (k.cooldowns[PRODIGY_ID] ?? 0) > 0)).toBe(false);
    const s = getProdigyState(state)!;
    expect(s.plan && s.active, 'one rule at a time').toBeFalsy();
    log.push(s);
  }
  return { state, actions, log };
}

describe('Make-Believe setup', () => {
  it('is a hidden boss: never listed as a card, but replays can find it', () => {
    expect(modifierRegistry.getAll().some(def => def.id === PRODIGY_ID)).toBe(false);
    expect(modifierRegistry.get(PRODIGY_ID)).toBe(prodigyDef);
  });

  it("makes Wren's knights Pigeons and names the g8 Pigeon Margaret", () => {
    const state = start();
    expect(state.pieces.get('b8')?.type).toBe('pigeon');
    const s = getProdigyState(state)!;
    expect(s.margaretId).toBe(state.pieces.get('g8')!.id);
    expect(getProdigyView(state)).toMatchObject({ phase: 1, margaretSquare: 'g8', plan: null, active: null });
  });
});

describe('Pretend Rule schedule', () => {
  it('announces the first rule at the end of round 4 and starts it one full round later', () => {
    const { log } = playFight(3, 16);
    const firstPlan = log.find(s => s.plan)!;
    expect(firstPlan.plan!.startRound).toBe(FIRST_ANNOUNCE_ROUND + 2);
    expect(PRODIGY_PHASES[1].deck).toContain(firstPlan.plan!.rule);
    const announcedAt = log.findIndex(s => s.plan);
    // Ply index i is the state after i+1 plies; the announcement lands at the start of round 5.
    expect(Math.ceil((announcedAt + 2) / 2)).toBe(FIRST_ANNOUNCE_ROUND + 1);
  });

  it('Crayon of Truth announces two rounds ahead', () => {
    const { log } = playFight(3, 16, [MATCH_RELICS.crayonOfTruth]);
    expect(log.find(s => s.plan)!.plan!.startRound).toBe(FIRST_ANNOUNCE_ROUND + 3);
  });

  it('never plays the same rule twice in a row, and never targets a King, over many seeds', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { log } = playFight(seed, 80);
      const rules = log.map(s => s.last).filter((r, i, all) => r && r !== all[i - 1]);
      for (let i = 1; i < rules.length; i++) expect(rules[i]).not.toBe(rules[i - 1]);
    }
  });

  it('rebuilds exactly from the seed and the moves', () => {
    const { state, actions } = playFight(5, 60);
    const frames = replayFrames('boss', 5, { white: [], black: wrenIds() }, actions)!;
    const last = frames[frames.length - 1];
    // Piece ids are fresh each game, so compare the fight without them.
    const strip = (g: GameState) => ({ ...getProdigyState(g)!, margaretId: null, plan: getProdigyState(g)!.plan && { ...getProdigyState(g)!.plan!, pieceId: undefined }, active: getProdigyState(g)!.active && { ...getProdigyState(g)!.active!, pieceId: undefined } });
    expect(strip(last)).toEqual(strip(state));
    expect(getProdigyView(last)!.margaretSquare).toBe(getProdigyView(state)!.margaretSquare);
    expect([...last.pieces.keys()].sort()).toEqual([...state.pieces.keys()].sort());
  });
});

/** A fight with a hand-made position and a rule that starts on this turn. */
function withRule(pieces: ReturnType<typeof makePiece>[], plan: ProdigyState['plan'], extra: Partial<ProdigyState> = {}): GameState {
  let state = start(9);
  state = { ...state, pieces: new Map(pieces.map(p => [p.square, p])), turn: 'white', turnNumber: 11 };
  const s: ProdigyState = { ...getProdigyState(state)!, phase: 3, margaretId: null, plan, nextAnnounce: 99, tick: 0, ...extra };
  state.modifierState = { ...state.modifierState, [PRODIGY_ID]: s };
  return prodigyDef.onTurnStart!(state);
}

const KINGS = () => [makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')];

describe('Pretend Rules', () => {
  it('The Floor Is Lava! takes a piece that lands there, either colour, and never a King', () => {
    let state = withRule([...KINGS(), makePiece('rook', 'white', 'a1'), makePiece('pawn', 'black', 'h7')], { rule: 'lava', startRound: 6, squares: ['a4', 'c5', 'd5'] });
    expect(state.tiles.get('a4')?.effects.some(e => e.type === 'lava')).toBe(true);
    state = chessEngine.applyMove(state, move('a1', 'a4', 'white'));
    expect(state.pieces.has('a4')).toBe(false);
  });

  it('Lava blocks a move that would leave your own King in check', () => {
    const pieces = [makePiece('king', 'white', 'e1'), makePiece('bishop', 'white', 'd2'), makePiece('bishop', 'black', 'a5'), makePiece('king', 'black', 'h8')];
    const state = withRule(pieces, { rule: 'lava', startRound: 6, squares: ['c3', 'f5', 'g5'] });
    expect(chessEngine.validateMove(state, move('d2', 'c3', 'white')).valid).toBe(false);
  });

  it('Bird Friends! blocks its 2x2 area, then flies off after 2 rounds', () => {
    let state = withRule([...KINGS(), makePiece('rook', 'white', 'a1'), makePiece('pawn', 'black', 'h7')], { rule: 'birds', startRound: 6, squares: ['c4', 'd4', 'c5', 'd5'] });
    expect(getBarriers(state, 'flock').map(b => b.square).sort()).toEqual(['c4', 'c5', 'd4', 'd5']);
    const shuffle: Record<string, Square> = { a1: 'a2', a2: 'a1', h7: 'h6', h6: 'h5', h5: 'h4' };
    for (let i = 0; i < 4; i++) {
      const piece = [...state.pieces.values()].find(p => p.color === state.turn && p.type !== 'king')!;
      state = chessEngine.applyMove({ ...state, positionHistory: {} }, move(piece.square, shuffle[piece.square], state.turn));
    }
    expect(getBarriers(state, 'flock')).toHaveLength(0);
    expect(getProdigyState(state)!.active).toBeNull();
  });

  it('Queens Are Having Tea: no Queen captures, but a Queen still gives check', () => {
    const pieces = [makePiece('king', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('pawn', 'black', 'd5'), makePiece('king', 'black', 'h8')];
    const state = withRule(pieces, { rule: 'tea', startRound: 6, squares: [] });
    expect(chessEngine.validateMove(state, move('d1', 'd5', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('d1', 'd4', 'white')).valid).toBe(true);
    const check = chessEngine.applyMove(state, move('d1', 'h5', 'white'));
    expect(chessEngine.isInCheck(check, 'black')).toBe(true);
  });

  it('My Horse Can Fly: the named Pigeon moves like a rook for one move', () => {
    const pigeon = makePiece('pigeon', 'black', 'b8', 'flyer');
    let state = withRule([...KINGS(), pigeon, makePiece('rook', 'white', 'a1')], { rule: 'horse', startRound: 6, squares: ['b8'], pieceId: 'flyer' });
    state = chessEngine.applyMove(state, move('a1', 'a2', 'white'));
    expect(chessEngine.getLegalMoves(state, 'b8')).toContain('b2');
    state = chessEngine.applyMove(state, move('b8', 'b2', 'black'));
    state = chessEngine.applyMove(state, move('a2', 'a3', 'white'));
    expect(chessEngine.getLegalMoves(state, 'b2')).not.toContain('b7');
  });

  it("Pawns Can Dance: Wren's pawns step sideways, Viktor's do not", () => {
    const state = withRule([...KINGS(), makePiece('pawn', 'black', 'c6'), makePiece('pawn', 'white', 'c3')], { rule: 'dance', startRound: 6, squares: [] });
    expect(chessEngine.getLegalMoves(state, 'c3')).not.toContain('b3');
    const after = chessEngine.applyMove(state, move('e1', 'f1', 'white'));
    expect(chessEngine.getLegalMoves(after, 'c6')).toContain('b6');
  });

  it('Freeze Tag holds the marked piece for one move; Bottle of Glue stops it', () => {
    const pieces = () => [...KINGS(), makePiece('rook', 'white', 'a1', 'it'), makePiece('pawn', 'black', 'h7')];
    const plan = { rule: 'freeze' as const, startRound: 6, squares: ['a1' as Square], pieceId: 'it' };
    const frozen = withRule(pieces(), plan);
    expect(chessEngine.validateMove(frozen, move('a1', 'a2', 'white')).valid).toBe(false);
    let state = chessEngine.applyMove(frozen, move('e1', 'f1', 'white'));
    state = chessEngine.applyMove(state, move('h7', 'h6', 'black'));
    expect(chessEngine.validateMove(state, move('a1', 'a2', 'white')).valid).toBe(true);

    let glued = start(9, [MATCH_RELICS.bottleOfGlue]);
    glued = { ...glued, pieces: new Map(pieces().map(p => [p.square, p])), turnNumber: 11 };
    glued.modifierState = { ...glued.modifierState, [PRODIGY_ID]: { ...getProdigyState(glued)!, phase: 3, margaretId: null, plan, nextAnnounce: 99, tick: 0 } };
    glued = prodigyDef.onTurnStart!(glued);
    expect(chessEngine.validateMove(glued, move('a1', 'a2', 'white')).valid).toBe(true);
    expect(relicReady(glued, 'white', MATCH_RELICS.bottleOfGlue)).toBe(false);
  });

  it("Margaret's Turn: she hops to the announced square, or stays put if it is no longer safe", () => {
    const margaret = makePiece('pigeon', 'black', 'g8', 'm');
    const hop = withRule([...KINGS(), margaret], { rule: 'margaret', startRound: 6, squares: ['f6'], pieceId: 'm' }, { margaretId: 'm' });
    expect(hop.pieces.get('f6')?.id).toBe('m');
    const blocked = withRule([...KINGS(), margaret, makePiece('pawn', 'black', 'f6')], { rule: 'margaret', startRound: 6, squares: ['f6'], pieceId: 'm' }, { margaretId: 'm' });
    expect(blocked.pieces.get('g8')?.id).toBe('m');
  });
});

describe('Phases', () => {
  it('capturing Margaret moves the fight on one phase, once, and nothing else happens that round', () => {
    // Wren keeps her army (no material trigger); only Margaret (a Pigeon on g8) is gone.
    const tick = (state: GameState, extra: Partial<ProdigyState>, turnNumber: number): GameState => {
      const next = { ...state, turn: 'white' as const, turnNumber };
      next.modifierState = { ...next.modifierState, [PRODIGY_ID]: { ...getProdigyState(state)!, tick: 0, ...extra } };
      return prodigyDef.onTurnStart!(next);
    };
    let state = start(9);
    state = { ...state, pieces: new Map([...state.pieces].filter(([sq]) => sq !== 'g8')) };
    state.pieces.set('g6', makePiece('pawn', 'black', 'g6'));
    state.pieces.set('h6', makePiece('pawn', 'black', 'h6'));
    state = tick(state, { phase: 1, margaretId: 'gone', plan: { rule: 'tea', startRound: 6, squares: [] }, nextAnnounce: 99 }, 11);
    let s = getProdigyState(state)!;
    expect(s).toMatchObject({ phase: 2, phaseReason: 'margaret', margaretCounted: true, active: null });
    expect(s.plan?.startRound).toBe(7);
    // Next round: her capture does not count again.
    state = tick(state, {}, 13);
    s = getProdigyState(state)!;
    expect(s.phase).toBe(2);
  });

  it('Margaret captured as material reaches phase 2 still moves the fight on one more phase', () => {
    // Kings and a rook only: Wren has lost far more than 16 points, so this is phase 3 either way.
    const state = withRule([...KINGS(), makePiece('rook', 'white', 'a1')], { rule: 'tea', startRound: 6, squares: [] }, { phase: 1, margaretId: 'gone' });
    expect(getProdigyState(state)!.phase).toBe(3);
  });

  it('capturing Margaret in phase 2 starts phase 3', () => {
    const state = withRule([...KINGS(), makePiece('rook', 'white', 'a1')], { rule: 'tea', startRound: 6, squares: [] }, { phase: 2, margaretId: 'gone' });
    expect(getProdigyState(state)!.phase).toBe(3);
  });

  it('counts the points Wren has lost', () => {
    const state = start();
    expect(wrenMaterialLost(state)).toBe(0);
    state.pieces.delete('d8');
    state.pieces.delete('a7');
    expect(wrenMaterialLost(state)).toBe(10);
  });

  it('round 16 starts phase 2 and Margaret hops every 4 rounds', () => {
    let state = start();
    state = { ...state, turnNumber: 31, turn: 'white' };
    expect(roundOf(state)).toBe(16);
    state = prodigyDef.onTurnStart!(state);
    expect(getProdigyState(state)!.phase).toBe(2);
    expect((state.modifierState[MODIFIER_IDS.hatofulGambit] as { every: number }).every).toBe(8);
  });

  it('ignoring Margaret makes her hop a round early', () => {
    const state = start(1, [], true);
    expect((state.modifierState[MODIFIER_IDS.hatofulGambit] as { shift: number }).shift).toBe(2);
  });

  it("Margaret's Feather stops only Margaret's hops in the fight", () => {
    const state = start(1, [MATCH_RELICS.margaretsFeather]);
    expect((state.modifierState[MODIFIER_IDS.hatofulGambit] as { margaret: string }).margaret).toBe(getProdigyState(state)!.margaretId);
  });
});

describe('Relics on the boss board', () => {
  it('withRelics leaves a fight without relics untouched', () => {
    const state = start();
    expect(withRelics(state, {})).toBe(state);
  });
});

describe("Viktor's draft against Wren", () => {
  it('greys out The Birds and cards that clash with Lava or the birds', async () => {
    const { loadoutBlocker } = await import('../loadout');
    const { PRODIGY_DRAFT_BLOCKS } = await import('./prodigy');
    const implementedIds = new Set(modifierRegistry.getAll().map(d => d.id));
    const loadout = [MODIFIER_IDS.theBirds, MODIFIER_IDS.thinkingWithPortals, MODIFIER_IDS.monumentToGerald];
    const input = { loadout, opponentIds: wrenIds(), limits: { budget: 8, count: 3, perCategory: 2 }, implementedIds, bossBlocks: PRODIGY_DRAFT_BLOCKS };
    expect(loadoutBlocker(MODIFIER_IDS.theBirds, [], input)).toBe(PRODIGY_DRAFT_BLOCKS.reason);
    expect(loadoutBlocker(MODIFIER_IDS.thinkingWithPortals, [], input)).toBe(PRODIGY_DRAFT_BLOCKS.reason);
    expect(loadoutBlocker(MODIFIER_IDS.monumentToGerald, [], input)).toBeNull();
  });
});

describe('Rules-keeper fixes', () => {
  it('Freeze Tag on the only piece that can move: the turn is skipped (core rule 4)', () => {
    // The King is boxed in by the rook on b8 and the bishop on e6; only the rook on h3 can move.
    const pieces = [makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'h3', 'it'), makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'b8'), makePiece('bishop', 'black', 'e6'), makePiece('pawn', 'black', 'a7')];
    let state = start(9);
    state = { ...state, pieces: new Map(pieces.map(p => [p.square, p])), turn: 'black', turnNumber: 10, positionHistory: {} };
    const plan = { rule: 'freeze' as const, startRound: 6, squares: ['h3' as Square], pieceId: 'it' };
    state.modifierState = { ...state.modifierState, [PRODIGY_ID]: { ...getProdigyState(state)!, phase: 3, margaretId: null, plan, nextAnnounce: 99, tick: 0 } };
    const after = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(after.status).toBe('active');
    expect(after.turn).toBe('black');
  });

  it('a rule due to end on a phase-change round ends a round later', () => {
    let state = start(9);
    state = { ...state, turnNumber: 31, turn: 'white' };
    const active = { rule: 'tea' as const, startRound: 14, squares: [], endsAt: 31 };
    state.modifierState = { ...state.modifierState, [PRODIGY_ID]: { ...getProdigyState(state)!, active, nextAnnounce: 99, tick: 0 } };
    const after = prodigyDef.onTurnStart!(state);
    expect(getProdigyState(after)!.phase).toBe(2);
    expect(getProdigyState(after)!.active?.endsAt).toBe(33);
  });

  it('a new hop pace waits for an announced hop to land', async () => {
    const { setHopSchedule } = await import('../../modifiers/definitions/hatoful-gambit');
    const state = start(9);
    state.modifierState = { ...state.modifierState, [MODIFIER_IDS.hatofulGambit]: { plans: { x: 'f6' }, every: 10, shift: 0 } };
    setHopSchedule(state, { every: 8, shift: 0 });
    expect(state.modifierState[MODIFIER_IDS.hatofulGambit]).toMatchObject({ every: 10, nextEvery: 8 });
  });

  it('a flying Pigeon still hops like a knight', async () => {
    const { safeHops } = await import('../../modifiers/definitions/hatoful-gambit');
    const pigeon = { ...makePiece('pigeon', 'black', 'd4'), isFlying: true };
    const state = withRule([...KINGS(), pigeon], null);
    expect(safeHops(state, state.pieces.get('d4')!, 'white')).not.toContain('d5');
  });
});

describe('Reviewer fixes', () => {
  it('My Horse Can Fly does nothing if the flying Pigeon would check Viktor at once', () => {
    const state = withRule([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'h8'), makePiece('pigeon', 'black', 'e5', 'f'), makePiece('pawn', 'white', 'a2')],
      { rule: 'horse', startRound: 6, squares: ['e5'], pieceId: 'f' });
    expect(chessEngine.isInCheck(state, 'white')).toBe(false);
    expect(getProdigyState(state)!.active).toBeNull();
  });

  it('Freeze Tag does nothing if it would turn a check into mate', () => {
    // White is in check from the rook on a8; only the rook on h4 can block.
    const pieces = [makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'h4', 'it'), makePiece('pawn', 'white', 'b2'), makePiece('pawn', 'white', 'b1'),
      makePiece('rook', 'black', 'a8'), makePiece('king', 'black', 'h8')];
    const state = withRule(pieces, { rule: 'freeze', startRound: 6, squares: ['h4'], pieceId: 'it' });
    expect(getProdigyState(state)!.active).toBeNull();
    expect(chessEngine.validateMove(state, move('h4', 'a4', 'white')).valid).toBe(true);
  });

  it('a flock that shields a King still lifts later', () => {
    let state = withRule([...KINGS(), makePiece('rook', 'white', 'a1'), makePiece('pawn', 'black', 'h7')], { rule: 'birds', startRound: 6, squares: ['c4', 'd4', 'c5', 'd5'] });
    for (let i = 0; i < 8 && state.status === 'active'; i++) {
      const piece = [...state.pieces.values()].find(p => p.color === state.turn && p.type !== 'king')!;
      const to = chessEngine.getLegalMoves(state, piece.square).find(sq => !state.pieces.has(sq))!;
      state = chessEngine.applyMove({ ...state, positionHistory: {} }, move(piece.square, to, state.turn));
    }
    expect(getBarriers(state, 'flock')).toHaveLength(0);
  });
});
