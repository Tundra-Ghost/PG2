import * as T from 'three';

// The usher's lantern was made from a retired chess clock. The winding key
// still drives both dials. A single scarlet film runs between the two spools.
const tau = Math.PI * 2;
const enamel = 0x24303e,
  iron = 0x13151e,
  ebony = 0x090916;
const bronze = 0x8d4623,
  brass = 0xe19948,
  gilt = 0xffce75,
  inlay = 0xffe6a9;
const ruby = 0xae1830,
  garnet = 0x610c23,
  azure = 0x28cec6;
const axis = 0.98;
const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1);
type Point = [number, number, number];
const unitBox = new T.BoxGeometry();

// Batch by moving part, not by material or primitive. Keep indices for the
// turned surfaces, which account for most of the vertices in the tabletop LOD.
class Casting {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  constructor(readonly small: boolean) {}

  add(g: T.BufferGeometry, c: number, x = 0, y = 0, z = 0) {
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal');
    const col = new T.Color(c);
    const base = this.positions.length / 3;
    for (let i = 0; i < p.count; i++) {
      this.positions.push(x + p.getX(i), y + p.getY(i), z + p.getZ(i));
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      this.colors.push(col.r, col.g, col.b);
    }
    const idx = g.index;
    if (idx) for (let i = 0; i < idx.count; i++) this.indices.push(base + idx.getX(i));
    else for (let i = 0; i < p.count; i++) this.indices.push(base + i);
    g.dispose();
  }

  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    const p = unitBox.attributes.position,
      n = unitBox.attributes.normal;
    const col = new T.Color(c),
      co = Math.cos(angle),
      sn = Math.sin(angle);
    const base = this.positions.length / 3;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * w,
        v = p.getY(i) * h;
      this.positions.push(x + co * u - sn * v, y + sn * u + co * v, z + d * p.getZ(i));
      this.normals.push(co * n.getX(i) - sn * n.getY(i), sn * n.getX(i) + co * n.getY(i), n.getZ(i));
      this.colors.push(col.r, col.g, col.b);
    }
    const idx = unitBox.index!;
    for (let i = 0; i < idx.count; i++) this.indices.push(base + idx.getX(i));
  }

  barrel(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    dir = Z,
    segments = this.small ? (r > 0.15 ? 12 : 8) : r > 0.2 ? 40 : 20,
  ) {
    this.turn(
      x,
      y,
      z,
      dir,
      [
        [-d / 2, 0, c],
        [-d / 2, r, c],
        [d / 2, r, c],
        [d / 2, 0, c],
      ],
      segments,
    );
  }

  bead(c: number, x: number, y: number, z: number, r: number, stretch: Point = [1, 1, 1]) {
    const facets = this.small ? 6 : r < 0.04 ? 8 : 12;
    this.add(new T.SphereGeometry(r, facets, facets === 12 ? 8 : 4).scale(...stretch), c, x, y, z);
  }

  rod(
    c: number,
    from: Point,
    to: Point,
    start: number,
    end = start,
    facets = this.small || start < 0.02 ? 6 : 10,
  ) {
    const v = new T.Vector3(...to).sub(new T.Vector3(...from));
    const half = v.length() / 2;
    this.turn(
      (to[0] + from[0]) / 2,
      (to[1] + from[1]) / 2,
      (to[2] + from[2]) / 2,
      v.normalize(),
      [
        [-half, 0, c],
        [-half, start, c],
        [half, end, c],
        [half, 0, c],
      ],
      facets,
    );
  }

  // Cross section of a piece turned on the lathe. Each break in the
  // profile has a sharp normal, so tiny chamfers catch light on rotation.
  turn(
    x: number,
    y: number,
    z: number,
    dir: T.Vector3,
    profile: [height: number, radius: number, color: number][],
    n = this.small ? 14 : 48,
  ) {
    const q = new T.Quaternion().setFromUnitVectors(Y, dir);
    const point = new T.Vector3(),
      normal = new T.Vector3();
    for (let j = 1; j < profile.length; j++) {
      const [h0, r0] = profile[j - 1],
        [h, r, c] = profile[j];
      const col = new T.Color(c);
      const base = this.positions.length / 3;
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          s = Math.sin(a),
          co = Math.cos(a);
        normal
          .set(s * (h - h0), r0 - r, co * (h - h0))
          .normalize()
          .applyQuaternion(q);
        for (let k = 0; k < 2; k++) {
          const R = k ? r : r0;
          point.set(R * s, k ? h : h0, R * co).applyQuaternion(q);
          this.positions.push(x + point.x, y + point.y, z + point.z);
          this.normals.push(normal.x, normal.y, normal.z);
          this.colors.push(col.r, col.g, col.b);
        }
        const l = base + i * 2,
          rgt = base + ((i + 1) % n) * 2;
        if (r0 > 0) this.indices.push(l, rgt, l + 1);
        if (r > 0) this.indices.push(rgt, rgt + 1, l + 1);
      }
    }
  }

  build(material: T.Material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function housing(shell: Casting, glass: Casting) {
  const { small } = shell;
  // Chamfered horizontal profiles keep the case edges bright at glancing angles.
  const trim = (y: number, w: number, d: number, h: number, c: number) => {
    const g = new T.CylinderGeometry(1, 1, h, 8, 1, false, Math.PI / 8);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      p.setXYZ(
        i,
        Math.sign(x) * (w - (Math.abs(x) < 0.5 ? 0.066 : 0)),
        p.getY(i),
        Math.sign(z) * (d - (Math.abs(z) < 0.5 ? 0.066 : 0)),
      );
    }
    g.computeVertexNormals();
    shell.add(g, c, 0, y, 0);
  };
  trim(axis, 0.67, 0.418, 0.88, enamel);
  for (const sign of [-1, 1]) {
    trim(axis + sign * 0.394, 0.69, 0.43, 0.036, bronze);
    trim(axis + sign * 0.422, 0.71, 0.449, 0.03, gilt);
    trim(axis + sign * 0.46, 0.714, 0.455, 0.048, iron);
    trim(axis + sign * 0.491, 0.694, 0.439, 0.017, enamel);
    if (!small) {
      trim(axis + sign * 0.368, 0.677, 0.425, 0.01, brass);
      trim(axis + sign * 0.449, 0.716, 0.457, 0.006, brass);
    }
    for (const back of [-1, 1]) {
      const x = 0.64 * sign,
        z = 0.387 * back;
      shell.barrel(bronze, x, axis, z, 0.05, 0.82, Y, small ? 6 : 10);
      if (!small) {
        shell.barrel(gilt, x, axis + 0.29, z, 0.055, 0.023, Y, 10);
        shell.barrel(gilt, x, axis - 0.29, z, 0.055, 0.023, Y, 10);
        for (const i of [-1, 0, 1]) {
          const a = i * 0.65 + Math.PI / 4;
          shell.rod(
            brass,
            [x + 0.05 * sign * Math.sin(a), axis - 0.27, z + 0.05 * back * Math.cos(a)],
            [x + 0.05 * sign * Math.sin(a), axis + 0.27, z + 0.05 * back * Math.cos(a)],
            0.008,
          );
        }
      }
    }
  }
  // Gothic tracery over a pair of illuminated lancets. A second pair
  // lights up the slide rack at the back.
  for (const side of [-1, 1])
    for (const face of [-1, 1]) {
      const x = 0.487 * side,
        z = 0.419 * face;
      const window = new T.Shape();
      window.moveTo(-0.083, -0.235);
      window.lineTo(0, -0.306);
      window.lineTo(0.083, -0.235);
      window.lineTo(0.083, 0.168);
      window.quadraticCurveTo(0.08, 0.234, 0, 0.308);
      window.quadraticCurveTo(-0.08, 0.234, -0.083, 0.168);
      window.closePath();
      const pane = new T.ShapeGeometry(window, small ? 2 : 6).rotateY(face < 0 ? Math.PI : 0);
      shell.add(pane.clone().scale(1.18, 1.065, 1), brass, x, axis, z);
      glass.add(pane, face > 0 ? 0xffa038 : azure, x, axis, z + face * 0.002);
      shell.box(iron, x, axis, z + face * 0.008, 0.018, 0.56, 0.016);
      if (!small) {
        for (const i of [-1, 1]) {
          shell.rod(
            gilt,
            [x + i * 0.093, axis - 0.218, z + face * 0.014],
            [x + i * 0.093, axis + 0.16, z + face * 0.014],
            0.009,
          );
          for (const j of [-1, 1]) {
            shell.rod(
              iron,
              [x, axis + 0.26 * j, z + face * 0.012],
              [x + i * 0.081, axis + 0.133 * j, z + face * 0.012],
              0.011,
            );
            shell.rod(
              iron,
              [x, axis + 0.009 * j, z + face * 0.012],
              [x + i * 0.081, axis + 0.133 * j, z + face * 0.012],
              0.009,
            );
          }
          shell.bead(gilt, x, axis + i * 0.127, z + face * 0.019, 0.039, [1, 1, 0.5]);
          shell.bead(ruby, x, axis + i * 0.127, z + face * 0.03, 0.029, [1, 1, 0.7]);
        }
      }
    }

  // Three splayed turned legs with gilded ferrules and an articulated brace.
  for (const angle of [-Math.PI * 0.29, Math.PI * 0.29, Math.PI]) {
    const p = (h: number, d: number): Point => [Math.sin(angle) * d, h, Math.cos(angle) * d];
    const [x, , z] = p(0, 0.685);
    shell.barrel(iron, x, 0.022, z, 0.108, 0.044, Y);
    shell.barrel(gilt, x, 0.048, z, 0.105, 0.018, Y);
    shell.bead(bronze, x, 0.083, z, 0.095, [1, 0.7, 1]);
    shell.rod(iron, p(0.07, 0.692), p(0.48, 0.426), 0.067, 0.092);
    shell.rod(brass, p(0.112, 0.664), p(0.16, 0.631), 0.083, 0.066);
    shell.rod(brass, p(0.36, 0.504), p(0.416, 0.469), 0.096, 0.1);
    shell.rod(iron, p(0.411, 0.47), p(0.505, 0.406), 0.105, 0.119);
    shell.rod(bronze, p(0.21, 0.601), [0, 0.292, 0], 0.021);
    if (!small) {
      shell.rod(gilt, p(0.15, 0.639), p(0.17, 0.625), 0.08);
      shell.rod(gilt, p(0.332, 0.522), p(0.348, 0.512), 0.09);
      shell.rod(brass, p(0.14, 0.72), p(0.334, 0.621), 0.006, 0.018);
      shell.bead(gilt, ...p(0.441, 0.53), 0.038);
    }
  }
  shell.barrel(iron, 0, 0.39, 0, 0.121, 0.21, Y);
  shell.barrel(brass, 0, 0.297, 0, 0.14, 0.05, Y);
  shell.bead(bronze, 0, 0.253, 0, 0.086);
}

