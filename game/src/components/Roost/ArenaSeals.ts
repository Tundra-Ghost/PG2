import type { PerspectiveCamera } from 'three';
import type { Battle } from './types';
import { activations, sigils, marks, type Activation, type Sigil } from './sigils';
import { projectCell } from './ArenaProjection';

// Draw in camera space, on a separate transparent pass. The same projection
// anchors each beam or cast to a piece in both the WebGL and canvas arenas.
type Ctx = CanvasRenderingContext2D;
type Spot = { x: number; y: number; s: number };
const tau = Math.PI * 2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3;
function stroke(c: Ctx, xy: number[]) {
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.stroke();
}
function ring(c: Ctx, x: number, y: number, r: number, aspect = 1, angle = 0, arc = tau) {
  c.beginPath();
  c.ellipse(x, y, r, r * aspect, 0, angle, angle + arc);
  c.stroke();
}
function shard(c: Ctx, x: number, y: number, len: number, spin: number, ratio = 0.37) {
  c.save();
  c.translate(x, y);
  c.rotate(spin);
  c.beginPath();
  c.moveTo(0, -len);
  c.lineTo(len * ratio, 0);
  c.lineTo(0, len);
  c.lineTo(-len * ratio, 0);
  c.closePath();
  c.fill();
  c.restore();
}
// A trail follows the actual capture or teleport. The leading edge accelerates,
// then the tail catches up, leaving the landing square clear for the next turn.
function link(c: Ctx, a: Spot, b: Spot, t: number, key: Sigil) {
  const { gesture, color } = sigils[key];
  const vx = b.x - a.x,
    vy = b.y - a.y;
  const length = Math.hypot(vx, vy);
  if (length < 1 || t > 0.73) return;
  const first = clamp((t - 0.23) * 2),
    last = ease(t * 2.16);
  const amplitude = Math.min(length * 0.27, b.s * 0.93);
  const bolt = gesture === 'fracture' || key === 'arc' || key === 'shock' || key === 'blast';
  const bend = gesture === 'arc' || gesture === 'twins' || gesture === 'lift' || gesture === 'echo';
  c.save();
  c.strokeStyle = color;
  c.shadowColor = color;
  c.shadowBlur = 5;
  c.lineWidth = Math.max(2, b.s * 0.052);
  const line: number[] = [];
  for (let j = 0; j <= 22; j++) {
    const f = first + ((last - first) * j) / 22;
    const offset = amplitude * Math.sin(Math.PI * f) * (bolt ? 0.18 * Math.sin(75 * f + t * 11) : bend ? 1 : 0);
    if (key === 'blast') {
      // Perpendicular displacement makes the file crackle as well as the rank.
      line.push(a.x + vx * f + offset * vy / length, a.y + vy * f - offset * vx / length);
    } else line.push(a.x + vx * f, a.y + vy * f - offset);
  }
  stroke(c, line);
  c.strokeStyle = '#fff7da';
  c.lineWidth *= 0.4;
  stroke(c, line);
  c.restore();
}
// Motions are expressed in square units. Multi-tile effects stay proportionate
// when the camera changes mid-cast or the device rotates.
function draw(
  c: Ctx,
  key: Sigil,
  x: number,
  y: number,
  s: number,
  t: number,
  stamp: Path2D,
  calm: boolean,
  offset: number,
) {
  const { color, gesture } = sigils[key];
  const rise = ease(t * 2),
    fade = 1 - clamp((t - 0.52) / 0.48);
  const size = Math.max(39, s);
  const radius = rise * 0.98;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.lineWidth = 0.027;
  c.fillStyle = c.strokeStyle = color;
  c.globalAlpha = calm ? 0.94 : fade;
  if (!calm) {
    c.save();
    const halo = c.createRadialGradient(0, 0, 0.025, 0, 0, 0.93);
    halo.addColorStop(0, color + 'ad');
    halo.addColorStop(0.42, color + '48');
    halo.addColorStop(1, color + '00');
    c.fillStyle = halo;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
    switch (gesture) {
      case 'lift':
      case 'fall': {
        const sign = gesture === 'lift' ? -1 : 1;
        for (let j = 0; j < 7; j++) {
          const lane = j * 0.16 - 0.48;
          const r = (0.7 + 0.43 * Math.sin(17 * j)) * sign;
          const h = r * (1.35 * t - 0.4);
          stroke(c, [lane, h, lane, h - 0.38 * r * (1 - t)]);
          shard(c, lane, h, 0.065, 0);
        }
        break;
      }
      case 'out':
      case 'in':
      case 'echo': {
        for (let j = 0; j < 3; j++) {
          const f = clamp(t * 1.32 - j * 0.16);
          const r = gesture === 'in' ? 1 - f : ease(f);
          if (f > 0 && f < 1)
            ring(c, gesture === 'echo' ? (j - 1) * 0.23 : 0, 0, 0.04 + r * (1.34 - 0.18 * j), 0.61);
        }
        break;
      }
      case 'fracture':
        for (let j = 0; j < 7; j++) {
          c.rotate(tau / 7);
          const len = radius * (0.87 + 0.24 * Math.cos(15 * j));
          stroke(c, [0, 0, 0.16 * len, -0.45 * len, -0.06 * len, -0.39 * len, 0.08 * len, -len]);
        }
        break;
      case 'ward':
        for (let j = 0; j < 2; j++) {
          c.save();
          c.rotate(t * 0.54 * (j ? 1 : -1));
          const r = (0.65 - 0.13 * j) * rise,
            wall: number[] = [];
          for (let k = 0; k <= 6; k++) wall.push(r * Math.sin((tau * k) / 6), r * Math.cos((tau * k) / 6));
          stroke(c, wall);
          c.restore();
        }
        break;
      case 'spiral':
        for (let j = 0; j < 3; j++) {
          const a = (j * tau) / 3 + 5 * t;
          ring(c, 0, 0, 0.27 + radius * 0.48, 1, a, 1.57);
          shard(c, Math.cos(a) * (0.27 + radius * 0.48), Math.sin(a) * (0.27 + radius * 0.48), 0.082, a, 0.64);
        }
        break;
      case 'twins':
        for (const side of [-1, 1]) {
          c.save();
          c.translate(side * radius * 0.55, -0.13);
          c.rotate(side * -0.29);
          for (let j = 0; j < 3; j++)
            ring(c, side * 0.07 * j, j * 0.1, radius * (0.52 - j * 0.09), 0.42, side === 1 ? -1.6 : 1.54, 3.2);
          c.restore();
        }
        break;
      case 'slice':
        for (const j of [-1, 0, 1]) {
          c.save();
          c.translate(0, j * 0.154);
          c.rotate(-0.68);
          shard(c, t * 1.7 - 0.72, 0, 0.25 + Math.sin(t * Math.PI) * 0.83, Math.PI / 2, 0.039);
          c.restore();
        }
        break;
      case 'arc':
        for (let j = 0; j < 3; j++) {
          const r = (0.95 - 0.13 * j) * rise;
          ring(c, 0, 0.12, r, 0.69, Math.PI + t * 2.3 + j * 0.36, Math.PI * 0.86);
        }
        break;
      case 'stars':
      case 'scatter':
      case 'flare':
        for (let j = 0; j < 12; j++) {
          const angle = (tau * j) / 12;
          const scale = gesture === 'flare' ? (j % 2 ? 0.76 : 1.21) : 0.78 + 0.29 * Math.sin(j * 23);
          const r = radius * scale;
          const px = Math.cos(angle) * r,
            py = Math.sin(angle) * r + 0.76 * t * (gesture === 'scatter' ? t : 0);
          shard(
            c,
            px,
            py,
            gesture === 'flare' ? 0.31 : 0.064,
            gesture === 'flare' ? angle + Math.PI / 2 : angle + 4 * t,
            gesture === 'flare' ? 0.085 : 0.47,
          );
          if (gesture === 'stars') shard(c, px, py, 0.082, 0, 0.24);
        }
        break;
    }
    c.strokeStyle = '#fff4ce';
    c.lineWidth = 0.015;
    ring(c, 0, 0, 0.54 + radius * 0.25, 0.59, t * 2, Math.PI * 0.66);
    ring(c, 0, 0, 0.54 + radius * 0.25, 0.59, t * 2 + Math.PI, Math.PI * 0.66);
  }
  // The sigil is a compact seal over the target, rather than a full-board flash.
  c.translate(offset, -0.25 - (calm ? 0 : 0.37 * ease(t)));
  const k = calm ? 0.8 : 0.7 + 0.4 * rise - 0.18 * t;
  c.scale(k, k);
  c.beginPath();
  c.arc(0, 0, 0.265, 0, tau);
  c.fillStyle = '#0a0a19ef';
  c.strokeStyle = color;
  c.lineWidth = 0.022;
  c.fill();
  c.stroke();
  c.scale(0.016, 0.016);
  c.translate(-12, -12);
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke(stamp);
  c.restore();
}
export function makeSeals(host: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.dataset.roostFx = '';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.filter = 'none';
  canvas.style.zIndex = '3';
  host.append(canvas);
  const c = canvas.getContext('2d');
  const paths = new Map<Sigil, Path2D>();
  let queue: { f: Activation; wait: number; offset: number }[] = [];
  let start = 0,
    seq = -1,
    wasVisible = false;
  function launch(b: Battle, ms: number) {
    start = ms;
    seq = b.seq;
    const seen = new Map<number, number>();
    const all = activations(b);
    // One of every distinct activation first, then repeated hits up to the visual budget.
    const singles = Array.from(new Set(all.map((f) => f.cue))).map((key) => all.find((f) => f.cue === key)!);
    const frames = [...singles, ...all.filter((f) => !singles.includes(f))].slice(0, 18);
    canvas.dataset.cues = singles.map((f) => f.cue).join(' ');
    queue = frames.map((f, i) => {
      const index = seen.get(f.at) ?? 0;
      seen.set(f.at, index + 1);
      return {
        f,
        wait: Math.min(i, 8) * 28,
        offset: index === 0 ? 0 : Math.ceil(index / 2) * (index % 2 ? -1 : 1) * 0.38,
      };
    });
  }
  function render(
    b: Battle,
    camera: PerspectiveCamera,
    width: number,
    height: number,
    calm: boolean,
    speed: number,
  ) {
    if (!c) return false;
    const now = performance.now();
    if (b.seq !== seq) launch(b, now);
    if (!queue.length && !wasVisible) return false;
    const ratio = Math.min(devicePixelRatio || 1, 1.6, 1500 / width);
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, width, height);
    wasVisible = false;
    function spot(at: number): Spot {
      const cell = projectCell(camera, at, b.w, b.h, width, height);
      return { x: cell.left + cell.width * 0.5, y: cell.top + cell.height * 0.5, s: cell.width };
    }
    let busy = false;
    for (const { f, wait, offset } of queue) {
      const elapsed = now - start;
      const t = calm ? elapsed / 530 : (elapsed / speed - wait) / 560;
      if (t >= 1) continue;
      busy = true;
      if (t < 0) continue;
      const pos = spot(f.at);
      if (!calm && f.from !== undefined) link(c, spot(f.from), pos, t, f.cue);
      // Moving arcs have one large stamp at the origin. With motion off,
      // there are no arcs, so leave a smaller, static imprint at each hit.
      const branch = f.cue === 'blast' && f.from !== undefined;
      if (branch && !calm) {
        wasVisible = true;
        continue;
      }
      if (!paths.has(f.cue)) paths.set(f.cue, new Path2D(marks[sigils[f.cue].mark]));
      draw(c, f.cue, pos.x, pos.y, branch ? pos.s * 0.72 : pos.s, t, paths.get(f.cue)!, calm, offset);
      wasVisible = true;
    }
    if (!busy) queue = [];
    return busy;
  }
  return {
    render,
    dispose() {
      canvas.remove();
      paths.clear();
    },
  };
}
