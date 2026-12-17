import { it, expect } from 'vitest';
import * as T from 'three';
import { tableSet } from '../Board3D/silversmith';
import { ornaments } from './ArenaOrnaments';
import { arenaFx } from './ArenaFx';
import type { Battle, Fighter } from './types';

it('gives each evolution its own reusable model and never shows its identity under a cup', () => {
  const scene = new T.Scene();
  const set = tableSet(scene),
    decor = ornaments(set);
  const ids = [
    'phantom',
    'berserker',
    'stampede',
    'pegasus',
    'bomb',
    'pickpocket',
    'mimic',
    'union',
    'freight',
    'fortress',
    'sniper',
    'wrecking',
    'oracle',
    'healer',
    'ghost',
    'zealot',
  ];
  const models = ids.map((id) => decor.make(id).geometry);
  expect(new Set(models).size).toBe(ids.length);
  for (const [i, g] of models.entries()) {
    expect(decor.make(ids[i]).geometry).toBe(g);
    g.computeBoundingBox();
    expect(g.boundingBox?.max.x).toBeLessThan(0.536);
    expect(g.boundingBox?.min.x).toBeGreaterThan(-0.536);
  }
  const boss: Fighter = {
    id: 'regent',
    kind: 'king',
    enemy: true,
    at: 4,
    xp: 0,
    maxHp: 5,
    hp: 4,
    boss: true,
    hidden: true,
    evo: 'oracle',
  };
  const covered = decor.fighter(boss, true);
  expect(covered.children).toHaveLength(1);
  expect((covered.children[0] as T.Mesh).geometry).toBe(decor.make('cup').geometry);
  decor.dispose();
  set.dispose();
});
it('caps particle bursts during a mob wipe and releases the effect pool', () => {
  const scene = new T.Scene(),
    pool = arenaFx(scene);
  const fx = Array.from({ length: 32 }, (_, at) => ({ type: 'boom', at }));
  pool.begin({ w: 8, h: 8, fx } as Battle);
  expect(pool.tick(200)).toBe(true);
  const shards = scene.children.find((n) => n instanceof T.InstancedMesh) as T.InstancedMesh;
  expect(shards.count).toBe(160);
  expect(pool.tick(1000)).toBe(false);
  expect(shards.count).toBe(0);
  pool.dispose();
  expect(scene.children).toHaveLength(0);
});

it('keeps lacquered inlays batched per carving and reuses their materials', () => {
  const scene = new T.Scene(),
    set = tableSet(scene),
    decor = ornaments(set);
  for (const kind of ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'] as const) {
    const u = { kind, enemy: false, id: 'pearl', xp: 0, hp: 1, maxHp: 1, at: 0 };
    const model = decor.fighter(u, false).children[0] as T.Mesh;
    const clone = decor.fighter(u, false).children[0] as T.Mesh;
    expect(model.geometry).toBe(clone.geometry);
    expect(model.material).toBe(clone.material);
    expect(model.material).toBe(set.make(kind, true).material);
    expect(model.geometry.getIndex()?.array).toBeInstanceOf(Uint16Array);
    expect(model.geometry.getAttribute('uv').count).toBe(model.geometry.getAttribute('position').count);
    expect(model.geometry.getAttribute('position').count).toBeGreaterThan(
      set.make(kind, true).geometry.getAttribute('position').count,
    );
    expect(model.geometry.getAttribute('color').count).toBe(model.geometry.getAttribute('position').count);
  }
  decor.dispose();
  set.dispose();
});

it('spreads victory plumage with chain links and settles instantly for reduced motion', () => {
  const scene = new T.Scene(),
    pool = arenaFx(scene);
  const fx = Array.from({ length: 12 }, (_, at) => ({ type: 'strike', at }));
  pool.begin({ w: 8, h: 8, phase: 'won', fx } as Battle);
  expect(pool.tick(252)).toBe(true);
  const trails = scene.children.find((x) => x instanceof T.Mesh && x.geometry.type === 'BufferGeometry') as T.Mesh;
  expect(trails.visible).toBe(true);
  expect(trails.geometry.drawRange.count).toBeGreaterThan(0);
  expect(trails.geometry.drawRange.count).toBeLessThanOrEqual(trails.geometry.getAttribute('position').count);
  expect(pool.tick(1000)).toBe(false);
  expect(trails.visible).toBe(false);
  pool.dispose();
  expect(scene.children).toHaveLength(0);
});
