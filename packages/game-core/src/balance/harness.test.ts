import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { chessEngine } from '../engine/ChessEngine';
import { addCompensationPawns, cardCost, compensation, formatBalanceReport, isFlagged, playBalanceGame, runCardBalance, spendGrantedPoints } from './harness';
import { seededRandom } from '../engine/prng';
import { isSharedDraftModifier } from '../modifiers/scope';

const quick = { bot: 'chick' as const, maxPlies: 30 };

describe('balance harness', () => {
  it('plays a capped game to the end', () => {
    const game = playBalanceGame([MODIFIER_IDS.floorIsLava], 'white', 5, quick);
    expect(game.plies).toBeLessThanOrEqual(30);
    if (game.capped) expect(game.winner).toBeNull();
  });

  it('repeats exactly for the same seed', () => {
    const a = playBalanceGame([MODIFIER_IDS.gerald], 'black', 9, quick);
    const b = playBalanceGame([MODIFIER_IDS.gerald], 'black', 9, quick);
    expect(a).toEqual(b);
  });

  it('sums games for one card and formats a report', () => {
    const result = runCardBalance(MODIFIER_IDS.berserker, { ...quick, games: 4 });
    expect(result.wins + result.losses + result.draws).toBe(4);
    const report = formatBalanceReport([result], new Map([[MODIFIER_IDS.berserker, 'Berserker']]), { ...quick, games: 4 });
    expect(report).toContain('| MOD-');
    expect(report).toContain('Berserker');
  });

  it('flags win rates outside 40% to 60%', () => {
    const base = runCardBalance(null, { ...quick, games: 2 });
    expect(isFlagged({ ...base, winRate: 0.7 })).toBe(true);
    expect(isFlagged({ ...base, winRate: 0.5 })).toBe(false);
    expect(isFlagged({ ...base, winRate: null })).toBe(false);
  });

  it('compensates the other side for a positive cost', () => {
    const cost = cardCost(MODIFIER_IDS.stonks);
    expect(cost).toBeGreaterThan(0);
    expect(compensation([MODIFIER_IDS.stonks], 'white')).toEqual({ color: 'black', pawns: Math.ceil(cost) });
  });

  it('compensates the curse side for a negative cost', () => {
    const cost = cardCost(MODIFIER_IDS.elephantInTheRoom);
    expect(cost).toBeLessThan(0);
    expect(compensation([MODIFIER_IDS.elephantInTheRoom], 'black')).toEqual({ color: 'black', pawns: -cost });
    expect(compensation([], 'white')).toBeNull();
  });

  it('puts compensation pawns on edge squares and skips blocked ones', () => {
    const state = chessEngine.getInitialState();
    state.tiles.set('h6', { square: 'h6', effects: [], isVoid: true });
    state.tiles.set('b6', { square: 'b6', effects: [], isVent: true });
    expect(addCompensationPawns(state, 'black', 3)).toBe(3);
    expect(['a6', 'g6', 'a5'].map(sq => state.pieces.get(sq as never)?.type)).toEqual(['pawn', 'pawn', 'pawn']);
    expect(state.pieces.get('a6' as never)?.color).toBe('black');
    expect(state.pieces.has('h6' as never) || state.pieces.has('b6' as never)).toBe(false);
    // Eight squares, so costs up to the draft budget of 8 fit; a bigger count reports the shortfall.
    expect(addCompensationPawns(chessEngine.getInitialState(), 'white', 7)).toBe(7);
    expect(addCompensationPawns(chessEngine.getInitialState(), 'white', 9)).toBe(8);
  });

  it('gives shared cards no compensation', () => {
    expect(compensation([MODIFIER_IDS.floorIsLava], 'white')).toBeNull();
  });

  it('cost compensation changes games and stays reproducible', () => {
    const opts = { ...quick, maxPlies: 40 };
    const a = runCardBalance(MODIFIER_IDS.stonks, { ...opts, games: 4 });
    const b = runCardBalance(MODIFIER_IDS.stonks, { ...opts, games: 4 });
    expect(a).toEqual(b);
    expect(a.cost).toBe(cardCost(MODIFIER_IDS.stonks));
    expect(a.compPawns).toBe(Math.ceil(a.cost));
    expect(runCardBalance(MODIFIER_IDS.stonks, { ...opts, games: 1, costAware: false }).compPawns).toBe(0);
    const plain = playBalanceGame([MODIFIER_IDS.stonks], 'white', 3, { ...opts, costAware: false });
    const comp = playBalanceGame([MODIFIER_IDS.stonks], 'white', 3, opts);
    expect(plain.extraPawns).toBe(0);
    expect(comp.extraPawns).toBe(Math.ceil(a.cost));
    expect(comp.missingPawns).toBe(0);
  });

  it('spends a curse\'s granted points on legal Owner cards, the same way for the same seed', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const drafted = spendGrantedPoints([MODIFIER_IDS.elephantInTheRoom], seededRandom(seed));
      expect(drafted[0]).toBe(MODIFIER_IDS.elephantInTheRoom);
      const bought = drafted.slice(1);
      expect(bought.length).toBeGreaterThan(0);
      const spent = bought.reduce((sum, id) => sum + cardCost(id), 0);
      // Never more than the curse grants, and nothing that clashes with it or is shared.
      expect(spent).toBeLessThanOrEqual(-cardCost(MODIFIER_IDS.elephantInTheRoom));
      expect(bought.every(id => cardCost(id) > 0 && !isSharedDraftModifier(id))).toBe(true);
      expect(bought).not.toContain(MODIFIER_IDS.holyKnight);
      expect(new Set(drafted).size).toBe(drafted.length);
      expect(spendGrantedPoints([MODIFIER_IDS.elephantInTheRoom], seededRandom(seed))).toEqual(drafted);
    }
    // A card that grants nothing buys nothing.
    expect(spendGrantedPoints([MODIFIER_IDS.stonks], seededRandom(1))).toEqual([MODIFIER_IDS.stonks]);
  });

  it('with spendGrantedPoints, plays the bought cards and pays fewer compensation pawns', () => {
    const opts = { ...quick, maxPlies: 20 };
    const plain = playBalanceGame([MODIFIER_IDS.elephantInTheRoom], 'white', 4, opts);
    const spend = playBalanceGame([MODIFIER_IDS.elephantInTheRoom], 'white', 4, { ...opts, spendGrantedPoints: true });
    expect(plain.drafted).toEqual([MODIFIER_IDS.elephantInTheRoom]);
    expect(plain.extraPawns).toBe(3);
    expect(spend.drafted.length).toBeGreaterThan(1);
    const left = -spend.drafted.reduce((sum, id) => sum + cardCost(id), 0);
    expect(spend.extraPawns).toBe(Math.max(0, Math.ceil(left)));
    expect(Object.keys(spend.cardUse)).toEqual(spend.drafted);
  });
});
