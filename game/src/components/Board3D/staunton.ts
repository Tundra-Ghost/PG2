import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Kind = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';
export function classicPiece(key: string) {
  const m = /^piece-classic-(white|black)-(pawn|rook|knight|bishop|queen|king)$/.exec(key);
  return m ? { kind: m[2] as Kind, white: m[1] === 'white' } : null;
}

// Turned profiles run from the felt pad upwards. Bake the inlays into vertex
// colours so each complete chessman costs a single draw call.
function carve(kind: Kind, white: boolean, palette = 0) {
  const ivory = white ? ([0xffebca, 0x9dfff3, 0xffb7d3, 0xbfd4ff][palette] ?? 0xffebca) : 0x292332;
  const trim = white ? ([0xe69b31, 0x299e80, 0xd15627, 0x8477cc][palette] ?? 0xe69b31) : 0xf4b952;
  const groove = white ? 0x522710 : 0x11172c;
  const parts: T.BufferGeometry[] = [];
  function add(geo: T.BufferGeometry, color = ivory, x = 0, y = 0, z = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    const rgb = new T.Color(color);
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) rgb.toArray(colors, i * 3);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function turn(profile: number[], color = ivory) {
    const path = [];
    for (let i = 0; i < profile.length; i += 2) path.push(new T.Vector2(profile[i], profile[i + 1]));
    add(new T.LatheGeometry(path, 32), color);
  }
  function bead(y: number, radius: number, color = trim, x = 0, z = 0) {
    add(new T.SphereGeometry(radius, 20, 14), color, x, y, z);
  }
  turn([
    0, 0, 0.33, 0, 0.37, 0.024, 0.38, 0.06, 0.375, 0.094, 0.35, 0.13, 0.31, 0.14, 0.32, 0.17, 0.31, 0.195, 0.26,
    0.215, 0, 0.215,
  ]);
  turn([0.379, 0.052, 0.385, 0.065, 0.384, 0.086, 0.373, 0.1], trim);
  turn([0.35, 0.131, 0.321, 0.152, 0.321, 0.166], groove);
  // The upper inlay stays visible over matching tiles, even from above.
  turn([0.314, 0.194, 0.312, 0.206, 0.274, 0.221, 0.265, 0.212], white ? groove : trim);
  const neck = { pawn: 0.49, knight: 0.32, rook: 0.65, bishop: 0.68, queen: 0.78, king: 0.83 }[kind];
  turn([
    0.27,
    0.2,
    0.23,
    0.24,
    0.174,
    0.29,
    0.135,
    neck - 0.07,
    0.15,
    neck - 0.05,
    0.227,
    neck - 0.025,
    0.23,
    neck,
    0.21,
    neck + 0.028,
    0,
    neck + 0.028,
  ]);
  turn([0.17, neck - 0.055, 0.205, neck - 0.046, 0.205, neck - 0.022], trim);
  if (kind === 'pawn') {
    turn([0.229, 0.466, 0.25, 0.499, 0.218, 0.53, 0.14, 0.537], white ? groove : trim);
    bead(0.686, 0.22, ivory);
  }
  if (kind === 'rook') {
    turn([0.28, 0.2, 0.246, 0.28, 0.212, 0.61, 0.298, 0.685, 0.302, 0.81, 0, 0.81]);
    turn([0.206, 0.812, 0.196, 0.82, 0.139, 0.82, 0.132, 0.812], trim);
    turn([0.292, 0.675, 0.308, 0.695, 0.308, 0.735, 0.3, 0.75], trim);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * i) / 3;
      add(new T.BoxGeometry(0.16, 0.15, 0.112).rotateY(a), ivory, 0.24 * Math.sin(a), 0.87, 0.24 * Math.cos(a));
    }
  }
  if (kind === 'knight') {
    // Sculpt the arch of the neck as a sweep of diminishing oval sections.
    const arch = new T.CatmullRomCurve3([
      new T.Vector3(0, 0.33, 0),
      new T.Vector3(-0.075, 0.54, 0),
      new T.Vector3(-0.098, 0.745, 0),
      new T.Vector3(-0.032, 0.895, 0),
      new T.Vector3(0.092, 0.915, 0),
    ]);
    const neckGeo = new T.CylinderGeometry(1, 1, 1, 28, 22);
    const positions = neckGeo.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const t = positions.getY(i) + 0.5,
        center = arch.getPoint(t),
        dir = arch.getTangent(t);
      const x = positions.getX(i) * (0.139 + 0.111 * (1 - t) ** 3),
        z = positions.getZ(i) * (0.124 + 0.085 * (1 - t) ** 3);
      positions.setXYZ(i, center.x + x * dir.y, center.y - x * dir.x, z);
    }
    neckGeo.computeVertexNormals();
    add(neckGeo);
    const oval = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      angle: number,
      color = ivory,
    ) => add(new T.SphereGeometry(1, 16, 12).scale(w, h, d).rotateZ(angle), color, x, y, z);
    for (let i = 0; i < 12; i++) {
      const t = 0.065 + i * 0.077,
        c = arch.getPoint(t),
        v = arch.getTangent(t);
      const radius = 0.129 + 0.1 * (1 - t) ** 3;
      oval(c.x - v.y * radius, c.y + v.x * radius, 0, 0.053, 0.101, 0.06, -0.55 - t, trim);
    }
    oval(0.067, 0.878, 0, 0.192, 0.142, 0.15, -0.52);
    oval(0.209, 0.819, 0, 0.213, 0.097, 0.103, -0.78);
    oval(0.309, 0.704, 0, 0.101, 0.086, 0.107, -0.71);
    oval(0.25, 0.715, 0, 0.116, 0.067, 0.081, -0.64);
    for (const side of [-1, 1]) {
      oval(0.045, 0.835, side * 0.085, 0.117, 0.111, 0.083, -0.63);
      oval(0.01, 1.03, side * 0.077, 0.041, 0.107, 0.041, 0.32);
      oval(0.011, 1.051, side * 0.108, 0.019, 0.069, 0.012, 0.32, trim);
      bead(0.91, 0.035, trim, 0.132, side * 0.127);
      bead(0.91, 0.024, groove, 0.134, side * 0.146);
      oval(0.335, 0.718, side * 0.099, 0.023, 0.013, 0.007, 0.65, groove);
    }
    add(new T.TorusGeometry(0.104, 0.013, 8, 30).rotateY(0.79).rotateX(0.78), trim, 0.267, 0.756);
  }
  if (kind === 'bishop') {
    turn([0, 0.68, 0.152, 0.715, 0.2, 0.805, 0.185, 0.921, 0.131, 1.025, 0.032, 1.146, 0, 1.16]);
    bead(1.155, 0.059);
    add(new T.TorusGeometry(0.177, 0.022, 8, 32).rotateX(1.57).rotateZ(0.56), trim, 0, 0.92);
  }
  if (kind === 'queen') {
    turn([0.157, 0.78, 0.185, 0.9, 0.262, 1.06, 0.26, 1.09, 0, 1.09]);
    bead(1.08, 0.145, ivory);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      add(
        new T.ConeGeometry(0.091, 0.24, 8).rotateX(0.38).rotateY(a),
        trim,
        0.228 * Math.sin(a),
        1.074,
        0.228 * Math.cos(a),
      );
      bead(1.193, 0.042, trim, 0.27 * Math.sin(a), 0.27 * Math.cos(a));
    }
    bead(1.24, 0.068);
  }
  if (kind === 'king') {
    turn([0.19, 0.82, 0.224, 0.928, 0.252, 0.997, 0.237, 1.04, 0.15, 1.076, 0, 1.1]);
    turn([0.236, 0.95, 0.258, 0.971, 0.261, 1.004, 0.244, 1.035], trim);
    add(new T.BoxGeometry(0.1, 0.37, 0.106), trim, 0, 1.22);
    add(new T.BoxGeometry(0.32, 0.1, 0.106), trim, 0, 1.269);
  }
  const model = mergeGeometries(parts);
  if (kind === 'pawn') model.scale(0.83, 0.86, 0.83);
  return model;
}

