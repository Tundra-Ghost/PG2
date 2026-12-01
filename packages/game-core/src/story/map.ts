import { prngStep } from '../engine/prng';
import { towerSettings, type TowerId } from './towers';

/**
 * The run's node map (docs/story/README.md section 2). One column of floors,
 * 1 to 3 nodes per floor, links to the next floor. Seeded: the same seed and
 * Tower always give the same map.
 */

export type MapNodeType = 'match' | 'tough' | 'event' | 'roost' | 'perch' | 'boss';

export interface MapNode {
  /** `f<floor>n<index>`, unique in the map. */
  id: string;
  /** 1-based floor. */
  floor: number;
  type: MapNodeType;
  /** Ids of the nodes on the next floor this node leads to. */
  next: string[];
  /** A fixed opponent or event id, when the map sets one. */
  content?: string;
}

export interface RunMap {
  tower: TowerId;
  /** floors[0] is floor 1. The last floor is the boss. */
  floors: MapNode[][];
}

/** The map rules of one Tower. */
export interface MapRules {
  floors: number;
  /** Open-floor weights. */
  weights: Readonly<Record<'match' | 'event' | 'tough' | 'roost', number>>;
  /** Tough Matches only on these floors (inclusive). */
  toughFloors: readonly [number, number];
  maxTough: number;
  maxRoosts: number;
  /** Floors that always have a Roost as one of their nodes. */
  roostFloors: readonly number[];
  /** Open floors may have a single node (only Tower 1's teaching map). */
  allowSingleNodes?: boolean;
}

export function mapRules(tower: TowerId): MapRules {
  const floors = towerSettings(tower).floors;
  const base: MapRules = {
    floors,
    weights: { match: 50, event: 25, tough: 15, roost: 10 },
    toughFloors: [Math.ceil(floors / 2), floors - 2],
    maxTough: floors,
    maxRoosts: 1,
    roostFloors: [],
  };
  // Tower 1 (tower-1.md section 3): the tuck shop is on floor 4; Tough Matches
  // only on floors 4 to 6, at most 2.
  if (tower === 1) return { ...base, toughFloors: [4, 6], maxTough: 2, roostFloors: [4] };
  return base;
}

/** A small seeded source over the map's own PRNG stream. */
function rng(seed: number) {
  let state = (seed ^ 0x5bd1e995) | 0;
  return {
    next(): number {
      const [f, s] = prngStep(state);
      state = s;
      return f;
    },
    int(n: number): number {
      return Math.floor(this.next() * n);
    },
  };
}

type OpenType = keyof MapRules['weights'];

function pickWeighted(r: ReturnType<typeof rng>, weights: Partial<Record<OpenType, number>>): OpenType {
  const entries = Object.entries(weights).filter(([, w]) => (w ?? 0) > 0) as [OpenType, number][];
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = r.next() * total;
  for (const [type, w] of entries) {
    roll -= w;
    if (roll < 0) return type;
  }
  return entries[entries.length - 1][0];
}

function nodeId(floor: number, index: number): string {
  return `f${floor}n${index}`;
}

/**
 * Links floor `from` to floor `to`. Each node gets 1 or 2 links, every node
 * on `to` gets at least one, and links never cross.
 */
function link(r: ReturnType<typeof rng>, from: MapNode[], to: MapNode[]): void {
  const a = from.length;
  const b = to.length;
  for (let i = 0; i < a; i++) {
    const j = a === 1 ? 0 : Math.round((i * (b - 1)) / (a - 1));
    from[i].next = [to[j].id];
  }
  // Give every orphan on `to` a link from the nearest node, keeping order.
  for (let j = 0; j < b; j++) {
    if (from.some(n => n.next.includes(to[j].id))) continue;
    const i = a === 1 ? 0 : Math.min(a - 1, Math.max(0, Math.round((j * (a - 1)) / (b - 1))));
    const source = from[i];
    source.next = [...source.next, to[j].id].sort((x, y) => to.findIndex(n => n.id === x) - to.findIndex(n => n.id === y));
  }
  // Sometimes add a second link to a neighbour, if it does not cross.
  for (let i = 0; i < a; i++) {
    const source = from[i];
    if (source.next.length >= 2 || r.next() >= 0.35) continue;
    const j = to.findIndex(n => n.id === source.next[0]);
    const k = r.next() < 0.5 ? j - 1 : j + 1;
    if (k < 0 || k >= b) continue;
    const crosses = from.some((other, oi) => oi !== i && other.next.some(id => {
      const oj = to.findIndex(n => n.id === id);
      return (oi < i && oj > k) || (oi > i && oj < k);
    }));
    if (!crosses) source.next = [...source.next, to[k].id].sort((x, y) => to.findIndex(n => n.id === x) - to.findIndex(n => n.id === y));
  }
}