// The maker's mark hides on the lid, best seen by tilting the lantern.
function engraving(shell: Casting) {
  const bird = new T.Shape();
  bird.moveTo(-0.064, -0.041);
  bird.bezierCurveTo(-0.039, -0.019, -0.049, 0.041, -0.024, 0.056);
  bird.bezierCurveTo(0.005, 0.076, 0.039, 0.056, 0.042, 0.029);
  bird.lineTo(0.072, 0.012);
  bird.lineTo(0.04, 0.006);
  bird.quadraticCurveTo(0.029, -0.013, 0.05, -0.05);
  bird.closePath();
  shell.barrel(bronze, 0, 1.484, 0.266, 0.122, 0.014, Y);
  shell.barrel(gilt, 0, 1.494, 0.266, 0.105, 0.008, Y);
  shell.barrel(iron, 0, 1.5, 0.266, 0.097, 0.007, Y);
  shell.add(new T.ShapeGeometry(bird, 6).rotateX(-Math.PI / 2), brass, 0, 1.505, 0.266);
  shell.bead(ruby, 0.017, 1.506, 0.238, 0.011, [1, 0.43, 1]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const plume = new T.Shape();
      plume.moveTo(0, 0.003);
      plume.quadraticCurveTo(s * 0.04, 0.031, s * 0.086, 0.025);
      plume.quadraticCurveTo(s * 0.18, 0.01, s * 0.284, 0.075);
      plume.quadraticCurveTo(s * 0.23, -0.013, 0, -0.01);
      plume.closePath();
      const g = new T.ShapeGeometry(plume, 6).scale(1 - i * 0.16, 1, 1).rotateX(-Math.PI / 2);

      shell.add(g, i === 0 ? gilt : brass, s * 0.108, 1.483, 0.23 + i * 0.049);
    }
    for (const sign of [-1, 1]) {
      shell.barrel(bronze, s * 0.616, 1.482, sign * 0.352, 0.023, 0.009, Y, 10);
      shell.add(
        new T.BoxGeometry(0.035, 0.004, 0.006).rotateY(0.6 * s),
        iron,
        s * 0.616,
        1.488,
        sign * 0.352,
      );
      for (const face of [-1, 1]) {
        const z = 0.423 * face;
        // Gilt spandrels in the four pockets outside the lens.
        shell.rod(
          brass,
          [0.18 * s, axis + 0.34 * sign, z],
          [0.351 * s, axis + 0.34 * sign, z],
          0.003,
          0.008,
          5,
        );
        shell.rod(
          brass,
          [0.351 * s, axis + 0.34 * sign, z],
          [0.351 * s, axis + 0.185 * sign, z],
          0.008,
          0.003,
          5,
        );
        shell.rod(
          bronze,
          [0.235 * s, axis + 0.338 * sign, z],
          [0.352 * s, axis + 0.225 * sign, z],
          0.005,
          0.005,
          5,
        );
        shell.add(new T.OctahedronGeometry(0.022), gilt, 0.317 * s, axis + 0.31 * sign, z);
      }
    }
  }
}

