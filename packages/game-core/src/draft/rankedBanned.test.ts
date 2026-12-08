import { describe, expect, it } from 'vitest';
import bible from '../../../../docs/modifier-bible.md?raw';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { createOnlineDraft, draftPick } from './online';
import { getValidOptions, OFFLINE_ONLY, pickBlocker, RANKED_BANNED } from './rules';
import { ALL_MODIFIERS } from '../modifiers/data';

/** Cards whose bible "Modes" line leaves out Ranked: "No Ranked", "except Ranked", or a list without "All" or "Ranked". */
function bibleNotInRanked(): string[] {
  const out: string[] = [];
  for (const block of bible.split(/^### /m).slice(1)) {
    const id = /^(MOD-\w+)/.exec(block)?.[1];
    const modes = /Modes: ([^·*\n]+)/.exec(block)?.[1].trim();
    if (!id || !modes) continue;
    const head = modes.split(/[;.(]/)[0];
    if (/No Ranked|except Ranked/i.test(head) || !/\bAll\b|\bRanked\b/.test(head)) out.push(id);
  }
  return out.sort();
}

const ids = () => new Set([...modifierRegistry.getAll()].map(def => def.id));
const card = (id: string) => ALL_MODIFIERS.find(c => c.id === id)!;

describe('Cards kept out of Ranked', () => {
  it('matches the bible: every card it keeps out of Ranked is banned there, or never online', () => {
    const expected = bibleNotInRanked().filter(id => !OFFLINE_ONLY.includes(id));
    expect([...RANKED_BANNED].sort()).toEqual(expected);
  });

  it('Bandersnatch Protocol: a Ranked draft cannot pick it, a casual one can', () => {
    const id = MODIFIER_IDS.bandersnatch;
    expect(getValidOptions([], [], ids(), { online: true, ranked: true }).map(c => c.id)).not.toContain(id);
    expect(getValidOptions([], [], ids(), { online: true }).map(c => c.id)).toContain(id);
    expect(pickBlocker(card(id), [], [], ids(), 'Your opponent', { online: true, ranked: true })).toBe('Not in Ranked yet.');
    expect(draftPick(createOnlineDraft({ ranked: true }), 'white', id)).toEqual({ ok: false, error: 'Not in Ranked yet.' });
    expect(draftPick(createOnlineDraft(), 'white', id).ok).toBe(true);
  });

  it('every banned card is refused in a Ranked draft and offered in a casual one', () => {
    const ranked = getValidOptions([], [], ids(), { online: true, ranked: true }).map(c => c.id);
    const casual = getValidOptions([], [], ids(), { online: true, streakOn: true, unlimited: true }).map(c => c.id);
    for (const id of RANKED_BANNED) {
      expect(ranked, id).not.toContain(id);
      expect(casual, id).toContain(id);
      expect(draftPick(createOnlineDraft({ ranked: true }), 'white', id), id).toEqual({ ok: false, error: 'Not in Ranked yet.' });
    }
  });
});
