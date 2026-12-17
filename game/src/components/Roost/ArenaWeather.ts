import * as T from 'three';
import { districts } from './ArenaDistrict';
import { profiles, type Detail } from './ArenaQuality';

/** Wind, snow, leaves and rain in table space. One instance buffer per
 * encounter, with a separate pool of low fog patches or impact ripples. */
export function weather(scene: T.Scene, d: number, w: number, h: number) {
  const { climate, accent } = districts[d];
  const rain = climate === 'rain',
    leaf = climate === 'leaves' || climate === 'pollen',
    gust = climate === 'wind',
    ember = climate === 'embers',
    fog = climate === 'mist' || climate === 'haze';
  const shape = new T.Shape();
  shape.moveTo(0, -1);
  shape.quadraticCurveTo(-0.86, -0.48, -0.69, 0.14);
  shape.lineTo(-0.42, 0.1);
  shape.lineTo(-0.51, 0.37);
  shape.lineTo(0, 1);
  shape.quadraticCurveTo(1.06, -0.38, 0, -1);
  const form = leaf
    ? new T.ShapeGeometry(shape, 3)
    : rain || gust
      ? new T.PlaneGeometry(1, 1)
      : new T.IcosahedronGeometry(1);
  const dots = new T.InstancedMesh(
    form,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: rain ? 0.46 : gust ? 0.4 : 0.78,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    }),
    profiles.Ultra.count,
  );
  dots.frustumCulled = false;
  dots.count = 0;
  dots.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const tint = new T.Color();
  const swatch = rain
    ? ['#d2e7ff', '#96e9ff', accent]
    : leaf
      ? d === 0
        ? ['#f9af3a', '#e86028', '#ffc771']
        : ['#8ad875', '#faff9b', '#fb94e7']
      : ember
        ? ['#fff7a9', '#fd7627', '#f13805']
        : ['#ffffff', accent, '#ccdfff'];
  for (let i = 0; i < profiles.Ultra.count; i++) dots.setColorAt(i, tint.set(swatch[i % 3]));
  scene.add(dots);

  // Slightly asymmetric soft cloud texture for low drifting ground mist.
  const mist = document.createElement('canvas');
  mist.width = 128;
  mist.height = 64;
  const c = mist.getContext('2d')!;
  for (let i = 0; i < 17; i++) {
    const x = 64 + 36 * Math.cos(i * 13),
      y = 32 + 9 * Math.sin(i * 8);
    const gradient = c.createRadialGradient(x, y, 0, x, y, 22);
    gradient.addColorStop(0, '#ffffff77');
    gradient.addColorStop(1, '#ffffff00');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 64);
  }
  const cloud = new T.CanvasTexture(mist);
  const haze = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      color: accent,
      map: cloud,
      opacity: fog ? 0.28 : 0.13,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
    7,
  );
  haze.frustumCulled = false;
  haze.count = 0;
  const splashes = new T.InstancedMesh(
    new T.RingGeometry(0.87, 1, 13),
    new T.MeshBasicMaterial({
      color: 0xc8f5ff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
    profiles.Ultra.count,
  );
  splashes.count = 0;
  splashes.frustumCulled = false;
  scene.add(haze, splashes);
  const m = new T.Object3D();
  const wrap = (u: number) => u - Math.floor(u);
  function tick(time: number, quality: Detail, calm: boolean, storm: boolean) {
    const count = calm ? 0 : profiles[quality].count;
    const t = time * (storm ? 1.42 : 1),
      wind = 0.17 + 0.15 * Math.sin(t * 0.63);
    let n = 0;
    dots.count = Math.round(count * (leaf ? 0.41 : gust ? 0.3 : 1));
    for (let i = 0; i < dots.count; i++) {
      const p = wrap(i * 0.618 + t * (rain ? 1.73 : gust ? 0.52 : 0.119) * (1 + (i % 5) * 0.071));
      const x = (wrap(i * 0.3781 + t * 0.026) - 0.5) * (w + 1.46);
      const z = (wrap(i * 0.7319) - 0.5) * (h + 0.97);
      const a = t * 1.2 + 71 * i;
      const wing = Math.sin(a);
      if (rain) {
        m.position.set(x + p * 0.71, 0.1 + 3.75 * (1 - p), z);
        m.scale.set(0.014, 0.287 + 0.106 * Math.sin(i), 1);
        m.rotation.set(-0.36, 0, 0.17);
        if (p > 0.82) {
          const size = (p - 0.82) * 0.77;
          m.position.set(x + 0.709, 0.016, z);
          m.scale.set(size, size, 1);
          m.rotation.set(-Math.PI / 2, 0, 0);
          m.updateMatrix();
          splashes.setMatrixAt(n++, m.matrix);
          m.scale.setScalar(0);
        }
      } else if (gust) {
        m.position.set((p - 0.5) * (w + 2), 0.542 + 0.23 * wing, z + Math.sin(a * 0.57));
        m.scale.set(0.81 * Math.sin(p * Math.PI), 0.017, 0.02);
        m.rotation.set(0.74, 0.145 * Math.cos(a * 0.57), 0.09 * wing);
      } else {
        m.position.set(
          x + wing * (0.18 + wind),
          0.046 + 3.36 * (ember || fog ? p : 1 - p),
          z + 0.18 * Math.cos(a),
        );
        const r = 0.01 + (i % 6) * 0.004;
        if (leaf) m.scale.set(0.052, 0.114, 0.054);
        else m.scale.set(r, r * (ember ? 2.6 : 1), r);
        m.scale.multiplyScalar(Math.min(1, p * 8, (1 - p) * 8));
        m.rotation.set(a, 1.08 * a, wing * 1.31);
      }
      m.updateMatrix();
      dots.setMatrixAt(i, m.matrix);
    }
    splashes.count = n;
    haze.count = count ? (fog ? 7 : rain || d === 5 ? 4 : 0) : 0;
    for (let i = 0; i < haze.count; i++) {
      const u = wrap(i * 0.38197 + t * 0.051);
      m.position.set((u - 0.5) * (w + 4), 0.235 + 0.109 * Math.sin(i + t), i % 2 ? h * 0.49 : -h * 0.45);
      m.rotation.set(-0.91, 0.05, 0.08 * Math.sin(t + i));
      m.scale.set(4.97, 1.21, 1);
      m.updateMatrix();
      haze.setMatrixAt(i, m.matrix);
    }
    for (const batch of [haze, splashes, dots]) {
      batch.visible = batch.count > 0;
      if (batch.visible) batch.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    tick,
    dispose() {
      for (const batch of [haze, splashes, dots]) {
        scene.remove(batch);
        batch.dispose();
        batch.geometry.dispose();
        batch.material.dispose();
      }
      cloud.dispose();
    },
  };
}
