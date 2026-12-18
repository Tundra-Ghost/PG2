import { it, expect, vi } from 'vitest';
import * as T from 'three';
import { pennants } from './Pennants';
import { startBattle } from './battle';

it('flies all three colours in one mesh, holds a still pose, and releases the material and geometry', () => {
  const scene = new T.Scene();
  const flags = pennants(scene);
  const b = startBattle({
    seed: 234,
    size: 6,
    level: 2,
    difficulty: 1,
    district: 0,
    goal: 'turf',
    flagRush: true,
    units: [{ kind: 'king', id: 'k', xp: 0 }],
    hero: 0,
    elite: false,
    relics: [],
  });
  const mesh = scene.children[0] as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  expect(scene.children.length).toBe(1);
  const initial = b.units[0];
  b.units = [
    { ...initial, at: b.targets[0], enemy: false },
    { ...initial, at: b.targets[1], enemy: true },
  ];
  const read = () => mesh.geometry.attributes.position.array.slice();
  flags.tick(b, 0, 1000, true);
  const first = read();
  expect(mesh.geometry.drawRange.count * 3).toBe(first.length);
  expect(first.every(Number.isFinite)).toBe(true);
  flags.tick(b, 0, 1000, true);
  expect(read()).toEqual(first);
  flags.tick(b, 1, 1000, true);
  expect(read()).not.toEqual(first);
  b.units = b.targets.map((at, i) => ({ ...initial, at, enemy: false, id: String(i) }));
  b.phase = 'won';
  b.turn = 2;
  expect(flags.tick(b, 1, 110, false)).toBe(true);
  expect(flags.tick(b, 2, 1000, false)).toBe(false);
  const geo = vi.spyOn(mesh.geometry, 'dispose');
  const paint = vi.spyOn(mesh.material, 'dispose');
  flags.dispose();
  expect(scene.children.length).toBe(0);
  expect(geo).toHaveBeenCalledOnce();
  expect(paint).toHaveBeenCalledOnce();
});
