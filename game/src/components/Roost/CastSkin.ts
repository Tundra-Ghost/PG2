import * as T from 'three';
import type { CastRig } from './CastData';

// The camera stays inside the front arc. Build a curved, continuous skin from
// the neck, skull, bill and breast profiles. Each feather belongs to exactly
// one triangle interior, even when the jaw and head turn independently.
export function castSkin(rig: CastRig) {
  const { slot, cx, cy, jx, jy, tx, ty, ix, iy, span } = rig;
  const { smoothstep, lerp, clamp } = T.MathUtils;
  const start = Math.max(1, rig.trim * 6.27, slot === 3 ? 5 : slot >= 13 ? 7 : 1);
  const end = slot === 1 ? 609 : slot >= 13 ? 618 : 625;
  const positions: number[] = [],
    uv: number[] = [],
    bones: number[] = [],
    weights: number[] = [],
    faces: number[] = [];
  function depth(x: number, y: number) {
    const collar = smoothstep(y, cy - 38, cy + 152);
    const radius = lerp(152, 291, collar);
    const spine = lerp(cx - 5, 312, collar);
    const width = lerp(109, 174, collar);
    const cap = 1 - 0.4 * (1 - smoothstep(y, 0, Math.max(40, rig.ey)));
    const bill = smoothstep(x, jx - 27, jx + 31) * (1 - smoothstep(y, ty, ty + 45));
    return lerp(width * cap * Math.exp(-0.79 * ((x - spine) / radius) ** 2), 21, bill);
  }
  const columns = 72,
    rows = 80,
    seam = 26;
  // One row follows the mouth exactly. Split only along that edge, leaving
  // the neck welded to the chest and a true gap between the mandibles.
  for (let row = 0; row <= rows + 1; row++) {
    for (let col = 0; col <= columns; col++) {
      const x = 2 + 623 * (col / columns);
      const along = clamp((x - jx) / (tx - jx), 0, 1);
      const mouth = jy + (ty - jy) * (0.63 * along + 0.37 * along * along);
      const lower = row > seam;
      const y = lower ? lerp(mouth, end, (row - seam - 1) / (rows - seam)) : lerp(start, mouth, row / seam);
      // The tip sweeps a much longer arc than the throat. Finish the jaw
      // blend before handing the distal bill to the breast, so a talking
      // bird leaning forward cannot fold a second edge through the beak.
      const distal = smoothstep(x, jx - 38, jx + 47);
      const head = 1 - smoothstep(y, cy - 13 + distal * 31, cy + 97 + distal * 92);
      const jaw = lower ? head * smoothstep(x, jx, jx + 36) * (1 - smoothstep(y, ty + 5, ty + 67)) : 0;
      const wing = (1 - head) * (1 - smoothstep(x, 130, 300)) * smoothstep(y, 363, 497);
      positions.push(x - 314, 574 - y, depth(x, y));
      uv.push((ix + x / 627) * span, 1 - (iy + y / 627) * span);
      bones.push(0, 1, 2, 3);
      weights.push(1 - head - wing, head - jaw, jaw, wing);
      if (col && row && row !== seam + 1) {
        const i = row * (columns + 1) + col;
        const above = i - columns - 1;
        faces.push(above - 1, i, above, above - 1, i - 1, i);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return { geometry, depth };
}
