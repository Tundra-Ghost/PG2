import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { createOnlineDraft, draftFinish, draftPick, draftRandom, isDraftComplete, type OnlineDraft } from './online';
import { BUDGET, MAX_COUNT, MAX_PER_CATEGORY, getSelectedCards, getValidOptions } from './rules';
import { seededRandom } from '../engine/prng';
import { modifierRegistry } from '../modifiers/registry';

function pick(draft: OnlineDraft, color: 'white' | 'black', id: string): OnlineDraft {
  const result = draftPick(draft, color, id);
  if (!result.ok) throw new Error(result.error);
  return result.draft;
}

describe('online draft', () => {
  it('starts with white to pick and alternates', () => {
    let draft = createOnlineDraft();
    expect(draft.turn).toBe('white');
    draft = pick(draft, 'white', MODIFIER_IDS.gerald);
    expect(draft.turn).toBe('black');
    draft = pick(draft, 'black', MODIFIER_IDS.berserker);
    expect(draft.turn).toBe('white');
    expect(draft.picks).toEqual({ white: [MODIFIER_IDS.gerald], black: [MODIFIER_IDS.berserker] });
  });

  it('rejects out-of-turn, unknown and rule-breaking picks', () => {
    const draft = createOnlineDraft();
    expect(draftPick(draft, 'black', MODIFIER_IDS.gerald)).toEqual({ ok: false, error: 'Not your pick.' });
    expect(draftPick(draft, 'white', 'MOD-NOPE')).toEqual({ ok: false, error: 'Unknown modifier.' });

    // A shared modifier can only be claimed once.
    const claimed = pick(draft, 'white', MODIFIER_IDS.floorIsLava);
    const result = draftPick(claimed, 'black', MODIFIER_IDS.floorIsLava);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/already claimed/);
  });

  it('lets one side finish early while the other keeps picking', () => {
    let draft = pick(createOnlineDraft(), 'white', MODIFIER_IDS.gerald);
    const finished = draftFinish(draft, 'black');
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    draft = finished.draft;
    expect(draft.turn).toBe('white');
    draft = pick(draft, 'white', MODIFIER_IDS.berserker);
    expect(draft.turn).toBe('white');

    const whiteDone = draftFinish(draft, 'white');
    expect(whiteDone.ok && isDraftComplete(whiteDone.draft)).toBe(true);
    expect(draftFinish(draft, 'black')).toEqual({ ok: false, error: 'Your draft is already done.' });
  });

  it('ends on its own when neither side has a legal pick left', () => {
    let draft = createOnlineDraft();
    for (let i = 0; i < 40 && draft.turn; i++) {
      const side = draft.turn;
      const ids = Object.values(MODIFIER_IDS).filter(id => draftPick(draft, side, id).ok);
      draft = pick(draft, side, ids[0]!);
    }
    expect(isDraftComplete(draft)).toBe(true);
    expect(draft.done).toEqual({ white: true, black: true });
  });
});

describe('online draft: Random', () => {
  const implemented = new Set(modifierRegistry.getAll().map(def => def.id));

  function legal(draft: OnlineDraft) {
    for (const own of ['white', 'black'] as const) {
      const cards = getSelectedCards(draft.picks[own]);
      expect(cards.length).toBeLessThanOrEqual(MAX_COUNT);
      expect(cards.reduce((sum, c) => sum + c.cost, 0)).toBeLessThanOrEqual(BUDGET);
      for (const category of 'ABCDE') {
        expect(cards.filter(c => c.category === category).length).toBeLessThanOrEqual(MAX_PER_CATEGORY);
      }
      expect(new Set(draft.picks[own]).size).toBe(draft.picks[own].length);
      expect(draft.picks[own].every(id => implemented.has(id))).toBe(true);
    }
  }

  it('picks for a Random side on each of its turns and leaves the person their turn', () => {
    const result = draftRandom(createOnlineDraft(), 'white', seededRandom(3));
    if (!result.ok) throw new Error(result.error);
    expect(result.draft.random?.white).toBe(true);
    expect(result.draft.picks.white).toHaveLength(1);
    expect(result.draft.turn).toBe('black');
    legal(result.draft);
  });

  it('fills both drafts within budget and match conflicts when both sides go Random', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const random = seededRandom(seed);
      const first = draftRandom(createOnlineDraft(), 'black', random);
      if (!first.ok) throw new Error(first.error);
      const both = draftRandom(first.draft, 'white', random);
      if (!both.ok) throw new Error(both.error);
      expect(isDraftComplete(both.draft)).toBe(true);
      legal(both.draft);
      // Done only when no legal pick was left.
      expect(getValidOptions(both.draft.picks.white, both.draft.picks.black, implemented, { online: true })).toEqual([]);
      expect(getValidOptions(both.draft.picks.black, both.draft.picks.white, implemented, { online: true })).toEqual([]);
    }
  });

  it('respects the other side: never claims a shared card or a match conflict', () => {
    const draft = pick(createOnlineDraft(), 'white', MODIFIER_IDS.tideGoesIn);
    for (let seed = 1; seed <= 30; seed++) {
      const result = draftRandom(draft, 'black', seededRandom(seed));
      if (!result.ok) throw new Error(result.error);
      expect(result.draft.picks.black).not.toContain(MODIFIER_IDS.tideGoesIn);
      expect(result.draft.picks.black).not.toContain(MODIFIER_IDS.thisIsMySwamp);
    }
  });

  it('refuses Random twice or after Done', () => {
    const on = draftRandom(createOnlineDraft(), 'black', seededRandom(1));
    if (!on.ok) throw new Error(on.error);
    expect(draftRandom(on.draft, 'black', seededRandom(1))).toEqual({ ok: false, error: 'Random is already on.' });
    const done = draftFinish(createOnlineDraft(), 'white');
    if (!done.ok) throw new Error(done.error);
    expect(draftRandom(done.draft, 'white', seededRandom(1))).toEqual({ ok: false, error: 'Your draft is already done.' });
  });
});
