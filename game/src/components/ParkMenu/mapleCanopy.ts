import * as T from 'three';

// Folded fan with five main lobes. The slightly raised veins and asymmetric
// curl keep the leaf legible as it turns edge-on to the light.
export function mapleLeaf() {
  const half = [
    [0.06, -0.42],
    [0.58, -0.48],
    [0.52, -0.35],
    [0.93, -0.15],
    [0.74, -0.06],
    [0.88, 0.19],
    [0.39, 0.11],
    [0.76, 0.6],
    [0.54, 0.54],
    [0.5, 0.89],
    [0.28, 0.58],
    [0.21, 0.78],
    [0.15, 0.71],
  ];
  const rim = [
    [0, -0.4],
    ...half,
    [0, 1.18],
    ...half
      .slice()
      .reverse()
      .map(([x, y]) => [-x, y]),
  ];
  const xyz: number[] = [0, -0.14, 0.07],
    triangles: number[] = [],
    rgb: number[] = [1, 0.95, 0.65];
  for (const [i, [x, y]] of rim.entries()) {
    const vein = Math.abs(x) > 0.72 || y > 0.86;
    xyz.push(x, y, 0.23 * y * y - 0.18 * x * x + 0.09 * x * y + (vein ? 0.04 : 0));
    rgb.push(vein ? 1 : 0.86, vein ? 0.9 : 0.64, vein ? 0.51 : 0.27);
    triangles.push(0, i + 1, 1 + ((i + 1) % rim.length));
  }
  const start = xyz.length / 3;
  xyz.push(-0.036, -0.35, 0.027, 0.036, -0.35, 0.027, 0.13, -0.94, 0.12);
  rgb.push(0.8, 0.55, 0.25, 0.8, 0.55, 0.25, 0.5, 0.34, 0.2);
  triangles.push(start, start + 2, start + 1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

/** One draw. Far leaves follow a slow downdraft, nearer ones flutter and
 * catch a little of each bird's gust. Stagger cycles above and below view. */
export function mapleCanopy(scene: T.Scene, sky: number) {
  const shades = [
    [0xffb738, 0xffdd7d, 0xef6112, 0xc7c940],
    [0xb26394, 0x7ebfe6, 0xf78c60, 0x9cace3],
    [0xf34019, 0xb41506, 0xffbb42, 0xff6922],
  ][sky];
  const leaves = new T.InstancedMesh(
    mapleLeaf(),
    new T.MeshPhongMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      shininess: 18,
      specular: 0x241d12,
      emissive: sky === 1 ? 0x1b0b17 : 0x221006,
    }),
    58,
  );
  for (let i = 0; i < leaves.count; i++) leaves.setColorAt(i, new T.Color(shades[(i * 7) % shades.length]));
  leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Every instance moves, and many will leave the current frustum.
  leaves.frustumCulled = false;
  scene.add(leaves);
  const leaf = new T.Object3D();
  return (t: number, breeze: number, gust: number) => {
    for (let i = 0; i < leaves.count; i++) {
      const q = t * (0.8 + 0.21 * (i % 5)) + i * 29;
      const drift = (t * (0.59 + (i % 3) * 0.13) + i * 2.34) % 11;
      const sweep = Math.sin(q);
      const plume = gust * Math.cos(i * 2.4);
      leaf.position.set(
        8 * Math.cos(i * 16) + sweep + 0.46 * breeze + 0.64 * plume,
        7.4 - drift + 0.16 * Math.cos(q * 2) + Math.abs(plume) * 0.57,
        -5 + Math.cos(i * 33) * 6.7 + 0.43 * Math.cos(q),
      );
      leaf.rotation.set(0.57 + Math.sin(q * 0.92) * 1.38, q * 1.33 + sweep * 0.76 + plume, q * 0.71);
      leaf.scale.setScalar(0.065 + 0.015 * (i % 4));
      leaf.updateMatrix();
      leaves.setMatrixAt(i, leaf.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
  };
}
