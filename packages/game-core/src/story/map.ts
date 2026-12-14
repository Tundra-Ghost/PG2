import { prngStep } from '../engine/prng';
import { addedFloors, longFloor, towerSettings, type TowerId } from './towers';
import { ELITE_HOUSE_RULES } from './houseRules';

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
  /**
   * Viktor's colour at a match node (README section 4, Colours). Seeded per
   * node from Tower 2 on; the boss is always White. Unset means White.
   */
  color?: 'white' | 'black';
  /** An Overgrown Path (Tower 3): the match adds one seeded board card and pays more (overgrown.ts). */
  overgrown?: boolean;
  /** A Masked node (Tower 4): its type stays hidden on the map until Viktor arrives, and it pays more (relics.maskedShown). */
  masked?: boolean;
  /**
   * An Elite Tough Match (story-run-shop.md section 2.1, version 3 runs): the
   * House Rule the enemy brings. It also pays more and offers a Napkin pick of 3.
   * Seeded by `seedElites` from its own stream.
   */
  elite?: string;
}

export interface RunMap {
  tower: TowerId;
  /** Built from the longer map rules (RunRecord.mapRules 2). */
  long?: true;
  /** floors[0] is floor 1. The last floor is the boss. */
  floors: MapNode[][];
}

export type MapWeights = Readonly<Record<'match' | 'event' | 'tough' | 'roost', number>>;

/**
 * A floor whose content the Tower fixes (map rules v2).
 * - `all`: the floor is a single node of this type (a Landing Perch).
 * - `nodes`: exactly these nodes, left to right (a gatekeeper floor).
 * - `include`: these nodes, plus seeded open nodes up to 2 or 3 (a Roost floor).
 * - `content`: on floor 1, the opponents of its Match nodes, in order.
 */
export interface FixedFloor {
  all?: 'perch';
  nodes?: readonly (readonly [MapNodeType, string?])[];
  include?: readonly (readonly [MapNodeType, string?])[];
  content?: readonly string[];
}

/** The map rules of one Tower. */
export interface MapRules {
  floors: number;
  /** Open-floor weights. */
  weights: MapWeights;
  /** Weights for single floors, by floor number. */
  floorWeights?: Readonly<Record<number, MapWeights>>;
  /** Floors with fixed content, by floor number. */
  fixedFloors?: Readonly<Record<number, FixedFloor>>;
  /** Seed Viktor's colour per match node (Tower 2 on). The boss is always White. */
  seededColour?: boolean;
  /** Tough Matches only on these floors (inclusive). */
  toughFloors: readonly [number, number];
  maxTough: number;
  maxRoosts: number;
  /** Floors that always have a Roost as one of their nodes. */
  roostFloors: readonly number[];
  /** Open floors may have a single node (only Tower 1's teaching map). */
  allowSingleNodes?: boolean;
  /** Overgrown Paths (Tower 3): match nodes on these floors are Overgrown with this chance. */
  overgrown?: { floors: readonly number[]; chance: number };
  /** Masked nodes (Tower 4): Match, Tough Match and Event nodes on these floors are Masked with this chance. */
  masked?: { floors: readonly number[]; chance: number };
}

/**
 * A Tower's map rules. `long`: the longer map (docs/design/story-longer-towers-and-upgrades.md):
 * floors added after the Tower's insert floor (open, a Landing Perch, then open
 * in Towers 2 to 5), every floor above moved up.
 */
export function mapRules(tower: TowerId, long = false): MapRules {
  const short = shortMapRules(tower);
  return long ? lengthen(tower, short) : short;
}

