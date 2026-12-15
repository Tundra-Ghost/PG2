import { describe, expect, it } from 'vitest';
import { BLIP_MS, cardFired, firedCards } from './firedCards';

describe('firedCards', () => {
  const events = [
    { modifierId: 'lava', color: 'white' as const },
    { modifierId: 'infection', color: 'black' as const },
    { modifierId: 'infection', color: 'black' as const },
    { modifierId: 'storm', color: null },
  ];
  it('lists the cards behind new events, each once', () => {
    expect(firedCards(events, 1)).toEqual([
      { id: 'infection', color: 'black' },
      { id: 'storm', color: null },
    ]);
  });
  it('fires nothing when no event is new, or the list got shorter', () => {
    expect(firedCards(events, 4)).toEqual([]);
    expect(firedCards(events.slice(0, 2), 4)).toEqual([]);
  });
  it('matches a card by id and side; an event with no side matches either copy', () => {
    const fired = firedCards(events, 1);
    expect(cardFired(fired, 'infection', 'black')).toBe(true);
    expect(cardFired(fired, 'infection', 'white')).toBe(false);
    expect(cardFired(fired, 'storm', 'white')).toBe(true);
    expect(cardFired(fired, 'lava', 'white')).toBe(false);
  });
  it('stays short', () => {
    expect(BLIP_MS).toBeLessThan(300);
  });
});
