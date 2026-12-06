import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { simulateStoryRun } from './simulate';
import { recordContext, replayRun, type RunRecord } from './session';
import { verifyStoryRun } from './verify';
import { BOON_IDS, HOUSE_RULE_IDS, NAPKIN_IDS } from './shopIds';
import { SHOP_RUN_VERSION, snapshotRunPools } from './shopPools';
import { BOONS } from './boons';
import { NAPKINS } from './napkins';
import { HOUSE_RULES } from './houseRules';

const implemented = modifierRegistry.getAll().map(def => def.id);
const v2: RunRecord = { version: 2, id: 'pools', tower: 1, seed: 777, teachingMap: false, bonuses: {}, implemented, actions: [] };
const v3: RunRecord = { ...v2, version: 3, ...snapshotRunPools([], false) };

describe('run version 3 (story run shop)', () => {
  it('ids carry their kind and never repeat', () => {
    const ids = [...Object.values(BOON_IDS), ...Object.values(NAPKIN_IDS), ...Object.values(HOUSE_RULE_IDS)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.values(BOON_IDS).every(id => id.startsWith('boon:'))).toBe(true);
    expect(Object.values(NAPKIN_IDS).every(id => id.startsWith('napkin:'))).toBe(true);
    expect(Object.values(HOUSE_RULE_IDS).every(id => id.startsWith('house:'))).toBe(true);
    expect(Object.keys(BOON_IDS)).toHaveLength(21);
    expect(Object.keys(NAPKIN_IDS)).toHaveLength(24); // N11 Early Warning dropped (owner, 5 Dec)
    expect(Object.keys(HOUSE_RULE_IDS)).toHaveLength(15);
    expect(ids.some(id => implemented.includes(id))).toBe(false);
  });

  it('catalogs only hold known ids', () => {
    expect(BOONS.every(b => (Object.values(BOON_IDS) as string[]).includes(b.id))).toBe(true);
    expect(NAPKINS.every(n => (Object.values(NAPKIN_IDS) as string[]).includes(n.id))).toBe(true);
    expect(HOUSE_RULES.every(h => (Object.values(HOUSE_RULE_IDS) as string[]).includes(h.id))).toBe(true);
  });

  it('only a version 3 record gets a shop context', () => {
    expect(recordContext(v2).shop).toBeUndefined();
    expect(recordContext(v3).shop).toBeDefined();
    expect(SHOP_RUN_VERSION).toBe(3);
  });

  it('a version 3 run with no shop actions plays exactly like version 2', () => {
    const played = simulateStoryRun(v2);
    const record3: RunRecord = { ...v3, actions: played.record.actions };
    const plain = (session: ReturnType<typeof replayRun>['session']) => {
      const { napkins: _n, boons: _b, shopRng: _r, ...run } = session.run;
      return { ...session, run };
    };
    const three = replayRun(record3).session;
    expect(plain(three)).toEqual(plain(replayRun(played.record).session));
    expect(three.run.napkins).toEqual([]);
    expect(verifyStoryRun(JSON.parse(JSON.stringify(record3))).ok).toBe(true);
    // Old records still rebuild.
    expect(verifyStoryRun(played.record).ok).toBe(true);
    expect(verifyStoryRun({ ...played.record, version: 1 }).ok).toBe(true);
  }, 60_000);

  it('rejects pools on an old record, missing pools on a new one, and unknown versions', () => {
    expect(verifyStoryRun({ ...v2, boonPool: [] }).ok).toBe(false);
    const { napkinPool: _n, ...noNapkins } = v3;
    expect(verifyStoryRun(noNapkins as RunRecord).ok).toBe(false);
    expect(verifyStoryRun({ ...v3, housePool: 'x' as never }).ok).toBe(false);
    expect(verifyStoryRun({ ...v3, version: 4 as never }).ok).toBe(false);
    expect(verifyStoryRun(v3).ok).toBe(true);
  });

  it('the pools must be the ones the server started the run with', () => {
    const { actions: _a, ...issued } = v3;
    expect(verifyStoryRun(v3, { issued }).ok).toBe(true);
    expect(verifyStoryRun({ ...v3, napkinPool: [NAPKIN_IDS.eraser] }, { issued }).ok).toBe(false);
    expect(verifyStoryRun({ ...v3, version: 2, boonPool: undefined, napkinPool: undefined, housePool: undefined }, { issued }).ok).toBe(false);
  });
});