function lengthen(tower: TowerId, rules: MapRules): MapRules {
  const up = (f: number) => longFloor(tower, f);
  const added = addedFloors(tower);
  const rekey = <T>(rec: Readonly<Record<number, T>> | undefined) =>
    rec && Object.fromEntries(Object.entries(rec).map(([f, v]) => [up(Number(f)), v])) as Record<number, T>;
  const open = added.filter((_, i) => i !== 1);
  const spread = (spec: MapRules['overgrown']) => spec && { ...spec, floors: [...spec.floors.map(up), ...open].sort((a, b) => a - b) };
  const out: MapRules = {
    ...rules,
    floors: up(rules.floors),
    toughFloors: [up(rules.toughFloors[0]), up(rules.toughFloors[1])],
    maxTough: rules.maxTough + 1,
    roostFloors: rules.roostFloors.map(up),
  };
  if (rules.fixedFloors) out.fixedFloors = rekey(rules.fixedFloors);
  if (rules.floorWeights) out.floorWeights = rekey(rules.floorWeights);
  if (rules.overgrown) out.overgrown = spread(rules.overgrown);
  if (rules.masked) out.masked = spread(rules.masked);
  // The middle added floor is a second Landing: a single Perch. Without it the
  // extra matches cost about 10 points of full-run clear rate (balance-report.md).
  out.fixedFloors = { ...(out.fixedFloors ?? {}), [added[1]]: { all: 'perch' } };
  return out;
}

function shortMapRules(tower: TowerId): MapRules {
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
  const spec = TOWER_MAPS[tower];
  const roostFloors = Object.entries(spec.fixedFloors)
    .filter(([, f]) => f.include?.some(([type]) => type === 'roost') || f.nodes?.some(([type]) => type === 'roost'))
    .map(([floor]) => Number(floor));
  const floorWeights: Record<number, MapWeights> = {};
  for (const f of spec.openFloors) floorWeights[f] = spec.openWeights;
  return {
    ...base,
    toughFloors: spec.toughFloors,
    maxTough: spec.maxTough,
    maxRoosts: 2,
    roostFloors,
    fixedFloors: spec.fixedFloors,
    floorWeights,
    seededColour: true,
    ...(spec.overgrown ? { overgrown: spec.overgrown } : {}),
    ...(spec.masked ? { masked: spec.masked } : {}),
  };
}

/**
 * Towers 2 to 5 (each tower-N.md section 3): a mid-tower Landing Perch, a
 * gatekeeper floor, two Roosts. `openFloors` take `openWeights` (no Roost:
 * both Roosts are fixed); other open floors use the README weights.
 */
interface TowerMapSpec {
  toughFloors: readonly [number, number];
  maxTough: number;
  openFloors: readonly number[];
  openWeights: MapWeights;
  fixedFloors: Readonly<Record<number, FixedFloor>>;
  overgrown?: { floors: readonly number[]; chance: number };
  masked?: { floors: readonly number[]; chance: number };
}

