import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { chessSet, type Kind } from './staunton';

// Keep ivory, blackwood and metal in one draw per figure. The carvings
// have no texture atlas, so uv stores metal fraction and cavity light.
type Paint = { dye: T.Color; metal: number };
export const enamel = (rgb: number, metal = 0): Paint => ({ dye: new T.Color(rgb), metal });
export const gilt = enamel(0xe3aa66, 1);
export const bronze = enamel(0x935429, 1);
const ink = enamel(0x130f1d);
const pi = Math.PI;
type Ring = [radius: number, y: number, ambient?: number, flute?: number];
type Shape = (r: number, y: number, theta: number, band: number) => [number, number, number];

export function mill() {
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, paint: Paint, x = 0, y = 0, z = 0, ambient?: number[]) {
    g.translate(x, y, z);
    const n = g.getAttribute('position').count;
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    const colors = new Float32Array(n * 3);
    const finish = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      paint.dye.toArray(colors, i * 3);
      finish[i * 2] = paint.metal;
      finish[i * 2 + 1] = ambient?.[i] ?? 1;
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.setAttribute('uv', new T.BufferAttribute(finish, 2));
    parts.push(g);
  }
  // Index the shared longitudinal seam as well as both poles. An ordinary
  // lathe duplicates that seam, which breaks the reflection on a turned rim.
  function turn(paint: Paint, rows: Ring[], cuts = 32, shape?: Shape) {
    const pos: number[] = [],
      ao: number[] = [],
      idx: number[] = [];
    let prev: number[] = [];
    for (let band = 0; band < rows.length; band++) {
      const [radius, h, light = 1, relief = 0] = rows[band];
      const ring: number[] = [];
      for (let i = 0; i < cuts; i++) {
        if (!radius && i) {
          ring.push(ring[0]);
          continue;
        }
        const a = (2 * pi * i) / cuts;
        const cut = relief * (0.5 - 0.5 * Math.cos(10 * a));
        const r = radius - cut;
        ring.push(pos.length / 3);
        if (shape) pos.push(...shape(r, h, a, band));
        else pos.push(r * Math.sin(a), h, r * Math.cos(a));
        ao.push(light * (1 - 12 * cut));
      }
      if (band)
        for (let i = 0; i < cuts; i++) {
          const j = (i + 1) % cuts;
          if (prev[i] !== prev[j]) idx.push(prev[i], prev[j], ring[i]);
          if (ring[i] !== ring[j]) idx.push(prev[j], ring[j], ring[i]);
        }
      prev = ring;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, paint, 0, 0, 0, ao);
  }
  function oval(
    paint: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    angle = 0,
    cuts = 10,
  ) {
    add(
      new T.SphereGeometry(1, cuts, Math.max(5, Math.round(cuts * 0.6))).scale(w, h, d).rotateZ(angle),
      paint,
      x,
      y,
      z,
    );
  }
  function wire(paint: Paint, r: number, y: number, width: number) {
    add(new T.TorusGeometry(r, width, 5, 28).rotateX(pi / 2), paint, 0, y, 0);
  }
  function finish(base?: T.BufferGeometry) {
    const g = mergeGeometries(base ? [base, ...parts] : parts);
    for (const p of parts) p.dispose();
    return g;
  }
  return { add, turn, oval, wire, finish };
}
type Shop = ReturnType<typeof mill>;