// Two ends of the usher's scarf tied to the handle. Leave the tails free
// to swing below the grip even when the crank is upside down.
function thread(metal: T.Material) {
  const scarf = new Casting(false);
  for (const tail of [-1, 1]) {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0),
      new T.Vector3(0.004, -0.066, 0.015 * tail),
      new T.Vector3(0.011 * tail, -0.121, 0.056 * tail),
      new T.Vector3(0.026 * tail, -0.194, 0.039 * tail),
      new T.Vector3(0.03 * tail, -0.23 + 0.044 * tail, 0.078 * tail),
    ]);
    const ribbon = new T.TubeGeometry(path, 12, 0.023, 6, false).scale(0.51, 1, 1);
    scarf.add(ribbon, tail === 1 ? 0xff213a : 0xca0b29);
    const p = path.getPoint(1);
    scarf.bead(gilt, p.x * 0.51, p.y, p.z, 0.023, [0.61, 0.43, 1]);
    scarf.bead(ruby, p.x * 0.51, p.y - 0.024, p.z, 0.022, [0.6, 1.19, 0.8]);
  }
  scarf.bead(0xe4092e, 0, 0, 0, 0.038, [0.68, 1, 1]);
  return scarf.build(metal);
}

const spoolHeight = 1.842,
  spoolX = 0.389,
  filmRadius = 0.303,
  sprocketPitch = (tau * filmRadius) / 40;
