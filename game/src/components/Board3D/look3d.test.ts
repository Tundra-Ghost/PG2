import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createTallLayer, type TallView } from './look3d';

// The tests run in node: a stand-in canvas whose 2D context draws nothing.
const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
beforeAll(() => {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

/** An 8x8 board's views with these clues (square index → count). */
function board(clues: Record<number, number>, extra: Record<number, TallView> = {}): TallView[] {
  return Array.from({ length: 64 }, (_, i) => ({ ...extra[i], ...(clues[i] !== undefined ? { mineClue: clues[i] } : {}) }));
}

describe('3D mine clue badges', () => {
  it('stand up one per clue, and go when the clue goes', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 20: 1, 30: 3 }));
    expect(layer.badges()).toHaveLength(2);
    expect(scene.children).toHaveLength(2);
    // Square 20 is e6: x 0.5, so its badge (near-left corner) sits at x 0.2; square 30 (g5) at 2.2.
    const gone = layer.badges().find(b => b.position.x < 1)!;
    const freed = vi.spyOn(gone.material, 'dispose');
    layer.update(board({ 30: 3 }));
    expect(layer.badges()).toHaveLength(1);
    expect(scene.children).toHaveLength(1);
    expect(freed).toHaveBeenCalled();
  });

  it('share a square with a hedge, and stay when the hedge goes', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 12: 2 }, { 12: { hedge: 3 } }));
    expect(layer.badges()).toHaveLength(1);
    expect(layer.all()).toHaveLength(1);
    // It stands on the hedge's top, not inside it.
    const onHedge = layer.badges()[0]!;
    expect(onHedge.position.y - onHedge.scale.y / 2).toBeGreaterThanOrEqual(0.38);
    layer.update(board({ 12: 2 }));
    expect(layer.badges()).toHaveLength(1);
    expect(layer.all()).toHaveLength(0);
    // With the hedge gone it comes down to the table.
    const alone = layer.badges()[0]!;
    expect(alone.position.y - alone.scale.y / 2).toBeCloseTo(0);
  });

  it('rebuild with a new look at once, leaving walls and hedges alone', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 5: 4 }, { 9: { wall: 'white' } }));
    const [before] = layer.badges();
    const wall = layer.get(9)!.object;
    const freed = vi.spyOn(before!.material, 'dispose');
    layer.setMineLook({ style: 'flowers', gold: true });
    const [after] = layer.badges();
    expect(after).not.toBe(before);
    expect(freed).toHaveBeenCalled();
    // Flower Field's picture is bigger, for its petals.
    expect(after!.scale.x).toBeGreaterThan(before!.scale.x);
    expect(layer.get(9)!.object).toBe(wall);
  });

  it('go when the board gets smaller, and all go on dispose', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 2: 0, 60: 1 }));
    layer.update(board({ 2: 0 }).slice(0, 32));
    expect(layer.badges()).toHaveLength(1);
    const [last] = layer.badges();
    const freed = vi.spyOn(last!.material, 'dispose');
    layer.dispose();
    expect(layer.badges()).toHaveLength(0);
    expect(scene.children).toHaveLength(0);
    expect(freed).toHaveBeenCalled();
  });

  it('are at least 0.4 of a square', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 0: 1 }));
    expect(layer.badges()[0]!.scale.x).toBeGreaterThanOrEqual(0.4);
  });
});

describe('3D piece badges', () => {
  it('stand by the piece\'s head: sneeze count left, infected reach right', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({}, { 27: { sneezeIn: 3, infectedReach: 2 } }));
    const [sneeze, reach] = [...layer.badges()].sort((a, b) => a.position.x - b.position.x);
    expect(sneeze!.position.x).toBeLessThan(reach!.position.x);
    expect(sneeze!.position.y).toBeGreaterThan(0.5);
  });

  it('rebuild only when the number changes, so the sneeze turns red at 1', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({}, { 9: { sneezeIn: 2 } }));
    const [two] = layer.badges();
    layer.update(board({}, { 9: { sneezeIn: 2 } }));
    expect(layer.badges()[0]).toBe(two);
    layer.update(board({}, { 9: { sneezeIn: 1 } }));
    expect(layer.badges()[0]).not.toBe(two);
    layer.update(board({}));
    expect(layer.badges()).toHaveLength(0);
    expect(scene.children).toHaveLength(0);
  });

  it('rise with a piece onto the statue\'s plinth', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({}, { 4: { sneezeIn: 2 } }));
    const low = layer.badges()[0]!.position.y;
    layer.update(board({}, { 4: { sneezeIn: 2, statue: true } }));
    expect(layer.badges()[0]!.position.y).toBeCloseTo(low + 0.14);
  });

  it('sit apart from a mine clue on the same square', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 18: 2 }, { 18: { sneezeIn: 4 } }));
    const [a, b] = layer.badges();
    const apart = Math.abs(a!.position.y - b!.position.y) + Math.abs(a!.position.z - b!.position.z);
    expect(apart).toBeGreaterThan(0.3);
  });
});
