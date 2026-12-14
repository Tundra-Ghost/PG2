import { describe, expect, it } from 'vitest';
import { canMoveTo, generateMap, mapNodes, mapRules, nodeColour, tower1TeachingMap, validateMap, type RunMap } from './map';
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

describe('validateMap catches each broken rule', () => {
  const fresh = () => generateMap(1, 9);
  const problems = (edit: (m: RunMap) => void) => {
    const m = fresh();
    edit(m);
    return validateMap(m).join(' | ');
  };

  it('starts valid', () => expect(validateMap(fresh())).toEqual([]));
  it('a missing Perch', () => expect(problems(m => (m.floors[6][0].type = 'match'))).toMatch(/single Perch/));
  it('a Perch or boss on an open floor', () => expect(problems(m => (m.floors[2][0].type = 'perch'))).toMatch(/perch on open floor 3/));
  it('a missing boss', () => expect(problems(m => (m.floors[7][0].type = 'match'))).toMatch(/single boss/));
  it('too many Roosts', () => expect(problems(m => { m.floors[1][0].type = 'roost'; })).toMatch(/too many Roosts/));
  it('no Roost on floor 4', () => expect(problems(m => m.floors[3].forEach(n => (n.type = 'match')))).toMatch(/floor 4 has no Roost/));
  it('a Tough Match out of range', () => expect(problems(m => (m.floors[1][0].type = 'tough'))).toMatch(/Tough Match on floor 2/));
  it('too many Tough Matches', () => expect(problems(m => [4, 5].forEach(f => m.floors[f].forEach(n => (n.type = 'tough'))))).toMatch(/too many Tough/));
  it('rest nodes on two floors in a row', () => expect(problems(m => (m.floors[5][0].type = 'roost'))).toMatch(/rest nodes on floors/));
  it('an unreachable node', () => expect(problems(m => m.floors[1].forEach(n => (n.next = n.next.filter(id => id !== m.floors[2][m.floors[2].length - 1].id).length ? n.next.filter(id => id !== m.floors[2][m.floors[2].length - 1].id) : [m.floors[2][0].id])))).toMatch(/cannot be reached/));
  it('a repeated link', () => expect(problems(m => (m.floors[0][0].next = [m.floors[1][0].id, m.floors[1][0].id]))).toMatch(/repeats a link/));
  it('a single node on an open floor', () => expect(problems(m => (m.floors[1] = [m.floors[1][0]]))).toMatch(/floor 2 has 1 nodes/));
});

describe('Tower 1 seeded content', () => {
  it('floor 1 is Toby or the Twins', () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const n of generateMap(1, seed).floors[0]) expect(['npc:toby', 'npc:twins']).toContain(n.content);
    }
  });

  it('links are listed left to right', () => {
    for (let seed = 0; seed < 300; seed++) {
      const map = generateMap(2, seed);
      for (let f = 0; f < map.floors.length - 1; f++) for (const n of map.floors[f]) {
        const order = n.next.map(id => map.floors[f + 1].findIndex(m => m.id === id));
        expect(order).toEqual([...order].sort((a, b) => a - b));
      }
    }
  });
});