function spools(shell: Casting, metal: T.Material) {
  const { small } = shell;
  const reel = new Casting(small);
  for (const sign of [-1, 1]) {
    const x = spoolX * sign;
    // Flying buttress on the far side of the film gate.
    shell.rod(iron, [sign * 0.248, 1.46, -0.155], [x, spoolHeight, -0.155], 0.095, 0.073);
    shell.rod(brass, [sign * 0.248, 1.46, -0.222], [x, spoolHeight, -0.222], 0.03, 0.017);
    shell.barrel(bronze, x, spoolHeight, -0.175, 0.098, 0.12);
    shell.barrel(gilt, x, spoolHeight, -0.24, 0.073, 0.023);
    shell.barrel(iron, x, spoolHeight, -0.255, 0.039, 0.03, Z, 6);
    shell.barrel(iron, x, spoolHeight, 0, 0.062, 0.312);
  }
  // A taut red strip. Keep daylight between the spokes at both LODs.
  shell.box(garnet, 0, spoolHeight + 0.306, 0, 0.79, 0.008, 0.12);
  shell.box(garnet, 0, spoolHeight - 0.306, 0, 0.79, 0.008, 0.12);
  const tracks: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  if (!small) {
    for (const j of [-1, 1]) shell.box(ruby, 0, spoolHeight + 0.31 * j, 0.058, 0.79, 0.005, 0.007);
    const film = new Casting(false);
    for (let i = 0; i < 16; i++) {
      for (const side of [-1, 1])
        film.box(brass, (i - 7.5) * sprocketPitch, 0, side * 0.039, 0.022, 0.004, 0.015);
    }
    const top = film.build(metal),
      bottom = top.clone();
    top.position.y = spoolHeight + 0.311;
    bottom.position.y = spoolHeight - 0.311;
    tracks.push(top, bottom);
  }
  const segments = small ? 14 : 48;
  reel.turn(
    0,
    0,
    0,
    Z,
    [
      [-0.08, filmRadius, 0],
      [0.08, filmRadius, garnet],
      [0.08, 0.278, bronze],
      [-0.08, 0.278, iron],
    ],
    segments,
  );
  for (const side of [-1, 1]) {
    // Front and rear brass flanges.
    const start = 0.078 * side;
    if (small)
      reel.turn(
        0,
        0,
        start,
        Z,
        [
          [-0.017, 0.346, 0],
          [0.017, 0.346, gilt],
          [0.017, 0.277, brass],
          [-0.017, 0.277, bronze],
          [-0.017, 0.346, bronze],
        ],
        segments,
      );
    else
      reel.turn(
        0,
        0,
        start,
        Z,
        [
          [-0.018, 0.333, 0],
          [-0.01, 0.346, gilt],
          [0.01, 0.346, brass],
          [0.018, 0.333, gilt],
          [0.018, 0.281, bronze],
          [0.01, 0.272, brass],
          [-0.01, 0.272, bronze],
          [-0.018, 0.281, brass],
          [-0.018, 0.333, bronze],
        ],
        segments,
      );
    if (!small && side > 0)
      reel.turn(
        0,
        0,
        start,
        Z,
        [
          [0.018, 0.328, 0],
          [0.023, 0.324, gilt],
          [0.023, 0.308, brass],
          [0.018, 0.304, gilt],
        ],
        segments,
      );
  }
  if (!small) {
    for (let i = 0; i < 40; i++) {
      const a = (i * tau) / 40;
      for (const side of [-1, 1])
        reel.box(
          brass,
          filmRadius * Math.sin(a),
          filmRadius * Math.cos(a),
          side * 0.039,
          0.021,
          0.003,
          0.015,
          -a,
        );
    }
  }
  reel.barrel(iron, 0, 0, 0, 0.105, 0.21, Z, segments);
  reel.barrel(brass, 0, 0, 0.109, 0.11, 0.028, Z, segments);
  reel.barrel(bronze, 0, 0, 0.127, 0.078, 0.024, Z, 12);
  reel.barrel(gilt, 0, 0, 0.143, 0.061, 0.017, Z, 12);
  reel.bead(ruby, 0, 0, 0.153, 0.049, [1, 1, 0.56]);

  // Curved leaves flare into the rim like the tracery of a rose window.
  const vane = new T.Shape();
  vane.moveTo(-0.054, 0.065);
  vane.bezierCurveTo(-0.047, 0.176, -0.017, 0.24, 0.013, 0.287);
  vane.lineTo(0.159, 0.254);
  vane.bezierCurveTo(0.09, 0.226, 0.003, 0.174, 0.033, 0.068);
  vane.closePath();
  const g = new T.ExtrudeGeometry(vane, {
    depth: 0.042,
    bevelEnabled: !small,
    bevelSegments: 1,
    bevelSize: 0.004,
    bevelThickness: 0.005,
    curveSegments: small ? 2 : 8,
  }).translate(0, 0, -0.021);
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6;
    const point = (r: number, b: number, z: number): Point => [r * Math.sin(a + b), r * Math.cos(a + b), z];
    reel.add(g.clone().rotateZ(-a), brass);
    if (!small) {
      reel.rod(bronze, point(0.107, -0.13, -0.025), point(0.272, 0.24, -0.025), 0.004, 0.018);
      reel.rod(gilt, point(0.092, -0.08, 0.025), point(0.172, 0.015, 0.025), 0.011, 0.005);
      reel.rod(gilt, point(0.172, 0.015, 0.025), point(0.275, 0.26, 0.025), 0.005, 0.019);
      reel.bead(inlay, ...point(0.313, 0.26, 0.103), 0.014, [1, 1, 0.54]);
      reel.bead(gilt, ...point(0.149, 0, 0.024), 0.022, [1, 1, 0.45]);
      reel.bead(i === 0 ? ruby : azure, ...point(0.149, 0, 0.033), 0.014, [1, 1, 0.5]);
    }
  }
  g.dispose();
  const a = reel.build(metal),
    b = a.clone();
  a.position.set(-spoolX, spoolHeight, 0);
  b.position.set(spoolX, spoolHeight, 0);
  return { left: a, right: b, tracks };
}

