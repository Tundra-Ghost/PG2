// Three hand-sized swallowtails share one non-indexed dynamic mesh. The staff
// sits at the edge closest to the player, leaving the landing square usable.
import * as T from 'three';
import { squareAt } from './ArenaProjection';
import type { Battle } from './types';
import { rushWon, territory } from './victory';

const brass = new T.Color('#f9cb6a');
const shade = new T.Color('#7c3b18');
const bright = new T.Color('#fff8d6');
const silk = {
  Open: new T.Color('#ffae22'),
  Yours: new T.Color('#2be9db'),
  Rival: new T.Color('#ff4865'),
};

export function pennants(scene: T.Scene) {
  const geometry = new T.BufferGeometry();
  // Five quads for each pole and finial, plus twelve by five for its silk.
  const capacity = 3 * (5 + 12 * 5) * 6;
  const xyz = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', xyz);
  geometry.setAttribute('color', tint);
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = 'District pennants';
  scene.add(mesh);
  let cursor = 0;
  function paint(x: number, y: number, z: number, colour: T.Color, light = 1) {
    xyz.setXYZ(cursor, x, y, z);
    tint.setXYZ(cursor++, colour.r * light, colour.g * light, colour.b * light);
  }
  const stripes = [0, 0.1, 0.39, 0.61, 0.9, 1];
  const corners = [
    [0, 0],
    [0, 1],
    [1, 1],
    [0, 0],
    [1, 1],
    [1, 0],
  ] as const;
  function tick(b: Battle, time: number, elapsed: number, top: boolean) {
    cursor = 0;
    const win = rushWon(b);
    const flags = territory(b);
    for (let f = 0; f < Math.min(3, flags.length); f++) {
      const { at, owner } = flags[f];
      const anchor = squareAt(at, b.w, b.h);
      const open = owner === 'Open';
      const start = anchor.x + (open ? 0.26 : 0.405);
      const front = anchor.z + (open ? 0.31 : 0.43);
      const raise = win ? Math.min(1, Math.max(0, elapsed - f * 92) / 360) : 0;
      const height = (open ? 0.56 : 0.41) + 0.36 * raise;
      const shear = top ? 0.88 : 0.08;
      const pole = (y0: number, y1: number, w0: number, w1: number, c: T.Color) => {
        for (const [side, up] of corners) {
          const h = up ? y1 : y0;
          paint(start + (side * 2 - 1) * (up ? w1 : w0), h, front - h * shear, c, side ? 0.52 : 1.15);
        }
      };
      pole(0.02, 0.105, 0.072, 0.035, shade);
      pole(0.095, 0.127, 0.059, 0.055, bright);
      pole(0.125, height, 0.023, 0.019, brass);
      pole(height - 0.03, height + 0.025, 0.008, 0.052, brass);
      pole(height + 0.025, height + 0.102, 0.052, 0, bright);
      const width = (open ? 0.55 : 0.35) + raise * 0.11;
      const depth = (open ? 0.34 : 0.26) + 0.08 * raise;
      for (let i = 0; i < 12; i++) {
        const inset = i < 2;
        const light = 0.77 + 0.23 * Math.cos(i * 0.75 - time * 5 + f);
        for (let j = 0; j < 5; j++) {
          const trim = j === 0 || j === 4;
          const crest = (j === 2 && i >= 3 && i <= 6) || ((j === 1 || j === 3) && (i === 4 || i === 5));
          const colour = crest ? bright : trim || inset ? shade : silk[owner];
          for (const [dx, dy] of corners) {
            const u = (i + dx) / 12;
            const v = stripes[j + dy];
            const wave = Math.sin(6 * u + f - time * 5.5) * u;
            const h = height - 0.025 - depth * v + 0.04 * wave - 0.038 * u;
            const notch = 1 - 0.29 * (1 - Math.abs(2 * v - 1));
            paint(start - u * width * notch, h, front - h * shear + 0.052 * wave, colour, light);
          }
        }
      }
    }
    geometry.setDrawRange(0, cursor);
    xyz.needsUpdate = tint.needsUpdate = true;
    return !!win && elapsed < 570;
  }
  return {
    tick,
    dispose() {
      mesh.removeFromParent();
      material.dispose();
      geometry.dispose();
    },
  };
}
