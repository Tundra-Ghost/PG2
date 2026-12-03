import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MASTERY_XP } from '../collection/mastery';
import { playBalanceGame } from './harness';
import { gamesToMaster, harnessGameXp, runTrinketPair, trinketFlags } from './trinkets';

const quick = { bot: 'chick' as const, maxPlies: 30 };

describe('Trinket balance harness', () => {
  it('plays each seed with and without the Trinket', () => {
    const r = runTrinketPair('trinket:warm_up', { ...quick, games: 2 });
    expect(r.card).toBe('MOD-C009');
    expect(r.base.wins + r.base.losses + r.base.draws).toBe(2);
    expect(r.with.wins + r.with.losses + r.with.draws).toBe(2);
    expect(r.changed).toBeLessThanOrEqual(2);
  });

  it('puts the Trinket on the card side only', () => {
    const game = playBalanceGame(['MOD-C009'], 'black', 3, { ...quick, relics: ['trinket:warm_up'] });
    expect(game.cardUse['MOD-C009']).toBeDefined();
    expect(game.moves.white + game.moves.black).toBe(game.plies);
  });

  it('flags a big move or a pair outside 40% to 60%', () => {
    const tally = (wins: number, losses: number) => ({ wins, losses, draws: 0, abilityUses: 0, events: 0 });
    const base = { trinket: 't', card: 'c', games: 100, changed: 0 };
    expect(trinketFlags({ ...base, base: tally(50, 50), with: tally(52, 48) })).toEqual([]);
    expect(trinketFlags({ ...base, base: tally(50, 50), with: tally(58, 42) })).toEqual(['moves win rate > 5 points']);
    expect(trinketFlags({ ...base, base: tally(60, 40), with: tally(62, 38) })).toEqual(['pair outside 40-60%']);
  });

  it('gives no XP for a game under the move minimum', () => {
    const game = playBalanceGame(['MOD-A002'], 'white', 1, { ...quick, maxPlies: 6 });
    expect(harnessGameXp(game, 'MOD-A002', 'white')).toBe(0);
  });

  it('counts games to Mastery 5 under the daily cap', () => {
    expect(gamesToMaster([4], 3)).toEqual({ games: 40, days: 14 });
    // 8 XP a game hits the 24 a day cap after 3 games, so 30 games a day still takes 7 days.
    const farmed = gamesToMaster([MASTERY_XP.perGame], 30);
    expect(farmed.days).toBe(7);
  });
});