function clockwork(shell: Casting, glass: Casting, metal: T.Material) {
  const { small } = shell;
  const crank = new Casting(small),
    hand = new Casting(small),
    toggle = new Casting(small);
  for (const side of [-1, 1]) {
    const x = (v: number) => side * v;
    const direction = X.clone().multiplyScalar(side);
    shell.turn(0, axis, 0, direction, [
      [0.665, 0.343, 0],
      [0.68, 0.365, bronze],
      [0.699, 0.365, brass],
      [0.716, 0.349, gilt],
      [0.716, 0.301, bronze],
      [0.725, 0.296, gilt],
      [0.725, 0.282, brass],
      [0.709, 0.266, bronze],
    ]);
    shell.barrel(iron, x(0.682), axis, 0, 0.285, 0.059, X);
    if (!small) {
      shell.barrel(side === 1 ? ebony : inlay, x(0.712), axis, 0, 0.268, 0.006, X);
      shell.barrel(enamel, x(0.716), axis, 0, 0.178, 0.006, X);
      shell.barrel(brass, x(0.722), axis, 0, 0.138, 0.008, X, 12);
      shell.barrel(iron, x(0.728), axis, 0, 0.124, 0.007, X, 12);
      for (let i = 0; i < 60; i++) {
        const a = (i * tau) / 60;
        const p = (r: number, h: number): Point => [x(h), axis + Math.cos(a) * r, Math.sin(a) * r];
        const c = side === 1 ? inlay : iron;
        if (i % 5 === 0) {
          shell.rod(c, p(0.184, 0.717), p(0.25, 0.717), 0.004, 0.016, 4);
          shell.bead(
            i % 15 === 0 ? ruby : gilt,
            ...p(0.317, 0.72),
            i % 15 === 0 ? 0.017 : 0.01,
            [0.72, 1, 1],
          );
          shell.rod(bronze, p(0.318, 0.719), p(0.346, 0.718), 0.004);
        } else shell.rod(c, p(0.243, 0.716), p(0.256, 0.716), 0.003, 0.003, 4);
      }
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          shell.add(
            new T.OctahedronGeometry(0.043).scale(0.44, 1.5, 1),
            brass,
            x(0.67),
            axis + a * 0.284,
            b * 0.287,
          );
        }
    }
  }
  // The clock hand opposite the crank and its diamond counterweight.
  hand.rod(gilt, [0, -0.094, 0], [0, 0.223, 0], 0.017, 0.008);
  hand.bead(ruby, 0, -0.084, 0, 0.033);
  hand.add(new T.OctahedronGeometry(0.024).scale(0.55, 1.9, 1), garnet, 0, 0.185, 0);
  hand.barrel(brass, 0, 0, 0, 0.055, 0.06, X, 10);
  hand.bead(azure, -0.032, 0, 0, 0.036, [0.55, 1, 1]);

  crank.barrel(bronze, 0.775, 0, 0, 0.092, 0.11, X, 12);
  crank.barrel(gilt, 0.81, 0, 0, 0.103, 0.026, X, 12);
  crank.rod(brass, [0.846, -0.153, 0], [0.846, 0.309, 0], 0.064, 0.039);
  crank.rod(bronze, [0.891, -0.143, 0], [0.88, 0.296, 0], 0.024, 0.015);
  crank.barrel(gilt, 0.85, -0.157, 0, 0.065, 0.094, X, 8);
  crank.barrel(garnet, 0.903, -0.157, 0, 0.048, 0.022, X, 8);
  crank.barrel(bronze, 0.896, 0, 0, 0.084, 0.076, X, 12);
  crank.barrel(gilt, 0.936, 0, 0, 0.065, 0.022, X, 12);
  crank.bead(ruby, 0.945, 0, 0, 0.052, [0.56, 1, 1]);
  crank.barrel(brass, 0.867, 0.303, 0, 0.06, 0.123, X, 12);
  crank.turn(
    0,
    0.303,
    0,
    X,
    [
      [0.907, 0.036, 0],
      [0.932, 0.065, gilt],
      [0.949, 0.065, bronze],
      [0.97, 0.053, garnet],
      [1.06, 0.075, ruby],
      [1.111, 0.067, ruby],
      [1.131, 0.04, garnet],
      [1.135, 0.014, brass],
      [1.135, 0, gilt],
    ],
    small ? 8 : 20,
  );
  if (!small) crank.barrel(gilt, 1.102, 0.303, 0, 0.073, 0.012, X, 20);
  // Two chess clock plungers, one repurposed as the lamp switch.
  for (const side of [-1, 1]) {
    const x = side * 0.531;
    shell.barrel(bronze, x, 1.505, 0.294, 0.104, 0.057, Y);
    shell.barrel(gilt, x, 1.533, 0.294, 0.09, 0.017, Y);
    if (side > 0) {
      shell.barrel(iron, x, 1.554, 0.294, 0.064, 0.036, Y);
      glass.bead(azure, x, 1.569, 0.294, 0.061, [1, 0.6, 1]);
    }
  }
  toggle.barrel(iron, 0, 0.05, 0, 0.022, 0.142, Y);
  toggle.barrel(gilt, 0, 0.093, 0, 0.035, 0.017, Y);
  toggle.bead(ruby, 0, 0.152, 0, 0.072, [1, 1.12, 1]);
  toggle.barrel(brass, 0, 0.152, 0, 0.073, 0.012, Y);
  const lever = toggle.build(metal),
    hands = hand.build(metal),
    key = crank.build(metal);
  lever.position.set(-0.531, 1.543, 0.294);
  hands.position.set(-0.752, axis, 0);
  key.position.y = axis;
  return { lever, hands, key };
}

