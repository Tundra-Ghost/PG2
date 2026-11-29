import { describe, expect, it } from 'vitest';
import { percent, sortRows, type ModifierRow } from './modifierStats';

const row = (id: string, games: number, winRate: number | null, pickRate: number): ModifierRow => ({
  id, games, wins: 0, draws: 0, losses: 0, winRate, pickRate, flagged: false,
});

describe('modifier stats table', () => {
  const rows = [row('b', 5, 0.7, 0.2), row('a', 9, null, 0.5), row('c', 5, 0.3, 0.1)];
  const name = (id: string) => id.toUpperCase();

  it('sorts by each column', () => {
    expect(sortRows(rows, 'name', name).map(r => r.id)).toEqual(['a', 'b', 'c']);
    expect(sortRows(rows, 'games', name).map(r => r.id)).toEqual(['a', 'b', 'c']);
    expect(sortRows(rows, 'winRate', name).map(r => r.id)).toEqual(['b', 'c', 'a']);
    expect(sortRows(rows, 'pickRate', name, false).map(r => r.id)).toEqual(['c', 'b', 'a']);
  });

  it('formats percentages', () => {
    expect(percent(0.456)).toBe('46%');
    expect(percent(null)).toBe('–');
  });
});