const TOWER_MAPS: Readonly<Record<Exclude<TowerId, 1>, TowerMapSpec>> = {
  2: {
    toughFloors: [5, 10],
    maxTough: 3,
    openFloors: [5, 8, 10],
    openWeights: { match: 55, event: 30, tough: 15, roost: 0 },
    fixedFloors: {
      1: { content: ['npc:penny-farthing', 'npc:tick-and-tock'] },
      4: { include: [['roost']] },
      6: { all: 'perch' },
      7: { nodes: [['tough', 'npc:reginald-beak'], ['match']] },
      9: { include: [['roost']] },
    },
  },
  3: {
    toughFloors: [5, 11],
    maxTough: 3,
    openFloors: [2, 3, 5, 6, 9, 11],
    openWeights: { match: 55, event: 30, tough: 15, roost: 0 },
    fixedFloors: {
      1: { content: ['npc:rowan-thistle', 'npc:allotment-committee'] },
      4: { include: [['roost']] },
      7: { all: 'perch' },
      8: { nodes: [['tough', 'npc:hedge-maze-pigeon'], ['match']] },
      10: { include: [['roost']] },
    },
    // Overgrown Paths (tower-3.md section 3): about 1 in 5 nodes on floors 5, 6, 9 and 11.
    overgrown: { floors: [5, 6, 9, 11], chance: 0.2 },
  },
  4: {
    toughFloors: [5, 12],
    maxTough: 4,
    openFloors: [2, 3, 5, 6, 9, 11, 12],
    openWeights: { match: 50, event: 30, tough: 20, roost: 0 },
    fixedFloors: {
      1: { content: ['npc:footman', 'npc:lady-lorgnette'] },
      4: { include: [['roost']] },
      7: { all: 'perch' },
      8: { nodes: [['tough', 'npc:reflection'], ['match']] },
      10: { include: [['roost']] },
    },
    // Masked nodes (tower-4.md section 3): about 1 in 5 nodes on open floors.
    masked: { floors: [2, 3, 5, 6, 9, 11, 12], chance: 0.2 },
  },
  5: {
    toughFloors: [5, 13],
    maxTough: 4,
    openFloors: [2, 3, 5, 6, 9, 10, 13],
    openWeights: { match: 45, event: 30, tough: 25, roost: 0 },
    fixedFloors: {
      1: { content: ['npc:brother-pip', 'npc:sister-crumb'] },
      4: { include: [['roost']] },
      7: { all: 'perch' },
      8: { nodes: [['tough', 'npc:magnus'], ['match']] },
      11: { include: [['roost']] },
      12: { nodes: [['match', 'old-friends'], ['match', 'old-friends']] },
    },
    // Overgrown and Masked nodes (tower-5.md section 3): about 1 in 6 each, never both on one node.
    overgrown: { floors: [2, 3, 5, 6, 9, 10, 13], chance: 1 / 6 },
    masked: { floors: [2, 3, 5, 6, 9, 10, 13], chance: 1 / 6 },
  },
};

