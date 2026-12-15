import { describe, expect, it } from 'vitest';
import { BLIP_MS, cardFired, eventMark, firedSince, latestCardEvent } from './firedCards';

const ev = (id: string, modifierId: string, color: 'white' | 'black' | null = null, seat?: string) => ({ id, modifierId, color, ...(seat ? { seat } : {}) });
const game = (events: ReturnType<typeof ev>[], id = 'g1', cards = ['lava', 'infection', 'storm']) => ({ id, eventHistory: events, activeModifiers: cards.map(c => ({ id: c })) });

describe('firedSince', () => {
  const all = [ev('e1', 'lava', 'white'), ev('e2', 'infection', 'black'), ev('e3', 'infection', 'black'), ev('e4', 'gerald'), ev('e5', 'storm')];
  it('lists the cards in play behind new events, each once', () => {
    expect(firedSince(game(all), { game: 'g1', event: 'e1' })).toEqual([
      { id: 'infection', color: 'black', seat: null },
      { id: 'storm', color: null, seat: null },
    ]);
  });
  it('counts every event in a game that had none before', () => {
    expect(firedSince(game(all.slice(0, 1)), { game: 'g1', event: null })).toEqual([{ id: 'lava', color: 'white', seat: null }]);
  });
  it('fires nothing for events no card in play made', () => {
    expect(firedSince(game(all), { game: 'g1', event: 'e3' })).toEqual([{ id: 'storm', color: null, seat: null }]);
    expect(firedSince(game(all.slice(0, 4)), { game: 'g1', event: 'e3' })).toEqual([]);
  });
  it('fires nothing on another game, nothing new, or an undo past the mark', () => {
    expect(firedSince(game(all, 'g2'), { game: 'g1', event: 'e1' })).toEqual([]);
    expect(firedSince(game(all), eventMark(game(all)))).toEqual([]);
    expect(firedSince(game(all.slice(0, 2)), { game: 'g1', event: 'e4' })).toEqual([]);
  });
});

describe('cardFired', () => {
  it('matches by id, side and 2v1 seat; an unknown side or seat matches either copy', () => {
    const fired = [{ id: 'infection', color: 'black' as const, seat: null }, { id: 'storm', color: null, seat: null }, { id: 'lava', color: 'white' as const, seat: 'A' }];
    expect(cardFired(fired, { id: 'infection', sourceColor: 'black' })).toBe(true);
    expect(cardFired(fired, { id: 'infection', sourceColor: 'white' })).toBe(false);
    expect(cardFired(fired, { id: 'storm', sourceColor: 'white' })).toBe(true);
    expect(cardFired(fired, { id: 'lava', sourceColor: 'white', sourceSeat: 'A' })).toBe(true);
    expect(cardFired(fired, { id: 'lava', sourceColor: 'white', sourceSeat: 'B' })).toBe(false);
  });
});

describe('latestCardEvent', () => {
  it('finds the newest event a card in play made, and its place', () => {
    const all = [ev('e1', 'lava'), ev('e2', 'gerald')];
    expect(latestCardEvent(game(all))).toEqual({ game: 'g1', event: 'e1', index: 0 });
    expect(latestCardEvent(game([ev('e1', 'gerald')]))).toEqual({ game: 'g1', event: null, index: -1 });
  });
  it('stays short', () => {
    expect(BLIP_MS).toBeLessThan(300);
  });
});
