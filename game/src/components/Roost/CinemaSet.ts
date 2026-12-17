import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Prop } from './CinemaCues';

// Small pieces of stage metalwork share a draw call per finish. Raw geometry
// is transformed once, before upload, rather than once per frame.
export function workshop() {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function metal(color: number, shine = 45, glow = 0) {
    return new T.MeshPhongMaterial({
      color,
      specular: 0xffecbd,
      shininess: shine,
      emissive: color,
      emissiveIntensity: glow,
    });
  }
  const gold = metal(0xe4a744),
    brass = metal(0x74431c),
    black = metal(0x151429, 92),
    ivory = metal(0xffedbe),
    ruby = metal(0xb42443, 56, 0.23);
  const light = new T.MeshBasicMaterial({ color: 0xffefbc });
  function add(
    raw: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    rz = 0,
    rx = 0,
    ry = 0,
  ) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (g !== raw) raw.dispose();
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m)!.push(g);
  }
  function box(m: T.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, rot = 0) {
    add(new T.BoxGeometry(w, h, d), m, x, y, z, rot);
  }
  function spindle(
    m: T.Material,
    r1: number,
    r2: number,
    h: number,
    x: number,
    y: number,
    z: number,
    n = 24,
  ) {
    add(new T.CylinderGeometry(r1, r2, h, n), m, x, y, z);
  }
  function hoop(m: T.Material, r: number, d: number, x: number, y: number, z: number, flat = false) {
    add(new T.TorusGeometry(r, d, 5, 32), m, x, y, z, 0, flat ? Math.PI * 0.5 : 0);
  }
  function gem(m: T.Material, w: number, h: number, x: number, y: number, z: number) {
    add(new T.OctahedronGeometry(1).scale(w, h, w), m, x, y, z);
  }
  function sphere(m: T.Material, r: number, x: number, y: number, z: number) {
    add(new T.SphereGeometry(r, 12, 8), m, x, y, z);
  }
  function finish() {
    const group = new T.Group();
    for (const [m, list] of batches) {
      const merged = mergeGeometries(list);
      group.add(new T.Mesh(merged, m));
      list.forEach((g) => g.dispose());
    }
    return group;
  }
  return { metal, gold, brass, black, ivory, ruby, light, box, spindle, hoop, gem, sphere, add, finish };
}

