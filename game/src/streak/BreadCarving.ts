import { BufferGeometry, Float32BufferAttribute } from 'three';

export type Finish = readonly [rgb: number, polish: number];
type Point = [number, number];
type Section = [radius: number, height: number, cavity?: number, flute?: number];
const { PI, sin, cos, hypot } = Math;

// One indexed surface per moving assembly. The color carries the recess
// shading and the polish of the alloy. The last two channels on a grain
// hold its place in the count and how strongly that surface conducts light.
export function burin() {
  const positions: number[] = [],
    glaze: number[] = [],
    timing: number[] = [],
    faces: number[] = [];
  let onsetTime = -1,
    strength = 0;
  function anneal(onset: number, heat: number) {
    onsetTime = onset;
    strength = heat;
  }
  function point([rgb, metal]: Finish, x: number, y: number, z: number, light = 1) {
    positions.push(x, y, z);
    const f = light / 255;
    glaze.push((rgb >>> 16) * f, ((rgb >> 8) & 255) * f, (rgb & 255) * f, metal);
    timing.push(onsetTime, strength);
  }
  function seam(count: number, closed: boolean) {
    const first = positions.length / 3 - 2 * count;
    for (let i = 0; i < (closed ? count : count - 1); i++) {
      const a = first + i,
        b = first + ((i + 1) % count);
      faces.push(a, b, a + count, b, b + count, a + count);
    }
  }

  // Radius runs from the inside of the dial to its rim. Reeding is cut
  // into the actual convex profile, so the channels throw moving glints.
  function turn(paint: Finish, section: Section[], cuts = 96, x = 0, y = 0) {
    for (let row = 0; row < section.length; row++) {
      const [r, z, light = 1, relief = 0] = section[row];
      for (let i = 0; i < cuts; i++) {
        const a = (2 * PI * i) / cuts;
        const flute = relief * (1 - cos((i * PI) / 2)) * 0.5;
        point(
          paint,
          x + (r - flute * 0.23) * sin(a),
          y + (r - flute * 0.23) * cos(a),
          z - flute,
          light * (1 - flute * 0.23),
        );
      }
      if (row) seam(cuts, true);
    }
  }
  function wire(paint: Finish, r: number, z: number, w: number, cuts = 96, x = 0, y = 0) {
    if (w < 1) {
      turn(
        paint,
        [
          [r - w, z - w * 0.44, 0.57],
          [r, z + w],
          [r + w, z - w * 0.44, 0.63],
        ],
        cuts,
        x,
        y,
      );
      return;
    }
    turn(
      paint,
      [
        [r - w, z - w * 0.5, 0.43],
        [r - w * 0.72, z + w * 0.66, 0.94],
        [r, z + w],
        [r + w * 0.72, z + w * 0.66, 0.95],
        [r + w, z - w * 0.5, 0.51],
      ],
      cuts,
      x,
      y,
    );
  }

  // A rectangular tooth, spoke or punch with a bevel on all four sides.
  // Local y points outwards. Rotation is clockwise from twelve.
  function punch(
    paint: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    a: number,
    bevel: number,
  ) {
    const c = cos(a),
      s = sin(a);
    const outer = positions.length / 3;
    for (let ring = 0; ring < 2; ring++) {
      const dw = w * 0.5 - bevel * ring,
        dh = h * 0.5 - bevel * ring;
      for (const [u, v] of [
        [-dw, -dh],
        [dw, -dh],
        [dw, dh],
        [-dw, dh],
      ]) {
        point(paint, x + u * c + v * s, y + v * c - u * s, z + bevel * (ring - 1), ring ? 1 : 0.47);
      }
    }
    for (let j = 0; j < 4; j++) {
      const p = outer + j,
        q = outer + ((j + 1) % 4);
      faces.push(p, q, p + 4, q, q + 4, p + 4);
    }
    faces.push(outer + 4, outer + 5, outer + 6, outer + 6, outer + 7, outer + 4);
  }

  // A domed, fluted leaf follows a quadratic centre line. Its channel
  // narrows into both ends, like the split in a grain or a feather shaft.
  function plume(
    paint: Finish,
    from: Point,
    bend: Point,
    to: Point,
    z: number,
    width: number,
    depth: number,
    cuts = 10,
    barbs = 0,
  ) {
    const left = bend[0] - from[0],
      up = bend[1] - from[1],
      right = to[0] - bend[0],
      down = to[1] - bend[1];
    const plain = depth < 1.25 || cuts <= 6;
    const ribs = plain ? [-1, 0, 1] : [-1, -0.78, -0.15, 0, 0.15, 0.78, 1];
    const crown = plain ? [0, 1, 0] : [0, 0.59, 0.91, 0.46, 0.82, 0.54, 0];
    const light = plain ? [0.43, 1, 0.47] : [0.45, 0.94, 1, 0.52, 0.97, 0.87, 0.42];
    for (let i = 0; i <= cuts; i++) {
      const t = i / cuts,
        u = 1 - t;
      const x = u * u * from[0] + 2 * u * t * bend[0] + t * t * to[0];
      const y = u * u * from[1] + 2 * u * t * bend[1] + t * t * to[1];
      const dx = u * left + t * right,
        dy = u * up + t * down;
      const thick = Math.max(0.022, sin(PI * t) ** 0.58);
      const ratio = (width * thick * (1.22 - 0.48 * t)) / hypot(dx, dy);
      for (let k = 0; k < ribs.length; k++) {
        const notch = barbs && k === (barbs > 0 ? 0 : ribs.length - 1) && i % 3 === 1 && i > 2 ? 0.61 : 1;
        const offset = ribs[k] * ratio * notch;
        point(paint, x + dy * offset, y - dx * offset, z + crown[k] * depth * thick, light[k]);
      }
      if (i) seam(ribs.length, false);
    }
  }
  function arc(paint: Finish, r: number, z: number, depth: number, start: number, end: number, cuts = 14) {
    for (let i = 0; i <= cuts; i++) {
      const a = start + ((end - start) * i) / cuts;
      for (let k = 1; k >= -1; k--) {
        const radius = r + k * depth;
        point(paint, sin(a) * radius, cos(a) * radius, z - Math.abs(k) * depth, k ? 0.53 : 1);
      }
      if (i) seam(3, false);
    }
  }
  function finish() {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setAttribute('finish', new Float32BufferAttribute(glaze, 4));
    geo.setAttribute('heating', new Float32BufferAttribute(timing, 2));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    return geo;
  }
  return { anneal, turn, wire, punch, plume, arc, finish };
}
