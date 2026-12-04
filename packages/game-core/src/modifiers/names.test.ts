import { describe, expect, it } from 'vitest';
import './index';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';
import { MODIFIER_IDS } from './ids';

// One display name per modifier, spelled the same everywhere it is defined.
// The flavor half ("The Berserker") lives in `subtitle`, never in the name.

// Vite (and so Vitest) loads these as plain text; see raw.d.ts.
import bible from '../../../../docs/modifier-bible.md?raw';
import hookModel from '../../../../docs/modifier-hook-model.md?raw';
import balance from '../../../../docs/balance-report.md?raw';
import sfxList from '../../../../docs/audio/sfx-list.md?raw';

// Every doc in the repo, and every test that builds a modifier by hand.
const docs = import.meta.glob(['../../../../docs/**/*.md', '../../../../TODO.md'], { query: '?raw', import: 'default', eager: true });
const tests = import.meta.glob(['../../src/**/*.test.ts', '../../../../game/src/**/*.test.ts', '../../../../apps/server/src/**/*.test.ts'], { query: '?raw', import: 'default', eager: true });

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

  it('spells each name the same wherever a doc pairs it with its id', () => {
    const problems: string[] = [];
    // [pattern, which group is the id, which is the name, least matches expected]
    // Plain "Name (A001)" is left out on purpose: docs also use nicknames that way, like "Lava (A002)".
    const patterns: Array<[RegExp, number, number, number]> = [
      [/^\| `?(?:MOD-)?([A-E]\d{3})`? \| ([^|]+)\|/gm, 1, 2, 240], // table row: | MOD-A001 | Name |
      [/^\| (?:MOD-)?([A-E]\d{3}) ([^|`]+?) \|/gm, 1, 2, 5], // one cell: | A005 Name |
      [/^#+ `?(MOD-[A-E]\d{3})`?(?: ·)? (.+)$/gm, 1, 2, 110], // heading: ### MOD-A001 · Name
      [/\*\*([^*]+)\*\* \((?:MOD-)?([A-E]\d{3})\)/g, 2, 1, 3], // **Name** (A001)
      [/^\s*- \[[ x]\] (MOD-[A-E]\d{3}) (.+?)(?: \(|$)/gm, 1, 2, 15], // checklist: - [x] MOD-A001 Name (notes)
    ];
    for (const [re, idGroup, nameGroup, least] of patterns) {
      let count = 0;
      for (const [path, text] of Object.entries(docs)) {
        for (const m of text.matchAll(re)) {
          const id = m[idGroup].startsWith('MOD-') ? m[idGroup] : `MOD-${m[idGroup]}`;
          const card = cards.get(id);
          const name = m[nameGroup].trim().replace(/^\*\*(.*)\*\*$/, '$1');
          count++;
          if (!card) problems.push(`${path}: ${id} is not a card`);
          else if (card.name !== name) problems.push(`${path}: ${id} "${name}" should be "${card.name}"`);
        }
      }
      expect(count, `matches for ${re}`).toBeGreaterThanOrEqual(least);
    }
    expect(problems).toEqual([]);
  });

  it('lists every card once, by its exact name, in the sound list', () => {
    const section = sfxList.slice(sfxList.indexOf('#### A. Board Mutations'), sfxList.indexOf('\n## 6.'));
    const rows = [...section.matchAll(/^\| \[[ x]\] \| ([^`|][^|]*)\|/gm)].map(m => m[1].trim());
    expect(rows.filter(name => !ALL_MODIFIERS.some(card => card.name === name))).toEqual([]);
    expect([...rows].sort()).toEqual(ALL_MODIFIERS.map(card => card.name).sort());
  });

  it('uses the real name when a test builds a modifier by id', () => {
    const problems: string[] = [];
    const known = MODIFIER_IDS as Record<string, string>;
    let count = 0;
    for (const [path, text] of Object.entries(tests)) {
      // Local constants such as `const WINTER = MODIFIER_IDS.winterIsComing` or `= 'MOD-A004'`.
      const local = new Map<string, string>();
      for (const m of text.matchAll(/\bconst (\w+)\s*=\s*(?:'(MOD-[A-Z]\d{3})'|MODIFIER_IDS\.(\w+))/g)) {
        local.set(m[1], m[2] ?? known[m[3]]);
      }
      const re = /\bid:\s*(?:'(MOD-[A-Z]\d{3})'|MODIFIER_IDS\.(\w+)|([A-Za-z_]\w*)),\s*name:\s*(['"`])((?:(?!\4)[^\\]|\\.)*)\4/g;
      for (const m of text.matchAll(re)) {
        if (m[3] && !local.has(m[3])) continue; // some other id, not a card
        const id = m[1] ?? (m[2] ? known[m[2]] : local.get(m[3]));
        const name = m[5].replace(/\\(['"`])/g, '$1');
        count++;
        const card = cards.get(id ?? '');
        if (!card) problems.push(`${path}: ${m[1] ?? m[2] ?? m[3]} is not a card`);
        else if (card.name !== name) problems.push(`${path}: ${id} "${name}" should be "${card.name}"`);
      }
    }
    expect(count).toBeGreaterThan(60);
    expect(problems).toEqual([]);
  });
});
