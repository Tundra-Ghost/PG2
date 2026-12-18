import { describe, it, expect } from 'vitest';
import { Box3, BufferGeometry, Material, Mesh, ShaderMaterial } from 'three';
import { mangle } from './Mangle';

describe('laundry press', () => {
  it('seeks a given crank and paper pose, with the counter set independently', () => {
    const model = mangle();
    const state = () => {
      const values: number[] = [];
      model.group.updateMatrixWorld(true);
      model.group.traverseVisible((o) => {
        if (o instanceof Mesh) {
          values.push(...o.matrixWorld.elements);
          const shader = o.material as ShaderMaterial;
          for (const u of Object.values(shader.uniforms)) values.push(u.value);
        }
      });
      return values;
    };
    model.setPins(2);
    model.animate(0.6, 0.871, 0.945, true);
    const held = state();
    model.animate(32, 2, 0.05, false);
    expect(state()).not.toEqual(held);
    model.animate(180, 0.871, 0.945, true);
    expect(state()).toEqual(held);
    model.setPins(4);
    expect(state()).not.toEqual(held);
    model.setPins(2);
    model.animate(1, 0.871, 0.945, false);
    expect(state()).not.toEqual(held);
    model.dispose();
  });
  it('fits its projection, shares both roller buffers and retires each resource once', () => {
    const model = mangle();
    const resources = new Set<BufferGeometry | Material>();
    const calls = new Map<BufferGeometry | Material, number>();
    let opaque = 0;
    model.group.traverse((node) => {
      if (node instanceof Mesh) {
        resources.add(node.geometry);
        resources.add(node.material);
        if (!node.material.transparent) opaque++;
      }
    });
    expect(opaque).toBeLessThanOrEqual(10);
    expect([...resources].filter((r) => r instanceof BufferGeometry).length).toBeLessThan(opaque + 1);
    for (const x of resources) {
      x.addEventListener('dispose', () => calls.set(x, (calls.get(x) ?? 0) + 1));
    }
    const box = new Box3();
    for (let i = 0; i <= 40; i++) {
      model.animate(i * 0.16, i / 13, i / 40, false);
      model.group.updateMatrixWorld(true);
      model.group.traverseVisible((node) => {
        if (node instanceof Mesh) box.expandByObject(node, true);
      });
    }
    expect(box.min.x).toBeGreaterThan(-2.9);
    expect(box.max.x).toBeLessThan(2.9);
    expect(box.min.y).toBeGreaterThan(-1.8);
    expect(box.max.y).toBeLessThan(1.8);
    model.dispose();
    model.dispose();
    expect(calls.size).toBe(resources.size);
    expect([...calls.values()].every((x) => x === 1)).toBe(true);
  });
});
