import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, isSharedDraftModifier, MODIFIER_IDS, TOWER_1_NPCS, TOWER_2_NPCS, TOWER_4_NPCS, type StoryNpc } from '@pigeon-chess/game-core';
import { opponentCardsLine } from './opponentCardsLine';
import { npcCardNames } from './mapCaption';

const name = (id: string) => ALL_MODIFIERS.find(card => card.id === id)?.name ?? id;
const ownCard = ALL_MODIFIERS.find(card => !isSharedDraftModifier(card.id))!.id;
const line = (npc: StoryNpc) => opponentCardsLine(npc.short ?? npc.name, npc.plural === true, npc.cards, name);
const find = (list: readonly StoryNpc[], id: string) => list.find(npc => npc.id === id)!;

describe('the match node line about the opponent cards (#816)', () => {
  it('a pair takes "bring", and a shared card says it works for both sides', () => {
    expect(isSharedDraftModifier(MODIFIER_IDS.twinTelepathy)).toBe(true);
    expect(line(find(TOWER_1_NPCS, 'npc:twins'))).toBe('Priya and Pim bring: Twin Telepathy (shared: it works for both sides).');
  });

  it('every pair in the Story takes "bring" with its real cards', () => {
    expect(line(find(TOWER_2_NPCS, 'npc:tick-and-tock'))).toMatch(/^Tick and Tock bring: The Magic Roundabout \(shared: it works for both sides\)\.$/);
    expect(line(find(TOWER_4_NPCS, 'npc:reflet-twins'))).toBe('The Reflets bring: Bandersnatch Protocol, Twin Telepathy (shared: they work for both sides).');
  });

  it('one opponent takes "brings"; their own cards are listed plainly', () => {
    expect(opponentCardsLine('Toby', false, [ownCard], name)).toBe(`Toby brings: ${name(ownCard)}.`);
    expect(opponentCardsLine('Toby', false, [], name)).toBe('Toby brings: no cards.');
  });

  it('own and shared cards together: the shared ones come after "plus"', () => {
    expect(opponentCardsLine('Toby', false, [ownCard, MODIFIER_IDS.twinTelepathy], name)).toBe(
      `Toby brings: ${name(ownCard)}, plus Twin Telepathy (shared: it works for both sides).`,
    );
  });

  it('map captions mark shared cards', () => {
    expect(npcCardNames([ownCard, MODIFIER_IDS.twinTelepathy], name)).toBe(`${name(ownCard)}, Twin Telepathy (shared)`);
  });
});