/** Builds a seeded map from the Tower's rules. */
export function generateMap(tower: TowerId, seed: number): RunMap {
  const rules = mapRules(tower);
  const r = rng(seed);
  const floors: MapNode[][] = [];
  const last = rules.floors;
  const perch = last - 1;
  let roosts = 0;
  let toughs = 0;

  for (let floor = 1; floor <= last; floor++) {
    const prevSize = floors.length ? floors[floors.length - 1].length : 2;
    let types: MapNodeType[];
    if (floor === last) types = ['boss'];
    else if (floor === perch) types = ['perch'];
    else {
      const max = prevSize === 1 ? 2 : 3;
      const size = floor === 1 ? 2 : 2 + r.int(max - 1);
      if (floor === 1) types = Array(size).fill('match');
      else {
        const prevHasRest = floors[floors.length - 1].some(n => n.type === 'roost' || n.type === 'perch');
        const nextIsPerch = floor + 1 === perch;
        types = [];
        const forceRoost = rules.roostFloors.includes(floor);
        if (forceRoost) {
          types.push('roost');
          roosts++;
        }
        while (types.length < size) {
          const weights: Partial<Record<OpenType, number>> = { ...rules.weights };
          const toughOk = floor >= rules.toughFloors[0] && floor <= rules.toughFloors[1] && toughs < rules.maxTough;
          if (!toughOk) weights.tough = 0;
          const forcedLater = rules.roostFloors.filter(f => f > floor).length;
          const roostOk = roosts + forcedLater < rules.maxRoosts && !prevHasRest && !nextIsPerch && !types.includes('roost')
            && !rules.roostFloors.some(f => Math.abs(f - floor) === 1);
          if (!roostOk) weights.roost = 0;
          const type = pickWeighted(r, weights);
          if (type === 'tough') toughs++;
          if (type === 'roost') roosts++;
          types.push(type);
        }
        // Shuffle so a forced Roost is not always the left node.
        for (let i = types.length - 1; i > 0; i--) {
          const j = r.int(i + 1);
          [types[i], types[j]] = [types[j], types[i]];
        }
      }
    }
    floors.push(types.map((type, index) => ({ id: nodeId(floor, index), floor, type, next: [] })));
  }
  // Tower 1 (tower-1.md section 3): floor 1 is a Match against Toby or the Twins.
  if (tower === 1) floors[0].forEach((node, i) => (node.content = i === 0 ? 'npc:toby' : 'npc:twins'));
  for (let f = 0; f < floors.length - 1; f++) link(r, floors[f], floors[f + 1]);
  return { tower, floors };
}

function fixed(floor: number, nodes: [MapNodeType, string?][]): MapNode[] {
  return nodes.map(([type, content], index) => ({ id: nodeId(floor, index), floor, type, next: [], ...(content ? { content } : {}) }));
}

/** Tower 1's first run ever: a fixed map that teaches each node in order (tower-1.md section 3). */
export function tower1TeachingMap(): RunMap {
  const floors: MapNode[][] = [
    fixed(1, [['match', 'npc:toby']]),
    fixed(2, [['event', 'welcome-to-saturday-juniors']]),
    fixed(3, [['match', 'npc:twins'], ['event', 'gerald-wants-in']]),
    fixed(4, [['roost']]),
    fixed(5, [['match', 'npc:bartholomew'], ['tough', 'npc:coach-plover']]),
    fixed(6, [['event', 'margaret-is-watching'], ['match', 'npc:daisy']]),
    fixed(7, [['perch']]),
    fixed(8, [['boss', 'boss:prodigy']]),
  ];
  for (let f = 0; f < floors.length - 1; f++) {
    for (const node of floors[f]) node.next = floors[f + 1].map(n => n.id);
  }
  return { tower: 1, floors };
}