// The slide cassette has a detent for each of the eight districts and the
// two bookends. The gilded pointer always indicates the slide in the gate.
function cassette(shell: Casting, glass: Casting, metal: T.Material) {
  const { small } = shell;
  const wheel = new Casting(small);
  shell.barrel(bronze, 0, axis, -0.435, 0.362, 0.036);
  shell.barrel(brass, 0, axis, -0.457, 0.346, 0.017);
  shell.barrel(iron, 0, axis, -0.468, 0.326, 0.009);
  wheel.barrel(enamel, 0, 0, 0, 0.311, 0.023);
  if (!small) wheel.barrel(iron, 0, 0, -0.015, 0.191, 0.014);
  wheel.barrel(brass, 0, 0, -0.027, 0.155, 0.02, Z, 10);
  if (!small) wheel.barrel(bronze, 0, 0, -0.04, 0.14, 0.013, Z, 10);
  if (!small) wheel.barrel(iron, 0, 0, -0.049, 0.118, 0.012, Z, 10);
  wheel.bead(ruby, 0, 0, -0.059, 0.096, [1, 1, 0.4]);
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10,
      x = 0.248 * Math.sin(a),
      y = 0.248 * Math.cos(a);
    wheel.barrel(brass, x, y, -0.017, 0.056, 0.022, Z, 8);
    if (!small) wheel.barrel(ebony, x, y, -0.03, 0.045, 0.014, Z, 8);
    wheel.add(
      new T.OctahedronGeometry(0.044).scale(1, 1, 0.6),
      i === 8 ? gilt : i === 9 ? ruby : azure,
      x,
      y,
      -0.038,
    );
    if (!small) {
      const b = a + Math.PI / 10;
      wheel.box(brass, 0.256 * Math.sin(b), 0.256 * Math.cos(b), -0.013, 0.008, 0.106, 0.006, -b);
      wheel.bead(gilt, 0.179 * Math.sin(a), 0.179 * Math.cos(a), -0.023, 0.011);
    }
  }
  shell.add(new T.OctahedronGeometry(0.062).scale(0.75, 1.17, 0.46), gilt, 0, axis + 0.332, -0.558);
  shell.rod(bronze, [0, axis + 0.35, -0.441], [0, axis + 0.35, -0.558], 0.033);
  // A glass firebox, visible through the spools when looking down.
  shell.barrel(bronze, 0, 1.505, -0.295, 0.109, 0.054, Y);
  glass.barrel(0xff7d25, 0, 1.603, -0.295, 0.086, 0.154, Y, 12);
  shell.barrel(gilt, 0, 1.68, -0.295, 0.106, 0.022, Y);
  shell.rod(iron, [0, 1.687, -0.295], [0, 1.735, -0.295], 0.111, 0.04, 8);
  shell.bead(brass, 0, 1.733, -0.295, 0.038);
  if (!small)
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      shell.barrel(brass, 0.085 * Math.sin(a), 1.6, -0.295 + 0.085 * Math.cos(a), 0.009, 0.15, Y, 5);
    }
  const dial = wheel.build(metal);
  dial.position.set(0, axis, -0.49);
  return dial;
}

function barrel(shell: Casting, glass: Casting) {
  const { small } = shell;
  const n = small ? 16 : 56;
  shell.turn(
    0,
    axis,
    0,
    Z,
    [
      [0.41, 0.357, 0],
      [0.442, 0.369, bronze],
      [0.469, 0.369, brass],
      [0.485, 0.353, gilt],
      [0.485, 0.318, bronze],
      [0.526, 0.304, brass],
      [0.548, 0.281, bronze],
      [0.626, 0.268, iron],
      [0.645, 0.304, gilt],
      [0.715, 0.304, brass],
      [0.729, 0.28, bronze],
      [0.807, 0.289, enamel],
      [0.817, 0.312, brass],
      [0.858, 0.318, gilt],
      [0.884, 0.335, bronze],
      [0.933, 0.34, iron],
      [0.946, 0.349, brass],
      [0.969, 0.349, gilt],
      [0.978, 0.335, brass],
      [0.978, 0.286, iron],
      [0.986, 0.279, gilt],
      [0.986, 0.262, brass],
      [0.965, 0.247, bronze],
      [0.916, 0.247, iron],
    ],
    n,
  );
  if (!small) {
    for (let i = 0; i < 64; i++) {
      const a = (tau * i) / 64,
        s = Math.sin(a),
        c = Math.cos(a);
      shell.box(i % 4 === 0 ? inlay : bronze, 0.305 * s, axis + 0.305 * c, 0.682, 0.009, 0.008, 0.061, -a);
      shell.box(
        i % 4 === 0 ? gilt : brass,
        0.312 * s,
        axis + 0.312 * c,
        0.98,
        i % 4 === 0 ? 0.008 : 0.004,
        i % 4 === 0 ? 0.032 : 0.014,
        0.004,
        -a,
      );
      if (i % 8 === 0) {
        shell.barrel(bronze, 0.339 * s, axis + 0.339 * c, 0.486, 0.017, 0.012, Z, 8);
        shell.box(iron, 0.339 * s, axis + 0.339 * c, 0.493, 0.022, 0.005, 0.003, -a + 0.4);
        shell.bead(gilt, 0.336 * s, axis + 0.336 * c, 0.913, 0.016);
      }
    }
    for (const z of [0.556, 0.581, 0.606]) shell.barrel(brass, 0, axis, z, 0.284, 0.011, Z, n);
    glass.turn(
      0,
      axis,
      0,
      Z,
      [
        [0.754, 0.29, 0],
        [0.777, 0.29, azure],
      ],
      n,
    );
  }
}

