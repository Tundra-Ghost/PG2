import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { COUNTER, INFECTED, SNEEZE_NEXT, createTallLayer, type TallView } from './look3d';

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
  const toCamera = new THREE.Vector3(0, 0.6, 0.8);
  const still = (cell: number, headY = 0.6) => {
    const at = { x: (cell % 8) + 0.5 - 4, z: Math.floor(cell / 8) + 0.5 - 4 };
    return new Map([[cell, { ...at, headY }]]);
  };

  it('stand beside a still piece\'s head: sneeze count left, infected reach right, on screen', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({}, { 27: { sneezeIn: 3, infectedReach: 2 } }));
    layer.placePieceBadges(still(27), toCamera);
    const [sneeze, reach] = layer.badges();
    expect(sneeze!.visible && reach!.visible).toBe(true);
    // Both at the piece's spot, pushed sideways on screen by their centre, so any turn keeps them apart.
    expect(sneeze!.position.toArray()).toEqual(reach!.position.toArray());
    expect(sneeze!.center.x).toBeGreaterThan(1);
    expect(reach!.center.x).toBeLessThan(0);
    expect(sneeze!.position.y).toBeGreaterThan(0.6);
  });

  it('hide while their piece is away from its square (held, hopping or sliding)', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({}, { 9: { sneezeIn: 2 } }));
    expect(layer.badges()[0]!.visible).toBe(false);
    layer.placePieceBadges(still(9), toCamera);
    expect(layer.badges()[0]!.visible).toBe(true);
    layer.placePieceBadges(new Map(), toCamera);
    expect(layer.badges()[0]!.visible).toBe(false);
  });

  it('follow the piece\'s head up onto the statue\'s plinth', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({}, { 4: { sneezeIn: 2, statue: true } }));
    layer.placePieceBadges(still(4, 0.74), toCamera);
    expect(layer.badges()[0]!.position.y).toBeCloseTo(0.74 + 0.6 * 0.2);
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

  it('keep every number readable on its pill', () => {
    const luminance = (color: string) => {
      const rgb = color.startsWith('#')
        ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
        : color.match(/\d+/g)!.map(Number);
      const [r, g, b] = rgb.map(v => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const colors of [COUNTER, SNEEZE_NEXT, INFECTED]) {
      const [x, y] = [luminance(colors.ink), luminance(colors.pill)];
      expect((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('3D mine clue badges on a growing or sinking wall', () => {
  it('ride the wall up as it rises', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 12: 2 }, { 12: { wall: 'white' } }));
    const badge = layer.badges()[0]!;
    const top = badge.position.y;
    const wall = layer.get(12)!;
    wall.setGrow(0);
    expect(badge.position.y).toBeCloseTo(badge.scale.y / 2);
    wall.setGrow(0.5);
    expect(badge.position.y).toBeCloseTo((top + badge.scale.y / 2) / 2);
    wall.setGrow(1);
    expect(badge.position.y).toBeCloseTo(top);
  });

  it('ride the wall down as it sinks, and end on the table', () => {
    const scene = new THREE.Scene();
    const layer = createTallLayer(scene, 8, 8);
    layer.update(board({ 12: 2 }, { 12: { wall: 'white' } }));
    let leaving: { setGrow(t: number): void } | null = null;
    layer.update(board({ 12: 2 }), { onRemove: thing => { leaving = thing; } });
    const badge = layer.badges()[0]!;
    leaving!.setGrow(1);
    const top = badge.position.y;
    expect(top).toBeGreaterThan(badge.scale.y / 2);
    leaving!.setGrow(0);
    expect(badge.position.y).toBeCloseTo(badge.scale.y / 2);
  });
});
