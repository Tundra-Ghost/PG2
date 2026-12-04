import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import type { GameState, Square } from './types';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { geraldDef } from '../modifiers/definitions/gerald';
import { hatofulGambitDef, PIGEON_HOP_PLIES } from '../modifiers/definitions/hatoful-gambit';
import { getBarriers } from './barriers';
import { MATCH_RELICS, relicReady, withRelics } from './relics';
import { replayFrames, startReplayState } from '../replay/replay';
import { isMatchRecord, REPLAY_VERSION, type MatchRecord } from '../replay/record';
import { matchRelicIds } from '../story/relics';
import { startRun, addRelic } from '../story/run';

const { bentPawn, margaretsFeather, bottleOfGlue } = MATCH_RELICS;

describe('The Bent Pawn', () => {
  const pieces = () => [makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e6'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'black', 'c3')];

  it('promotes on the 7th rank (2nd for Black) for its holder only', () => {
    const plain = makeEmptyState(pieces());
    expect(chessEngine.isPromotionMove(plain, 'e6', 'e7')).toBe(false);
    const white = withRelics(plain, { white: [bentPawn] });
    expect(chessEngine.isPromotionMove(white, 'e6', 'e7')).toBe(true);
    expect(chessEngine.isPromotionMove(white, 'c3', 'c2')).toBe(false);
    const black = withRelics(plain, { black: [bentPawn] });
    expect(chessEngine.isPromotionMove(black, 'c3', 'c2')).toBe(true);
  });

  it('plays a real promotion on the 7th rank', () => {
    const state = withRelics(makeEmptyState(pieces()), { white: [bentPawn] });
    const after = chessEngine.applyMove(state, move('e6', 'e7', 'white', { promotion: 'queen' }));
    expect(after.pieces.get('e7')?.type).toBe('queen');
  });

  it('rejects a promotion piece on a move that does not promote', () => {
    const state = makeEmptyState(pieces());
    expect(chessEngine.validateMove(state, move('e6', 'e7', 'white', { promotion: 'queen' })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('e6', 'e7', 'white')).valid).toBe(true);
  });

  it('still promotes on the last rank and never on a sideways step', () => {
    const state = withRelics(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e7'), makePiece('king', 'black', 'h1')]), { white: [bentPawn] });
    expect(chessEngine.isPromotionMove(state, 'e7', 'e8')).toBe(true);
    expect(chessEngine.isPromotionMove(state, 'e7', 'd7')).toBe(false);
  });

  it('rebuilds in a replay; without the relic the same record does not apply', () => {
    // 1. a4 h5 2. a5 h4 3. a6 h3 4. axb7: b7 is the 7th rank.
    const ply = (from: Square, to: Square, color: 'white' | 'black', promotion?: 'queen') =>
      ({ t: 'move' as const, move: move(from, to, color, promotion ? { promotion } : {}) });
    const actions = [ply('a2', 'a4', 'white'), ply('h7', 'h5', 'black'), ply('a4', 'a5', 'white'), ply('h5', 'h4', 'black'),
      ply('a5', 'a6', 'white'), ply('h4', 'h3', 'black'), ply('a6', 'b7', 'white', 'queen')];
    const frames = replayFrames('bent', 7, { white: [], black: [] }, actions, { white: [bentPawn] })!;
    expect(frames[frames.length - 1].pieces.get('b7')?.type).toBe('queen');
    expect(replayFrames('bent', 7, { white: [], black: [] }, actions)).toBeNull();
  });
});

/** Gerald's landing for White, with White's relics. */
function geraldLands(relics: string[]): GameState {
  const state = withRelics(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'h1'), makePiece('king', 'black', 'h8')]), { white: relics });
  state.activeModifiers = [{ id: MODIFIER_IDS.gerald, name: 'Distracted Piece', activeFor: 'both', sourceColor: 'white' }];
  return geraldDef.onTurnStart!(state);
}

describe("Gerald and the relics", () => {
  it('lands with no relic', () => {
    expect(geraldLands([]).pieces.get('h1')?.cooldowns[MODIFIER_IDS.gerald]).toBe(2);
  });

  it('Bottle of Glue stops the first landing, once', () => {
    const after = geraldLands([bottleOfGlue]);
    expect(after.pieces.get('h1')?.cooldowns[MODIFIER_IDS.gerald]).toBeUndefined();
    expect(relicReady(after, 'white', bottleOfGlue)).toBe(false);
    expect(after.eventHistory[after.eventHistory.length - 1]?.title).toBe('Bottle of Glue');
    const again = geraldDef.onTurnStart!(after);
    expect(again.pieces.get('h1')?.cooldowns[MODIFIER_IDS.gerald]).toBe(2);
  });

  it("Margaret's Feather stops a landing, and the glue goes first", () => {
    const feather = geraldLands([margaretsFeather]);
    expect(feather.pieces.get('h1')?.cooldowns[MODIFIER_IDS.gerald]).toBeUndefined();
    const both = geraldLands([margaretsFeather, bottleOfGlue]);
    expect(relicReady(both, 'white', bottleOfGlue)).toBe(false);
    expect(relicReady(both, 'white', margaretsFeather)).toBe(true);
  });
});

