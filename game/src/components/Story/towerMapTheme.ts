import { LONG_MAP_INSERT, shortFloor, type RunAction, type TowerId } from '@pigeon-chess/game-core';

/**
 * How each Tower's run map looks. Tower 1 is Wren's world, so its map is a
 * child's crayon drawing. Tower 2 is the inside of a pendulum case (brass,
 * walnut, one hour per floor). Tower 3 is a vine on the glass wall of the
 * Old Palm House (buds, flowers, condensation). Tower 4 is the grand staircase of
 * the Mirror Palace (oval mirrors, Masked nodes, a reflection a beat late).
 * Tower 5 is a murmuration of pigeons over the Sanctum that settles into the
 * shape of the tower as Viktor climbs. A Tower without a look of its own keeps
 * the plain map: add a theme here and a branch in TowerMap.
 */
export type MapTheme = 'crayon' | 'clockwork' | 'garden' | 'mirror' | 'murmuration' | 'classic';

export const MAP_THEMES: Readonly<Record<TowerId, MapTheme>> = {
  1: 'crayon',
  2: 'clockwork',
  3: 'garden',
  4: 'mirror',
  5: 'murmuration',
};

export function mapThemeFor(tower: TowerId): MapTheme {
  return MAP_THEMES[tower] ?? 'classic';
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** The quarter hours of the floors the longer map adds (after floor VII), so the Archivist still waits at XII. */
const QUARTERS = ['\u00bc', '\u00bd', '\u00be'];

/**
 * A floor's hour on the Clocktower map: floor 1 is I, floor 12 is XII, then it goes round again.
 * On the longer map the added floors are quarter hours (VII¼, VII½, VII¾) and the boss is still XII.
 */
export function romanHour(floor: number, long = false): string {
  if (long) {
    const short = shortFloor(2, floor);
    const { after } = LONG_MAP_INSERT[2];
    if (short === null) return romanHour(after) + QUARTERS[floor - after - 1];
    return romanHour(short);
  }
  return ROMAN[((Math.floor(floor) % 12) + 12) % 12];
}

/** The minutes for each added quarter-hour floor, as the map tag shows them (#848). */
const MINUTES = [':15', ':30', ':45'];

/**
 * A floor's hour for the Clocktower map tag (#848): the Roman hour, and on an added
 * quarter-hour floor the minutes on a second line (VII over :15). The ¼ ½ ¾ glyphs
 * drew at about 5px and could not be told apart.
 */
export function hourTag(floor: number, long = false): { hour: string; minutes?: string } {
  if (long) {
    const short = shortFloor(2, floor);
    const { after } = LONG_MAP_INSERT[2];
    if (short === null) return { hour: romanHour(after), minutes: MINUTES[floor - after - 1] };
    return { hour: romanHour(short) };
  }
  return { hour: romanHour(floor) };
}

/** The nodes Viktor walked to, in order, from the run's recorded choices. */
export function visitedNodes(actions: readonly RunAction[]): string[] {
  const out: string[] = [];
  for (const action of actions) if (action.t === 'go') out.push(action.nodeId);
  return out;
}

/** A small seeded number in [0, 1) from a string, so a line wobbles the same way every time. */
export function wobbleSeed(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * A hand-drawn line from `a` to `b`: a cubic curve that bows a little to one
 * side and back, like a child's crayon stroke. The ends are pulled in by
 * `inset` so the line stops short of the node circles.
 */
export function wobblyPath(a: Point, b: Point, key: string, inset = 0): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const start = { x: a.x + ux * inset, y: a.y + uy * inset };
  const end = { x: b.x - ux * inset, y: b.y - uy * inset };
  const span = Math.max(0, len - inset * 2);
  const r = wobbleSeed(key);
  const bow = (r - 0.5) * Math.min(18, span * 0.22);
  const bow2 = (wobbleSeed(`${key}~`) - 0.5) * Math.min(12, span * 0.16);
  // Perpendicular to the line.
  const px = -uy;
  const py = ux;
  const c1 = { x: start.x + ux * span * 0.33 + px * bow, y: start.y + uy * span * 0.33 + py * bow };
  const c2 = { x: start.x + ux * span * 0.66 - px * bow2, y: start.y + uy * span * 0.66 - py * bow2 };
  const f = (n: number) => Math.round(n * 10) / 10;
  return `M${f(start.x)} ${f(start.y)} C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(end.x)} ${f(end.y)}`;
}

/** One line of the Sanctum's brass floor directory (tower-5.md sections 1, 3 and 6). Written for pigeons. */
export interface DirectoryEntry {
  name: string;
  note?: string;
}

const SANCTUM_FLOORS: Readonly<Record<number, DirectoryEntry>> = {
  1: { name: 'The Front Steps', note: 'Bread bags at the door.' },
  4: { name: 'The Bread Stall', note: 'Mrs. Dumpling. Rolls since 1974.' },
  7: { name: 'The Nave', note: 'Service in progress. Please find a pew.' },
  8: { name: 'The Bell Chamber', note: 'Visitors with hands, please do not ring.' },
  11: { name: 'The Bread Stall', note: 'Mrs. Dumpling. Rolls since 1974.' },
  12: { name: 'Old Friends', note: 'Humans may watch from the front row.' },
  14: { name: 'The Gallery Steps', note: 'Programmes for the Sitting.' },
  15: { name: 'The Sanctum', note: 'The Flock is sitting.' },
};

/** The Landing Perch the longer map adds (tower 5, floor 10). */
const CHOIR_LOFT: DirectoryEntry = { name: 'The Choir Loft', note: 'Rest your wings. Quietly.' };

/** The short-map floor a Tower 5 floor stands for: the directory and place names are written for those. */
export function sanctumShortFloor(floor: number, long: boolean): number | null {
  return long ? shortFloor(5, floor) : floor;
}

/** The brass directory's line for a Tower 5 floor. Seeded floors are plain stairwells. */
export function sanctumFloor(floor: number, long = false): DirectoryEntry {
  const short = sanctumShortFloor(floor, long);
  if (short === null) return floor === LONG_MAP_INSERT[5].after + 2 ? CHOIR_LOFT : { name: 'Stairwell' };
  return SANCTUM_FLOORS[short] ?? { name: 'Stairwell' };
}

/** How one pigeon in the murmuration drifts: a small loop, in px, degrees and seconds. */
export interface FlockDrift {
  dx: number;
  dy: number;
  rot: number;
  /** One loop, 8 to 14 s. */
  dur: number;
  /** A negative start offset, so the flock never moves in step. */
  delay: number;
}

/**
 * The drift of a node's pigeon on the Tower 5 map, or null when it sits still.
 * Floors Viktor has passed, his own floor and the floor he can go to next
 * have landed. Higher floors are still in the air, and the further up they
 * are the wider they swing, up to 6 px. Seeded by node id, so it never jumps.
 */
export function flockDrift(nodeId: string, floor: number, hereFloor: number): FlockDrift | null {
  const climb = floor - hereFloor - 1;
  if (climb < 1) return null;
  const amp = Math.min(6, 2.5 + climb * 0.7);
  const r1 = wobbleSeed(nodeId);
  const r2 = wobbleSeed(`${nodeId}~y`);
  const r3 = wobbleSeed(`${nodeId}~t`);
  const f = (n: number) => Math.round(n * 10) / 10;
  const dur = f(8 + r3 * 6);
  return {
    dx: f((r1 < 0.5 ? -1 : 1) * amp * (0.6 + r2 * 0.4)),
    dy: f(-amp * (0.4 + r1 * 0.3)),
    rot: f((r2 - 0.5) * 8),
    dur,
    delay: f(-r1 * dur),
  };
}