// Only the playing table uses the silversmith's finish. The park has its
// own lighting, gold accents and calibrated hero silhouettes.
export function chessSet(
  scene: T.Scene,
  palette = 0,
  table?: {
    model: typeof carve;
    material: (white: boolean) => T.MeshPhongMaterial;
  },
) {
  const sky = new T.HemisphereLight(0xffeeee, 0xffb481, 1.05);
  const key = new T.DirectionalLight(0xffe2bb, 1.95);
  key.position.set(-4, 7, 3);
  const rim = new T.DirectionalLight(0x99bfff, 2.55);
  rim.position.set(3, 4, -5);
  if (table) {
    sky.intensity = 0.8;
    key.position.set(-5.8, 7.5, 3.8);
    key.intensity = 2.42;
    rim.position.set(3.6, 4.15, -6.8);
    rim.intensity = 2.33;
  }
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, near: 0.2, far: 22 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.016;
  key.shadow.bias = -0.0005;
  scene.add(sky, key, rim);
  const geometries = new Map<string, T.BufferGeometry>();
  const finish = table
    ? table.material(true)
    : new T.MeshPhongMaterial({ vertexColors: true, shininess: 62, specular: 0x68605a });
  const dark = table ? table.material(false) : finish;
  return {
    light(ice: boolean) {
      sky.color.setHex(ice ? 0x9cbeff : 0xffeeee);
      sky.groundColor.setHex(ice ? 0x849aff : 0xffb481);
      key.color.setHex(ice ? 0xdaeeff : 0xffe2bb);
      rim.color.setHex(ice ? 0x5faaff : 0x99bfff);
    },
    make(kind: Kind, white: boolean) {
      const id = kind + white;
      if (!geometries.has(id)) geometries.set(id, (table?.model ?? carve)(kind, white, palette));
      const piece = new T.Mesh(geometries.get(id)!, white ? finish : dark);
      piece.castShadow = piece.receiveShadow = true;
      return piece;
    },
    dispose() {
      for (const g of geometries.values()) g.dispose();
      finish.dispose();
      if (dark !== finish) dark.dispose();
      key.shadow.dispose();
      scene.remove(sky, key, rim);
    },
  };
}
