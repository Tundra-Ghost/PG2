import { it, expect } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { frameArena, projectCell, squareName } from './ArenaProjection';
it('keeps playable squares, the far crown and the front rail in shot', () => {
  for (const [w, h] of [
    [8, 8],
    [4, 4],
    [6, 8],
    [8, 6],
  ]) {
    expect(squareName(0, w, h)).toBe('a' + h);
    expect(squareName(w * h - 1, w, h)).toBe(String.fromCharCode(96 + w) + '1');
    for (const [width, height] of [
      [340, 300],
      [912, 613],
      [700, 730],
    ]) {
      for (const angle of [0, 35, 50]) {
        const camera = new PerspectiveCamera(30, 1, 0.1, 100);
        frameArena(camera, w, h, width, height, angle);
        for (let n = 0; n < w * h; n++) {
          const cell = projectCell(camera, n, w, h, width, height);
          expect(cell.top).toBeGreaterThan(0);
          expect(cell.left).toBeGreaterThan(0);
          expect(cell.width + cell.left).toBeLessThan(width);
          expect(cell.height + cell.top).toBeLessThan(height);
          expect(cell.height).toBeGreaterThan(21);
        }
        expect(new Vector3(0, 1.34, -h / 2 + 0.5).project(camera).y).toBeLessThan(1);
        expect(new Vector3(0, -0.27, h / 2 + 0.36).project(camera).y).toBeGreaterThan(-1);
      }
    }
  }
});
