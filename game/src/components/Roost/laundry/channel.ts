// One turn is a chess move, then one simultaneous pull of the river.
// No random spawns or opponent decisions. A preview always plays the
// same tide and uses the steam shown on the board at the start of the turn.
export const width = 6;
export const cells = width * width;
export type Kind = 'rook' | 'bishop' | 'knight';
export type Mate = Exclude<Kind, 'rook'>;
export type Helper = { id: string; at: number; kind: Kind };
export type Coat = { id: string; at: number; ink: number };
export type Entry = Coat & { due: number };
export type Move = { from: number; to: number };
export type Shift = {
  name: string;
  helpers: Helper[];
  coats: Coat[];
  waiting: Entry[];
  currents: number[][];
};
export type Tide = {
  helpers: Helper[];
  coats: Coat[];
  waiting: Entry[];
  steam: number[];
  currents: number[][];
  rags: number[];
  turn: number;
  rescued: number;
  total: number;
  clean: boolean;
  end?: 'spill' | 'swept' | 'trapped' | 'done';
};
export type Passage = {
  next: Tide;
  step: Move;
  wash: number[];
  catch: number[];
  swept: Helper[];
  dry: boolean;
  spill: number[];
  arrivals: number[];
};

export function square(at: number) {
  return 'abcdef'[at % width] + (width - Math.floor(at / width));
}
export function openGate(shift: Shift): Tide {
  return {
    helpers: shift.helpers,
    coats: shift.coats,
    waiting: shift.waiting,
    currents: shift.currents,
    steam: shift.currents[0],
    rags: [],
    turn: 0,
    rescued: 0,
    total: shift.coats.length + shift.waiting.length,
    clean: true,
  };
}

const travel: Record<Kind, number[][]> = {
  rook: [
    [1, 0],
    [-1, 0],
    [0, -1],
    [0, 1],
  ],
  bishop: [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ],
  knight: [
    [1, 2],
    [2, 1],
    [2, -1],
    [1, -2],
    [-1, -2],
    [-2, -1],
    [-2, 1],
    [-1, 2],
  ],
};

export function lanes(t: Tide, from: number): number[] {
  const helper = t.helpers.find((p) => p.at === from);
  const destinations: number[] = [];
  if (!helper || t.end) return destinations;
  for (const [dx, dy] of travel[helper.kind]) {
    for (let d = 1; d < width; d++) {
      const x = (from % width) + dx * d,
        y = Math.floor(from / width) + dy * d;
      if (x < 0 || x >= width || y < 0 || y >= width) break;
      const at = y * width + x;
      if (t.rags.includes(at) || t.helpers.some((h) => h.at === at)) break;
      destinations.push(at);
      if (helper.kind === 'knight' || t.coats.some((c) => c.at === at)) break;
    }
  }
  return destinations;
}

export function moves(t: Tide): Move[] {
  return t.helpers.flatMap((h) => lanes(t, h.at).map((to) => ({ from: h.at, to })));
}

export function incoming(t: Tide) {
  return t.waiting.filter((c) => c.due <= t.turn + 1);
}

// A dry capture postpones one coat. It rejoins the current after the
// other coats move, ahead of any new arrivals at that same inlet.
export function play(t: Tide, step: Move): Passage | undefined {
  if (!lanes(t, step.from).includes(step.to)) return;
  return advance(t, step);
}

function advance(t: Tide, step: Move): Passage {
  const { from, to } = step;
  const turn = t.turn + 1;
  const wash: number[] = [],
    caught: number[] = [],
    spill: number[] = [],
    arrivals: number[] = [];
  const swept: Helper[] = [],
    coats: Coat[] = [],
    waiting: Entry[] = [];
  let helpers = t.helpers.map((h) => (h.at === from ? { ...h, at: to } : h));
  let dry: Entry | undefined;
  for (const c of t.coats) {
    if (c.at === to) {
      if (t.steam.includes(to)) wash.push(to);
      else dry = { ...c, at: to % width, due: turn, ink: Math.min(2, c.ink + 1) };
    } else if (c.at >= cells - width) spill.push(c.at);
    else coats.push({ ...c, at: c.at + width });
  }
  for (const c of dry ? [dry, ...t.waiting] : t.waiting) {
    if (c.due > turn || coats.some((other) => other.at === c.at)) waiting.push(c);
    else {
      coats.push({ id: c.id, at: c.at, ink: c.ink });
      arrivals.push(c.at);
    }
  }
  // A helper can collect a second bird in the same move by waiting
  // in running steam. On bare stone, the river carries the helper away.
  for (const h of helpers) {
    const i = coats.findIndex((c) => c.at === h.at);
    if (i < 0) continue;
    if (t.steam.includes(h.at)) {
      coats.splice(i, 1);
      caught.push(h.at);
    } else swept.push(h);
  }
  if (swept.length) helpers = helpers.filter((h) => !swept.includes(h));
  const rags = dry && !coats.some((c) => c.at === from) ? [from] : [];
  const next: Tide = {
    ...t,
    turn,
    helpers,
    coats,
    waiting,
    rags,
    steam: t.currents[turn % t.currents.length],
    rescued: t.rescued + wash.length + caught.length,
    clean: t.clean && !dry && !swept.length,
  };
  if (spill.length) next.end = 'spill';
  else if (next.rescued === next.total) next.end = 'done';
  else if (!helpers.length) next.end = 'swept';
  else if (!helpers.some((h) => lanes(next, h.at).length)) next.end = 'trapped';
  return { next, step, wash, catch: caught, swept, dry: !!dry, spill, arrivals };
}

// Enumerate public, deterministic replies for hints and the board overlay.
export function crossings(t: Tide, from?: number) {
  return (from === undefined ? moves(t) : lanes(t, from).map((to) => ({ from, to }))).map((step) =>
    advance(t, step),
  );
}
