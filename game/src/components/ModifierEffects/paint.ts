import type { Spell } from './signatures';
import type { Strike } from './tracker';

type Ctx = CanvasRenderingContext2D;
type Point = { x: number; y: number; r: number };
const turn = 2 * Math.PI;
const { sin, cos } = Math;
const gold = '#fff4cb';
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

function line(c: Ctx, p: number[], fill = false) {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  if (fill) c.fill();
  else c.stroke();
}

function hoop(c: Ctx, x: number, y: number, r: number, h = r) {
  c.beginPath();
  c.ellipse(x, y, Math.abs(r), Math.abs(h), 0, 0, turn);
  c.stroke();
}

function rays(c: Ctx, count: number, tilt: number, paint: (i: number) => void) {
  c.save();
  c.rotate(tilt);
  for (let j = 0; j < count; j++) {
    c.save();
    paint(j);
    c.restore();
    c.rotate(turn / count);
  }
  c.restore();
}

function flower(c: Ctx, spell: Spell, t: number, point: Point) {
  if (t < 0 || t > 1) return;
  c.save();
  c.translate(point.x, point.y);
  const a = point.r / 42;
  c.scale(a, a);
  const d = ease(t);
  const pulse = sin(Math.PI * t);
  const radius = 9 + 31 * d;
  c.globalAlpha *= Math.min(1, t * 12, (1 - t) * 2.8);
  c.strokeStyle = spell.color;
  c.fillStyle = spell.color;
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // Soft coloured light underneath the cut-metal lines of each emblem.
  const grad = c.createRadialGradient(0, 0, 0, 0, 0, 52);
  grad.addColorStop(0, spell.color + '99');
  grad.addColorStop(0.52, spell.color + '3a');
  grad.addColorStop(1, spell.color + '00');
  c.save();
  c.fillStyle = grad;
  c.fillRect(-52, -52, 104, 104);
  c.restore();
  switch (spell.motion) {
    case 'spores':
    case 'embers':
    case 'smoke':
      for (let i = 0; i < 14; i++) {
        const f = (i * 0.19 + t) % 1,
          x = sin(i * 4 + 2 * f) * 32,
          y = 19 - 76 * f;
        c.save();
        c.globalAlpha *= sin(Math.PI * f);
        if (spell.motion === 'smoke') {
          c.fillStyle = grad;
          c.translate(x, y);
          c.scale(0.6 + f, 0.6 + f);
          c.fillRect(-52, -52, 104, 104);
        } else if (spell.motion === 'embers') {
          c.fillStyle = i % 2 ? gold : spell.color;
          line(c, [x - 3, y, x, y - 19 * f, x + 3, y, x, y + 5], true);
        } else {
          hoop(c, x, y, 1 + 5 * f);
          c.fillRect(x - 1, y - 1, 2, 2);
        }
        c.restore();
      }
      break;
    case 'bolt':
    case 'impact':
    case 'flare':
      rays(c, spell.motion === 'flare' ? 8 : 15, t * 0.31, (i) => {
        c.fillStyle = i % 2 ? gold : spell.color;
        const span = spell.motion === 'flare' ? 48 : 24;
        line(c, [radius * 0.35, 0, radius, -2, radius + span * pulse * (i % 2 ? 0.33 : 1), 0, radius, 2], true);
      });
      if (spell.motion !== 'flare') hoop(c, 0, 0, radius * 0.82);
      break;
    case 'lightning':
      rays(c, 4, Math.PI / 4, (i) => {
        const bend = sin(i * 2.9 + t * 10) * 9;
        line(c, [0, 0, 15, -6 + bend, 19, 3 + bend, 27, 1, radius + 16, 7]);
        c.strokeStyle = gold;
        line(c, [18, bend, 19, bend - 9, 29, bend - 15]);
      });
      break;
    case 'shards':
    case 'cross':
      rays(c, spell.motion === 'cross' ? 4 : 6, 0.28 * (1 - d), () => {
        line(c, [0, 0, radius, 0]);
        line(c, [radius * 0.84, -8, radius * 0.55, 0, radius * 0.84, 8]);
        c.fillStyle = gold;
        line(c, [radius - 4, 0, radius + 1, -3, radius + 8, 0, radius + 1, 3], true);
      });
      break;
    case 'halo':
    case 'orbit':
    case 'portal':
      rays(c, spell.motion === 'orbit' ? 3 : 1, t * Math.PI, (i) => {
        const ry = spell.motion === 'portal' ? radius : radius * 0.43;
        hoop(c, 0, 0, radius, ry);
        if (!i) {
          c.strokeStyle = gold;
          hoop(c, 0, 0, radius * 0.78, ry * 0.78);
        }
        c.fillStyle = gold;
        c.fillRect(radius - 3, -3, 6, 6);
      });
      break;
    case 'time':
    case 'gears':
      hoop(c, 0, 0, radius);
      rays(c, 12, (spell.third < 0 ? -1 : 1) * d * Math.PI, (i) => {
        if (spell.motion === 'time') line(c, [radius - (i % 3 ? 4 : 8), 0, radius, 0]);
        else c.fillRect(radius - 2, -3, 9, 6);
      });
      c.strokeStyle = gold;
      if (spell.motion === 'gears') hoop(c, 0, 0, radius * 0.48);
      else {
        c.rotate((spell.third < 0 ? -1 : 1) * d * 4);
        line(c, [0, -radius * 0.7, 0, 0, radius * 0.4, 0]);
      }
      break;
    case 'ripple':
    case 'wave':
      for (let i = 0; i < 3; i++) {
        const f = (t + i / 3) % 1;
        c.save();
        c.globalAlpha *= sin(f * Math.PI);
        if (spell.motion === 'ripple') hoop(c, 0, 0, 50 * f, 23 * f);
        else {
          const path: number[] = [];
          for (let x = -42; x < 42; x += 3) path.push(x, (i - 1) * 10 + 6 * sin(x * 0.095 + turn * f));
          line(c, path);
        }
        c.restore();
      }
      break;
    case 'slash':
      c.rotate(-0.91);
      for (let i = -1; i <= 1; i++) {
        c.fillStyle = i ? spell.color : gold;
        const y = i * 11;
        line(c, [-60 + 50 * t, y, 0, y - 5, 92 * d - 26, y, 0, y + 2], true);
      }
      break;
    case 'feathers':
    case 'coins':
    case 'dice':
      for (let i = 0; i < 7; i++) {
        c.save();
        const x = (i - 3) * 13 * d;
        c.translate(x, 44 * t - 70 * pulse + 12 * sin(i * 6.8));
        c.rotate(i * 0.96 + t * 3);
        if (spell.motion === 'coins') {
          c.lineWidth = 3;
          hoop(c, 0, 0, 7, 7 * cos(t * 9 + i));
          c.fillStyle = gold;
          c.fillRect(-2, -2, 4, 4);
        } else if (spell.motion === 'feathers') {
          line(c, [-10, 0, 13, 0]);
          line(c, [-5, 0, 1, -4, 4, -3, 4, -5, 13, 0, 4, 4, 1, 2, 0, 4], true);
        } else {
          c.strokeRect(-6, -6, 12, 12);
          c.fillStyle = gold;
          c.fillRect(-3, -3, 2, 2);
          c.fillRect(1, 1, 2, 2);
        }
        c.restore();
      }
      break;
    case 'crown':
      c.translate(0, 18 - 27 * d);
      line(c, [-25, -16, -10, -5, 0, -24, 10, -5, 25, -16, 20, 8, -20, 8, -25, -16]);
      c.strokeStyle = gold;
      line(c, [-18, 14, 18, 14]);
      break;
    case 'guard':
      c.scale(d, d);
      line(c, [0, -33, -28, -23, -23, 10, 0, 34, 23, 10, 28, -23, 0, -33]);
      c.strokeStyle = gold;
      line(c, [-14, -1, -3, 10, 16, -12]);
      break;
    case 'jet':
    case 'leap':
      for (let i = -2; i <= 2; i++) {
        const x = i * 11,
          y = 42 - 79 * d + Math.abs(i) * 9;
        if (spell.motion === 'jet') line(c, [x, y, x, y + 36 * pulse]);
        else {
          c.beginPath();
          c.arc(0, 8, radius + i * 4, Math.PI + t, turn - 0.14);
          c.stroke();
        }
        c.fillStyle = gold;
        c.fillRect(x - 1, y, 3, 4);
      }
      break;
    case 'arrows':
    case 'mirror':
      for (const dir of [-1, 1]) {
        c.save();
        c.scale(dir, 1);
        if (spell.motion === 'mirror') {
          hoop(c, radius * 0.65, 0, 11, 24);
          line(c, [0, -28, 0, 28]);
        } else
          for (let i = 0; i < 3; i++) {
            const x = i * 11 + 16 * d;
            line(c, [x, -14, x + 10, 0, x, 14]);
          }
        c.restore();
      }
      break;
    case 'eclipse':
      c.fillStyle = '#191432';
      c.beginPath();
      c.arc(0, 0, radius * 0.77, 0, turn);
      c.fill();
      c.beginPath();
      c.arc(0, 0, radius * 0.8, t * turn, t * turn + 4);
      c.stroke();
      break;
    case 'eye':
      c.scale(1, Math.max(0.04, pulse));
      c.beginPath();
      c.moveTo(-32, 0);
      c.quadraticCurveTo(0, -36, 32, 0);
      c.quadraticCurveTo(0, 36, -32, 0);
      c.stroke();
      hoop(c, 6 * sin(t * 6), 0, 9);
      break;
  }
  c.restore();
}

/** Draw at cell centres, including the projected hit rectangles on the tilted 3D table. */
export function paint(c: Ctx, strike: Strike, points: Point[], t: number) {
  const { spell } = strike;
  const [from, to] = points;
  if (points.length === 2 && t < 0.64) {
    const progress = Math.min(1, t / 0.55);
    const arc = spell.motion === 'leap' || spell.motion === 'jet';
    c.save();
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.strokeStyle = spell.color;
    c.shadowColor = spell.color;
    c.shadowBlur = 9;
    c.globalAlpha = Math.min(1, (0.64 - t) * 4);
    const path: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = Math.max(0, progress - i * 0.025);
      path.push(
        from.x + (to.x - from.x) * u,
        from.y + (to.y - from.y) * u - (arc ? sin(u * Math.PI) * from.r : 0),
      );
    }
    line(c, path);
    c.fillStyle = gold;
    c.fillRect(path[0] - 2, path[1] - 2, 5, 5);
    c.restore();
  }
  points.forEach((p, i) => {
    const lag = points.length === 2 ? i * 0.24 : Math.min(i * 0.036, 0.32);
    flower(c, spell, (t - lag) / (1 - lag), p);
  });
}
