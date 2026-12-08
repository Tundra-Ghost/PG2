import { ALL_MODIFIERS, MASTERY_LEVELS, MAX_MASTERY } from '@pigeon-chess/game-core';
import { readProgression, writeProgression, type SavedProgression } from './progression';
import { emptyProgression } from './gameCoreLite';

/**
 * Dev builds only (main.tsx loads this file only when `import.meta.env.DEV`): a playtest
 * shortcut to a card's Mastery level, so Mastery-gated things (Quirks, Styles, flair) can be
 * checked without playing dozens of games.
 *
 *   ?devMastery=MOD-C009:4                one card by id
 *   ?devMastery=yeet:5,dirt-hut:3         by name (case and spaces/dashes ignored), several at once
 *
 * It writes this browser's progression save only. A signed-in account's Mastery lives on the
 * server and is never changed: the next sync replaces this copy.
 */
export interface DevMasteryPick {
  card: string;
  level: number;
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The picks in `?devMastery=`. Null in a production build (`dev` false) or with nothing valid. */
export function parseDevMastery(search: string, dev: boolean): DevMasteryPick[] | null {
  if (!dev) return null;
  const raw = new URLSearchParams(search).get('devMastery');
  if (!raw) return null;
  const picks: DevMasteryPick[] = [];
  for (const part of raw.split(',')) {
    const at = part.lastIndexOf(':');
    if (at < 0) continue;
    const name = part.slice(0, at).trim();
    const level = Number(part.slice(at + 1));
    if (!Number.isInteger(level) || level < 1 || level > MAX_MASTERY) continue;
    const card = ALL_MODIFIERS.find(def => def.id.toLowerCase() === name.toLowerCase() || slug(def.name) === slug(name));
    if (card) picks.push({ card: card.id, level });
  }
  return picks.length ? picks : null;
}

/** The save with each picked card set to exactly the XP its level needs. */
export function withDevMastery(saved: SavedProgression | null, picks: readonly DevMasteryPick[]): SavedProgression {
  const base = saved ?? { owner: null, save: emptyProgression() };
  const cards = { ...base.save.mastery.cards };
  for (const { card, level } of picks) cards[card] = { xp: MASTERY_LEVELS[level - 1], day: '', dayXp: 0 };
  return { ...base, save: { ...base.save, mastery: { ...base.save.mastery, cards } } };
}

/** Applies `?devMastery=` to this browser's save. True when something changed. */
export function applyDevMastery(search = window.location.search, dev = import.meta.env.DEV): boolean {
  const picks = parseDevMastery(search, dev);
  if (!picks) return false;
  writeProgression(withDevMastery(readProgression(), picks));
  console.info('[dev] Mastery set:', picks.map(p => `${p.card} level ${p.level}`).join(', '));
  return true;
}
