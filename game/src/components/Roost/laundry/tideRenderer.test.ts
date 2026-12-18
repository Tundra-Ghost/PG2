import { describe, it, expect, vi } from 'vitest';
import { BufferGeometry, InstancedMesh, Material, Mesh, Scene, Texture, Vector3 } from 'three';
import { tideCamera, tideStage, worldX, worldZ } from './tideStage';
import { court } from './tideLight';
import { tideWake } from './tideWake';
import { occupants, passage, sameTable } from './tideMotion';
import type { TideFrame } from './tideRenderer';

const before: TideFrame = {
  helpers: [
    { id: 'R', kind: 'rook', at: 31 },
    { id: 'B', kind: 'bishop', at: 28 },
  ],
  coats: [
    { id: 'first', at: 13, ink: 2 },
    { id: 'second', at: 7, ink: 1 },
    { id: 'third', at: 22, ink: 0 },
  ],
  steam: [13, 14, 15, 16, 17],
  rags: [],
  selected: 31,
  calm: false,
};
const rescued: TideFrame = {
  ...before,
  helpers: [{ id: 'R', kind: 'rook', at: 13 }],
  coats: [{ id: 'third', at: 28, ink: 0 }],
  steam: [10, 16, 22, 28, 34],
  move: { from: 31, to: 13 },
  selected: null,
};

describe('tide table', () => {
  it('aligns all centres to a square 6 by 6 hit grid, with row zero at the top', () => {
    const camera = tideCamera();
    camera.updateMatrixWorld(true);
    for (let i = 0; i < 36; i++) {
      const p = new Vector3(worldX(i), 0, worldZ(i)).project(camera);
      expect((p.x + 1) / 2).toBeCloseTo(((i % 6) + 0.5) / 6, 7);
      expect((1 - p.y) / 2).toBeCloseTo((Math.floor(i / 6) + 0.5) / 6, 7);
    }
  });
  it('separates a direct wash from a simultaneous rescue and loss in the following drift', () => {
    const path = passage(before, rescued, 0)!;
    const washed = path.bursts.filter((b) => b.kind === 'wash');
    expect(washed.map((b) => b.at)).toEqual([13, 13]);
    expect(washed[1].delay).toBeGreaterThan(washed[0].delay);
    expect(path.bursts.find((b) => b.kind === 'lost')?.at).toBe(28);
    expect(sameTable(before, { ...before, selected: null, helpers: [...before.helpers].reverse() })).toBe(
      true,
    );
    expect(sameTable(before, rescued)).toBe(false);
    expect(passage(before, { ...rescued, calm: true }, 0)).toBeUndefined();
    expect(passage(rescued, before, 0)).toBeUndefined();
  });
  it('tracks an immediately submerged mover and a dry return with already saturated ink', () => {
    const dry = { ...before, steam: [], coats: before.coats.slice(0, 2) };
    const next: TideFrame = {
      ...dry,
      helpers: [before.helpers[1]],
      move: rescued.move,
      coats: [
        { id: 'first', at: 1, ink: 2 },
        { id: 'second', at: 13, ink: 1 },
      ],
    };
    const path = passage(dry, next, 0)!;
    expect(path.bursts.map((b) => [b.at, b.kind])).toEqual([
      [13, 'ink'],
      [13, 'lost'],
    ]);
    const place = vi.fn();
    const board = { begin() {}, finishFrame() {}, place, dispose() {} };
    occupants(board, next, path, 209);
    const rook = place.mock.calls.find((args) => args[0] === 'rook')!;
    expect(rook[2]).toBeCloseTo(worldZ(13));
    const returning = place.mock.calls.find(
      (args) => args[0] === 'coat' && args[6] === 2 && args[2] < worldZ(1),
    )!;
    expect(returning[4]).toEqual(0);
  });
  it('shares draws for simultaneous passengers, retires the effect and releases every buffer', () => {
    const scene = new Scene();
    const bed = tideStage(scene),
      men = court(scene),
      wake = tideWake(scene, tideCamera());
    const move = passage(before, rescued, 0);
    bed.lay(rescued, before, 0.8);
    occupants(men, rescued, move, 431);
    wake.show(move, 431);
    const resources = new Set<Material | BufferGeometry | Texture>([bed.glaze.uniforms.rock.value]);
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        resources.add(o.material);
        resources.add(o.geometry);
        expect(o).toBeInstanceOf(InstancedMesh);
      }
    });
    const active = () => {
      const counts: number[] = [];
      scene.traverseVisible((o) => {
        if (o instanceof InstancedMesh) counts.push(o.count);
      });
      return counts;
    };
    const flight = active();
    expect(flight.length).toBeLessThanOrEqual(11);
    wake.show(undefined, 920);
    expect(active().length).toBe(flight.length - 4);
    const calls = new Map<object, number>();
    for (const x of resources) x.addEventListener('dispose', () => calls.set(x, (calls.get(x) ?? 0) + 1));
    bed.dispose();
    men.dispose();
    wake.dispose();
    expect(calls.size).toBe(resources.size);
    expect([...calls.values()].every((n) => n === 1)).toBe(true);
  });
});
