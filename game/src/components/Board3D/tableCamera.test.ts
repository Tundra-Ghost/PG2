import { it, expect } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { tableCamera, NORMAL_LENS } from './tableCamera';
import { MIN_TAP_PX, tiltBoxRatio, tiltPresets } from './board3dMath';

function measure(camera: PerspectiveCamera, w: number, h: number, files: number, from: number, to: number) {
  let height = Infinity;
  const q = new Vector3();
  for (let x = from; x < to; x++) {
    for (let y = 0; y < 8; y++) {
      const ys = [];
      for (let dx = 0; dx <= 1; dx++)
        for (let dy = 0; dy <= 1; dy++) {
          q.set(x - files / 2 + dx, 0, y - 4 + dy).project(camera);
          if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || Math.abs(q.z) > 1)
            throw new Error('Clipped square ' + [x, y, w, h, camera.fov].join(' '));
          ys.push(q.y);
        }
      height = Math.min(height, ((Math.max(...ys) - Math.min(...ys)) * h) / 2);
    }
  }
  return height;
}

it('fits every corner and keeps the far rank usable after rotating or resizing the board', () => {
  const camera = new PerspectiveCamera(NORMAL_LENS);
  const fit = tableCamera(camera, 8, 8);
  for (const w of [296, 312, 336, 366, 388, 420, 446, 510, 560, 605, 732, 830]) {
    for (const tilt of tiltPresets(w)) {
      const h = w * tiltBoxRatio(tilt);
      for (const azimuth of [0, 90, 180, 270]) {
        fit({ tilt, azimuth }, { w, h });
        const height = measure(camera, w, h, 8, 0, 8);
        expect(height, JSON.stringify({ w, tilt, azimuth, height })).toBeGreaterThanOrEqual(MIN_TAP_PX);
        if (w >= 732) expect(camera.fov).toBe(NORMAL_LENS);
      }
    }
  }
});

it('reframes both halves of a tandem game without clipping the active files', () => {
  const camera = new PerspectiveCamera(NORMAL_LENS);
  const fit = tableCamera(camera, 12, 8);
  for (const [from, to, w] of [
    [0, 12, 645],
    [0, 8, 346],
    [4, 12, 346],
  ]) {
    for (const tilt of tiltPresets(w, to - from)) {
      const h = (w * tiltBoxRatio(tilt) * 8) / (to - from);
      for (const azimuth of [0, 180]) {
        fit({ tilt, azimuth }, { w, h }, { from, to });
        expect(measure(camera, w, h, 12, from, to)).toBeGreaterThanOrEqual(MIN_TAP_PX);
      }
    }
  }
});

it('uses the entire camera slot, including spare width that only a steeper angle needs', () => {
  // 844 × 390 landscape, initially showing a 382px board at 35°.
  expect(tiltPresets(382)).toEqual([0, 35, 45]);
  expect(tiltPresets(508, 8, 330)).toEqual([0, 35, 55]);
  expect(tiltPresets(508, 8, 262)).toEqual([0, 35]);
  expect(tiltPresets(320, 8, 330)).toEqual([0, 35]);
});