/** Floors that are a single Perch: the Landing (if any) and the floor before the boss. */
export function perchFloors(rules: MapRules): number[] {
  const out = Object.entries(rules.fixedFloors ?? {}).filter(([, f]) => f.all === 'perch').map(([floor]) => Number(floor));
  return [...out, rules.floors - 1];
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
export function generateMap(tower: TowerId, seed: number, long = false): RunMap {
  const rules = mapRules(tower, long);
  const r = rng(seed);
  const floors: MapNode[][] = [];
  const last = rules.floors;
  const perches = perchFloors(rules);
  const fixedFloors = rules.fixedFloors ?? {};
  const isRestFloor = (f: number) => perches.includes(f) || rules.roostFloors.includes(f);
  let roosts = 0;
  let toughs = 0;
  // Gatekeepers count toward the Tough Match limit.
  for (const f of Object.values(fixedFloors)) toughs += (f.nodes ?? []).filter(([type]) => type === 'tough').length;

  for (let floor = 1; floor <= last; floor++) {
    const prevSize = floors.length ? floors[floors.length - 1].length : 2;
    const fixedFloor: FixedFloor | undefined = fixedFloors[floor];
    let types: MapNodeType[];
    let contents: (string | undefined)[] = [];
    if (floor === last) types = ['boss'];
    else if (perches.includes(floor)) types = ['perch'];
    else if (fixedFloor?.nodes) {
      types = fixedFloor.nodes.map(([type]) => type);
      contents = fixedFloor.nodes.map(([, content]) => content);
    } else {
      const max = prevSize === 1 ? 2 : 3;
      const size = floor === 1 ? 2 : 2 + r.int(max - 1);
      if (floor === 1) types = Array(size).fill('match');
      else {
        const prevHasRest = floors[floors.length - 1].some(n => n.type === 'roost' || n.type === 'perch');
        const nextIsPerch = perches.includes(floor + 1);
        types = [];
        const forceRoost = rules.roostFloors.includes(floor);
        if (forceRoost) {
          types.push('roost');
          roosts++;
        }
        while (types.length < size) {
          const weights: Partial<Record<OpenType, number>> = { ...(rules.floorWeights?.[floor] ?? rules.weights) };
          const toughOk = floor >= rules.toughFloors[0] && floor <= rules.toughFloors[1] && toughs < rules.maxTough;
          if (!toughOk) weights.tough = 0;
          const forcedLater = rules.roostFloors.filter(f => f > floor).length;
          const roostOk = roosts + forcedLater < rules.maxRoosts && !prevHasRest && !nextIsPerch && !types.includes('roost')
            && !rules.roostFloors.some(f => Math.abs(f - floor) === 1) && !(rules.fixedFloors && (isRestFloor(floor - 1) || isRestFloor(floor + 1)));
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
    floors.push(types.map((type, index) => ({ id: nodeId(floor, index), floor, type, next: [], ...(contents[index] ? { content: contents[index] } : {}) })));
  }
  // Tower 1 (tower-1.md section 3): floor 1 is a Match against Toby or the Twins.
  if (tower === 1) floors[0].forEach((node, i) => (node.content = i === 0 ? 'npc:toby' : 'npc:twins'));
  const opening = fixedFloors[1]?.content;
  if (opening) floors[0].forEach((node, i) => (node.content = opening[i % opening.length]));
  for (let f = 0; f < floors.length - 1; f++) link(r, floors[f], floors[f + 1]);
  if (rules.seededColour) seedColours(floors, seed);
  if (rules.overgrown) seedOvergrown(floors, seed, rules.overgrown);
  if (rules.masked) seedMasked(floors, seed, rules.masked);
  return long ? { tower, long: true, floors } : { tower, floors };
}

/** Overgrown match nodes, from their own stream so the map and colours never change. */
function seedOvergrown(floors: MapNode[][], seed: number, spec: NonNullable<MapRules['overgrown']>): void {
  const r = rng(seed ^ 0x0f0e5a11);
  for (const node of floors.flat()) {
    if (!spec.floors.includes(node.floor) || (node.type !== 'match' && node.type !== 'tough') || node.content) continue;
    if (r.next() < spec.chance) node.overgrown = true;
  }
}

/** Masked nodes (Tower 4), from their own stream so the map and colours never change. Never a fixed node. */
function seedMasked(floors: MapNode[][], seed: number, spec: NonNullable<MapRules['masked']>): void {
  const r = rng(seed ^ 0x3a5c0ded);
  for (const node of floors.flat()) {
    if (!spec.floors.includes(node.floor) || !MASKABLE.includes(node.type) || node.content) continue;
    // Never both on one node (tower-5.md section 3). The draw is made either way, so other nodes never change.
    if (r.next() < spec.chance && !node.overgrown) node.masked = true;
  }
}

const MASKABLE: readonly MapNode['type'][] = ['match', 'tough', 'event'];

/** The chance a Tough Match is Elite (owner answer 3). */
export const ELITE_CHANCE = 0.5;

/**
 * Elite Tough Matches (story-run-shop.md section 2.1), for version 3 runs only.
 * From their own stream, so the map, colours and other seeded marks never
 * change. Each Tough Match without a fixed opponent (not a gatekeeper) takes
 * two draws whatever happens, so the pool's size never moves another node.
 * Tower 1's first run (the teaching map) never has Elites.
 */
export function seedElites(map: RunMap, seed: number, opts: { teachingMap: boolean; pool: ReadonlySet<string> }): void {
  if (map.tower === 1 && opts.teachingMap) return;
  const rules = ELITE_HOUSE_RULES[map.tower].filter(id => opts.pool.has(id));
  const r = rng(seed ^ 0x1e11e7e5);
  for (const node of map.floors.flat()) {
    if (node.type !== 'tough' || node.content) continue;
    const elite = r.next() < ELITE_CHANCE;
    const pick = r.int(Math.max(1, rules.length));
    if (elite && rules.length) node.elite = rules[pick];
  }
}

/**
 * Viktor's colour per match node, from its own stream so it never changes the
 * map. Each match node is White or Black by seed; the boss is always White.
 */
function seedColours(floors: MapNode[][], seed: number): void {
  const r = rng(seed ^ 0x2c1b3c6d);
  for (const node of floors.flat()) {
    if (node.type === 'boss') node.color = 'white';
    else if (node.type === 'match' || node.type === 'tough') node.color = r.next() < 0.5 ? 'white' : 'black';
  }
}

/** Viktor's colour at a node. White unless the map seeded Black. */
export function nodeColour(node: Pick<MapNode, 'color'>): 'white' | 'black' {
  return node.color ?? 'white';
}

function fixed(floor: number, nodes: [MapNodeType, string?][]): MapNode[] {
  return nodes.map(([type, content], index) => ({ id: nodeId(floor, index), floor, type, next: [], ...(content ? { content } : {}) }));
}

/**
 * Tower 1's first run ever: a fixed map that teaches each node in order (tower-1.md section 3).
 * `noCross` (RunRecord.teachingLinks 2, #1064): from floor 5, Bartholomew leads to both floor 6
 * nodes and Coach Plover to Daisy only, so no two paths cross. Older records link every node on
 * floor 5 to both, as they were played.
 */
export function tower1TeachingMap(noCross = false): RunMap {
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
  if (noCross) floors[4][1].next = [floors[5][1].id];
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
export function validateMap(map: RunMap, rules: MapRules = mapRules(map.tower, map.long === true)): string[] {
  const problems: string[] = [];
  const { floors } = map;
  const last = rules.floors;
  if (floors.length !== last) problems.push(`has ${floors.length} floors, not ${last}`);
  const ids = new Set<string>();
  const landings = perchFloors(rules).filter(f => f !== last - 1);
  floors.forEach((nodes, fi) => {
    const floor = fi + 1;
    const landing = landings.includes(floor);
    const open = floor < last - 1 && !landing;
    const min = open && !rules.allowSingleNodes ? 2 : 1;
    const max = open ? 3 : 1;
    if (nodes.length < min || nodes.length > max) problems.push(`floor ${floor} has ${nodes.length} nodes`);
    if (landing && nodes.some(n => n.type !== 'perch')) problems.push(`floor ${floor} is not a Landing Perch`);
    const fixedNodes = rules.fixedFloors?.[floor]?.nodes;
    if (fixedNodes && JSON.stringify(nodes.map(n => [n.type, n.content ?? null])) !== JSON.stringify(fixedNodes.map(([t, c]) => [t, c ?? null]))) {
      problems.push(`floor ${floor} is not its fixed nodes`);
    }
    for (const n of nodes) {
      if (rules.seededColour && (n.type === 'match' || n.type === 'tough') && n.color !== 'white' && n.color !== 'black') problems.push(`${n.id} has no colour`);
      if (n.type === 'boss' && n.color === 'black') problems.push('Viktor is Black against the boss');
      if (n.masked && (!rules.masked?.floors.includes(floor) || !MASKABLE.includes(n.type) || n.content)) problems.push(`${n.id} is Masked`);
      if (n.overgrown && (!rules.overgrown?.floors.includes(floor) || (n.type !== 'match' && n.type !== 'tough'))) problems.push(`${n.id} is Overgrown`);
      if (n.overgrown && n.masked) problems.push(`${n.id} is Overgrown and Masked`);
      if (n.elite && (n.type !== 'tough' || n.content || !(ELITE_HOUSE_RULES[map.tower] as readonly string[]).includes(n.elite))) problems.push(`${n.id} is Elite`);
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
  // Paths never cross: nodes are drawn left to right in order, so a link from an earlier node
  // never goes to a later node than a link from a later node (#1064).
  for (let fi = 0; fi < floors.length - 1; fi++) {
    const to = floors[fi + 1];
    const links = floors[fi].flatMap((n, i) => n.next.map(id => [i, to.findIndex(m => m.id === id)] as const));
    for (const [a, b] of links) for (const [c, d] of links) if (a < c && b > d) problems.push(`links cross between floors ${fi + 1} and ${fi + 2}`);
  }
  // Every node can reach the boss, and every node can be reached.
  for (let fi = 1; fi < floors.length; fi++) {
    for (const n of floors[fi]) if (!floors[fi - 1].some(p => p.next.includes(n.id))) problems.push(`${n.id} cannot be reached`);
  }
  return problems;
}