function tower({ turn, add }: Shop, body: Paint, shade: Paint) {
  turn(body, [
    [0.28, 0.218, 0.62],
    [0.265, 0.262],
    [0.24, 0.308, 0.78],
    [0.221, 0.592],
    [0.222, 0.613, 0.56],
    [0.246, 0.642, 0.73],
    [0.291, 0.685, 0.87],
    [0.304, 0.73],
    [0.3, 0.785],
    [0.277, 0.797],
    [0.19, 0.797],
    [0.18, 0.78, 0.65],
    [0.18, 0.71, 0.31],
    [0, 0.71, 0.14],
  ]);
  turn(gilt, [
    [0.225, 0.607, 0.48],
    [0.235, 0.618],
    [0.239, 0.634],
    [0.235, 0.647, 0.6],
  ]);
  turn(gilt, [
    [0.296, 0.684, 0.5],
    [0.312, 0.698],
    [0.31, 0.717],
    [0.3, 0.73, 0.6],
  ]);
  // The hollow battlements also read from the overhead camera.
  turn(bronze, [
    [0.185, 0.75, 0.48],
    [0.168, 0.748, 0.62],
    [0.155, 0.728, 0.32],
  ]);
  turn(shade, [
    [0.175, 0.73, 0.46],
    [0, 0.715, 0.24],
  ]);
  const stone = new T.Shape();
  stone.absarc(0, 0, 0.303, -0.31, 0.31, false);
  stone.absarc(0, 0, 0.183, 0.31, -0.31, true);
  stone.closePath();
  for (let j = 0; j < 6; j++) {
    const a = (j * pi) / 3;
    const merlon = new T.ExtrudeGeometry(stone, {
      depth: 0.141,
      curveSegments: 3,
      bevelSize: 0.011,
      bevelThickness: 0.011,
      bevelSegments: 1,
    });
    merlon.rotateX(-pi / 2).rotateY(a + pi / 2);
    add(merlon, body, 0, 0.782);
    // Polish the horizontal faces to keep all six notches visible against
    // black marble. Leave their side faces as dark as the rest of the tower.
    if (shade === ink) {
      const normals = merlon.getAttribute('normal');
      const colors = merlon.getAttribute('color');
      for (let k = 0; k < normals.count; k++) {
        if (normals.getY(k) > 0.63) colors.setXYZ(k, 0.127, 0.134, 0.151);
      }
    }
    // Match the crenellations with narrow Gothic lancets in the wall.
    const arch = new T.Shape();
    arch.moveTo(-0.043, 0);
    arch.lineTo(-0.039, 0.124);
    arch.lineTo(0, 0.192);
    arch.lineTo(0.039, 0.124);
    arch.lineTo(0.043, 0);
    arch.closePath();
    const window = new T.ShapeGeometry(arch).rotateX(-0.061).translate(0, 0.387, 0.24).rotateY(a);
    add(window, shade);
    const slit = new T.Shape();
    slit.moveTo(-0.011, 0);
    slit.lineTo(0, 0.095);
    slit.lineTo(0.011, 0);
    slit.closePath();
    add(new T.ShapeGeometry(slit).rotateX(-0.061).translate(0, 0.409, 0.241).rotateY(a), bronze);
  }
}

// Slice both sides of a pear-shaped mitre against an inclined plane. A
// dark recessed cut runs right through the wood, even at the overhead view.
function mitre({ turn, oval }: Shop, body: Paint, shade: Paint) {
  function radial(t: number) {
    return 0.216 * Math.pow(Math.max(0, Math.sin(t * pi)), 0.61) * (1.16 - 0.47 * t);
  }
  function boundary(target: number, sine: number) {
    let a = 0,
      b = 1;
    for (let i = 0; i < 13; i++) {
      const t = (a + b) * 0.5;
      if (0.7 + t * 0.452 + radial(t) * 0.75 * sine < target) a = t;
      else b = t;
    }
    return (a + b) * 0.5;
  }
  // These bands use radius as a fraction of the section at t.
  function shape(r: number, y: number, a: number): [number, number, number] {
    const s = Math.sin(a),
      t = y <= 1 ? y * boundary(0.941, s) : 1 - (2 - y) * (1 - boundary(0.996, s));
    const edge = radial(t);
    const radius = edge * r;
    const h = 0.7 + t * 0.452 + (edge - radius) * 0.75 * s;
    return [radius * s, h, radius * Math.cos(a)];
  }
  turn(
    body,
    [
      [0, 0],
      [1, 0.2, 0.65],
      [1, 0.4],
      [1, 0.6],
      [1, 0.82],
      [1, 0.98],
      [0.97, 1],
      [0.53, 1, 0.32],
    ],
    32,
    shape,
  );
  turn(
    shade,
    [
      [0.72, 1, 0.45],
      [0.72, 1.001, 0.38],
    ],
    32,
    shape,
  );
  turn(
    body,
    [
      [0.53, 1.001, 0.36],
      [0.98, 1.001, 0.6],
      [1, 1.03],
      [1, 1.26],
      [1, 1.52],
      [1, 1.78],
      [1, 1.92],
      [0, 2],
    ],
    32,
    shape,
  );
  // Dark seat around the finial distinguishes it from a pawn at the zenith.
  turn(
    shade,
    [
      [0.071, 1.111, 0.4],
      [0.092, 1.132],
      [0.086, 1.145],
      [0, 1.15, 0.75],
    ],
    20,
  );
  oval(gilt, 0, 1.168, 0, 0.058, 0.066, 0.058, 0, 14);
}