// Ten leaves sweep aside to expose the lamp. Morph the inner edge as a
// unit to keep the shutter free of light leaks and in a single draw.
function iris(small: boolean, metal: T.Material) {
  const shut: number[] = [],
    open: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const steps = small ? 2 : 6;
  for (let i = 0; i < 10; i++) {
    const base = shut.length / 3;
    for (let j = 0; j <= steps; j++) {
      const a = ((i + j / steps) * tau) / 10;
      const col = new T.Color(j === 0 ? brass : j === 1 ? iron : enamel);
      for (const [positions, r, twist] of [
        [shut, 0.09, 0.67],
        [open, 0.234, 0.28],
      ] as const) {
        positions.push(
          Math.sin(a + twist) * r,
          Math.cos(a + twist) * r,
          0,
          Math.sin(a) * 0.261,
          Math.cos(a) * 0.261,
          0,
        );
      }
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
      const b = base + j * 2;
      if (j < steps) indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(shut, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.morphAttributes.position = [new T.Float32BufferAttribute(open, 3)];
  const leaves = new T.Mesh(g, metal);
  leaves.position.set(0, axis, 0.919);
  return leaves;
}

// Keep the brass legible without a cube map. On the closeup, stamp a
// fine hammered finish into the reflection and warm the case around the
// glass. All surface coordinates are local so nothing swims on rotation.
function polishedBrass(small: boolean, heat: { value: number }) {
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.78 });
  metal.customProgramCacheKey = () => (small ? 'usher-brass' : 'usher-brass-detail');
  metal.onBeforeCompile = (shader) => {
    shader.uniforms.heat = heat;
    if (!small)
      shader.vertexShader =
        'varying vec3 castPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      castPos = position;
    `,
        );
    if (!small)
      shader.fragmentShader =
        `
      uniform float heat;
      varying vec3 castPos;
      float fleck(vec2 p){
        vec3 q = fract(vec3(p.xyx)*.1031);
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float grain(vec2 p){
        vec2 f = fract(p), i=floor(p);
        return mix(mix(fleck(i),fleck(i+vec2(1.,0.)),f.x),
          mix(fleck(i+vec2(0.,1.)),fleck(i+1.),f.x),f.y);
      }
    ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 uv = castPos.xy + vec2(.59,-.86)*castPos.z;
      float leaf = grain(uv*23.);
      float wear = grain(uv*175.);
      float patina = (leaf-.5)*.24+(wear-.5)*.57;
      diffuseColor.rgb *= 1.+patina;
    `,
        );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 beam = reflect(-normalize(vViewPosition),normal);
      float key = dot(beam,normalize(vec3(.65,.59,.32)));
      float softBox = .63 * smoothstep(.75,.91,key) + 1.57 * smoothstep(.91,.98,key);
      float window = .82 * smoothstep(.73,.93,-beam.x) + .53 * smoothstep(.63,.91,beam.y);
      float stripe = dot(beam,normalize(vec3(.38,.88,.2)));
      float line = .97*smoothstep(.75,.89,stripe)*(1.-smoothstep(.91,.975,stripe));
      float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0.,1.), 3.);
      outgoingLight += (.10 + softBox + window + line) * material.specularColor;
      outgoingLight += vec3(.22,.26,.38) * edge;
      ${
        small
          ? ''
          : `
      vec3 local = abs(castPos - vec3(0.,.98,0.));
      float cavity = length(local.xy);
      float recess = (1. - smoothstep(.416,.466,local.z)) * (1.-smoothstep(.632,.67,local.x));
      outgoingLight *= 1.-.71*recess*(1.-smoothstep(.37,.475,cavity));
      float lantern = length((local - vec3(.487,0.,.42))*vec3(1.,.51,1.));
      vec3 tint = castPos.z>0. ? vec3(1.,.28,.03) : vec3(.018,.72,.96);
      outgoingLight += heat*tint*(1.-smoothstep(.02,.217,lantern))*.46;
      `
      }
      #include <opaque_fragment>
    `,
    );
  };
  return metal;
}

function stainedGlass() {
  const fire = new T.MeshBasicMaterial({ vertexColors: true });
  fire.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 pane;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      pane = position;
    `,
      );
    shader.fragmentShader =
      'varying vec3 pane;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float d = length((abs(pane - vec3(0.,.98,0.)) - vec3(.487,0.,.42))*vec3(1.,.36,1.));
      float wick = max(1. - smoothstep(.022,.12,d),smoothstep(1.5,1.63,pane.y)*.6);
      outgoingLight *= .52 + 1.2*wick;
      outgoingLight += vec3(1.,.76,.51)*wick*wick*max(diffuse.r,diffuse.b)*.68;
      #include <opaque_fragment>
    `,
      );
  };
  return fire;
}

