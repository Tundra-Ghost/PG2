import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { chessEngine } from './ChessEngine';
import { getPigeonBotMove } from './bot';
import { getMagnusBotMove, magnusEvaluate } from './magnus';
import { storyBotMove } from '../story/botMove';
import { gameFacts } from '../achievements/facts';
import { CHECKS } from '../achievements/rules';

const dark = { id: MODIFIER_IDS.darkAndScared, name: 'It\'s Dark And I\'m Scared', activeFor: 'both' as const, sourceColor: null };
const FAST = { depth: 3, timeBudgetMs: Infinity };

describe('Magnus', () => {
  it('mates in one when he can', () => {
    const s = makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('rook', 'white', 'a1'), makePiece('pawn', 'black', 'f7'), makePiece('pawn', 'black', 'g7'), makePiece('pawn', 'black', 'h7'), makePiece('king', 'black', 'g8')]);
    expect(getMagnusBotMove(s, 'white', FAST)).toMatchObject({ from: 'a1', to: 'a8' });
  });

  it('sees a trade through: no queen for a guarded pawn, where a shallow Pigeon grabs it', () => {
    const s = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('pawn', 'black', 'd5'), makePiece('pawn', 'black', 'e6'), makePiece('king', 'black', 'h8')]);
    expect(getPigeonBotMove(s, 'white', { depth: 1 })).toMatchObject({ from: 'd1', to: 'd5' });
    expect(getMagnusBotMove(s, 'white', { depth: 2, timeBudgetMs: Infinity })).not.toMatchObject({ from: 'd1', to: 'd5' });
  });

  it('plays only on his own seat\'s view: he does not grab a piece he cannot see', () => {
    const setup = () => {
      const state = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('rook', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('queen', 'black', 'a8'), makePiece('pawn', 'white', 'b7')]);
      state.turn = 'black';
      return state;
    };
    // In full view he wins material: Qxa1+, or Qxb7+ and a skewer on the first rank that wins the rook too.
    expect(['a1', 'b7']).toContain(getMagnusBotMove(setup(), 'black', FAST)!.to);
    const fogged = setup();
    fogged.activeModifiers = [dark];
    expect(getMagnusBotMove(fogged, 'black', FAST)).not.toMatchObject({ to: 'a1' });
  });

  it('always gives a legal move from the opening, and is seeded', () => {
    const s = chessEngine.getInitialState();
    const a = getMagnusBotMove(s, 'white', FAST)!;
    expect(chessEngine.validateMove(s, a).valid).toBe(true);
    expect(getMagnusBotMove(s, 'white', FAST)).toEqual(a);
  });

  it('never takes much past his budget, even in a busy middlegame with modifiers', () => {
    let s = chessEngine.activateModifiers(chessEngine.getInitialState(), [MODIFIER_IDS.zergRush, MODIFIER_IDS.holdMyBread, MODIFIER_IDS.retaliatorySwipe]);
    for (const [from, to] of [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6']]) {
      s = chessEngine.applyMove(s, { from: from as never, to: to as never, playerColor: s.turn });
    }
    const started = Date.now();
    const move = getMagnusBotMove(s, 'white', { timeBudgetMs: 300 });
    expect(move).toBeTruthy();
    // One quick ply, then the budget: well under a second on CI, never the old unbounded two plies.
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('does not read a fogged enemy King\'s square', () => {
    const at = (k: string) => {
      const state = makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('rook', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('king', 'black', k as never)]);
      state.activeModifiers = [dark];
      return state;
    };
    expect(magnusEvaluate(at('g8'), 'white')).toBe(magnusEvaluate(at('e5'), 'white'));
    // The queen's line to h5 and the a-file: a fogged King on them changes nothing either.
    expect(magnusEvaluate(at('a8'), 'white')).toBe(magnusEvaluate(at('e5'), 'white'));
  });

  it('rates a castled King and the bishop pair', () => {
    const base = [makePiece('king', 'black', 'e8'), makePiece('bishop', 'white', 'c4')];
    const castled = makeEmptyState([makePiece('king', 'white', 'g1'), ...base]);
    const middle = makeEmptyState([makePiece('king', 'white', 'e3'), ...base]);
    // Many pieces: not an endgame, so the King wants shelter.
    for (const s of [castled, middle]) for (const sq of ['a2', 'b2', 'c2', 'f2', 'g2', 'h2']) s.pieces.set(sq as never, makePiece('queen', 'white', sq as never));
    expect(magnusEvaluate(castled, 'white')).toBeGreaterThan(magnusEvaluate(middle, 'white'));
  });

  it('Story opponents can be Magnus; his wins count for Giant Slayer', () => {
    const s = chessEngine.getInitialState();
    expect(storyBotMove(s, 'black', { bot: 'magnus', depth: 2, timeBudgetMs: Infinity })).toBeNull(); // not Black's turn
    expect(storyBotMove(s, 'white', { bot: 'magnus', depth: 2, timeBudgetMs: Infinity })).toBeTruthy();
    const mated = makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('rook', 'white', 'a8'), makePiece('pawn', 'black', 'f7'), makePiece('pawn', 'black', 'g7'), makePiece('pawn', 'black', 'h7'), makePiece('king', 'black', 'g8')]);
    mated.status = 'checkmate';
    mated.turn = 'black';
    const facts = gameFacts(mated, 'white', { opponent: 'bot', matchMode: 'story', bot: 'magnus', result: 'win' })!;
    const check = CHECKS.ach_magnus_slayer;
    expect(check.type).toBe('tally');
    if (check.type === 'tally') expect(check.counts(facts)).toBe(true);
  });
});
