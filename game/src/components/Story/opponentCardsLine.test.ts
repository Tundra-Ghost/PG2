import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, isSharedDraftModifier, MODIFIER_IDS, TOWER_1_NPCS } from '@pigeon-chess/game-core';
import { opponentCardsLine } from './opponentCardsLine';

const name = (id: string) => ALL_MODIFIERS.find(card => card.id === id)?.name ?? id;
const ownCard = ALL_MODIFIERS.find(card => !isSharedDraftModifier(card.id))!.id;

describe('the match node line about the opponent cards (#816)', () => {
  it('a pair takes "bring", and a shared card says it works for both sides', () => {
    const twins = TOWER_1_NPCS.find(npc => npc.id === 'npc:twins')!;
    expect(twins.plural).toBe(true);
    expect(isSharedDraftModifier(MODIFIER_IDS.twinTelepathy)).toBe(true);
    expect(opponentCardsLine(twins.name, twins.plural === true, twins.cards, name)).toBe(
      'Priya and Pim bring: Twin Telepathy (a shared card: it works for both sides).',
    );
  });

  it('one opponent takes "brings"; their own cards are listed plainly', () => {
    expect(opponentCardsLine('Toby', false, [ownCard], name)).toBe(`Toby brings: ${name(ownCard)}.`);
    expect(opponentCardsLine('Toby', false, [], name)).toBe('Toby brings: no cards.');
  });

  it('own and shared cards together: the shared ones are named apart', () => {
    expect(opponentCardsLine('The Reflets', true, [ownCard, MODIFIER_IDS.twinTelepathy], name)).toBe(
      `The Reflets bring: ${name(ownCard)}; and Twin Telepathy (a shared card: it works for both sides).`,
    );
  });
});
