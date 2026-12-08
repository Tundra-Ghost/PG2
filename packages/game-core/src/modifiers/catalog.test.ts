import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS } from './data';
import { modifierRegistry } from './registry';
import { getDraftScope } from './scope';
import { BUDGET, getValidOptions, runRandomDraft } from '../draft/rules';
import { seededRandom } from '../index';
import '../modifiers/index';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const designs = ALL_MODIFIERS.filter(card => !built.has(card.id));

describe('modifier catalogue', () => {
  // The first 100 cards are 20 per category. Cards added after them (Respawn E021, Whack-A-Mole B021) come on top.
  const ADDED: Record<string, number> = { A: 0, B: 1, C: 0, D: 0, E: 1 };
  const TOTAL = 100 + Object.values(ADDED).reduce((a, b) => a + b, 0);

  it('has the first 100 cards at 20 per category, plus the added cards, with unique ids and names', () => {
    expect(ALL_MODIFIERS).toHaveLength(TOTAL);
    for (const cat of ['A', 'B', 'C', 'D', 'E']) {
      expect(ALL_MODIFIERS.filter(card => card.category === cat), cat).toHaveLength(20 + ADDED[cat]);
    }
    expect(new Set(ALL_MODIFIERS.map(card => card.id)).size).toBe(TOTAL);
    expect(new Set(ALL_MODIFIERS.map(card => card.name)).size).toBe(TOTAL);
  });

  it('keeps every card inside the draft limits: cost -3 up to the draft budget, curse 0 to 3', () => {
    for (const card of ALL_MODIFIERS) {
      expect(card.cost, card.id).toBeGreaterThanOrEqual(-3);
      // Slay Queen and Moneyball cost 6 since the 2026-12-08 balance pass; no card may cost more than a whole draft.
      expect(card.cost, card.id).toBeLessThanOrEqual(BUDGET);
      expect(card.curseLevel, card.id).toBeGreaterThanOrEqual(0);
      expect(card.curseLevel, card.id).toBeLessThanOrEqual(3);
    }
  });

  it('prices curses by what they take: every Cursed card grants points', () => {
    for (const card of ALL_MODIFIERS.filter(c => c.category === 'B' && c.curseLevel > 0)) {
      expect(card.cost, card.id).toBeLessThan(0);
    }
  });

  it('gives every design card a scope', () => {
    for (const card of designs) {
      expect(card.scope, card.id).toBeDefined();
      expect(getDraftScope(card.id), card.id).toBe(card.scope === 'shared' ? 'shared' : 'owned');
    }
  });

  it('every card is built', () => {
    expect(designs).toEqual([]);
  });

  it('never offers a card that is not built, even in a full random draft', () => {
    // Every card is built, so stand in a design by leaving one built card out.
    const design = 'MOD-D020';
    const partial = new Set([...built].filter(id => id !== design));
    const offered = getValidOptions([], [], partial, { unlimited: true }).map(card => card.id);
    expect(offered).not.toContain(design);
    expect(offered.length).toBeGreaterThan(0);
    for (let seed = 1; seed <= 25; seed++) {
      const { playerIds, botIds } = runRandomDraft([], [], partial, seededRandom(seed));
      for (const id of [...playerIds, ...botIds]) expect(partial.has(id), id).toBe(true);
    }
  });
});
