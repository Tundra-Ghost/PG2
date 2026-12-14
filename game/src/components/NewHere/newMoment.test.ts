import { describe, expect, it } from 'vitest';
import { newSince } from './newMoment';

describe('newSince (achievements that stamp in)', () => {
  const unlocked = { a: '2026-12-10T10:00:00.000Z', b: '2026-12-14T09:00:00.000Z', c: '2026-12-14T09:30:00.000Z' };

  it('picks the ones unlocked after the last visit', () => {
    expect([...newSince(unlocked, '2026-12-14T08:00:00.000Z')].sort()).toEqual(['b', 'c']);
    expect([...newSince(unlocked, '2026-12-14T09:15:00.000Z')]).toEqual(['c']);
  });

  it('marks nothing on a first visit, or after a visit later than every unlock', () => {
    expect(newSince(unlocked, null).size).toBe(0);
    expect(newSince(unlocked, '2026-12-15T00:00:00.000Z').size).toBe(0);
  });

  it('skips a date it cannot read', () => {
    expect(newSince({ x: 'not a date' }, '2026-12-01T00:00:00.000Z').size).toBe(0);
    expect(newSince(unlocked, 'garbage').size).toBe(0);
  });
});
