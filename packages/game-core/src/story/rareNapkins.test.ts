import { describe, expect, it } from 'vitest';
import { NAPKIN_IDS as N } from './shopIds';
import { NAPKIN_TABLE } from './napkins';
import { RARE_NAPKIN_UNLOCKS, rareNapkinUnlocks, runCountsAsFinished, snapshotRunPools } from './shopPools';

describe('Rare Napkin unlocks', () => {
  it('every Rare Napkin has an unlock, and nothing else does', () => {
    const rares = NAPKIN_TABLE.filter(n => n.rarity === 'rare').map(n => n.id).sort();
    expect(RARE_NAPKIN_UNLOCKS.map(u => u.id).sort()).toEqual(rares);
  });

  it('unlocks by runs played or a boss beaten', () => {
    expect(rareNapkinUnlocks({ runsPlayed: 0, cleared: [] })).toEqual([]);
    expect(rareNapkinUnlocks({ cleared: [] })).toEqual([]);
    expect(rareNapkinUnlocks({ runsPlayed: 2, cleared: [] })).toEqual([N.eraser]);
    expect(rareNapkinUnlocks({ runsPlayed: 0, cleared: [1] })).toEqual([N.promotionSlip]);
    expect(rareNapkinUnlocks({ runsPlayed: 10, cleared: [1] })).toHaveLength(5);
    // Back From Lunch after 8 runs (owner, 6 Dec; was 10).
    expect(rareNapkinUnlocks({ runsPlayed: 7, cleared: [] })).not.toContain(N.backFromLunch);
    expect(rareNapkinUnlocks({ runsPlayed: 8, cleared: [] })).toContain(N.backFromLunch);
  });

  it('a run counts toward unlocks only if Viktor played at least one match', () => {
    expect(runCountsAsFinished([])).toBe(false);
    expect(runCountsAsFinished([{ t: 'start' }, { t: 'go' }, { t: 'abandon' }])).toBe(false);
    expect(runCountsAsFinished([{ t: 'start' }, { t: 'go' }, { t: 'match' }, { t: 'abandon' }])).toBe(true);
  });

  it('the pool a run draws from has only unlocked Rares, and is kept in the run record', () => {
    const none = snapshotRunPools([], true).napkinPool;
    expect(none.some(id => NAPKIN_TABLE.find(n => n.id === id)?.rarity === 'rare')).toBe(false);
    const some = snapshotRunPools([N.eraser], true).napkinPool;
    expect(some).toContain(N.eraser);
    expect(some).not.toContain(N.rainCheck);
    // With the shop switched off, every pool is empty.
    expect(snapshotRunPools([N.eraser], false).napkinPool).toEqual([]);
  });
});