function coronet({ turn, oval }: Shop, body: Paint) {
  turn(body, [
    [0.158, 0.795, 0.5],
    [0.164, 0.852],
    [0.188, 0.921],
    [0.224, 0.982],
    [0.231, 1.008, 0.52],
    [0.19, 1.032, 0.68],
    [0, 1, 0.6],
  ]);
  turn(gilt, [
    [0.201, 0.933, 0.5],
    [0.225, 0.943],
    [0.244, 0.973],
    [0.244, 0.994],
    [0.224, 1.009, 0.5],
  ]);
  // The thin inside and outside faces of a single scalloped coronet replace
  // overlapping cones. Each point cups one bead at the end.
  turn(
    gilt,
    [
      [0.237, 0.989, 0.55],
      [0.26, 1.026],
      [0.275, 1.066],
      [0.256, 1.073],
      [0.247, 1.045, 0.6],
      [0.219, 0.992, 0.64],
    ],
    64,
    (r, h, a, i) => {
      const peak = Math.pow(0.5 + 0.5 * Math.cos(a * 8), 1.7);
      const height = [0, 0.054, 0.145, 0.145, 0.089, 0][i];
      const width = r + height * peak * 0.23;
      return [width * Math.sin(a), h + height * peak, width * Math.cos(a)];
    },
  );
  oval(body, 0, 1.112, 0, 0.166, 0.161, 0.166, 0, 20);
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    oval(gilt, 0.3 * Math.sin(a), 1.22, 0.3 * Math.cos(a), 0.033, 0.04, 0.033, 0, 8);
  }
  oval(gilt, 0, 1.281, 0, 0.051, 0.055, 0.051);
}

function sovereign({ turn, add }: Shop, body: Paint) {
  turn(body, [
    [0.162, 0.834, 0.57],
    [0.176, 0.88],
    [0.219, 0.942, 0.78],
    [0.263, 0.991],
    [0.263, 1.021],
    [0.239, 1.055],
    [0.17, 1.087],
    [0.108, 1.091, 0.65],
    [0.081, 1.128],
    [0, 1.13],
  ]);
  turn(gilt, [
    [0.209, 0.907, 0.46],
    [0.241, 0.943],
    [0.267, 0.965],
    [0.274, 0.99],
    [0.263, 1.007, 0.7],
  ]);
  const cross = new T.Shape();
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2;
    for (const [x, y] of [
      [-0.069, 0.17],
      [0.069, 0.17],
      [0.039, 0.088],
      [0.042, 0.042],
      [0.088, 0.039],
    ]) {
      const px = x * Math.cos(a) + y * Math.sin(a),
        py = y * Math.cos(a) - x * Math.sin(a);
      if (!cross.curves.length && i === 0 && x < 0) cross.moveTo(px, py);
      else cross.lineTo(px, py);
    }
  }
  cross.closePath();
  const carving = new T.ExtrudeGeometry(cross, {
    depth: 0.06,
    bevelSize: 0.012,
    bevelThickness: 0.014,
    bevelSegments: 1,
  });
  add(carving.translate(0, 0, -0.03).rotateX(-0.205), bronze, 0, 1.273);
  // Raised leaf catches the light on both faces as the player rotates.
  for (const side of [-1, 1]) {
    const leaf = new T.ShapeGeometry(cross).scale(0.88, 0.88, 1);
    if (side === -1) leaf.rotateY(pi);
    add(leaf.translate(0, 0, 0.045 * side).rotateX(-0.205), gilt, 0, 1.273);
  }
}

