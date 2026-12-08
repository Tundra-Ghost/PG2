import type { GameFacts } from '../achievements/facts';
import { modifierOfTheWeek, WEEKLY_MASTERY_BONUS } from './weekly';

/**
 * Mastery (docs/progression.md section 1.1, owner decision 2): a level per card,
 * 1 to 5, earned by using the card well. Just having a card in play earns a
 * little; making it work (its effect fires, its ability captures, you win with
 * it) earns more. About 40 games of typical use reach level 5, fewer for good use.
 *
 * Levels alone never change rules. They unlock flair (frames, titles) and
 * Trinket slots.
 */

/** Total XP for each level, 1 to 5. */
export const MASTERY_LEVELS = [0, 15, 45, 90, 160] as const;
export const MAX_MASTERY = MASTERY_LEVELS.length;

/** XP rules, in one place so they are easy to tune. */
export const MASTERY_XP = {
  /** The card was in your draft in a game that counts. */
  played: 2,
  /** You won that game. */
  win: 2,
  /** The card's effect fired (a match event) at least once. */
  fired: 1,
  /** ...and three or more times. */
  firedOften: 1,
  /** You used its ability (per use, up to `abilityCap` uses). */
  abilityUse: 1,
  abilityCap: 2,
  /** One of your ability uses captured a piece. */
  abilityCapture: 2,
  /** Most one card can earn in one game. */
  perGame: 8,
  /** Most one card can earn in one day. */
  perDay: 24,
  /** Fewest moves each side must make for a game to count. */
  minMoves: 10,
  /** Friend challenges that count per day. */
  challengesPerDay: 3,
  /** A Trinket found again turns into this much XP for its card (section 1.3). */
  duplicate: 5,
} as const;

/**
 * Cards with an ability (a button the player presses). Every other card is
 * passive: its effect is always on, so it counts as fired in every game that
 * counts (owner decision, balance report "Trinkets and Mastery"). Without
 * this, passive cards took about 55 games to Mastery 5 instead of about 40.
 * A test keeps this list in step with the registry.
 */
export const ABILITY_CARDS: ReadonlySet<string> = new Set([
  'MOD-B004', 'MOD-C001', 'MOD-C002', 'MOD-C003', 'MOD-C004', 'MOD-C005', 'MOD-C006', 'MOD-C007',
  'MOD-C008', 'MOD-C009', 'MOD-C010', 'MOD-C011', 'MOD-C012', 'MOD-C013', 'MOD-C014', 'MOD-C016',
  'MOD-C017', 'MOD-C018', 'MOD-C019', 'MOD-C020', 'MOD-D012', 'MOD-E008', 'MOD-E017',
]);

/** True for a card with no ability: it counts as fired whenever it is in play. */
export function isPassiveCard(id: string): boolean {
  return !ABILITY_CARDS.has(id);
}

/** How one drafted card did in one game, from the player's side. */
export interface CardUse {
  /** Match events the card made. */
  events: number;
  /** Ability moves the player made with it. */
  abilityUses: number;
  /** Of those, ones that captured. */
  abilityCaptures: number;
}

export interface MasteryEntry {
  xp: number;
  /** UTC day (YYYY-MM-DD) of `dayXp`. */
  day: string;
  dayXp: number;
}

export interface MasterySave {
  cards: Record<string, MasteryEntry>;
  /** Games already counted, newest last. */
  recentGames: string[];
  /** Friend challenges counted today. */
  challenges: { day: string; count: number };
}

const RECENT = 200;

export function emptyMastery(): MasterySave {
  return { cards: {}, recentGames: [], challenges: { day: '', count: 0 } };
}

/** The level (1 to 5) for a total XP. */
export function masteryLevel(xp: number): number {
  let level = 1;
  MASTERY_LEVELS.forEach((need, index) => {
    if (xp >= need) level = index + 1;
  });
  return level;
}

/** XP into the current level and what the next needs; null at level 5. */
export function masteryProgress(xp: number): { level: number; into: number; need: number } | null {
  const level = masteryLevel(xp);
  if (level >= MAX_MASTERY) return null;
  return { level, into: xp - MASTERY_LEVELS[level - 1], need: MASTERY_LEVELS[level] - MASTERY_LEVELS[level - 1] };
}

/**
 * XP one card earns from one game, before daily caps. A passive card (no
 * ability) always gets the fired bonus; firing three or more times still
 * needs real events.
 */
export function cardGameXp(use: CardUse | undefined, won: boolean, passive = false): number {
  const x = MASTERY_XP;
  let xp = x.played + (won ? x.win : 0);
  if (passive && !(use && use.events > 0)) xp += x.fired;
  if (use) {
    if (use.events > 0) xp += x.fired;
    if (use.events >= 3) xp += x.firedOften;
    xp += Math.min(use.abilityUses, x.abilityCap) * x.abilityUse;
    if (use.abilityCaptures > 0) xp += x.abilityCapture;
  }
  return Math.min(xp, x.perGame);
}

/** Why a game gives no Mastery, or null when it counts. */
export function masteryBlocker(facts: GameFacts): string | null {
  if (!facts.drafted?.length) return 'no draft';
  if (facts.opponent === 'local') return 'local game';
  if (facts.myMoves < MASTERY_XP.minMoves || (facts.theirMoves ?? MASTERY_XP.minMoves) < MASTERY_XP.minMoves) return 'too short';
  return null;
}

