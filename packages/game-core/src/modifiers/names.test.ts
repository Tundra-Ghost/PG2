import { describe, expect, it } from 'vitest';
import './index';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';

// One display name per modifier, spelled the same everywhere it is defined.
// The flavor half ("The Berserker") lives in `subtitle`, never in the name.

// Vite (and so Vitest) loads these as plain text; see raw.d.ts.
import bible from '../../../../docs/modifier-bible.md?raw';
import hookModel from '../../../../docs/modifier-hook-model.md?raw';
import balance from '../../../../docs/balance-report.md?raw';

const cards = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

function mismatches(source: string, found: Array<[id: string, name: string]>) {
  return found
    .filter(([id, name]) => cards.has(id) && cards.get(id)!.name !== name)
    .map(([id, name]) => `${source} ${id}: "${name}" should be "${cards.get(id)!.name}"`);
}

describe('modifier names', () => {
  it('never puts a parenthetical in a name or subtitle', () => {
    const names = [
      ...ALL_MODIFIERS.flatMap(card => [card.name, card.subtitle ?? '']),
      ...modifierRegistry.getAll().map(def => def.name),
    ];
    expect(names.filter(name => /[()]/.test(name))).toEqual([]);
  });

  it('gives every card a unique name', () => {
    const seen = new Set<string>();
    const dupes = ALL_MODIFIERS.filter(card => seen.size === seen.add(card.name.toLowerCase()).size).map(card => card.name);
    expect(dupes).toEqual([]);
  });

  it('spells each name the same in the registry, the bible, the hook model and the balance report', () => {
    const grab = (text: string, re: RegExp, prefix = '') =>
      [...text.matchAll(re)].map(m => [prefix + m[1], m[2].trim()] as [string, string]);

    const bibleCards = grab(bible, /^### (MOD-\w+) · (.+)$/gm);
    expect(bibleCards.length).toBe(ALL_MODIFIERS.length);

    const bibleTable = grab(bible, /^\| ([A-E]\d{3}) \| ([^|]+)\|/gm, 'MOD-');
    const hookCards = grab(hookModel, /^### `(MOD-\w+)` (.+)$/gm);
    const balanceRows = grab(balance, /^\| (MOD-\w+) \| ([^|]+)\|/gm);
    // A format change that matches nothing must fail, not pass silently.
    expect(bibleTable.length).toBe(ALL_MODIFIERS.length);
    expect(hookCards.length).toBeGreaterThan(0);
    expect(balanceRows.length).toBeGreaterThan(0);

    const problems = [
      ...mismatches('registry', modifierRegistry.getAll().map(def => [def.id, def.name])),
      ...mismatches('bible heading', bibleCards),
      ...mismatches('bible table', bibleTable),
      ...mismatches('hook model', hookCards),
      ...mismatches('balance report', balanceRows),
    ];
    expect(problems).toEqual([]);
  });

  it('keeps the bible subtitle equal to the card subtitle', () => {
    const fromBible = new Map<string, string>();
    for (const m of bible.matchAll(/^### (MOD-\w+) · .+\n\*\*Subtitle:\*\* (.+?) · /gm)) fromBible.set(m[1], m[2]);
    expect(fromBible.size).toBeGreaterThan(0);
    const wrong = ALL_MODIFIERS.filter(card => (card.subtitle ?? undefined) !== fromBible.get(card.id)).map(card => card.id);
    expect(wrong).toEqual([]);
  });
});
