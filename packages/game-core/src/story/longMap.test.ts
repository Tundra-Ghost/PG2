import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { generateMap, mapNodes, mapRules, validateMap } from './map';
import { addedFloors, longFloor, shortFloor, TOWER_IDS, towerFloors, LONG_MAP_RULES } from './towers';
import { clearFloor, runFloors, startRun, type RunState } from './run';
import { newSession } from './session';
import { drawEvent } from './events';
import { TOWER_2_EVENTS } from './tower2Events';
import { tower5FloorAside, TOWER_5_FLOOR_ASIDES } from './tower5Npcs';
import { modifierRegistry } from '../modifiers/registry';

const ctx = { implemented: new Set(modifierRegistry.getAll().map(d => d.id)) };

describe('longer maps (story-longer-towers-and-upgrades.md section 1)', () => {
  it('floor counts: 10, 15, 16, 17, 18', () => {
    expect(TOWER_IDS.map(t => towerFloors(t, true))).toEqual([10, 15, 16, 17, 18]);
    expect(TOWER_IDS.map(t => towerFloors(t))).toEqual([8, 12, 13, 14, 15]);
  });

  it('short maps are unchanged by the long rules (old runs rebuild as played)', () => {
    for (const tower of TOWER_IDS) {
      for (let seed = 0; seed < 50; seed++) {
        const map = generateMap(tower, seed * 31 + 7);
        expect(map.long).toBeUndefined();
        expect(map.floors).toHaveLength(towerFloors(tower));
      }
    }
  });

  it('1,000 seeds per Tower pass the long map rules and every node can be reached', () => {
    for (const tower of TOWER_IDS) {
      for (let seed = 0; seed < 1000; seed++) {
        const map = generateMap(tower, seed * 7919 + 13, true);
        expect(map.floors).toHaveLength(towerFloors(tower, true));
        const problems = validateMap(map);
        if (problems.length) throw new Error(`Tower ${tower} seed ${seed}: ${problems.join('; ')}`);
      }
    }
  });

  it('fixed floors move up; the added floors are open', () => {
    const rules = mapRules(2, true);
    expect(Object.keys(rules.fixedFloors!).map(Number)).toEqual([1, 4, 6, 7, 9, 12]);
    expect(rules.roostFloors).toEqual([4, 12]);
    expect(rules.toughFloors).toEqual([5, 13]);
    expect(mapRules(1, true).toughFloors).toEqual([4, 8]);
    expect(mapRules(5, true).fixedFloors![15]?.nodes?.[0]).toEqual(['match', 'old-friends']);
    expect(mapRules(3, true).overgrown!.floors).toEqual([5, 6, 9, 11, 12, 14]);
  });

  it('the middle added floor is a single Perch; Roost counts do not change', () => {
    for (const tower of TOWER_IDS) {
      const perch = addedFloors(tower)[1];
      for (let seed = 0; seed < 200; seed++) {
        const map = generateMap(tower, seed, true);
        expect(map.floors[perch - 1].map(n => n.type)).toEqual(['perch']);
        const roosts = mapNodes(map).filter(n => n.type === 'roost').length;
        expect(roosts).toBeLessThanOrEqual(tower === 1 ? 1 : 2);
      }
    }
  });

  it('floor mapping round trips', () => {
    for (const tower of TOWER_IDS) {
      for (let f = 1; f <= towerFloors(tower); f++) expect(shortFloor(tower, longFloor(tower, f))).toBe(f);
      for (const f of addedFloors(tower)) expect(shortFloor(tower, f)).toBeNull();
    }
  });
});

describe('long runs', () => {
  it('a record with mapRules 2 builds the long map; one without keeps the old one', () => {
    const base = { tower: 3 as const, seed: 99, teachingMap: false, bonuses: {} };
    expect(newSession(base, ctx).map.floors).toHaveLength(13);
    const long = newSession({ ...base, mapRules: LONG_MAP_RULES }, ctx);
    expect(long.map.floors).toHaveLength(16);
    expect(long.run.longMap).toBe(true);
    expect(runFloors(long.run)).toBe(16);
  });

  it("Tower 1's teaching map stays 8 floors on a long record", () => {
    const s = newSession({ tower: 1, seed: 5, teachingMap: true, bonuses: {}, mapRules: LONG_MAP_RULES }, ctx);
    expect(s.map.floors).toHaveLength(8);
    expect(s.run.longMap).toBeUndefined();
  });

  it('clearFloor climbs to the long boss floor', () => {
    let run: RunState = { ...startRun({ tower: 2, seed: 1 }), longMap: true };
    for (let i = 0; i < 30; i++) run = clearFloor(run);
    expect(run.floor).toBe(15);
  });

  it('a floor-limited event moves up with its floors', () => {
    const limited = TOWER_2_EVENTS.find(e => e.floors && e.floors[0] > 7)!;
    const run = { ...startRun({ tower: 2, seed: 3 }), longMap: true as const };
    const [onOld] = drawEvent(run, [limited], [], limited.floors![0]);
    const [onNew] = drawEvent(run, [limited], [], longFloor(2, limited.floors![0]));
    expect(onOld).toBeNull();
    expect(onNew?.id).toBe(limited.id);
  });

  it('Tower 5 has an aside on every long floor', () => {
    for (let f = 1; f <= 18; f++) expect(tower5FloorAside(f, true)?.length).toBeGreaterThan(0);
    expect(tower5FloorAside(15, true)).toBe(TOWER_5_FLOOR_ASIDES[12]);
    expect(tower5FloorAside(12, false)).toBe(TOWER_5_FLOOR_ASIDES[12]);
  });
});
