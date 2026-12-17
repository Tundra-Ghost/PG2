import { expect, it } from 'vitest';
import { cardBlock, powerHint, powerTargets, useCard } from './battle';
import { fresh, launch } from './campaign';

const battle = (hero = 0) => launch(fresh('campaign', hero, 0, 13)).battle!;
it('keeps finite supplies when nobody can benefit', () => {
  const b = battle();
  b.units = b.units.filter((u) => !u.enemy);
  expect(cardBlock(b, 'blast')).toBe('No grunts');
  expect(useCard(b, 'blast')).toBe(b);
  const defended = useCard(b, 'heal');
  expect(defended.usedCards).toEqual(['heal']);
  expect(cardBlock(defended, 'heal')).toBe('Next battle');
  expect(useCard(defended, 'heal')).toBe(defended);
  defended.usedCards = [];
  expect(cardBlock(defended, 'heal')).toBe('All shielded');
  expect(useCard(defended, 'heal')).toBe(defended);
  defended.units[0].shield = 0;
  expect(cardBlock(defended, 'heal')).toBe('');
});
it('explains both locks on Wingbeat and the next charge window', () => {
  const b = battle();
  b.bonus = 1;
  expect(powerTargets(b)).toEqual([]);
  expect(powerHint(b)).toContain('extra move');
  b.bonus = 0;
  b.volley = 2;
  expect(powerHint(b)).toContain('limit');
  b.power = 0;
  b.meter = 78;
  expect(powerHint(b)).toContain('next cycle');
});
it('tells a captain why no target is eligible', () => {
  const b = battle(1);
  b.units = b.units.filter((u) => !u.enemy);
  expect(powerHint(b)).toContain('No ordinary');
  const c = battle(2);
  expect(powerHint(c)).toContain('ally falls');
});
