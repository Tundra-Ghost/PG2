import * as T from 'three';

/** Thin tapered streaks and arcing chain links share a single dynamic draw.
 * Each quad starts at the impact and rotates into the local direction of motion. */
export function flashTrails(scene: T.Scene) {
  const geometry = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(new Float32Array(224 * 18), 3).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(new Float32Array(224 * 18), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', vertices);
  geometry.setAttribute('color', colors);
  const paint = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const trails = new T.Mesh(geometry, paint);
  trails.frustumCulled = false;
  trails.visible = false;
  scene.add(trails);
  let count = 0;
  const rgb = new T.Color();
  function point(x: number, y: number, z: number, w: number) {
    vertices.setXYZ(count, x, y, z);
    colors.setXYZ(count, rgb.r * w, rgb.g * w, rgb.b * w);
    count++;
  }
  function stroke(a: T.Vector3, b: T.Vector3, thickness: number, energy: number) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const width = thickness / Math.max(0.001, Math.hypot(dx, dz));
    const x = dz * width,
      z = -dx * width;
    point(a.x + x, a.y, a.z + z, energy);
    point(a.x - x, a.y, a.z - z, energy);
    point(b.x - 0.3 * x, b.y, b.z - 0.3 * z, 0.48 * energy);
    point(a.x + x, a.y, a.z + z, energy);
    point(b.x + 0.3 * x, b.y, b.z + 0.3 * z, 0.48 * energy);
    point(b.x - 0.3 * x, b.y, b.z - 0.3 * z, 0.48 * energy);
  }
  const a = new T.Vector3(),
    b = new T.Vector3();
  function burst(center: T.Vector3, t: number, tint: number, scale: number, previous?: T.Vector3) {
    rgb.setHex(tint);
    if (previous && t < 0.58) {
      const distance = center.distanceTo(previous);
      a.copy(previous);
      a.y = 0.21;
      for (let i = 1; i <= 9; i++) {
        const u = i / 9;
        b.lerpVectors(previous, center, u);
        b.y = 0.21 + Math.min(1, distance * 0.32) * 4 * u * (1 - u) + 0.086 * Math.sin(22 * u + 13 * t);
        stroke(a, b, 0.028, 1.2 - t * 2);
        a.copy(b);
      }
    }
    if (t > 0.67) return;
    const r = Math.min(2.52, scale) * (0.16 + 1.43 * (1 - (1 - t) ** 4));
    for (let j = 0; j < 12; j++) {
      const h = j * 2.4,
        range = r * (0.56 + 0.095 * (j % 4));
      const dx = Math.sin(h) * range,
        dz = Math.cos(h) * range;
      const y = (1 + (j % 3) * 0.38) * t * (1 - t);
      a.set(center.x + 0.53 * dx, 0.1 + y, center.z + 0.53 * dz);
      b.set(center.x + dx, 0.12 + y * 1.7, center.z + dz);
      stroke(a, b, 0.034 * (1 - t), 1.17 - t * 1.7);
    }
  }
  function show() {
    trails.visible = count > 0;
    if (count) {
      geometry.setDrawRange(0, count);
      vertices.needsUpdate = true;
      colors.needsUpdate = true;
    }
    count = 0;
  }
  return {
    burst,
    show,
    dispose() {
      geometry.dispose();
      paint.dispose();
      scene.remove(trails);
    },
  };
}