describe('Winter and Bottle of Glue', () => {
  const winter = (relics: string[]) => chessEngine.activateDraftModifiers(
    withRelics(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'h4'), makePiece('bishop', 'white', 'c4'), makePiece('king', 'black', 'a8')]), { white: relics }),
    [{ id: MODIFIER_IDS.winterIsComing, sourceColor: 'white' }],
  );

  it('the first piece to enter the frozen zone does not freeze; the second does', () => {
    let state = chessEngine.applyMove(winter([bottleOfGlue]), move('h4', 'h3', 'white'));
    expect(state.pieces.get('h3')?.cooldowns[MODIFIER_IDS.winterIsComing] ?? 0).toBe(0);
    state = chessEngine.applyMove(state, move('a8', 'b8', 'black'));
    state = chessEngine.applyMove(state, move('c4', 'e6', 'white'));
    expect(state.pieces.get('e6')?.cooldowns[MODIFIER_IDS.winterIsComing] ?? 0).toBeGreaterThan(0);
  });

  it('freezes as normal without the relic', () => {
    const state = chessEngine.applyMove(winter([]), move('h4', 'h3', 'white'));
    expect(state.pieces.get('h3')?.cooldowns[MODIFIER_IDS.winterIsComing] ?? 0).toBeGreaterThan(0);
  });
});

describe("The Birds and Margaret's Feather", () => {
  const birds = (relics: string[]) => chessEngine.activateDraftModifiers(
    withRelics(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'b2'), makePiece('pawn', 'black', 'g7'), makePiece('king', 'black', 'h8')]), { white: relics }),
    [{ id: MODIFIER_IDS.theBirds, sourceColor: null }],
  );
  const playTo = (start: GameState, target: number): GameState => {
    const steps: Record<string, Square> = { a1: 'a2', a2: 'a1', h8: 'h7', h7: 'h8' };
    let state = start;
    while (state.turnNumber < target) {
      const king = Array.from(state.pieces.values()).find(p => p.type === 'king' && p.color === state.turn)!;
      state = chessEngine.applyMove({ ...state, positionHistory: {} }, move(king.square, steps[king.square], state.turn));
    }
    return state;
  };

  it('waves the first flock away, then the next one lands', () => {
    let state = playTo(birds([margaretsFeather]), 13);
    expect(getBarriers(state, 'flock')).toHaveLength(0);
    expect(relicReady(state, 'white', margaretsFeather)).toBe(false);
    state = playTo(state, 25);
    expect(getBarriers(state, 'flock')).toHaveLength(4);
    expect(getBarriers(playTo(birds([]), 13), 'flock')).toHaveLength(4);
  });
});

describe("Pigeon hops and Margaret's Feather", () => {
  function ready(relics: string[]): GameState {
    const pieces = [makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'a8'), makePiece('pigeon', 'black', 'd4', 'p1'), makePiece('rook', 'white', 'e6')];
    const state = withRelics(makeEmptyState(pieces), { white: relics });
    state.activeModifiers = [{ id: MODIFIER_IDS.hatofulGambit, name: 'Hatoful Gambit', activeFor: 'both', sourceColor: 'black' }];
    state.moveHistory = Array.from({ length: PIGEON_HOP_PLIES - 1 }, () => ({ move: move('a2', 'a3', 'white'), pieceMoved: makePiece('pawn', 'white', 'a2'), notation: 'a3' }));
    state.modifierState[MODIFIER_IDS.hatofulGambit] = { plans: { p1: 'e6' } };
    return state;
  }

  it('stops a hop that would take your piece', () => {
    const after = hatofulGambitDef.onPostMove!(ready([margaretsFeather]), move('h1', 'h2', 'white'));
    expect(after.pieces.get('d4')?.id).toBe('p1');
    expect(after.pieces.get('e6')?.type).toBe('rook');
    expect(relicReady(after, 'white', margaretsFeather)).toBe(false);
  });

  it('lets the hop happen without the relic', () => {
    const after = hatofulGambitDef.onPostMove!(ready([]), move('h1', 'h2', 'white'));
    expect(after.pieces.get('e6')?.id).toBe('p1');
  });

  it('is not spent on a hop to an empty square', () => {
    const state = ready([margaretsFeather]);
    state.modifierState[MODIFIER_IDS.hatofulGambit] = { plans: { p1: 'c6' } };
    const after = hatofulGambitDef.onPostMove!(state, move('h1', 'h2', 'white'));
    expect(after.pieces.get('c6')?.id).toBe('p1');
    expect(relicReady(after, 'white', margaretsFeather)).toBe(true);
  });
});

describe('Relics in records', () => {
  it('a replay start carries the relics; a match record with relics is valid', () => {
    expect(startReplayState('r', 1, [], [], { white: [bentPawn] }).relics?.white).toEqual([bentPawn]);
    const record: MatchRecord = {
      v: REPLAY_VERSION, id: 'r', kind: 'bot', startedAt: '', finishedAt: '', players: { white: 'Viktor', black: 'Toby' },
      seat: 'white', prngSeed: 1, modifiers: { white: [], black: [] }, actions: [], status: 'checkmate', winner: 'white',
      timeControl: 'untimed', relics: { white: [bentPawn] },
    };
    expect(isMatchRecord(record)).toBe(true);
    expect(isMatchRecord({ ...record, relics: { white: [3] } })).toBe(false);
  });

  it('a run brings only its match relics', () => {
    let run = startRun({ tower: 1, seed: 5 });
    run = addRelic(addRelic(run, 'gold-star-sticker'), bentPawn);
    expect(matchRelicIds(run)).toEqual([bentPawn]);
  });
});