function horse({ add, turn, oval }: Shop, body: Paint, shade: Paint) {
  const sections = [
    [0, 0.26, 0.211, 0.189],
    [-0.041, 0.349, 0.221, 0.182],
    [-0.088, 0.449, 0.173, 0.139],
    [-0.133, 0.561, 0.141, 0.12],
    [-0.14, 0.711, 0.148, 0.11],
    [-0.103, 0.839, 0.155, 0.124],
    [-0.051, 0.913, 0.145, 0.127],
    [0.013, 0.977, 0.122, 0.128],
    [0.046, 1.002, 0.091, 0.11],
    [0.046, 1.008, 0, 0],
  ];
  turn(
    body,
    sections.map(([, y, r]) => [r, y]),
    22,
    (r, y, a, i) => [sections[i][0] + r * Math.sin(a), y, sections[i][3] * Math.cos(a)],
  );
  // Broad cheek planes, narrow bridge of the nose and a tucked chin.
  oval(body, 0.065, 0.902, 0, 0.179, 0.131, 0.142, -0.42, 20);
  oval(body, 0.196, 0.849, 0, 0.208, 0.103, 0.102, -0.75, 18);
  oval(body, 0.309, 0.717, 0, 0.105, 0.08, 0.098, -0.68, 14);
  oval(body, 0.234, 0.717, 0, 0.134, 0.069, 0.08, -0.57, 14);
  for (const s of [-1, 1]) {
    oval(body, 0.008, 0.831, s * 0.084, 0.127, 0.112, 0.066, -0.46, 14);
    oval(body, 0.01, 1.035, s * 0.072, 0.043, 0.114, 0.038, 0.29);
    oval(shade, 0.013, 1.053, s * 0.101, 0.02, 0.08, 0.012, 0.28, 8);
    oval(gilt, 0.13, 0.921, s * 0.127, 0.036, 0.026, 0.018, -0.15, 8);
    oval(ink, 0.13, 0.923, s * 0.137, 0.019, 0.018, 0.013, -0.15, 8);
    oval(shade, 0.345, 0.725, s * 0.091, 0.023, 0.013, 0.008, 0.52, 8);
    oval(body, 0.116, 0.96, s * 0.109, 0.075, 0.02, 0.032, -0.31, 10);
  }
  // Recessed channels across the swept crest follow each cut into the neck.
  const mane = [
    [-0.202, 0.296, 0],
    [-0.247, 0.368, 0.064],
    [-0.27, 0.47, 0.068],
    [-0.281, 0.601, 0.076],
    [-0.277, 0.725, 0.078],
    [-0.235, 0.858, 0.075],
    [-0.19, 0.937, 0.091],
    [-0.117, 0.998, 0.087],
    [-0.047, 1.014, 0.076],
    [0.035, 1.021, 0],
  ];
  const bands: Ring[] = [];
  const spine: number[] = [];
  for (let i = 0; i < mane.length; i++) {
    const [x, y, r] = mane[i];
    if (i > 1 && r) {
      const [last, h] = mane[i - 1];
      bands.push([r * 0.76, h + (y - h) * 0.28, 0.35]);
      spine.push(last + (x - last) * 0.28);
    }
    bands.push([r, y, 1]);
    spine.push(x);
  }
  const crest = shade === ink ? enamel(0x4a5067, 0.41) : shade;
  turn(crest, bands, 14, (r, y, a, i) => [spine[i] + r * Math.sin(a), y, r * 0.81 * Math.cos(a)]);
  add(new T.TorusGeometry(0.108, 0.013, 5, 18).rotateY(0.76).rotateX(0.72), gilt, 0.255, 0.771);
}

