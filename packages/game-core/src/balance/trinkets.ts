import type { Color } from '../engine/types';
import { TRINKETS } from '../collection/trinkets';
import { cardGameXp, isPassiveCard, MASTERY_LEVELS, MASTERY_XP } from '../collection/mastery';
import { playBalanceGame, type BalanceOptions, type GameResult } from './harness';

/**
 * Trinket balance (docs/progression.md build plan 15): each Trinket on its card
 * against the base card, same seeds, card side alternating. Bots are
 * deterministic for a seed, so the two runs only split where the Trinket
 * changed something; `changed` counts those games.
 */

export interface PairedResult {
  trinket: string;
  card: string;
  games: number;
  base: SideTally;
  with: SideTally;
  /** Games whose result differs between the two runs. */
  changed: number;
}

export interface SideTally {
  wins: number;
  losses: number;
  draws: number;
  /** Ability moves by the card side, per game. */
  abilityUses: number;
  /** Match events of the card, per game. */
  events: number;
}

const outcome = (game: GameResult, side: Color) => (game.winner === side ? 'W' : game.winner ? 'L' : 'D');

function tally(games: { game: GameResult; side: Color }[], card: string): SideTally {
  const t: SideTally = { wins: 0, losses: 0, draws: 0, abilityUses: 0, events: 0 };
  for (const { game, side } of games) {
    const o = outcome(game, side);
    if (o === 'W') t.wins++;
    else if (o === 'L') t.losses++;
    else t.draws++;
    t.abilityUses += game.cardUse[card]?.abilityUses ?? 0;
    t.events += game.cardUse[card]?.events ?? 0;
  }
  t.abilityUses /= games.length || 1;
  t.events /= games.length || 1;
  return t;
}

/** Plays `games` seeds of a card with and without one Trinket. */
export function runTrinketPair(trinketId: string, options: BalanceOptions = {}): PairedResult {
  const item = TRINKETS.find(t => t.id === trinketId);
  if (!item?.card) throw new Error(`${trinketId} is not a card Trinket`);
  const { games = 20, seed = 1 } = options;
  const base: { game: GameResult; side: Color }[] = [];
  const withT: { game: GameResult; side: Color }[] = [];
  let changed = 0;
  for (let n = 0; n < games; n++) {
    const side: Color = n % 2 === 0 ? 'white' : 'black';
    const a = playBalanceGame([item.card], side, seed + n, { ...options, relics: [] });
    const b = playBalanceGame([item.card], side, seed + n, { ...options, relics: [trinketId] });
    if (outcome(a, side) !== outcome(b, side)) changed++;
    base.push({ game: a, side });
    withT.push({ game: b, side });
  }
  return { trinket: trinketId, card: item.card, games, base: tally(base, item.card), with: tally(withT, item.card), changed };
}

/** Wins over decided games, or null. */
export const winRate = (t: SideTally) => (t.wins + t.losses ? t.wins / (t.wins + t.losses) : null);
/** Points per game (draw = half). */
export const score = (t: SideTally) => (t.wins + t.draws / 2) / (t.wins + t.losses + t.draws || 1);

/** Flags from the plan: a Trinket that moves its card more than 5 points, or a pair outside 40% to 60%. */
export function trinketFlags(r: PairedResult): string[] {
  const flags: string[] = [];
  const a = winRate(r.base);
  const b = winRate(r.with);
  if (a !== null && b !== null && Math.abs(b - a) > 0.05) flags.push('moves win rate > 5 points');
  if (b !== null && (b < 0.4 || b > 0.6)) flags.push('pair outside 40-60%');
  return flags;
}

/** Mastery XP one card earned in one harness game. */
export function harnessGameXp(game: GameResult, card: string, side: Color): number {
  const other: Color = side === 'white' ? 'black' : 'white';
  if (game.moves[side] < MASTERY_XP.minMoves || game.moves[other] < MASTERY_XP.minMoves) return 0;
  return cardGameXp(game.cardUse[card], game.winner === side, isPassiveCard(card));
}

/**
 * Games to Mastery 5 for a player who plays the card `perDay` games a day,
 * with XP per game drawn in order from `xps` (cycled). The daily cap applies.
 */
export function gamesToMaster(xps: number[], perDay: number): { games: number; days: number } {
  const goal = MASTERY_LEVELS[MASTERY_LEVELS.length - 1];
  let total = 0;
  let games = 0;
  let days = 0;
  while (total < goal && xps.length && games < 10_000) {
    days++;
    let today = 0;
    for (let g = 0; g < perDay && total < goal; g++) {
      const xp = Math.min(xps[games % xps.length], MASTERY_XP.perDay - today);
      today += xp;
      total += xp;
      games++;
    }
  }
  return { games, days };
}