export function stageProp(id: Prop) {
  const { gold, brass, black, ivory, ruby, light, metal, box, spindle, hoop, gem, sphere, add, finish } =
    workshop();
  switch (id) {
    case 'rook':
    case 'glassRook': {
      const stone = id === 'rook' ? metal(0x292033, 33, 0.64) : metal(0x69bce0, 77, 0.23);
      spindle(stone, 53, 63, 23, 0, -70, 0);
      hoop(gold, 55, 5, 0, -58, 0, true);
      spindle(stone, 29, 44, 96, 0, -13, 0);
      spindle(gold, 54, 36, 16, 0, 34, 0);
      spindle(stone, 54, 54, 21, 0, 52, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        add(new T.BoxGeometry(19, 21, 23), stone, 43 * Math.sin(a), 69, 43 * Math.cos(a), 0, 0, a);
      }
      gem(ruby, 9, 15, 0, 46, 53);
      break;
    }
    case 'pawn':
      spindle(ivory, 48, 63, 23, 0, -70, 0);
      hoop(gold, 52, 6, 0, -59, 0, true);
      spindle(ivory, 15, 43, 84, 0, -18, 0);
      hoop(gold, 28, 8, 0, 19, 0, true);
      sphere(ivory, 35, 0, 54, 0);
      break;
    case 'broom': {
      const straw = metal(0xa5682f, 18);
      spindle(brass, 5, 6, 146, 0, 42, 0);
      sphere(gold, 7, 0, 117, 0);
      spindle(straw, 14, 38, 72, 0, -66, 0);
      for (let i = 0; i < 17; i++) {
        const angle = i * 2.4;
        add(
          new T.CylinderGeometry(4, 6, 77, 5),
          i % 2 ? brass : gold,
          Math.sin(angle) * 24,
          -66,
          Math.cos(angle) * 24,
          0,
          -0.33,
          angle,
        );
      }
      hoop(ruby, 18, 5, 0, -40, 0, true);
      hoop(gold, 21, 3, 0, -51, 0, true);
      break;
    }
    case 'pear': {
      const skin = metal(0xc1cf36, 27, 0.06);
      add(
        new T.LatheGeometry(
          [
            [0, -85],
            [31, -79],
            [56, -56],
            [65, -30],
            [59, -2],
            [37, 33],
            [25, 62],
            [14, 73],
            [0, 74],
          ].map(([x, y]) => new T.Vector2(x, y)),
          27,
        ),
        skin,
        0,
        0,
        0,
      );
      add(new T.CylinderGeometry(4, 6, 42), brass, 5, 89, 0, -0.33);
      add(new T.SphereGeometry(1, 10, 8).scale(33, 11, 10), metal(0x396322), -17, 90, 0, -0.46);
      break;
    }
    case 'tea':
      spindle(ivory, 70, 42, 82, -14, -4, 0);
      hoop(gold, 70, 4, -14, 37, 0, true);
      spindle(brass, 65, 64, 3, -14, 38, 0);
      hoop(gold, 30, 9, 63, 1, 0);
      spindle(gold, 100, 78, 7, -14, -50, 0);
      gem(ruby, 9, 16, -14, -8, 57);
      break;
    case 'mirror': {
      const silver = metal(0xa5cbe0, 69, 0.15);
      add(new T.SphereGeometry(1, 24, 12).scale(66, 81, 10), silver, 0, 8, 0);
      add(new T.TorusGeometry(69, 7, 9, 32).scale(1, 1.2, 1), gold, 0, 8, 0);
      spindle(brass, 9, 14, 42, 0, -89, 0);
      gem(ruby, 9, 13, 0, -77, 9);
      break;
    }
    case 'sack': {
      const linen = metal(0xc99655, 19);
      add(new T.SphereGeometry(1, 16, 12).scale(68, 74, 57), linen, 0, -13, 0);
      spindle(linen, 36, 16, 29, 0, 74, 0);
      hoop(brass, 21, 6, 0, 54, 0, true);
      for (let i = -3; i <= 3; i++) gem(gold, 8, 13, i % 2 === 0 ? 7 : -7, i * 11, 54);
      break;
    }

    case 'crown':
      spindle(gold, 82, 72, 48, 0, -30, 0);
      spindle(brass, 84, 81, 24, 0, -29, 0);
      for (const y of [-52, -40, -16, -5]) hoop(gold, 82 + y * 0.16, 3.5, 0, y, 0, true);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          x = Math.sin(a),
          z = Math.cos(a),
          h = i % 2 === 0 ? 73 : 44;
        add(new T.ConeGeometry(24, h, 4), gold, x * 84, h * 0.5 - 7, z * 84, 0, 0.14, a);
        gem(ruby, 10, 15, x * 85, -28, z * 85);
        sphere(ivory, 5, x * 90, h - 7, z * 90);
      }
      break;
    case 'key':
      hoop(gold, 34, 8, -10, 51, 0);
      hoop(gold, 12, 4, -10, 51, 0);
      gem(ruby, 8, 11, -10, 51, 0);
      spindle(gold, 9, 8, 102, -10, -32, 0);
      for (const y of [-72, -49]) box(gold, 38, 15, 12, 7, y);
      for (const y of [-8, 5, 16]) hoop(brass, 11, 3, -10, y, 0, true);
      break;
    case 'letter':
      box(ivory, 174, 112, 8);
      box(brass, 176, 4, 10, 0, 55);
      for (const side of [-1, 1]) {
        box(brass, 106, 3, 2, side * 43, 23, 5, side * 0.59);
        box(gold, 86, 3, 2, side * 52, -31, 5, -side * 0.58);
      }
      add(new T.CylinderGeometry(22, 24, 6, 18), ruby, 0, -6, 7, 0, Math.PI / 2);
      hoop(gold, 16, 1.5, 0, -6, 11);
      gem(gold, 7, 11, 0, -6, 11);
      break;
    case 'crumb': {
      const loaf = metal(0xb75d21, 11, 0.1);
      loaf.specular.setHex(0x542b12);
      add(new T.SphereGeometry(1, 23, 13).scale(100, 49, 42), loaf, 0, 0, 0, 0.14);
      for (const i of [-1, 0, 1])
        add(
          new T.SphereGeometry(1, 9, 6).scale(10, 24, 6),
          ivory,
          i * 43,
          15 + i * 7,
          37 - Math.abs(i) * 4,
          -0.53,
        );
      for (let i = 0; i < 25; i++) {
        const x = 84 * Math.sin(i * 4.73),
          y = 30 * Math.cos(i * 2.1);
        const d = 1 - (x * x) / 10000 - (y * y) / 2401;
        if (d > 0.12)
          add(new T.SphereGeometry(1, 6, 5).scale(3, 1.32, 1.5), gold, x, y + x * 0.14, 42 * Math.sqrt(d), i);
      }
      for (let i = 1; i <= 9; i++)
        gem(
          gold,
          3 + (i % 3),
          4 + (i % 4),
          92 * Math.sin(7 * i),
          -53 - 21 * Math.sin(i),
          52 * Math.sin(i * 5),
        );
      break;
    }
    case 'bell':
      add(
        new T.LatheGeometry(
          [
            [0, 60],
            [23, 57],
            [40, 36],
            [46, -12],
            [62, -38],
            [76, -43],
            [78, -55],
            [68, -54],
            [49, -37],
            [32, 9],
            [0, 24],
          ].map(([x, y]) => new T.Vector2(x, y)),
          32,
        ),
        gold,
        0,
        0,
        0,
      );
      hoop(gold, 14, 5, 0, 67, 0);
      hoop(brass, 45, 3, 0, 9, 0, true);
      spindle(black, 5, 5, 67, 0, -30, 0);
      sphere(brass, 15, 0, -66, 0);
      gem(ruby, 11, 18, 0, -6, 48);
      break;
    case 'glass': {
      const mirror = metal(0x71e5fe, 86, 0.29),
        ice = metal(0x3278a9, 70, 0.15);
      add(new T.OctahedronGeometry(1).scale(47, 107, 37), mirror, 0, 0, 0, -0.13);
      for (const i of [-1, 1])
        add(new T.OctahedronGeometry(1).scale(20, 71, 29), ice, 52 * i, -14, -27, -0.39 * i);
      hoop(gold, 66, 2, 0, 0, 0);
      gem(light, 9, 17, 14, 24, 35);
      break;
    }
    case 'feather': {
      const teal = metal(0x258783, 35, 0.24);
      spindle(gold, 1, 5, 197, 0, -4, 0);
      for (let i = 0; i < 17; i++) {
        const w = 6 + 26 * Math.sin((Math.PI * (i + 3)) / 20);
        for (const side of [-1, 1]) {
          if (i === 3 && side === -1) continue;
          add(
            new T.OctahedronGeometry(1).scale(8, w, 6),
            i % 6 === 5 ? gold : i > 4 ? teal : black,
            side * w * 0.58,
            -46 + i * 8,
            0,
            -side * 0.86,
          );
        }
      }
      break;
    }
    case 'clock':
      hoop(gold, 15, 4, 0, 79, 0);
      box(gold, 26, 11, 12, 0, 71);
      add(new T.CylinderGeometry(67, 67, 18, 40), ivory, 0, 0, 0, 0, Math.PI / 2);
      hoop(brass, 68, 12, 0, 0, 0);
      hoop(gold, 65, 5, 0, 0, 9);
      hoop(gold, 74, 4, 0, 0, 4);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        box(black, 4, 12, 2, 51 * Math.sin(a), 51 * Math.cos(a), 11, -a);
      }
      box(black, 5, 47, 2, 0, 23, 13);
      box(black, 6, 36, 3, 14, -10, 13, -2.2);
      sphere(ruby, 7, 0, 0, 13);
      break;
    case 'lantern':
      hoop(brass, 16, 5, 0, 84, 0);
      spindle(black, 14, 61, 31, 0, 59, 0, 6);
      spindle(gold, 62, 47, 14, 0, -58, 0, 6);
      for (const i of [-1, 1]) {
        spindle(gold, 5, 5, 103, i * 43, -4, 0);
        spindle(brass, 3, 3, 103, 0, -4, i * 41);
      }
      spindle(ivory, 16, 16, 31, 0, -35, 0);
      gem(light, 18, 37, 0, 1, 0);
      sphere(light, 11, 0, -3, 0);
      break;
    case 'chess':
      spindle(black, 56, 69, 24, 0, -70, 0);
      hoop(gold, 55, 5, 0, -55, 0, true);
      spindle(black, 17, 44, 91, 0, -19, 0);
      spindle(gold, 36, 41, 9, 0, 19, 0);
      spindle(black, 44, 22, 31, 0, 40, 0);
      box(gold, 12, 46, 10, 0, 72);
      box(gold, 35, 11, 11, 0, 78);
      gem(ruby, 6, 7, 0, 78, 5);
      break;
  }
  const group = finish();
  if (id === 'clock') {
    const pivot = new T.Group();
    const needle = new T.Mesh(new T.BoxGeometry(2.7, 58, 2), new T.MeshBasicMaterial({ color: 0xbd2f30 }));
    needle.position.set(0, 21, 15);
    pivot.add(needle);
    group.add(pivot);
    pivot.name = 'secondHand';
  }
  return group;
}

