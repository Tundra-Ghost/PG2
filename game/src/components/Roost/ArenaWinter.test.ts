import { expect, it, vi } from 'vitest';
import * as T from 'three';
import { tableSet } from '../Board3D/silversmith';
import { districtStyle, districtTexture } from './ArenaArt';
import { brokenTiles, fracture } from './ArenaBreak';
import { districts, fittings } from './ArenaDistrict';
import { hazards } from './ArenaHazard';
import { weather } from './ArenaWeather';
import { ornaments } from './ArenaOrnaments';
import { monitor, autoDetail } from './ArenaQuality';
import { mutations, districts as lore } from './lore';
import { hazardSigils } from './sigils';
import type { Battle, Fighter } from './types';

it('maps every district to distinct valid artwork and table fittings', () => {
  const styles = new Set<string>();
  expect(districts).toHaveLength(lore.length);
  for (let i = 0; i < lore.length; i++) {
    const { cols, rows, column, row } = districtTexture(i);
    expect(column).toBeLessThan(cols);
    expect(row).toBeLessThan(rows);
    styles.add(JSON.stringify(districtStyle(i)));
    const hardware = fittings(i, 6, 8);
    hardware.geometry.computeBoundingSphere();
    expect(hardware.geometry.boundingSphere!.radius).toBeGreaterThan(5);
    hardware.geometry.dispose();
    hardware.material.dispose();
  }
  expect(styles.size).toBe(lore.length);
});

it('bakes an individual mesh for every mutation and keeps it concealed under a cup', () => {
  const scene = new T.Scene(),
    set = tableSet(scene),
    decor = ornaments(set);
  const hashes = new Set<string>();
  for (const evo of Object.keys(mutations)) {
    for (const mutation of mutations[evo]) {
      const asset = decor.make(mutation).geometry;
      const pos = asset.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      asset.computeBoundingBox();
      expect(asset.boundingBox!.min.x).toBeGreaterThan(-0.54);
      expect(asset.boundingBox!.max.x).toBeLessThan(0.54);
      const middle = new T.Vector3();
      asset.boundingBox!.getCenter(middle);
      hashes.add(JSON.stringify([pos.count, middle, asset.getAttribute('color').getX(0)]));
      const pawn: Fighter = {
        id: 'p',
        kind: 'pawn',
        at: 2,
        hp: 2,
        maxHp: 3,
        xp: 0,
        enemy: true,
        boss: true,
        evo,
        mutation,
      };
      expect(decor.fighter(pawn, false, 2).children).toHaveLength(5);
      expect(decor.fighter({ ...pawn, hidden: true }, false, 2).children).toHaveLength(1);
    }
  }
  expect(hashes.size).toBe(Object.values(mutations).flat().length);
  decor.dispose();
  set.dispose();
});

it('only shatters freshly broken tiles and walls, capping debris and retiring it under reduced motion', () => {
  const scene = new T.Scene(),
    fx = fracture(scene);
  const b = { w: 8, h: 8, spec: { district: 1 }, holes: [2, 3], terrain: { 4: 'wall' } } as unknown as Battle;
  const after = { ...b, holes: [2, 3, 8], terrain: {} };
  expect(brokenTiles(b)).toEqual([]);
  expect(brokenTiles(after, b)).toEqual([
    { at: 8, wall: false },
    { at: 4, wall: true },
  ]);
  const destruction = { ...after, holes: Array.from({ length: 32 }, (_, i) => i) };
  fx.begin(destruction, b);
  expect(fx.tick(300)).toBe(true);
  expect((scene.children[0] as T.InstancedMesh).count).toBe(96);
  expect(fx.tick(1000)).toBe(false);
  fx.dispose();
  expect(scene.children.length).toBe(0);
});

it('shows hazards, wind-up and resolved attack separately, and frees all models', () => {
  const scene = new T.Scene(),
    fx = hazards(scene);
  for (const hazard of Object.keys(hazardSigils)) {
    const b = { w: 8, h: 8, hazard, danger: [1, 5], delayed: [2] } as Battle;
    fx.begin(b, { ...b, phase: 'enemy' });
    expect(scene.getObjectByName(hazard)).toBeDefined();
    expect(scene.getObjectByName('delayed')).toBeDefined();
    expect(fx.tick(1, 224)).toBe(true);
    expect(fx.tick(1, 455)).toBe(false);
  }
  fx.dispose();
  expect(scene.children.length).toBe(0);
});

it('uses a static battery preset on software GL and only downgrades after sustained dropped frames', () => {
  expect(autoDetail(true, 16, 12)).toBe('Battery');
  expect(autoDetail(false, 4, 4)).toBe('Balanced');
  const q = monitor(autoDetail(false, 8, 8));
  expect(q.detail()).toBe('Ultra');
  expect(q.sample(900)).toBe(false);
  for (let i = 0; i < 7; i++) expect(q.sample(66)).toBe(false);
  expect(q.sample(68)).toBe(true);
  expect(q.detail()).toBe('Balanced');
  for (let i = 0; i < 8; i++) q.sample(90);
  expect(q.detail()).toBe('Battery');
});

it('runs each district climate on Balanced phones and stops all particles under Battery or reduced motion', () => {
  const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  try {
    for (const [district, zone] of districts.entries()) {
      const scene = new T.Scene();
      const climate = weather(scene, district, 6, 8);
      const [drops, fog, ripples] = scene.children as T.InstancedMesh[];
      climate.tick(1, 'Balanced', false, false);
      expect(drops.count).toBeGreaterThan(0);
      expect(drops.count).toBeLessThanOrEqual(43);
      expect(ripples.visible).toBe(zone.climate === 'rain');
      expect(fog.visible).toBe(['rain', 'mist', 'haze'].includes(zone.climate) || district === 5);
      const prior = drops.instanceMatrix.array.slice();
      climate.tick(1.1, 'Balanced', false, false);
      expect(drops.instanceMatrix.array).not.toEqual(prior);
      climate.tick(2, 'Ultra', true, true);
      expect(scene.children.some((mesh) => mesh.visible)).toBe(false);
      climate.tick(2, 'Battery', false, false);
      expect(scene.children.some((mesh) => mesh.visible)).toBe(false);
      climate.dispose();
      expect(scene.children.length).toBe(0);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
