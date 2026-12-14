import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, MODIFIER_IDS, isSharedDraftModifier, modifierRegistry } from '../index';
import { TIMED_EVENT_CARDS } from '../modifiers/definitions/crystal-ball';
import { BUDGET, FOG_CARDS, MAX_COUNT, MAX_PER_CATEGORY, getSelectedCards, getValidOptions, pickBlocker, runRandomDraft } from './rules';

const implemented = new Set(modifierRegistry.getAll().map(mod => mod.id));

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('runRandomDraft', () => {
  it('fills both drafts within the rules until no pick is left', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { playerIds, botIds } = runRandomDraft([], [], implemented, seeded(seed));
      for (const [own, other] of [[playerIds, botIds], [botIds, playerIds]]) {
        const cards = getSelectedCards(own);
        expect(own.length).toBeGreaterThan(0);
        expect(own.length).toBeLessThanOrEqual(MAX_COUNT);
        expect(new Set(own).size).toBe(own.length);
        expect(cards.reduce((sum, card) => sum + card.cost, 0)).toBeLessThanOrEqual(BUDGET);
        for (const category of 'ABCDE') {
          expect(cards.filter(card => card.category === category).length).toBeLessThanOrEqual(MAX_PER_CATEGORY);
        }
        expect(own.every(id => implemented.has(id))).toBe(true);
        expect(own.some(id => isSharedDraftModifier(id) && other.includes(id))).toBe(false);
        expect(getValidOptions(own, other, implemented)).toEqual([]);
      }
    }
  });

  it('only picks real cards', () => {
    const { playerIds } = runRandomDraft([], [], implemented, seeded(7));
    expect(playerIds.every(id => ALL_MODIFIERS.some(card => card.id === id))).toBe(true);
  });
});

describe('pickBlocker', () => {
  it('agrees with getValidOptions on every card through a whole random draft', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { playerIds, botIds } = runRandomDraft([], [], implemented, seeded(seed));
      for (let n = 0; n <= playerIds.length; n++) {
        const own = playerIds.slice(0, n);
        const valid = new Set(getValidOptions(own, botIds, implemented).map(card => card.id));
        for (const card of ALL_MODIFIERS) {
          expect(pickBlocker(card, own, botIds, implemented) === null).toBe(valid.has(card.id));
        }
      }
    }
  });

  it('explains the reason in player words', () => {
    const card = ALL_MODIFIERS.find(c => implemented.has(c.id))!;
    expect(pickBlocker(card, [card.id], [], implemented)).toBe('Already in your draft.');
    const unbuilt = ALL_MODIFIERS.find(c => !implemented.has(c.id));
    if (unbuilt) expect(pickBlocker(unbuilt, [], [], implemented)).toBe('Not in this build yet.');
  });
});

describe('unlimited practice drafts', () => {
  it('lifts the budget, count and category caps but keeps shared cards exclusive', () => {
    // Cards with a same-side conflict are left out (Slay Queen, Holy Knight,
    // Elephant In The Room, Lawrence Of Arabia, Knight Rider, Hatchery, GET OVER HERE!, Imposter Syndrome): one side cannot hold them with
    // their partner card, even in practice.
    const conflicting: string[] = [MODIFIER_IDS.slayQueen, MODIFIER_IDS.holyKnight, MODIFIER_IDS.elephantInTheRoom, MODIFIER_IDS.lawrenceOfArabia, MODIFIER_IDS.knightRider, MODIFIER_IDS.hatchery, MODIFIER_IDS.getOverHere, MODIFIER_IDS.imposterSyndrome];
    const all = ALL_MODIFIERS
      .filter(c => implemented.has(c.id) && !isSharedDraftModifier(c.id) && !conflicting.includes(c.id))
      .map(c => c.id);
    expect(all.length).toBeGreaterThan(MAX_COUNT);
    expect(getValidOptions(all.slice(0, -1), [], implemented)).toEqual([]);
    const left = getValidOptions(all.slice(0, -1), [], implemented, { unlimited: true }).map(c => c.id);
    expect(left).toContain(all[all.length - 1]);
    expect(left.every(id => id === all[all.length - 1] || isSharedDraftModifier(id))).toBe(true);

    expect(getValidOptions([MODIFIER_IDS.slayQueen], [], implemented, { unlimited: true }).map(c => c.id))
      .not.toContain(MODIFIER_IDS.threeKings);
    expect(getValidOptions([MODIFIER_IDS.getOverHere], [], implemented, { unlimited: true }).map(c => c.id))
      .not.toContain(MODIFIER_IDS.threeKings);
    expect(getValidOptions([MODIFIER_IDS.holyKnight], [], implemented, { unlimited: true }).map(c => c.id))
      .not.toContain(MODIFIER_IDS.smallCouncil);
    expect(getValidOptions([MODIFIER_IDS.elephantInTheRoom], [], implemented, { unlimited: true }).map(c => c.id))
      .not.toContain(MODIFIER_IDS.forgiveMe);

    const shared = ALL_MODIFIERS.find(c => implemented.has(c.id) && isSharedDraftModifier(c.id))!;
    expect(pickBlocker(shared, [], [shared.id], implemented, 'Bot', { unlimited: true })).toBe(
      'Bot already claimed this shared modifier.',
    );
  });
});

describe('cards the bot ignores (BOT_IGNORES)', () => {
  // A fog card and a timed-event card on the other side, so the support cards are on offer.
  const PARTNERS = [FOG_CARDS[0], TIMED_EVENT_CARDS[0]];
  const ignored = [MODIFIER_IDS.recalculating, MODIFIER_IDS.commitmentIssues, MODIFIER_IDS.speedrun, MODIFIER_IDS.noIDontThinkIWill, MODIFIER_IDS.fiftyFirstMoves, MODIFIER_IDS.footprints, MODIFIER_IDS.flashlight, MODIFIER_IDS.crystalBall];

  it('the bot never drafts them, in vs-bot drafts or a random draft', () => {
    const botOptions = getValidOptions([], PARTNERS, implemented, { forBot: true }).map(card => card.id);
    for (const id of ignored) expect(botOptions, id).not.toContain(id);
    for (let seed = 1; seed <= 40; seed++) {
      const { botIds } = runRandomDraft([], [], implemented, seeded(seed));
      for (const id of ignored) expect(botIds, `seed ${seed}`).not.toContain(id);
    }
  });

  it('a person may still draft them in a bot game', () => {
    const playerOptions = getValidOptions([], PARTNERS, implemented).map(card => card.id);
    for (const id of ignored) expect(playerOptions, id).toContain(id);
  });
});
