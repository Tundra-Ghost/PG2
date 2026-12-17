import * as T from 'three';

export type Block = (
  color: number,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  geometry?: T.BufferGeometry,
  angle?: number,
) => void;

/** A cast iron park table. Build the apron, escutcheon and pilasters into
 * the same material batches as the playing surface, even on the far edges. */
export function parkTable(block: Block, gold: number, jewel: number) {
  const iron = 0x423344,
    oak = 0x713823;
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const ring = new T.TorusGeometry(0.48, 0.034, 5, 32);
  const stone = new T.OctahedronGeometry(1);
  // Convert the faceted gem into indexed triangles like the other batches.
  stone.setIndex(Array.from({ length: stone.getAttribute('position').count }, (_, i) => i));
  for (const [y, w, d, h, c] of [
    [-4.63, 5.5, 3.76, 0.75, iron],
    [-4.255, 5.36, 3.64, 0.1, gold],
    [-4.1, 5.03, 3.42, 0.26, iron],
    [-3.93, 4.6, 3.2, 0.11, gold],
    [-2.54, 3.74, 2.46, 2.83, iron],
    [-1.25, 4.6, 3, 0.15, gold],
    [-0.965, 5.13, 3.4, 0.46, iron],
    [-0.745, 5.2, 3.46, 0.08, gold],
    [-0.49, 11.4, 6.55, 0.52, oak],
    [-0.744, 11.42, 6.59, 0.05, gold],
    [-0.23, 11.52, 6.62, 0.07, gold],
    [-0.11, 11.43, 6.54, 0.18, 0x9a7453],
    [-0.01, 6.26, 6.26, 0.08, gold],
  ])
    block(c, 0, y, 0, w, h, d);

  for (const x of [-1, 1]) {
    for (const z of [-1.05, 1.05]) {
      block(iron, x * 1.88, -2.59, z, 0.72, 2.76, 0.72, cylinder);
      for (const y of [-3.82, -3.61, -1.54, -1.33]) block(gold, x * 1.88, y, z, 0.78, 0.085, 0.78, cylinder);
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.73;
        block(
          gold,
          x * 1.88 + 0.346 * Math.sin(a),
          -2.59,
          z + 0.346 * Math.cos(a),
          0.044,
          1.95,
          0.044,
          cylinder,
        );
      }
    }
    // Braced corners and an inset line on each wing of the table.
    block(iron, x * 2.42, -1.56, 0.88, 2.6, 0.23, 0.36, undefined, x * 0.67);
    block(gold, x * 2.42, -1.56, 1.065, 2.6, 0.06, 0.02, undefined, x * 0.67);
    block(gold, x * 5.56, -0.017, 0, 0.025, 0.012, 6.21);
    for (const z of [-1, 1]) {
      block(gold, x * 4.34, -0.017, z * 3.1, 2.46, 0.012, 0.025);
      block(gold, x * 5.38, -0.01, z * 2.94, 0.09, 0.015, 0.09, stone);
    }
    // Feathered wings fan out from the shield on the pedestal.
    for (let i = 0; i < 4; i++) {
      block(
        gold,
        x * (0.88 - i * 0.077),
        -2.2 - i * 0.185,
        1.28,
        1.08 - 0.15 * i,
        0.076,
        0.075,
        undefined,
        x * (0.39 - i * 0.096),
      );
      block(gold, x * (1.32 - i * 0.14), -2.01 - i * 0.228, 1.28, 0.23, 0.085, 0.087, stone, x * 0.61);
    }
  }
  block(gold, 0, -2.54, 1.3, 1.19, 1.19, 1, ring);
  block(gold, 0, -2.54, 1.3, 0.86, 0.86, 0.75, ring);
  block(gold, 0, -2.54, 1.31, 0.31, 0.57, 0.095, stone);
  block(jewel, 0, -2.54, 1.39, 0.2, 0.32, 0.11, stone);
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.625;
    block(gold, x, -0.487, 3.294, 0.09, 0.15, 0.04, stone);
    if (i < 8) block(gold, x + 0.313, -0.487, 3.278, 0.37, 0.025, 0.03);
  }
  cylinder.dispose();
  ring.dispose();
  stone.dispose();
}

/** A single draw for feather-soft contact under each piece, each pigeon
 * and the pedestal. Baked falloff also works when realtime shadows are off. */
export function contactShadows(scene: T.Scene, contacts: number[][]) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const contour = [
    [0, 0.77],
    [0.5, 0.55],
    [0.74, 0.23],
    [1, 0],
  ];
  const count = 20;
  for (const [x, y, z, w, d] of contacts) {
    const base = positions.length / 3;
    for (const [r, alpha] of contour) {
      for (let i = 0; i < count; i++) {
        const a = (2 * Math.PI * i) / count;
        positions.push(x + Math.cos(a) * r * w, y, z + Math.sin(a) * r * d);
        colors.push(0.009, 0.003, 0.012, alpha);
      }
    }
    for (let j = 0; j < contour.length - 1; j++) {
      for (let i = 0; i < count; i++) {
        const a = base + j * count + i,
          b = base + j * count + ((i + 1) % count);
        indices.push(a, b, a + count, a + count, b, b + count);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const material = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  scene.add(new T.Mesh(geometry, material));
}