function optics(small: boolean) {
  const heat = { value: 0 },
    phase = { value: 0 };
  const segments = small ? 16 : 48;
  const vertexShader = `
    varying vec2 xy;
    varying vec3 reflected;
    void main(){
      vec4 p=modelViewMatrix * vec4(position,1.);
      reflected=reflect(normalize(p.xyz),normalize(normalMatrix * normal));
      xy=position.xy;
      gl_Position=projectionMatrix*p;
    }`;
  const light = new T.ShaderMaterial({
    uniforms: { heat, phase },
    vertexShader,
    fragmentShader: `
      uniform float heat,phase;
      varying vec2 xy;
      void main(){
        vec2 p=xy/.248;
        float r=length(p);
        float wave=.5+.5*cos(42.*r-phase);
        float falloff=1.-smoothstep(.08,1.,r);
        vec3 blue=mix(vec3(.004,.015,.12),vec3(.015,.9,1.),falloff);
        vec3 flame=mix(vec3(1.1,.28,.035),vec3(1.85,1.41,.7),falloff);
        vec3 color=mix(blue,flame,heat*falloff);
        color*=.6 + .49*heat + .2*wave;
        color+=vec3(1.,1.,.94)*pow(1.-r,9.)*1.8;
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const lamp = new T.Mesh(new T.CircleGeometry(0.248, segments), light);
  lamp.position.set(0, axis, 0.914);
  const coating = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader,
    fragmentShader: `
      varying vec2 xy;
      varying vec3 reflected;
      void main(){
        vec3 ray=normalize(reflected);
        float r=length(xy)/.246;
        float arc=smoothstep(.84,.91,r)*(1.-smoothstep(.91,1.,r));
        float sky=smoothstep(.15,.96,ray.y);
        float glint=smoothstep(.931,.982,dot(ray,normalize(vec3(-.44,.6,.37))));
        vec3 luster=mix(vec3(.012,.22,.35),vec3(.22,.8,1.),sky);
        gl_FragColor=vec4(mix(luster,vec3(1.),glint),.09+glint*.76+sky*.32+arc*.47);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.SphereGeometry(0.246, segments, small ? 4 : 12, 0, tau, 0, Math.PI / 2)
    .rotateX(Math.PI / 2)
    .scale(1, 1, 0.42);
  const lens = new T.Mesh(dome, coating);
  lens.position.set(0, axis, 0.923);
  const glow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { heat },
    vertexShader,
    fragmentShader: `
      uniform float heat;
      varying vec2 xy;
      void main(){
        float r=length(xy);
        float aura=pow(max(0.,1.-r/.69),3.);
        float streak=pow(max(0.,1.-abs(xy.y)*34.),6.)*max(0.,1.-r/.68);
        gl_FragColor=vec4(1.,.71,.25,heat*(aura*.65+streak*.22));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const halo = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), glow);
  halo.position.set(0, axis, 1.027);
  halo.renderOrder = 1;
  halo.raycast = () => {}; // Glow must never occlude controls in a tap test.
  return { lamp, lens, halo, heat, phase };
}

/** The usher's hand-wound magic lantern. Standing on y=0, lens facing +Z.
 * `winding` counts full turns, `power` ranges from zero to one. */
export function makeProjector(compact: boolean) {
  const root = new T.Group();
  root.name = 'Magic lantern';
  const { lamp, lens, halo, heat, phase } = optics(compact);
  const metal = polishedBrass(compact, heat);
  const fire = stainedGlass();
  const shell = new Casting(compact),
    glass = new Casting(compact);
  housing(shell, glass);
  if (!compact) engraving(shell);
  const { left, right, tracks } = spools(shell, metal);
  const { lever, hands, key } = clockwork(shell, glass, metal);
  const dial = cassette(shell, glass, metal);
  barrel(shell, glass);
  const leaves = iris(compact, metal);
  const scarf = compact ? undefined : thread(metal);
  key.name = 'Crank';
  lever.name = 'Switch';
  dial.name = 'Cassette';
  left.name = 'Left reel';
  right.name = 'Right reel';
  lens.name = 'Lens';
  leaves.name = 'Shutter';
  if (scarf) scarf.name = 'Scarlet thread';
  const panes = glass.build(fire);
  panes.castShadow = false;
  const parts: T.Mesh<T.BufferGeometry, T.Material>[] = [
    shell.build(metal),
    panes,
    left,
    right,
    lever,
    hands,
    key,
    dial,
    leaves,
    lamp,
    lens,
    halo,
    ...tracks,
  ];
  if (scarf) parts.push(scarf);
  root.add(...parts);

  let elapsed = 0,
    lastSlide = -1,
    detent = 0,
    previous = 0,
    swing = 0;
  function update(seconds: number, power: number, slide: number, winding: number, still: boolean) {
    const t = still ? 0 : seconds,
      p = T.MathUtils.clamp(power, 0, 1);
    const first = lastSlide === -1;
    // Take the nearest detent, including the wrap from slide 9 to 0.
    if (lastSlide !== slide) {
      if (!first) detent += lastSlide - slide;
      lastSlide = slide;
    }
    const dt = Math.max(0, seconds - elapsed);
    elapsed = seconds;
    detent = still ? 0 : (detent - Math.round(detent / 10) * 10) * Math.exp(-14 * dt);
    dial.rotation.z = ((slide + detent) * tau) / 10;
    const angle = tau * winding;
    key.rotation.x = angle;
    if (scarf) {
      const velocity = !first && dt > 0 && dt < 0.2 ? (angle - previous) / dt : 0;
      swing = still
        ? 0
        : T.MathUtils.lerp(swing, T.MathUtils.clamp(velocity * 0.135, -1.1, 1.1), 1 - Math.exp(-7 * dt));
      scarf.position.set(1.101, axis - 0.066 + 0.303 * Math.cos(angle), 0.303 * Math.sin(angle));
      scarf.rotation.x = still ? 0 : swing * Math.cos(angle - 0.6) + 0.054 * Math.sin(t * 1.94);
      previous = angle;
    }
    left.rotation.z = angle * 0.5;
    right.rotation.z = left.rotation.z + Math.PI / 6;
    // Match the strip's linear speed to the edges of the turning reels.
    if (tracks.length) {
      const distance = left.rotation.z * filmRadius;
      const shift = distance - Math.round(distance / sprocketPitch) * sprocketPitch;
      tracks[0].position.x = -shift;
      tracks[1].position.x = shift;
    }
    hands.rotation.x = angle / 12 - 0.61;
    lever.rotation.x = -0.52 + 1.24 * T.MathUtils.smoothstep(p, 0, 1);
    const opening = p * (1 - Math.min(0.87, Math.abs(detent)));
    leaves.morphTargetInfluences![0] = opening;
    leaves.rotation.z = -opening * 0.55;
    heat.value = opening;
    phase.value = 2.4 * t;
    halo.visible = opening > 0.005;
    fire.color.setScalar(0.34 + p * (0.99 + 0.056 * Math.sin(t * 6) + 0.023 * Math.sin(t * 17)));
  }

  // A fresh model is ready to display, even before the first input frame.
  update(0, 0, 0, 0, true);
  lastSlide = -1;

  function dispose() {
    root.removeFromParent();
    for (const g of new Set(parts.map((m) => m.geometry))) g.dispose();
    for (const m of new Set(parts.map((m) => m.material))) m.dispose();
    for (const m of parts) root.remove(m);
    parts.length = 0;
  }
  return { root, update, dispose };
}
