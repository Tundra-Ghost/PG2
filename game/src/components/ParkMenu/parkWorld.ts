import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { chessSet, type Kind } from '../Board3D/staunton';
import rain from '../../assets/parkday/rain.webp';
import maple from '../../assets/parkday/maple.webp';
import parkUrl from '../../assets/parkday/park.webp';
import marbleUrl from '../../assets/boards/marble.webp';
import { bird } from '../Rush/bird';

// World units are roughly one chess square. Batch static park furniture by material.
export function parkWorld(scene: T.Scene, sky: number, invalidate: () => void) {
  const night = sky === 1,
    red = sky === 2;
  const set = chessSet(scene);
  set.light(night);
  let seed = 371;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const loader = new T.TextureLoader();
  const park = loader.load([parkUrl, rain, maple][sky], invalidate);
  const marble = loader.load(marbleUrl, invalidate);
  for (const tex of [park, marble]) {
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
  }
  scene.background = new T.Color(night ? 0x061126 : red ? 0x662a21 : 0xa1bcdb);
  // Project the park onto a plaza floor, side banks, fountain and distant skyline.
  // Position each vertex along a ray through the reference camera gate.
  const plaza = new T.PlaneGeometry(1, 1, 120, 64);
  const pos = plaza.getAttribute('position');
  const uv = plaza.getAttribute('uv');
  // Keep a single horizon at the edge of the orbit, even on ultrawide screens.
  // Spread the horizontal overdraw through the banks. On a landscape
  // phone the outermost columns otherwise project as long horizontal streaks.
  const extend = (u: number, power: number) =>
    u + Math.sign(u) * Math.pow(Math.abs(u) * 2, power) * 0.85 + 0.8 * u * u * u;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i) - 0.5,
      v = uv.getY(i) - 0.5;
    const x = extend(u, 6) * 1.38,
      y = extend(v, 40) * 0.79;
    const depth = Math.min(43, 8.4 / Math.max(0.05, 0.18 - y * 0.98), 9 / Math.max(0.05, Math.abs(x) - 0.1));
    pos.setXYZ(i, x * depth, 3.96 + (y * 0.98 - 0.198) * depth, 11 - (0.98 + 0.198 * y) * depth);
  }
  const env = new T.Mesh(plaza, new T.MeshBasicMaterial({ map: park, color: 0xffffff, side: T.DoubleSide }));
  scene.add(env);
  const gold = 0xc88b3b;
  const glow = night ? 0x06eaff : red ? 0xff2d13 : 0xc158ff;
  const batches = new Map<number, T.BufferGeometry[]>();
  const cube = new T.BoxGeometry();
  function block(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    g: T.BufferGeometry = cube,
    angle = 0,
  ) {
    const geo = g.clone().scale(w, h, d).rotateZ(angle).translate(x, y, z);
    if (!batches.has(c)) batches.set(c, []);
    batches.get(c)!.push(geo);
  }
  // Park chess table, bevels and inlaid tiles
  for (const [y, w, d, h, c] of [
    [-2.6, 3.8, 2.5, 3.8, 0x433644],
    [-0.93, 5.1, 3.3, 0.54, 0x382529],
    [-1.22, 4.6, 3, 0.08, gold],
    [-0.49, 11.4, 6.55, 0.52, 0x321e25],
    [-0.23, 11.5, 6.62, 0.07, gold],
    [-0.11, 11.43, 6.54, 0.18, 0x9a7453],
    [-0.01, 6.26, 6.26, 0.08, gold],
  ])
    block(c, 0, y, 0, w, h, d);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      block((i + j) % 2 ? 0xffefc3 : 0x241a26, (i - 3.5) * 0.76, 0.049, (j - 3.5) * 0.76, 0.758, 0.054, 0.758);
    }
  const pieces: [Kind, number, number, boolean][] = [
    ['king', 0, 5, true],
    ['pawn', 1, 3, true],
    ['rook', 1, 6, true],
    ['bishop', 2, 2, true],
    ['pawn', 3, 5, true],
    ['pawn', 5, 4, false],
    ['queen', 6, 2, false],
    ['pawn', 7, 5, false],
    ['rook', 6, 6, false],
    ['king', 7, 1, false],
  ];
  for (const [kind, i, j, white] of pieces) {
    const m = set.make(kind, white);
    m.position.set((i - 3.5) * 0.76, 0.08, (j - 3.5) * 0.76);
    m.scale.setScalar(0.82);
    scene.add(m);
  }
  const knight = set.make('knight', sky !== 1);
  knight.scale.setScalar(1.16);
  scene.add(knight);
  const birds = [bird(scene, false, invalidate), bird(scene, true, invalidate)];
  birds.forEach(({ body }, i) => {
    body.position.set(i ? 3.46 : -3.46, 1.25, 0.05);
    body.scale.setScalar(1.16);
    // A contact shadow follows the feet without projecting any keyed sky.
    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 36),
      new T.MeshBasicMaterial({ color: 0x110913, transparent: true, opacity: 0.48, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(0.75, 0.46, 1);
    shadow.position.set(body.position.x, 0.002, 0.045);
    scene.add(shadow);
  });
  const stars = new T.Group();
  const flare = document.createElement('canvas');
  flare.width = flare.height = 128;
  const ctx = flare.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [offset, tint] of [
    [0, '#ffffffff'],
    [0.12, '#ffffff88'],
    [0.46, '#ffffff26'],
    [1, '#ffffff00'],
  ] as const)
    grad.addColorStop(offset, tint);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(flare);
  function glowAt(x: number, y: number, z: number, r: number, color: number) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: tex,
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    sprite.scale.setScalar(r);
    sprite.position.set(x, y, z);
    stars.add(sprite);
  }

  glowAt(0, 0.66, 0.22, 2.3, glow);
  glowAt(-3, 4.6, -5.6, night ? 4 : 7, night ? 0x1d72ed : 0xffb342);
  scene.add(stars);
  const magic = new T.PointLight(glow, 11, 5);
  magic.position.set(0, 1, 0);
  scene.add(magic);
  const spell = new T.Group();
  const hot = new T.MeshBasicMaterial({
    color: glow,
    transparent: true,
    opacity: 0.82,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new T.TorusGeometry(0.86, 0.012, 6, 90);
  for (let i = 0; i < 4; i++) {
    const halo = new T.Mesh(ring, hot);
    halo.position.y = 0.14 + i * 0.08;
    halo.rotation.x = 1.57 + i * 0.084;
    halo.scale.setScalar(0.77 + i * 0.14);
    spell.add(halo);
  }
  scene.add(spell);
  const trails = new T.Group();
  for (let i = 0; i < 5; i++) {
    const path = new T.CatmullRomCurve3(
      Array.from({ length: 38 }, (_, j) => {
        const u = j / 37,
          a = u * 9 + i * 1.25;
        return new T.Vector3(
          -2.5 + u * 2.52,
          1.33 + 0.44 * Math.sin(u * Math.PI) + Math.sin(a) * 0.14,
          0.93 - u + 0.22 * Math.cos(a),
        );
      }),
    );
    const trail = new T.Mesh(new T.TubeGeometry(path, 42, i === 0 ? 0.016 : 0.008, 5, false), hot);
    trails.add(trail);
  }
  scene.add(trails);
  const leaves = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshPhongMaterial({ color: red ? 0xbc180b : night ? 0xc42770 : 0xd9951b }),
    58,
  );
  scene.add(leaves);
  const leaf = new T.Object3D();

  const motes = new T.BufferGeometry();
  motes.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 100 }, (_, i) => [
        Math.cos(i) * rnd() * 1.35,
        rnd() * 2.8,
        Math.sin(i) * rnd() * 1.35,
      ]).flat(),
      3,
    ),
  );
  const sparks = new T.Points(motes, new T.PointsMaterial({ color: glow, size: 0.048 }));
  scene.add(sparks);
  const lamps = new T.PointLight(0xffae56, 29, 9);
  lamps.position.set(-4, 2.5, -4);
  scene.add(lamps);
  for (const [color, list] of batches) {
    const geo = mergeGeometries(list);
    const mat = new T.MeshPhongMaterial({
      color,
      map: color === gold ? null : marble,
      shininess: color === gold ? 50 : 8,
      emissive: color === 0xffecab ? color : 0,
    });
    const m = new T.Mesh(geo, mat);
    m.receiveShadow = list.length < 100;
    scene.add(m);
    for (const g of list) g.dispose();
  }
  cube.dispose();
  return {
    ready: () => Boolean(park.image && marble.image && birds.every((b) => b.ready())),
    birds,
    knight,
    animate(t: number, focus: number, elapsed: number, zoom: number, x: number, y: number) {
      const pulse = Math.sin(Math.PI * Math.min(elapsed, 1)) ** 2;
      birds.forEach((b, i) => {
        const active = i === focus;
        const side = i ? 1 : -1;
        b.animate(
          active ? elapsed : t + 1 + i * 0.61,
          false,
          0.045 - (active ? 0.18 * zoom : 0),
          x * 0.09,
          -y * 0.07,
        );
        b.body.rotation.z = side * (Math.sin(t * 2 + i) * 0.022 + (active ? 0.04 * pulse : 0));
      });
      knight.position.y = 0.91 + Math.sin(t * 2.5) * 0.155 + pulse * 0.4;
      knight.rotation.y =
        0.23 + Math.sin(t * 0.96) * 0.43 + x * 0.4 + Math.PI * 2 * T.MathUtils.smoothstep(elapsed, 0, 1);
      spell.scale.setScalar(1 + 0.33 * pulse);
      sparks.scale.setScalar(1 + 0.54 * pulse);
      hot.opacity = 0.75 + 0.24 * pulse;
      knight.rotation.z = 0.13 * Math.cos(t);
      spell.rotation.y = t * 1.6;
      sparks.rotation.y = -t * 1.16;
      trails.rotation.z = Math.sin(t * 2) * 0.046;
      for (let i = 0; i < leaves.count; i++) {
        const q = t * 0.69 + i * 29;
        leaf.position.set(
          8 * Math.cos(i * 16) + 0.8 * Math.sin(q),
          6 - ((t * (0.49 + (i % 3) * 0.12) + i * 2.34) % 9),
          -5 + Math.cos(i * 33) * 7,
        );
        leaf.rotation.set(q, q * 1.5, q * 0.71);
        leaf.scale.set(0.067, 0.019, 0.128);
        leaf.updateMatrix();
        leaves.setMatrixAt(i, leaf.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
      magic.intensity = 10 + 3 * Math.cos(4 * t) + pulse * 9;
    },
    dispose() {
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      tex.dispose();
      birds.forEach((b) => b.dispose());
      stars.children.forEach((o) => (o as T.Sprite).material.dispose());
      marble.dispose();
      park.dispose();
      set.dispose();
    },
  };
}