function heirloom(kind: Kind, white: boolean, palette = 0) {
  const shop = mill();
  const { oval, wire } = shop;
  const turn = (paint: Paint, rows: Ring[], cuts?: number) =>
    shop.turn(paint, rows, cuts ?? (kind === 'pawn' ? 24 : 32));
  const body = enamel(white ? ([0xf8e9d3, 0x9dfff3, 0xffb7d3, 0xbfd4ff][palette] ?? 0xf8e9d3) : 0x211d29);
  const shade = white ? enamel(0x472619) : ink;
  const trim = white && palette ? enamel([0, 0x299e80, 0xd15627, 0x8477cc][palette] ?? 0xdfa263, 1) : gilt;
  // Felt underside, stepped foot, polished cavetto and two fine wires.
  turn(body, [
    [0, 0, 0.3],
    [0.317, 0, 0.31],
    [0.36, 0.012, 0.47],
    [0.382, 0.04, 0.77],
    [0.385, 0.07],
    [0.371, 0.107],
    [0.344, 0.127, 0.63],
    [0.319, 0.137, 0.46],
    [0.304, 0.155],
    [0.322, 0.171],
    [0.32, 0.192],
    [0.276, 0.219, 0.7],
    [0.251, 0.227],
    [0, 0.219, 0.52],
  ]);
  turn(trim, [
    [0.37, 0.016, 0.36],
    [0.387, 0.032],
    [0.388, 0.052],
    [0.382, 0.062, 0.59],
  ]);
  turn(white ? shade : trim, [
    [0.351, 0.119, 0.62],
    [0.344, 0.134],
    [0.312, 0.146],
    [0.31, 0.157, 0.6],
  ]);
  turn(trim, [
    [0.318, 0.182, 0.64],
    [0.322, 0.195],
    [0.297, 0.207],
    [0.277, 0.211, 0.71],
  ]);
  const neck = { pawn: 0.483, rook: 0.62, knight: 0.304, bishop: 0.687, queen: 0.786, king: 0.834 }[kind];
  if (kind === 'knight') {
    turn(body, [
      [0.253, 0.222, 0.68],
      [0.24, 0.254],
      [0.269, 0.281],
      [0.269, 0.32],
      [0, 0.324],
    ]);
    wire(trim, 0.266, 0.304, 0.017);
  } else if (kind !== 'rook') {
    const pawn = kind === 'pawn';
    turn(
      body,
      [
        [0.266, 0.211, 0.51],
        [0.239, 0.248],
        [0.197, 0.289, 0.86, 0.004],
        [0.16, 0.337, 0.95, 0.008],
        [0.137, 0.337 + (neck - 0.433) * 0.5, 1, 0.01],
        [0.122, neck - 0.095, 1, 0.008],
        [0.137, neck - 0.058, 0.59],
        [0.155, neck - 0.045, 0.56],
        [0.208, neck - 0.026, 0.89],
        [0.227, neck - 0.004],
        [0.222, neck + 0.016],
        [0.193, neck + 0.032, 0.75],
        [0, neck + 0.03, 0.36],
      ],
      pawn ? 30 : 40,
    );
    wire(trim, 0.151, neck - 0.052, 0.012);
    wire(white ? shade : trim, 0.22, neck, 0.012);
  }
  if (kind === 'pawn') oval(body, 0, 0.686, 0, 0.2, 0.211, 0.2, 0, 18);
  if (kind === 'rook') tower(shop, body, shade);
  if (kind === 'knight') horse(shop, body, shade);
  if (kind === 'bishop') mitre(shop, body, shade);
  if (kind === 'queen') coronet(shop, body);
  if (kind === 'king') sovereign(shop, body);
  const g = shop.finish();
  if (kind === 'pawn') g.scale(0.83, 0.89, 0.83);
  return g;
}

