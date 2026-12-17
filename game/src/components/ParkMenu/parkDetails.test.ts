import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from 'three';
import { claspAt, pigeonSkin } from '../Rush/bird';
import { mapleLeaf } from './mapleCanopy';
import { contactShadows } from './parkFurniture';
import { framing } from './ParkLens';

describe.each([true, false])('clasp on the rotating breast (dark=%s)', (dark) => {
  it('anchors on the original coat, clear of the flapping wing and moving head', () => {
    const skin = pigeonSkin(dark);
    const pin = claspAt(skin, dark);
    const mesh = new Mesh(skin, new MeshBasicMaterial());
    const ray = new Raycaster(new Vector3(pin.x, pin.y, 3), new Vector3(0, 0, -1));
    const hits = ray.intersectObject(mesh);
    expect(hits).toHaveLength(1);
    const { a, b, c } = hits[0].face!;
    const w = skin.getAttribute('skinWeight');
    for (const vertex of [a, b, c]) expect(w.getX(vertex)).toBe(1);
    expect(hits[0].point.distanceTo(pin)).toBeLessThan(0.00001);
    expect(hits[0].uv!.x).toBeCloseTo(dark ? 0.599 : 0.394, 3);
    skin.dispose();
    mesh.material.dispose();
  });
});

it('keeps a folded maple silhouette with consistent triangle winding and raised tips', () => {
  const g = mapleLeaf();
  const p = g.getAttribute('position');
  expect(g.getAttribute('color').count).toBe(p.count);
  const f = g.getIndex()!;
  for (let i = 0; i < f.count; i += 3) {
    const a = f.getX(i),
      b = f.getX(i + 1),
      c = f.getX(i + 2);
    expect(
      (p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getY(b) - p.getY(a)) * (p.getX(c) - p.getX(a)),
    ).toBeGreaterThan(0);
  }
  g.computeBoundingBox();
  expect(g.boundingBox!.getSize(new Vector3()).z).toBeGreaterThan(0.15);
  g.dispose();
});

it('emits the contact under a piece in a single layer visible from above', () => {
  const scene = new Scene();
  contactShadows(scene, [
    [0, 0.08, 0, 0.4, 0.36],
    [2, 0.08, 0, 0.4, 0.36],
  ]);
  expect(scene.children).toHaveLength(1);
  const ray = new Raycaster(new Vector3(0.11, 1, 0.16), new Vector3(0, -1, 0));
  const hits = ray.intersectObjects(scene.children);
  expect(hits).toHaveLength(1);
  expect(hits[0].point.y).toBeCloseTo(0.08);
});

it('keeps roughly eleven world units of table in frame in both orientations', () => {
  for (const aspect of [0.78, 1, 1.6, 2.2]) {
    const shot = framing({ subject: 0, zoom: 1 }, aspect);
    const width = 2 * shot.radius * Math.tan((Math.PI * 35) / 360) * aspect;
    expect(width).toBeGreaterThan(11);
    expect(shot.targetX).toBe(0);
    expect(framing({ subject: 1, zoom: 1 }, aspect).targetX).toBeCloseTo(3.46, 1);
  }
});
