import {
  ALL_MODIFIERS,
  masteryLevel,
  masteryProgress,
  QUIRK_LEVEL,
  quirksFor,
  quirkReady,
  STYLE_LEVEL,
  stylesFor,
  type MasterySave,
} from './gameCoreLite';
import type { MasteryGainView } from '@pigeon-chess/game-core';

/**
 * The level-up list on the result card (docs/design/modifier-upgrades.md 6.1):
 * each drafted card that gained Mastery XP this match, its level, and any Style
 * or Quirk it just opened.
 */
export interface LevelUpRow {
  id: string;
  name: string;
  gained: number;
  level: number;
  /** True when this match took the card to a new level. */
  leveledUp: boolean;
  /** Picks this match opened: a Style at Mastery 2, a Quirk at Mastery 4. */
  unlocked: ('style' | 'quirk')[];
  /**
   * The bar to the next Mastery after this match, as in the Scrapbook: XP into the level, what the
   * next needs, and how much of `into` this match added (all of it on a level-up). Null at Mastery 5.
   */
  progress: { into: number; need: number; gainedHere: number } | null;
  /** The card's total Mastery XP after this match (before it: xp - gained), for the bar's fill animation. */
  xp: number;
}

/** The list for one match: `gained` from the Mastery update, `mastery` the save after it. */
export function levelUpRows(gained: Record<string, number>, mastery: MasterySave): LevelUpRow[] {
  const rows: LevelUpRow[] = [];
  for (const [id, xp] of Object.entries(gained)) {
    if (xp <= 0) continue;
    const card = ALL_MODIFIERS.find(c => c.id === id);
    if (!card) continue;
    const after = mastery.cards[id]?.xp ?? xp;
    const level = masteryLevel(after);
    const before = masteryLevel(Math.max(0, after - xp));
    const unlocked: ('style' | 'quirk')[] = [];
    if (before < STYLE_LEVEL && level >= STYLE_LEVEL && stylesFor(id).length > 0) unlocked.push('style');
    if (before < QUIRK_LEVEL && level >= QUIRK_LEVEL && quirksFor(id).some(quirk => quirkReady(quirk.id))) unlocked.push('quirk');
    const bar = masteryProgress(after);
    const progress = bar ? { into: bar.into, need: bar.need, gainedHere: Math.min(xp, bar.into) } : null;
    rows.push({ id, name: card.name, gained: xp, level, leveledUp: level > before, unlocked, progress, xp: after });
  }
  // New picks first, then level-ups, then the most XP.
  return rows.sort((a, b) => b.unlocked.length - a.unlocked.length || Number(b.leveledUp) - Number(a.leveledUp) || b.gained - a.gained || a.name.localeCompare(b.name));
}

/**
 * The list for an online or 2v1 match, from the server's view of this seat's gain (#990).
 * None from an older server that does not send it.
 */
export function levelUpRowsFromGain(gain: MasteryGainView | null | undefined): LevelUpRow[] {
  if (!gain) return [];
  const cards = Object.fromEntries(Object.entries(gain.xp).map(([id, xp]) => [id, { xp, day: '', dayXp: 0 }]));
  return levelUpRows(gain.gained, { cards, recentGames: [], challenges: { day: '', count: 0 } });
}

/** One line for a row, such as "+6 XP · Mastery 4 · pick a Quirk", or "+5 XP · Mastery 5 · Max" at the top. */
export function levelUpLine(row: LevelUpRow): string {
  const parts = [`+${row.gained} XP`, row.leveledUp ? `Mastery ${row.level}!` : `Mastery ${row.level}`];
  // The top level: the full bar reads as done.
  if (row.progress === null) parts.push('Max');
  if (row.unlocked.includes('style')) parts.push('pick a Style');
  if (row.unlocked.includes('quirk')) parts.push('pick a Quirk');
  return parts.join(' · ');
}

/**
 * The bar for a row while its XP counts up (the animator's shownXp; row.xp when still): the level shown,
 * XP into it and what it needs, and how much of that was there before this match. Null at Mastery 5.
 */
export function masteryBarAt(row: Pick<LevelUpRow, 'xp' | 'gained'>, shownXp = row.xp): { level: number; into: number; need: number; beforeInto: number } | null {
  const p = masteryProgress(shownXp);
  if (!p) return null;
  const levelStart = shownXp - p.into;
  const beforeInto = Math.max(0, Math.min(p.into, row.xp - row.gained - levelStart));
  return { level: p.level, into: p.into, need: p.need, beforeInto };
}