export interface MasteryUpdate {
  save: MasterySave;
  /** XP each card gained. */
  gained: Record<string, number>;
  /** Cards that reached a new level, with the level. */
  levelUps: Record<string, number>;
}

/** Counts one finished game. A game already counted, or one that does not count, changes nothing. */
export function applyMasteryGame(save: MasterySave, facts: GameFacts, now = new Date().toISOString()): MasteryUpdate {
  const none = { save, gained: {}, levelUps: {} };
  if (save.recentGames.includes(facts.gameId) || masteryBlocker(facts)) return none;
  const day = now.slice(0, 10);
  let challenges = save.challenges;
  if (facts.friendChallenge) {
    const count = challenges.day === day ? challenges.count : 0;
    if (count >= MASTERY_XP.challengesPerDay) return none;
    challenges = { day, count: count + 1 };
  }
  const cards = { ...save.cards };
  const gained: Record<string, number> = {};
  const levelUps: Record<string, number> = {};
  // Modifier of the Week: a win with the featured card earns it 25% more (rounded), within the day's cap.
  const featured = facts.result === 'win' ? modifierOfTheWeek(now) : null;
  for (const id of new Set(facts.drafted)) {
    const entry = cards[id] ?? { xp: 0, day, dayXp: 0 };
    const dayXp = entry.day === day ? entry.dayXp : 0;
    const base = cardGameXp(facts.cardUse?.[id], facts.result === 'win', isPassiveCard(id));
    const earned = id === featured ? Math.round(base * WEEKLY_MASTERY_BONUS) : base;
    const xp = Math.min(earned, MASTERY_XP.perDay - dayXp);
    if (xp <= 0) continue;
    cards[id] = { xp: entry.xp + xp, day, dayXp: dayXp + xp };
    gained[id] = xp;
    const before = masteryLevel(entry.xp);
    const after = masteryLevel(entry.xp + xp);
    if (after > before) levelUps[id] = after;
  }
  const recentGames = [...save.recentGames, facts.gameId].slice(-RECENT);
  return { save: { cards, recentGames, challenges }, gained, levelUps };
}

/**
 * A Trinket found again: its card gains `MASTERY_XP.duplicate` XP, within the day's cap.
 * `key` names the find (a Story drop is `drop:<seed>:<match>`), so the same find counts once.
 */
export function applyDuplicateXp(save: MasterySave, card: string, key: string, now = new Date().toISOString()): MasteryUpdate {
  const none = { save, gained: {}, levelUps: {} };
  if (save.recentGames.includes(key)) return none;
  const day = now.slice(0, 10);
  const entry = save.cards[card] ?? { xp: 0, day, dayXp: 0 };
  const dayXp = entry.day === day ? entry.dayXp : 0;
  const xp = Math.min(MASTERY_XP.duplicate, MASTERY_XP.perDay - dayXp);
  const recentGames = [...save.recentGames, key].slice(-RECENT);
  if (xp <= 0) return { save: { ...save, recentGames }, gained: {}, levelUps: {} };
  const before = masteryLevel(entry.xp);
  const after = masteryLevel(entry.xp + xp);
  return {
    save: { ...save, cards: { ...save.cards, [card]: { xp: entry.xp + xp, day, dayXp: dayXp + xp } }, recentGames },
    gained: { [card]: xp },
    levelUps: after > before ? { [card]: after } : {},
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeMastery(raw: unknown, isCard: (id: string) => boolean): MasterySave {
  const source = isRecord(raw) ? raw : {};
  const save = emptyMastery();
  if (isRecord(source.cards)) {
    for (const [id, entry] of Object.entries(source.cards)) {
      if (!isCard(id) || !isRecord(entry)) continue;
      const day = typeof entry.day === 'string' && DAY.test(entry.day) ? entry.day : '';
      save.cards[id] = { xp: count(entry.xp), day, dayXp: Math.min(count(entry.dayXp), MASTERY_XP.perDay) };
    }
  }
  if (Array.isArray(source.recentGames)) {
    save.recentGames = source.recentGames.filter((id): id is string => typeof id === 'string' && id.length <= 80).slice(-RECENT);
  }
  if (isRecord(source.challenges) && typeof source.challenges.day === 'string' && DAY.test(source.challenges.day)) {
    save.challenges = { day: source.challenges.day, count: count(source.challenges.count) };
  }
  return save;
}

/**
 * Joins two Mastery saves. Each card keeps the side with more XP (never the sum,
 * so the same games are not counted twice).
 */
export function mergeMastery(base: MasterySave, incoming: MasterySave): MasterySave {
  const cards = { ...base.cards };
  for (const [id, entry] of Object.entries(incoming.cards)) {
    if (!cards[id] || entry.xp > cards[id].xp) cards[id] = entry;
  }
  const recentGames = [...new Set([...base.recentGames, ...incoming.recentGames])].slice(-RECENT);
  const challenges =
    base.challenges.day > incoming.challenges.day ? base.challenges
    : incoming.challenges.day > base.challenges.day ? incoming.challenges
    : { day: base.challenges.day, count: Math.max(base.challenges.count, incoming.challenges.count) };
  return { cards, recentGames, challenges };
}

/** Cards at or above a level. */
export function cardsAtLevel(save: MasterySave, level: number): string[] {
  return Object.entries(save.cards).filter(([, entry]) => masteryLevel(entry.xp) >= level).map(([id]) => id);
}
