import { describe, expect, it } from 'vitest';
import { canMoveTo, generateMap, mapNodes, mapRules, tower1TeachingMap, validateMap, type RunMap } from './map';
import { TOWER_IDS } from './towers';

function reachesBoss(map: RunMap): boolean {
  const boss = map.floors[map.floors.length - 1][0].id;
  const memo = new Map<string, boolean>();
  const nodes = new Map(mapNodes(map).map(n => [n.id, n]));
  const reach = (id: string): boolean => {
    if (id === boss) return true;
    if (memo.has(id)) return memo.get(id)!;
    const ok = (nodes.get(id)?.next ?? []).some(reach);
    memo.set(id, ok);
    return ok;
  };
  return mapNodes(map).every(n => reach(n.id));
}

describe('generateMap', () => {
  it('the same seed gives the same map; another seed usually differs', () => {
    expect(generateMap(1, 123)).toEqual(generateMap(1, 123));
    const maps = new Set(Array.from({ length: 20 }, (_, s) => JSON.stringify(generateMap(1, s))));
    expect(maps.size).toBeGreaterThan(10);
  });

  it('Tower 1: floor 1 Matches, Roost on floor 4, Perch on 7, boss on 8', () => {
    const map = generateMap(1, 5);
    expect(map.floors).toHaveLength(8);
    expect(map.floors[0].every(n => n.type === 'match')).toBe(true);
    expect(map.floors[3].some(n => n.type === 'roost')).toBe(true);
    expect(map.floors[6].map(n => n.type)).toEqual(['perch']);
    expect(map.floors[7].map(n => n.type)).toEqual(['boss']);
  });

  it('1,000 seeds per Tower all pass the map rules and every node reaches the boss', () => {
    for (const tower of TOWER_IDS) {
      for (let seed = 0; seed < 1000; seed++) {
        const map = generateMap(tower, seed * 7919 + 13);
        const problems = validateMap(map);
        if (problems.length) throw new Error(`Tower ${tower} seed ${seed}: ${problems.join('; ')}`);
        expect(reachesBoss(map)).toBe(true);
      }
    }
  });

  it('Tower 1 keeps Tough Matches on floors 4 to 6, at most 2, and one Roost', () => {
    for (let seed = 0; seed < 300; seed++) {
      const nodes = mapNodes(generateMap(1, seed));
      const toughs = nodes.filter(n => n.type === 'tough');
      expect(toughs.length).toBeLessThanOrEqual(2);
      for (const t of toughs) expect(t.floor >= 4 && t.floor <= 6).toBe(true);
      expect(nodes.filter(n => n.type === 'roost')).toHaveLength(1);
    }
  });

  it('offers every open node type across seeds', () => {
    const types = new Set(Array.from({ length: 100 }, (_, s) => mapNodes(generateMap(2, s)).map(n => n.type)).flat());
    for (const t of ['match', 'tough', 'event', 'roost', 'perch', 'boss']) expect(types.has(t as never)).toBe(true);
  });
});

describe('validateMap', () => {
  it('catches a broken map', () => {
    const map = generateMap(1, 9);
    map.floors[0][0].type = 'event';
    map.floors[2].forEach(n => (n.next = []));
    const problems = validateMap(map);
    expect(problems.some(p => p.includes('floor 1'))).toBe(true);
    expect(problems.some(p => p.includes('0 links'))).toBe(true);
  });
});

describe('Tower 1 teaching map', () => {
  it('follows tower-1.md section 3 and passes the rules', () => {
    const map = tower1TeachingMap();
    expect(validateMap(map, mapRules(1))).toEqual([]);
    expect(map.floors.map(f => f.map(n => n.type))).toEqual([
      ['match'], ['event'], ['match', 'event'], ['roost'], ['match', 'tough'], ['event', 'match'], ['perch'], ['boss'],
    ]);
    expect(map.floors[0][0].content).toBe('npc:toby');
    expect(map.floors[4][1].content).toBe('npc:coach-plover');
  });

  it('moves only along links', () => {
    const map = tower1TeachingMap();
    expect(canMoveTo(map, null, 'f1n0')).toBe(true);
    expect(canMoveTo(map, null, 'f2n0')).toBe(false);
    expect(canMoveTo(map, 'f2n0', 'f3n1')).toBe(true);
    expect(canMoveTo(map, 'f1n0', 'f3n0')).toBe(false);
  });
});