// A diffuse relief with one strip reflection on each side. Carved ivory,
// polished blackwood and hammered metal each respond differently to the same
// key and rim. No extra environment pass, texture, light or draw per finish.
function polish(white: boolean) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: white ? 54 : 72,
    specular: white ? 0x483831 : 0x595960,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 vFinish; varying vec3 vCut;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFinish=uv;vCut=position;',
      );
    shader.fragmentShader = ('varying vec2 vFinish; varying vec3 vCut;\n' + shader.fragmentShader)
      .replace(
        '#include <lights_phong_fragment>',
        `
        #include <lights_phong_fragment>
        float metal=vFinish.x;
        float cavity=vFinish.y;
        material.specularColor=mix(material.specularColor,vec3(.55,.36,.145),metal);
        material.specularShininess=mix(material.specularShininess,88.,metal);
      `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 toEye=normalize(vViewPosition);
        vec3 reflected=reflect(-toEye,normal);
        float edge=1.-clamp(dot(normal,toEye),0.,1.);
        // The figure is cut along the y axis. Follow the same grain across
        // separate carved surfaces and filter it away at phone scale.
        float cut=dot(vCut,vec3(86.,13.,41.));
        float grain=sin(cut+1.4*sin(vCut.y*8.+vCut.z*11.));
        float fine=1.-smoothstep(.35,2.6,fwidth(cut));
        float figure=grain*grain*grain*fine;
        float cold=1.-smoothstep(.02,.32,diffuseColor.r);
        float strip=1.-smoothstep(.025,.16,abs(reflected.x+.64));
        float side=1.-smoothstep(.015,.105,abs(reflected.x-.82));
        float pane=strip*smoothstep(-.44,.17,reflected.y)*smoothstep(-.1,.22,reflected.z);
        float bounce=side*smoothstep(-.65,.25,reflected.y)*smoothstep(-.42,.2,reflected.z);
        vec3 rim=mix(vec3(.48,.62,.94),vec3(1.,.68,.28),metal);
        vec3 key=mix(vec3(1.,.84,.66),vec3(1.,.76,.4),metal);
        outgoingLight*=1.-.17*metal;
        outgoingLight*=1.-figure*vec3(.042,.065,.083);
        outgoingLight+=rim*cold*(.008+.038*edge+.026*max(normal.y,0.));
        outgoingLight+=key*pane*((.17-.01*diffuseColor.r)+.3*metal);
        outgoingLight+=rim*(edge*edge*(.32-.23*diffuseColor.r)+bounce*.19);
        outgoingLight*=cavity;
        #include <opaque_fragment>
      `,
      );
  };
  return material;
}

export function tableSet(scene: T.Scene, palette = 0) {
  return chessSet(scene, palette, { model: heirloom, material: polish });
}

// The classic board carries a precomposed game canvas. Add a single light
// falloff when tilted without re-uploading its texture or changing sprites.
export function candlelight(material: T.MeshBasicMaterial) {
  const wash = new T.Vector2();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCandlelight = { value: wash };
    shader.fragmentShader = ('uniform vec2 uCandlelight;\n' + shader.fragmentShader).replace(
      '#include <opaque_fragment>',
      `
        vec2 fromLamp = vMapUv-vec2(.37,.48);
        float distance2=dot(fromLamp,fromLamp);
        vec3 lit=mix(vec3(1.04,.992,.925),vec3(.86,.952,1.09),uCandlelight.y);
        lit-=vec3(.48,.51,.44)*smoothstep(.002,.62,distance2);
        outgoingLight*=mix(vec3(1.),lit,uCandlelight.x);
        #include <opaque_fragment>
      `,
    );
  };
  return wash;
}
