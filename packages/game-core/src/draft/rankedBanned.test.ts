import { describe, expect, it } from 'vitest';
import bible from '../../../../docs/modifier-bible.md?raw';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { createOnlineDraft, draftPick } from './online';
import { getValidOptions, OFFLINE_ONLY, pickBlocker, RANKED_BANNED } from './rules';
import { ALL_MODIFIERS } from '../modifiers/data';

/** Wordings that keep a card out of Ranked. A Modes line with neither "All" nor "Ranked" (e.g. "Casual, Story") does too. */
const NOT_RANKED = /No Ranked|not Ranked|except Ranked|but Ranked|Unranked/i;

/** Cards whose bible "Modes" line leaves out Ranked, with whether it is Season 1 only ("except Ranked S1"). */
function bibleModes(): { id: string; later: boolean }[] {
  const out: { id: string; later: boolean }[] = [];
  for (const block of bible.split(/^### /m).slice(1)) {
    const id = /^(MOD-\w+)/.exec(block)?.[1];
    const modes = /Modes: ([^·*\n]+)/.exec(block)?.[1].trim();
    if (!id || !modes) continue;
    const head = modes.split(/[;.(]/)[0];
    if (NOT_RANKED.test(head) || !/\bAll\b|\bRanked\b/.test(head)) out.push({ id, later: /Ranked S1/.test(head) });
  }
  return out;
}

const bibleNotInRanked = () => bibleModes().map(m => m.id).sort();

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
    expect(pickBlocker(card(id), [], [], ids(), 'Your opponent', { online: true, ranked: true })).toBe('Not in Ranked.');
    expect(draftPick(createOnlineDraft({ ranked: true }), 'white', id)).toEqual({ ok: false, error: 'Not in Ranked.' });
    expect(draftPick(createOnlineDraft(), 'white', id).ok).toBe(true);
  });

  it('every banned card is refused in a Ranked draft and offered in a casual one', () => {
    const ranked = getValidOptions([], [], ids(), { online: true, ranked: true }).map(c => c.id);
    const casual = getValidOptions([], [], ids(), { online: true, streakOn: true, unlimited: true }).map(c => c.id);
    for (const id of RANKED_BANNED) {
      expect(ranked, id).not.toContain(id);
      expect(casual, id).toContain(id);
      const later = bibleModes().find(m => m.id === id)?.later;
      // "yet" only where the bible plans Ranked after Season 1.
      expect(draftPick(createOnlineDraft({ ranked: true }), 'white', id), id).toEqual({ ok: false, error: later ? 'Not in Ranked yet.' : 'Not in Ranked.' });
    }
  });
});
