import {
  ALL_MODIFIERS,
  masteryLevel,
  QUIRK_LEVEL,
  quirksFor,
  quirkReady,
  STYLE_LEVEL,
  stylesFor,
  type MasterySave,
} from './gameCoreLite';

/**
 * The level-up list on the result card (docs/design/modifier-upgrades.md 6.1):
 * each drafted card that gained Mastery XP this match, its level, and any Style
 * or Quirk it just opened.
 */
export interface LevelUpRow {
  id: string;
  name: string;
  gained: number;
  /** The card's total Mastery XP after this match (the bar fills up to it from `xp - gained`). */
  xp: number;
  level: number;
  /** True when this match took the card to a new level. */
  leveledUp: boolean;
  /** Picks this match opened: a Style at Mastery 2, a Quirk at Mastery 4. */
  unlocked: ('style' | 'quirk')[];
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
    rows.push({ id, name: card.name, gained: xp, xp: after, level, leveledUp: level > before, unlocked });
  }
  // New picks first, then level-ups, then the most XP.
  return rows.sort((a, b) => b.unlocked.length - a.unlocked.length || Number(b.leveledUp) - Number(a.leveledUp) || b.gained - a.gained || a.name.localeCompare(b.name));
}

/** One line for a row, such as "+6 XP · Mastery 4 · Quirk open". */
export function levelUpLine(row: LevelUpRow): string {
  const parts = [`+${row.gained} XP`, row.leveledUp ? `Mastery ${row.level}!` : `Mastery ${row.level}`];
  if (row.unlocked.includes('style')) parts.push('pick a Style');
  if (row.unlocked.includes('quirk')) parts.push('pick a Quirk');
  return parts.join(' · ');
}