describe('Tower 1 teaching map', () => {
  it('follows tower-1.md section 3 and passes the rules', () => {
    const map = tower1TeachingMap(true);
    expect(validateMap(map, { ...mapRules(1), allowSingleNodes: true })).toEqual([]);
    expect(validateMap(map).some(p => p.includes('nodes'))).toBe(true);
    // Older teaching runs (no RunRecord.teachingLinks) break only the crossing rule (#1064).
    expect(validateMap(tower1TeachingMap(), { ...mapRules(1), allowSingleNodes: true })).toEqual(['links cross between floors 5 and 6']);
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

describe('map rules v2 (Towers 2 to 5)', () => {
  it('Tower 2 keeps its fixed floors (tower-2.md section 3)', () => {
    for (let seed = 0; seed < 300; seed++) {
      const map = generateMap(2, seed);
      expect(map.floors).toHaveLength(12);
      for (const n of map.floors[0]) expect(['npc:penny-farthing', 'npc:tick-and-tock']).toContain(n.content);
      expect(map.floors[3].some(n => n.type === 'roost')).toBe(true);
      expect(map.floors[5].map(n => n.type)).toEqual(['perch']);
      expect(map.floors[6].map(n => [n.type, n.content])).toEqual([['tough', 'npc:reginald-beak'], ['match', undefined]]);
      expect(map.floors[8].some(n => n.type === 'roost')).toBe(true);
      expect(map.floors[10].map(n => n.type)).toEqual(['perch']);
      const nodes = mapNodes(map);
      expect(nodes.filter(n => n.type === 'roost')).toHaveLength(2);
      const toughs = nodes.filter(n => n.type === 'tough');
      expect(toughs.length).toBeLessThanOrEqual(3);
      for (const t of toughs) expect(t.floor >= 5 && t.floor <= 10).toBe(true);
    }
  });

  it('Landing and gatekeeper floors sit where each spec puts them', () => {
    const landing = { 2: 6, 3: 7, 4: 7, 5: 7 } as const;
    const gate = { 2: 7, 3: 8, 4: 8, 5: 8 } as const;
    for (const tower of [2, 3, 4, 5] as const) {
      const map = generateMap(tower, 42);
      expect(map.floors[landing[tower] - 1].map(n => n.type)).toEqual(['perch']);
      expect(map.floors[gate[tower] - 1][0].type).toBe('tough');
      expect(mapNodes(map).filter(n => n.type === 'roost')).toHaveLength(2);
    }
  });

  it('validateMap catches a broken Landing or gatekeeper floor', () => {
    const map = generateMap(2, 3);
    map.floors[5][0].type = 'event';
    map.floors[6][0].content = 'npc:someone';
    const problems = validateMap(map).join(' | ');
    expect(problems).toMatch(/floor 6 is not a Landing Perch/);
    expect(problems).toMatch(/floor 7 is not its fixed nodes/);
  });
});

describe('seeded colour per node', () => {
  it('same seed same colours; the boss is always White; Tower 1 has no colours', () => {
    expect(generateMap(2, 77)).toEqual(generateMap(2, 77));
    let black = 0;
    let total = 0;
    for (let seed = 0; seed < 200; seed++) {
      const map = generateMap(2, seed);
      for (const n of mapNodes(map)) {
        if (n.type === 'boss') expect(n.color).toBe('white');
        else if (n.type === 'match' || n.type === 'tough') {
          total++;
          if (n.color === 'black') black++;
        } else expect(n.color).toBeUndefined();
      }
      for (const n of mapNodes(generateMap(1, seed))) expect(n.color).toBeUndefined();
    }
    // About half (tower-2.md section 4).
    expect(black / total).toBeGreaterThan(0.4);
    expect(black / total).toBeLessThan(0.6);
  });

  it('colours never change the map itself', () => {
    const strip = (m: RunMap) => m.floors.map(f => f.map(({ color: _c, ...n }) => n));
    const a = generateMap(3, 9);
    expect(strip(a)).toEqual(strip(generateMap(3, 9)));
    expect(nodeColour({})).toBe('white');
    expect(nodeColour({ color: 'black' })).toBe('black');
  });

  it('validateMap flags a Black boss or a node with no colour', () => {
    const map = generateMap(2, 5);
    map.floors[11][0].color = 'black';
    delete map.floors[0][0].color;
    const problems = validateMap(map).join(' | ');
    expect(problems).toMatch(/Black against the boss/);
    expect(problems).toMatch(/has no colour/);
  });
});

describe('paths never cross (#1064)', () => {
  const crossing = (map: RunMap) => validateMap(map).filter(p => p.includes('links cross'));

  it('every Tower, short and long maps, over 1,000 seeds each', () => {
    for (const long of [false, true]) {
      for (const tower of TOWER_IDS) {
        for (let seed = 0; seed < 1000; seed++) {
          const map = generateMap(tower, seed * 104729 + 7, long);
          const problems = crossing(map);
          if (problems.length) throw new Error(`Tower ${tower} ${long ? 'long' : 'short'} seed ${seed}: ${problems.join('; ')}`);
        }
      }
    }
  });

  it("Tower 1's teaching map: Bartholomew leads to both floor 6 nodes, Coach Plover to Daisy only", () => {
    const map = tower1TeachingMap(true);
    expect(crossing(map)).toEqual([]);
    const [bartholomew, plover] = map.floors[4];
    expect(bartholomew.content).toBe('npc:bartholomew');
    expect(plover.content).toBe('npc:coach-plover');
    expect(bartholomew.next).toEqual(['f6n0', 'f6n1']);
    expect(plover.next).toEqual(['f6n1']);
    expect(map.floors[5].map(n => n.content)).toEqual(['margaret-is-watching', 'npc:daisy']);
    // Every floor 6 node can still be reached, and nothing else changed.
    const old = tower1TeachingMap();
    map.floors.forEach((floor, fi) => floor.forEach((n, i) => { if (!(fi === 4 && i === 1)) expect(n.next).toEqual(old.floors[fi][i].next); }));
  });

  it('older teaching runs keep every link (they replay as played), which the check does catch', () => {
    const old = tower1TeachingMap();
    expect(old.floors[4][1].next).toEqual(['f6n0', 'f6n1']);
    expect(canMoveTo(old, 'f5n1', 'f6n0')).toBe(true);
    expect(canMoveTo(tower1TeachingMap(true), 'f5n1', 'f6n0')).toBe(false);
    expect(crossing(old)).toEqual(['links cross between floors 5 and 6']);
  });
});

