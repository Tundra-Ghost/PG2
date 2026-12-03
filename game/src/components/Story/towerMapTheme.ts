import type { RunAction, TowerId } from '@pigeon-chess/game-core';

/**
 * How each Tower's run map looks. Tower 1 is Wren's world, so its map is a
 * child's crayon drawing. Tower 2 is the inside of a pendulum case (brass,
 * walnut, one hour per floor). Tower 3 is a vine on the glass wall of the
 * Old Palm House (buds, flowers, condensation). Tower 4 is the grand staircase of
 * the Mirror Palace (oval mirrors, Masked nodes, a reflection a beat late). The other Towers keep the plain map until they get
 * their own look: add a theme here and a branch in TowerMap.
 */
export type MapTheme = 'crayon' | 'clockwork' | 'garden' | 'mirror' | 'classic';

export const MAP_THEMES: Readonly<Record<TowerId, MapTheme>> = {
  1: 'crayon',
  2: 'clockwork',
  3: 'garden',
  4: 'mirror',
  5: 'classic',
};

export function mapThemeFor(tower: TowerId): MapTheme {
  return MAP_THEMES[tower] ?? 'classic';
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** A floor's hour on the Clocktower map: floor 1 is I, floor 12 is XII, then it goes round again. */
export function romanHour(floor: number): string {
  return ROMAN[((Math.floor(floor) % 12) + 12) % 12];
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