/** Chess table, brass gallery rail and the gilt posts of the proscenium.
 * The actors rise from behind the desk, hiding the base of each bust. */
export function furniture() {
  const { gold, brass, black, ivory, ruby, light, box, spindle, hoop, gem, sphere, finish } = workshop();
  box(black, 4600, 1300, 850, 0, -865, 0);
  box(brass, 4600, 12, 860, 0, -211, 0);
  box(gold, 4600, 7, 18, 0, -232, 430);
  box(brass, 4600, 17, 18, 0, -292, 430);
  for (let i = -14; i <= 14; i++) {
    for (let j = 0; j < 3; j++) box((i + j) % 2 ? black : brass, 118, 4, 118, i * 119, -204, 117 * j + 110);
    gem(i % 2 ? brass : gold, 8, 17, i * 80, -262, 430);
  }
  spindle(black, 112, 174, 73, 0, -174, 287);
  for (const h of [-195, -183, -145, -134]) hoop(gold, h < -170 ? 158 : 117, 5, 0, h, 287, true);
  for (let i = -7; i <= 7; i++) {
    const x = i * 260;
    spindle(black, 18, 24, 744, x, -119, -641);
    spindle(brass, 35, 34, 19, x, 215, -641);
    sphere(brass, 31, x, 270, -641);
    gem(gold, 13, 27, x, 302, -641);
  }
  box(black, 5200, 33, 38, 0, 173, -646);
  box(brass, 5200, 6, 41, 0, 192, -646);
  for (const side of [-1, 1]) {
    const x = side * 931;
    spindle(black, 78, 84, 3300, x, 0, -275, 10);
    for (const y of [281, 302, 423, 444, -75, -94]) {
      spindle(brass, 96, 99, 11, x, y, -275, 10);
      hoop(gold, 94, 4, x, y + 8, -275, true);
    }
    gem(gold, 32, 65, x, 364, -197);
    gem(ruby, 23, 46, x, 364, -178);
    for (let i = 0; i < 4; i++) {
      const x = side * (715 + i * 62),
        y = -67 + Math.sin(i * 5) * 49,
        z = 234 - i * 37;
      spindle(brass, 18, 27, 64, x, -172, z);
      spindle(ivory, 15, 15, y + 139, x, (y - 139) / 2, z);
      hoop(gold, 26, 4, x, -141, z, true);
      sphere(light, 8, x, y + 9, z);
      gem(light, 7, 19, x, y + 18, z);
    }
  }
  return finish();
}

