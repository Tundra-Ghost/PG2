import { expect, it, vi } from 'vitest';
import { Mesh, type Scene } from 'three';
import { breadClock } from './BreadClock';
import { breadDial } from './BreadDial';

// Exercise the actual geometry and transforms. The browser owns the
// canvas, so the renderer substitute has no DOM or sizing methods.
const renderer = vi.hoisted(() => ({
  render: vi.fn(),
  dispose: vi.fn(),
  setClearColor: vi.fn(),
}));
vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof import('three')>();
  return {
    ...three,
    WebGLRenderer: class {
      render = renderer.render;
      dispose = renderer.dispose;
      setClearColor = renderer.setClearColor;
    },
  };
});

it('sets exactly five new kernels per second in a single orbit', () => {
  const parts = breadDial();
  const slots = parts.sheaf.getAttribute('heating');
  const vertices = parts.sheaf.getAttribute('position');
  const starts = new Set<number>();
  for (let i = 0; i < slots.count; i++) {
    if (slots.getY(i) !== 1) continue;
    const radius = Math.hypot(vertices.getX(i), vertices.getY(i));
    expect(radius > 78 && radius < 92).toBe(true);
    starts.add(slots.getX(i));
  }
  expect(starts.size).toBe(25);
  for (let tick = 0; tick < 5; tick++) {
    const group = Array.from(starts).filter((t) => Math.floor(t) === tick);
    expect(group).toHaveLength(5);
    expect(Math.max(...group) + 0.34).toBeLessThan(tick + 1);
  }
  for (const geometry of Object.values(parts)) geometry.dispose();
});

it('seeks every wheel independently of frame history and releases shared parts once', () => {
  const clock = breadClock({ width: 600, height: 600 } as HTMLCanvasElement);
  expect(renderer.setClearColor).toHaveBeenCalledWith(0, 0);
  clock.render(0);
  const [scene, camera] = renderer.render.mock.calls[0] as [Scene, { right: number }];
  const moving = scene.children.filter((o) => o instanceof Mesh);
  const surfaces = new Set(moving.map((mesh) => mesh.material));
  const geometry = new Set(moving.map((mesh) => mesh.geometry));
  expect(surfaces.size).toBe(1);
  expect(moving.length).toBeLessThanOrEqual(12);
  const disposed = vi.fn();
  for (const item of [...geometry, ...surfaces]) item.addEventListener('dispose', disposed);
  const record = (t: number) => {
    clock.render(t);
    scene.updateMatrixWorld();
    const { glide, seconds, sun } = moving[0].material.uniforms;
    return [
      seconds.value,
      glide.value,
      ...sun.value.toArray(),
      ...moving.flatMap((o) => o.matrixWorld.elements),
    ];
  };
  const first = record(0);
  const mid = record(2136);
  expect(first).not.toEqual(mid);
  expect(record(8400)).toEqual(record(5400));
  expect(record(-81)).toEqual(first);
  expect(record(2136)).toEqual(mid);
  // The dial has a fixed silhouette in a square orthographic frame.
  const boundary = Math.max(
    ...moving.map((mesh) => {
      mesh.geometry.computeBoundingBox();
      return mesh.geometry.boundingBox.max.x;
    }),
  );
  expect(boundary / camera.right).toBeGreaterThan(0.88);
  expect(boundary / camera.right).toBeLessThan(0.94);
  const calls = renderer.render.mock.calls.length;
  clock.dispose();
  clock.dispose();
  clock.render(123);
  expect(renderer.render).toHaveBeenCalledTimes(calls);
  expect(renderer.dispose).toHaveBeenCalledTimes(1);
  expect(disposed).toHaveBeenCalledTimes(surfaces.size + geometry.size);
});