/** Every node, floor by floor. */
export function mapNodes(map: RunMap): MapNode[] {
  return map.floors.flat();
}

export function findNode(map: RunMap, id: string): MapNode | undefined {
  return mapNodes(map).find(n => n.id === id);
}

/** Whether `toId` is a node Viktor may move to from `fromId` (null: the run has not started). */
export function canMoveTo(map: RunMap, fromId: string | null, toId: string): boolean {
  if (fromId === null) return map.floors[0].some(n => n.id === toId);
  return findNode(map, fromId)?.next.includes(toId) ?? false;
}

/**
 * Checks a map against README section 2 and the Tower's rules. Returns the
 * problems in plain words; an empty list means the map is valid.
 */
export function validateMap(map: RunMap, rules: MapRules = mapRules(map.tower)): string[] {
  const problems: string[] = [];
  const { floors } = map;
  const last = rules.floors;
  if (floors.length !== last) problems.push(`has ${floors.length} floors, not ${last}`);
  const ids = new Set<string>();
  floors.forEach((nodes, fi) => {
    const floor = fi + 1;
    const open = floor < last - 1;
    const min = open && !rules.allowSingleNodes ? 2 : 1;
    const max = open ? 3 : 1;
    if (nodes.length < min || nodes.length > max) problems.push(`floor ${floor} has ${nodes.length} nodes`);
    for (const n of nodes) {
      if (open && (n.type === 'perch' || n.type === 'boss')) problems.push(`${n.type} on open floor ${floor}`);
      if (new Set(n.next).size !== n.next.length) problems.push(`${n.id} repeats a link`);
      if (ids.has(n.id)) problems.push(`duplicate id ${n.id}`);
      ids.add(n.id);
      if (n.floor !== floor) problems.push(`${n.id} says floor ${n.floor}`);
      if (floor < last) {
        if (n.next.length < 1 || n.next.length > 2) problems.push(`${n.id} has ${n.next.length} links`);
        for (const id of n.next) if (!floors[fi + 1]?.some(m => m.id === id)) problems.push(`${n.id} links to ${id}, not on the next floor`);
      } else if (n.next.length) problems.push(`boss ${n.id} has links`);
    }
  });
  if (floors[0]?.some(n => n.type !== 'match')) problems.push('floor 1 is not all Matches');
  if (!(floors[last - 2]?.length === 1 && floors[last - 2][0].type === 'perch')) problems.push('the floor before the boss is not a single Perch');
  if (!(floors[last - 1]?.length === 1 && floors[last - 1][0].type === 'boss')) problems.push('the top floor is not a single boss');
  const all = floors.flat();
  if (all.filter(n => n.type === 'roost').length > Math.max(rules.maxRoosts, rules.roostFloors.length)) problems.push('too many Roosts');
  for (const f of rules.roostFloors) if (!floors[f - 1]?.some(n => n.type === 'roost')) problems.push(`floor ${f} has no Roost`);
  const toughs = all.filter(n => n.type === 'tough');
  if (toughs.length > rules.maxTough) problems.push('too many Tough Matches');
  for (const n of toughs) if (n.floor < rules.toughFloors[0] || n.floor > rules.toughFloors[1]) problems.push(`Tough Match on floor ${n.floor}`);
  for (let fi = 1; fi < floors.length; fi++) {
    const rest = (n: MapNode) => n.type === 'roost' || n.type === 'perch';
    if (floors[fi].some(rest) && floors[fi - 1].some(rest)) problems.push(`rest nodes on floors ${fi} and ${fi + 1}`);
  }
  // Every node can reach the boss, and every node can be reached.
  for (let fi = 1; fi < floors.length; fi++) {
    for (const n of floors[fi]) if (!floors[fi - 1].some(p => p.next.includes(n.id))) problems.push(`${n.id} cannot be reached`);
  }
  return problems;
}
