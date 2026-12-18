import { MathUtils } from 'three';
import { worldX, worldZ, depth } from './tideStage';
import type { TideFrame } from './tideRenderer';
import type { court } from './tideLight';

type Burst = { at: number; kind: 'wash' | 'ink' | 'lost'; delay: number };
export type Passage = {
  from: TideFrame;
  origin: number;
  start: number;
  landing: number;
  bursts: Burst[];
  end: number;
};
const { smoothstep, lerp } = MathUtils;
export const lifetime = (b: Burst) => (b.kind === 'wash' ? 526 : 278);

/** Seek and undo don't carry an animation signal. Capture and downstream
 * interception are separate beats, even if they happen on the same square. */
export function passage(from: TideFrame, to: TideFrame, start: number): Passage | undefined {
  if (to.calm || !to.move) return;
  const { from: origin, to: landing } = to.move;
  if (!from.helpers.some((h) => h.at === origin)) return;
  const bursts: Burst[] = [];
  for (const c of from.coats) {
    const gone = !to.coats.some((o) => o.id === c.id);
    if (c.at === landing) {
      const rescued = gone && from.steam.includes(landing);
      bursts.push({ at: landing, kind: rescued ? 'wash' : 'ink', delay: 148 });
    } else if (gone && from.steam.includes(c.at + 6) && to.helpers.some((h) => h.at === c.at + 6)) {
      bursts.push({ at: c.at + 6, kind: 'wash', delay: 343 });
    }
  }
  for (const h of from.helpers) {
    if (!to.helpers.some((o) => o.id === h.id)) {
      bursts.push({ at: h.at === origin ? landing : h.at, kind: 'lost', delay: 326 });
    }
  }
  const duration = Math.max(476, ...bursts.map((b) => b.delay + lifetime(b)));
  return { from, origin, start, landing, bursts, end: start + duration };
}

/** A new React object or a tap on a different square does not disturb
 * a running animation. */
export function sameTable(a: TideFrame, b: TideFrame) {
  return (
    a.helpers.length === b.helpers.length &&
    a.coats.length === b.coats.length &&
    a.steam.length === b.steam.length &&
    a.rags.length === b.rags.length &&
    a.helpers.every((x) => b.helpers.some((y) => x.id === y.id && x.kind === y.kind && x.at === y.at)) &&
    a.coats.every((x) => b.coats.some((y) => x.id === y.id && x.at === y.at && x.ink === y.ink)) &&
    a.rags.every((x) => b.rags.includes(x)) &&
    a.steam.every((x) => b.steam.includes(x))
  );
}

type Court = ReturnType<typeof court>;
// Leave the crown inside the viewport on a first-rank slide.
function stepHeight(q: number, z: number, knight: boolean) {
  const jump = Math.sin(Math.PI * q) * (knight ? 0.324 : 0.196);
  return Math.min(jump, 0.039 + (z - worldZ(0)) / depth);
}
export function occupants(board: Court, frame: TideFrame, move: Passage | undefined, ms: number) {
  const from = move?.from;
  const p = smoothstep(ms, 0, 190);
  const fall = smoothstep(ms, 190, 390);
  const entry = smoothstep(ms, 239, 449);
  const take = 1 - smoothstep(ms, 99, 192);
  const sink = smoothstep(ms, 296, 399);
  const dried = smoothstep(ms, 198, 344);
  board.begin();
  for (const h of frame.helpers) {
    const start = from?.helpers.find((o) => o.id === h.id)?.at ?? h.at;
    const q = h.at === start ? 1 : p;
    const hop = q === 1 ? 0 : Math.sin(Math.PI * q);
    const picked = Number(frame.selected === h.at);
    const x = lerp(worldX(start), worldX(h.at), q),
      z = lerp(worldZ(start), worldZ(h.at), q);
    board.place(
      h.kind,
      x,
      z,
      0.034 * picked + stepHeight(q, z, h.kind === 'knight'),
      1,
      0.19 * hop,
      0,
      picked,
      frame.steam.includes(h.at),
    );
  }
  if (move) {
    for (const h of move.from.helpers)
      if (!frame.helpers.some((o) => o.id === h.id)) {
        const at = h.at === move.origin ? move.landing : h.at;
        const x = lerp(worldX(h.at), worldX(at), p),
          z = lerp(worldZ(h.at), worldZ(at), p);
        const lift = h.at === at ? 0 : stepHeight(p, z, h.kind === 'knight');
        board.place(h.kind, x, z + 0.21 * sink, lift, 1 - sink, sink * 0.91, 0, 0, false);
      }
    for (const c of move.from.coats) {
      if (c.at === move.landing) {
        board.place(
          'coat',
          worldX(c.at),
          worldZ(c.at),
          0.097 * (1 - take),
          take,
          (1 - take) * 0.62,
          c.ink,
          0,
          move.from.steam.includes(c.at),
        );
      } else if (!frame.coats.some((o) => o.id === c.id)) {
        board.place(
          'coat',
          worldX(c.at),
          worldZ(c.at) + depth * fall,
          0.1 * sink,
          1 - sink,
          sink,
          c.ink,
          0,
          move.from.steam.includes(c.at + 6),
        );
      }
    }
    for (const at of move.from.rags)
      if (!frame.rags.includes(at))
        board.place('rags', worldX(at), worldZ(at), 0, 1 - dried, 0.1, 0, 0, false);
  }
  for (const c of frame.coats) {
    const prev = from?.coats.find((o) => o.id === c.id);
    // At full ink a dry capture may return to the previous square.
    const returned = !!prev && (prev.ink < c.ink || prev.at > c.at || prev.at === move?.landing);
    const fresh = !!from && (!prev || returned);
    const at = prev && !fresh ? prev.at : c.at;
    const q = fresh ? entry : fall;
    const x = lerp(worldX(at), worldX(c.at), q);
    const z = lerp(worldZ(at), worldZ(c.at), q) - (fresh ? (1 - entry) * depth : 0);
    board.place(
      'coat',
      x,
      z,
      0,
      fresh ? entry : 1,
      0.121 * Math.sin(q * Math.PI),
      c.ink,
      0,
      frame.steam.includes(c.at),
    );
  }
  for (const at of frame.rags) {
    const spawn = from && !from.rags.includes(at);
    board.place(
      'rags',
      worldX(at),
      worldZ(at),
      0,
      spawn ? dried : 1,
      0.19 + (spawn ? 1 - dried : 0),
      0,
      0,
      false,
    );
  }
  board.finishFrame();
}