export function plumage(accent: number) {
  const { black, metal, gold, add, finish } = workshop();
  const glint = metal(accent, 34, 0.2);
  for (let i = 0; i < 10; i++) {
    const a = (i - 4) * 0.064,
      length = 137 - 1.6 * (i - 3) ** 2;
    const x = Math.sin(a),
      y = -Math.cos(a);
    add(
      new T.SphereGeometry(1, 8, 8).scale(19, length, 9),
      i % 3 === 2 ? glint : black,
      x * length,
      y * length,
      i * 3,
      a,
    );
    add(new T.CylinderGeometry(1, 2, length * 1.62, 4), gold, x * length, y * length, i * 3 + 7, a);
  }
  return finish();
}

/** An engraved projector on the table and eight candle flames. The sprites
 * diffuse their light through the haze, while geometry carries the gold trim. */
export function illumination(location: number) {
  const palette = [
    0xffcb68, 0x60efba, 0xebb447, 0xf588ff, 0xbcadff, 0xff6f4c, 0x7affe3, 0x91d4ff, 0xffcb5b, 0xff9f6c,
  ];
  const tint = palette[location];
  const n = 64;
  const rgba = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = Math.pow(Math.max(0, 1 - Math.hypot(x - 32, y - 32) / 32), 2.9);
      const offset = 4 * (y * n + x);
      rgba.set([255, 255, 255, a * 255], offset);
    }
  const map = new T.DataTexture(rgba, n, n);
  map.needsUpdate = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearFilter;
  const group = new T.Group();
  function light(x: number, y: number, z: number, color: number, size: number) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    group.add(sprite);
    return sprite;
  }
  const candles: T.Sprite[] = [];
  for (const side of [-1, 1])
    for (let j = 0; j < 4; j++)
      candles.push(light(side * (715 + j * 62), -48 + Math.sin(j * 5) * 49, 242 - j * 37, 0xff8f31, 219));
  const lamp = light(0, -112, 312, tint, 384);
  const halo = light(0, -11, 160, tint, 566);
  const emblem = new T.Group();
  const glow = new T.MeshBasicMaterial({
    color: tint,
    transparent: true,
    opacity: 0.94,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const rune = new T.InstancedMesh(new T.OctahedronGeometry(1), glow, 28);
  const mark = new T.Object3D();
  for (let i = 0; i < 28; i++) {
    const angle = (i * Math.PI) / 14;
    mark.position.set(Math.sin(angle) * 96, 0, Math.cos(angle) * 96);
    mark.rotation.y = angle;
    mark.scale.set(4, 3, i % 7 === 0 ? 16 : 7);
    mark.updateMatrix();
    rune.setMatrixAt(i, mark.matrix);
  }
  emblem.add(rune);
  for (const r of [68, 75, 109]) {
    const band = new T.Mesh(new T.TorusGeometry(r, 1.2, 4, 64), glow);
    band.rotation.x = Math.PI / 2;
    emblem.add(band);
  }
  emblem.position.set(0, -127, 287);
  group.add(emblem);
  // A narrow illuminated volume gives objects above the brass plate a source.
  const beam = new T.Mesh(
    new T.CylinderGeometry(108, 56, 216, 32, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { tone: { value: new T.Color(tint) }, clock: { value: 0 } },
      vertexShader:
        'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `varying vec2 p;uniform vec3 tone;uniform float clock;
    void main(){float a=0.22+0.05*sin(p.x*106.8-clock)+0.16*pow(abs(sin(p.x*37.7+clock)),12.0);
    gl_FragColor=vec4(tone, a*pow(1.0-p.y,2.2));}`,
    }),
  );
  beam.position.set(0, -20, 287);
  group.add(beam);
  return {
    group,
    update(t: number, on: boolean) {
      emblem.visible = lamp.visible = halo.visible = beam.visible = on;
      beam.material.uniforms.clock.value = t;
      emblem.rotation.y = t * 0.38;
      lamp.material.opacity = 0.79 + 0.17 * Math.sin(t * 2.8);
      halo.material.opacity = 0.57 + 0.09 * Math.cos(t * 2);
      candles.forEach((c, i) => {
        c.material.opacity = 0.56 + 0.17 * Math.sin(t * 9 + i) + 0.05 * Math.cos(t * 17 - i);
      });
    },
    dispose() {
      map.dispose();
      [lamp, halo, ...candles].forEach((c) => c.material.dispose());
    },
  };
}
