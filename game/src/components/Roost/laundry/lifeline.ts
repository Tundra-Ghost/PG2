import { crossings, lanes, width, cells, type Tide, type Move, type Passage } from './channel';

// Can an unimpeded coat still meet steam by capture or interception
// before it leaves the sluice? If not, it has to be sent upstream.
export function closing(t: Tide, at: number) {
  let windows = 0;
  for (let pos = at, n = t.turn; pos < cells; pos += width, n++) {
    const lane = t.currents[n % t.currents.length];
    if (lane.includes(pos) || lane.includes(pos + width)) windows++;
  }
  return windows;
}

function urgency(p: Passage) {
  const t = p.next;
  let utility = 500 * t.rescued;
  if (p.dry) utility -= 75;
  if (p.swept.length) utility -= 250;
  if (t.end === 'done') return Infinity;
  const underFire = t.helpers.flatMap((h) => lanes(t, h.at));
  for (const c of t.coats) {
    const depth = Math.floor(c.at / width);
    const open = t.steam.includes(c.at);
    const forward = c.at + width;
    const caught = t.steam.includes(forward) && t.helpers.some((h) => h.at === forward);
    if (caught) utility += 80;
    else if (open && underFire.includes(c.at)) utility += 40;
    else if (t.steam.includes(forward) && underFire.includes(forward)) utility += 23;
    else if (!closing(t, c.at)) utility -= 100;
    else if (underFire.includes(c.at)) utility += 4;
    utility -= depth * depth;
  }
  return utility;
}

// Ignore interchangeable coats and helpers. Countdowns, unoccupied
// rags and the current phase all matter to the next move.
function signature(t: Tide) {
  return [
    t.turn % t.currents.length,
    t.helpers.map((h) => h.kind[0] + h.at).join('.'),
    t.coats
      .map((c) => c.at)
      .sort((a, b) => a - b)
      .join('.'),
    t.waiting.map((c) => c.at + ':' + Math.max(0, c.due - t.turn)).join('.'),
    t.rags.join('.'),
  ].join('|');
}

export type Line = { route: Move[]; spent: number; complete: boolean };
// Bounded depth-first planner. A suggested move must lead all the way
// to the ferry, including when trying a recovery. Callers offer Undo
// when no route is found within budget, never claim a proof of defeat.
export function* guide(start: Tide, allowDry = 0, budget = 2600): Generator<number, Line> {
  let spent = 0;
  const seen = new Map<string, number>();
  const route: Move[] = [];
  const limit = width + Math.max(0, ...start.waiting.map((c) => c.due - start.turn)) + width * allowDry;
  function* visit(state: Tide, left: number): Generator<number, boolean> {
    if (state.end === 'done') return true;
    if (state.end || route.length >= limit || spent >= budget) return false;
    const key = signature(state);
    if ((seen.get(key) ?? -1) >= left) return false;
    seen.set(key, left);
    if (++spent % 16 === 0) yield spent;
    const options = crossings(state)
      .filter(({ next, dry, swept }) => {
        if (next.end) return next.end === 'done' && (!swept.length || left > 0);
        if ((dry || swept.length) && !left) return false;
        return left > 0 || next.coats.every((c) => closing(next, c.at));
      })
      .map((p) => ({ p, score: urgency(p) }))
      .sort((a, b) => b.score - a.score);
    for (const { p } of options) {
      route.push(p.step);
      if (yield* visit(p.next, left - Number(p.dry || p.swept.length > 0))) return true;
      route.pop();
      if (spent >= budget) return false;
    }
    return false;
  }
  const complete = yield* visit(start, allowDry);
  return { complete, route, spent };
}
