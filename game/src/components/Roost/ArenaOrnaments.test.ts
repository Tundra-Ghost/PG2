import { it, expect } from 'vitest';
import * as T from 'three';
import { chessSet } from '../Board3D/staunton';
import { ornaments } from './ArenaOrnaments';
import { arenaFx } from './ArenaFx';
import type { Battle, Fighter } from './types';

it('gives each evolution its own reusable model and never shows its identity under a cup', () => {
  const scene = new T.Scene();
  const set = chessSet(scene),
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
