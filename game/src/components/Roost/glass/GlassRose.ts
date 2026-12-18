import * as T from 'three';
import {
  band,
  contour,
  crest,
  hues,
  oculus,
  pane,
  pinions,
  polar,
  radius,
  radialFrame,
  radians,
  singer,
  star,
  type Cut,
  type Point,
} from './GlassCuts';
import type { Arrangement } from './GlassScore';

/** The two concentric cuts warp slightly out of plane, like hand-blown glass.
 * Each triangle has its own normal to catch the moving key light separately. */
function facets() {
  const positions: number[] = [],
    uv: number[] = [];
  function corner([x, y]: Point, z: number) {
    positions.push(x, -y, z);
    uv.push(0.5 + x / 336, 0.5 - y / 336);
  }
  const inner = contour.map((_, i) => polar(9 * i, 68));
  for (let j = 0; j < contour.length; j++) {
    const k = (j + 1) % contour.length;
    const lo = 4 + Math.sin(j * 21) * 3,
      hi = 4 + Math.sin(k * 21) * 3;
    corner([0, 0], 5);
    corner(inner[k], hi);
    corner(inner[j], lo);
    corner(inner[j], lo);
    corner(contour[k], 0);
    corner(contour[j], 0);
    corner(inner[j], lo);
    corner(inner[k], hi);
    corner(contour[k], 0);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function colour(cuts: Cut[], size: number, res: number, offset = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = res;
  const c = canvas.getContext('2d')!;
  c.translate(res / 2, res / 2);
  c.scale(res / size, res / size);
  c.translate(-offset, 0);
  c.lineJoin = 'round';
  for (const { d, fill, edge, width, turn, opacity } of cuts) {
    c.save();
    c.globalAlpha = opacity ?? 1;
    if (turn) c.rotate(turn * radians);
    const path = new Path2D(d);
    if (fill !== 'none') {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width ?? 1;
      c.stroke(path);
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function flare() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const beam = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  beam.addColorStop(0, '#fffff7');
  beam.addColorStop(0.16, '#ffead473');
  beam.addColorStop(0.44, '#ffc1ae38');
  beam.addColorStop(1, '#e4c67300');
  c.fillStyle = beam;
  c.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Pigeon relief. The inner brass edge remains visible as the figure rises.
function relief() {
  const shape = new T.Shape();
  shape.moveTo(-82, 25);
  shape.quadraticCurveTo(-82, 37, -66, 45);
  shape.bezierCurveTo(-55, 83, -9, 72, -6, 40);
  shape.bezierCurveTo(-4, 3, 41, 12, 64, -50);
  for (const [x, y] of [
    [92, -81],
    [65, -76],
    [86, -93],
    [52, -91],
    [65, -106],
    [37, -106],
    [14, -75],
  ])
    shape.lineTo(x, y);
  shape.bezierCurveTo(-55, -71, -70, -19, -52, 18);
  shape.lineTo(-55, 26);
  return new T.ExtrudeGeometry(shape, {
    depth: 8,
    bevelSegments: 2,
    bevelThickness: 2,
    bevelSize: 3,
    curveSegments: 16,
  });
}

function wing() {
  // Curved shoulder, long flight feathers sweeping forward at the tips.
  const plane = new T.PlaneGeometry(260, 260, 14, 8);
  const pos = plane.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 102;
    pos.setXYZ(i, x, pos.getY(i), 18 * Math.sin(x * 0.014) + 0.002 * pos.getY(i) ** 2);
  }
  plane.computeVertexNormals();
  return plane;
}

function flock() {
  const shape = new T.Shape();
  shape.moveTo(-18, -3);
  shape.quadraticCurveTo(-13, 2, -8, 0);
  shape.lineTo(-14, 17);
  shape.lineTo(-10, 14);
  shape.lineTo(-10, 17);
  shape.quadraticCurveTo(-2, 14, -1, 5);
  shape.quadraticCurveTo(4, 13, 17, 11);
  shape.lineTo(12, 8);
  shape.lineTo(18, 9);
  shape.lineTo(3, -3);
  shape.lineTo(12, -7);
  shape.lineTo(10, -11);
  shape.quadraticCurveTo(1, -6, -8, -7);
  return new T.ExtrudeGeometry(shape, {
    depth: 1,
    bevelSegments: 1,
    bevelSize: 1.3,
    bevelThickness: 0.75,
    curveSegments: 6,
  });
}

/** Every mesh is owned by this instance, including textures that may be
 * temporarily detached when a pane changes state. The parent drives every
 * frame, so there is no competing render loop or second clock. */
export function buildRose(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const disposables = new Set<{ dispose: () => void }>();
  function own<V extends { dispose: () => void }>(value: V) {
    disposables.add(value);
    return value;
  }
  function dispose() {
    for (const item of disposables) item.dispose();
    disposables.clear();
    renderer.dispose();
  }

  try {
    const scene = new T.Scene();
    const eye = new T.PerspectiveCamera((Math.atan(412 / 1800) * 360) / Math.PI, 1, 100, 2800);
    eye.position.z = 1800;
    const key = new T.DirectionalLight(0xfff2cd, 2.4);
    const rim = new T.DirectionalLight(0x6bd3ff, 2.2);
    const sunrise = new T.DirectionalLight(0xff972a, 1);
    rim.position.set(-6, 6, 2);
    sunrise.position.set(0, -5, 4);
    scene.add(key, rim, sunrise, new T.HemisphereLight(0xfff1f5, 0x765568, 0.7));

    function nest(parent: T.Object3D, x = 0, y = 0, z = 0) {
      const g = new T.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    }
    function put<G extends T.BufferGeometry, M extends T.Material>(
      parent: T.Object3D,
      shape: G,
      material: M,
      z = 0,
    ) {
      const m = new T.Mesh(own(shape), own(material));
      m.position.z = z;
      parent.add(m);
      return m;
    }
    const gild = own(
      new T.MeshPhongMaterial({ color: 0xe5a03e, specular: 0xffecc1, shininess: 38, emissive: 0x361207 }),
    );
    const black = own(new T.MeshPhongMaterial({ color: 0x211832, specular: 0x9a66b6, shininess: 54 }));
    const rose = nest(scene);
    const plate = (parent: T.Object3D, cuts: Cut[], size: number, z: number, res = 512) => {
      const map = own(colour(cuts, size, res));
      return put(
        parent,
        new T.PlaneGeometry(size, size),
        new T.MeshBasicMaterial({ map, alphaTest: 0.48 }),
        z,
      );
    };
    function bead(parent: T.Object3D, r: number, tube: number, z: number, mat: T.Material = gild) {
      return put(parent, new T.TorusGeometry(r, tube, 8, r > 200 ? 120 : 72), mat, z);
    }
    function glow(parent: T.Object3D, x: number, y: number, z: number, size: number, color: string) {
      const m = own(
        new T.SpriteMaterial({
          color,
          map: light,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      const s = new T.Sprite(m);
      s.position.set(x, y, z);
      s.scale.set(size, size, 1);
      parent.add(s);
      return s;
    }
    const light = own(flare());
    plate(rose, radialFrame(), 800, -20, 1024);
    bead(rose, 377, 12, -18, black);
    bead(rose, 384, 4, -8);
    bead(rose, 368, 3, -7);
    const track = nest(rose, 0, 0, 6);
    plate(track, band(), 800, 0, 1024);

    const archPath = new T.CatmullRomCurve3(
      contour.map(([x, y]) => new T.Vector3(x, -y, 0)),
      true,
    );
    const race = new T.TubeGeometry(archPath, 80, 7, 8, true);
    const inset = new T.TubeGeometry(archPath, 80, 3, 8, true);
    const cut = facets();
    const pendants = hues.map((palette, i) => {
      const [x, y] = polar(60 * i, radius);
      const hinge = nest(rose, x, -y, 0);
      hinge.rotation.z = (-i * Math.PI) / 3;
      put(hinge, race, black, -3);
      put(hinge, inset, gild, 3);
      const colours = [false, true].map((on) => own(colour(pane(i, on), 336, 384)));
      const figures = [false, true].map((on) => own(colour(crest(i, on), 144, 192)));
      const glass = put(
        hinge,
        cut,
        new T.MeshPhongMaterial({
          map: colours[0],
          emissiveMap: colours[0],
          emissive: 0xffffff,
          color: 0x9795a0,
          specular: 0x978fa4,
          shininess: 95,
        }),
      );
      bead(hinge, 72, 3, 8);
      const medallion = put(
        hinge,
        new T.PlaneGeometry(144, 144),
        new T.MeshBasicMaterial({ map: figures[0], alphaTest: 0.5 }),
        10,
      );
      medallion.rotation.z = (+i * Math.PI) / 3;
      const halo = bead(hinge, 79, 3.8, 10, new T.MeshBasicMaterial({ color: 0xfff4bc }));
      const shine = glow(hinge, -44, 56, 14, 130, palette[5]);
      const spark = plate(hinge, [{ d: star, fill: '#fffff5' }], 52, 16, 96);
      spark.position.set(-44, 56, 16);
      const edge = glow(hinge, 0, -90, 14, 175, palette[3]);
      return { hinge, glass, colours, medallion, figures, halo, shine, spark, edge };
    });

    const iris = nest(rose, 0, 0, 32);
    bead(iris, 136, 9, 0, black);
    bead(iris, 139, 3.7, 7);
    bead(iris, 119, 2.9, 7);
    plate(iris, oculus(false), 300, 4);
    const sun = plate(iris, oculus(true), 300, 5);
    sun.material.transparent = true;
    sun.material.alphaTest = 0;
    sun.material.depthWrite = false;
    const crown = glow(iris, -10, 81, 39, 288, '#ffe7aa');
    const lantern = glow(iris, -85, 13, 21, 50, '#ffd16d');
    lantern.material.opacity = 0.75;
    const pigeon = nest(iris, 0, 0, 27);
    put(pigeon, relief(), gild);
    plate(pigeon, singer(), 240, 11);
    const featherArt = own(colour(pinions(), 260, 448, 102));
    const feathers = wing();
    const wingFinish = new T.MeshBasicMaterial({ map: featherArt, side: T.DoubleSide, alphaTest: 0.48 });
    const wings = [-1, 1].map((sign) => {
      const socket = nest(iris, sign * 14, -9, 20);
      socket.scale.x = sign;
      put(socket, feathers, wingFinish);
      return socket;
    });

    const flyers = new T.InstancedMesh(
      own(flock()),
      [own(new T.MeshBasicMaterial({ color: 0x120d39 })), own(new T.MeshBasicMaterial({ color: 0xffe9a2 }))],
      12,
    );
    own(flyers);
    rose.add(flyers);
    const flight = new T.Object3D();
    const gems = new T.InstancedMesh(
      own(new T.OctahedronGeometry(9)),
      own(
        new T.MeshPhongMaterial({
          color: 0x8bccec,
          specular: 0xffffff,
          shininess: 70,
          emissive: 0x1b2245,
          flatShading: true,
        }),
      ),
      12,
    );
    own(gems);
    track.add(gems);
    for (let j = 0; j < 12; j++) {
      const [x, y] = polar(30 * j, 370);
      flight.position.set(x, -y, 10);
      flight.rotation.set(0, 0.26, (-j * Math.PI) / 6);
      flight.scale.set(1, 1.8, 1);
      flight.updateMatrix();
      gems.setMatrixAt(j, flight.matrix);
    }
    // A rotating array of diamond glints tracks the last six rapid notes.
    const glints = own(new T.BufferGeometry());
    const lattice = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      const [x, y] = polar(i * 15 + 4, i % 2 ? 326 : 366);
      lattice.set([x, -y, 24], 3 * i);
    }
    glints.setAttribute('position', new T.BufferAttribute(lattice, 3));
    const shineMap = own(colour([{ d: star, fill: '#ffffe1' }], 50, 64));
    const highlights = new T.Points(
      glints,
      own(
        new T.PointsMaterial({
          map: shineMap,
          sizeAttenuation: false,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      ),
    );
    track.add(highlights);
    const sparks = Array.from({ length: 6 }, (_, j) => {
      const [x, y] = polar(j * 60 + 30, 324);
      return glow(rose, x, -y, 13, 88, '#bddeff');
    });
    function draw({ t, dawn, fan, orbit, lift, tilt, petals }: Arrangement) {
      const resolution = Math.min(
        1024,
        Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2))),
      );
      if (canvas.width !== resolution) renderer.setSize(resolution, resolution, false);
      key.position.set(Math.sin(t * 0.76 - 1.25) * 7, 3.1 + Math.cos(t * 1.42) * 5, 6);
      sunrise.intensity = 0.45 + dawn * 2;
      rose.rotation.set(
        tilt * Math.sin(0.95 * t) * 0.23,
        tilt * Math.sin(t * 0.67) * 0.36,
        tilt * Math.cos(0.86 * t) * 0.052,
      );
      rose.position.z = -lift * 95;
      track.rotation.z = (Math.PI / 3) * orbit;
      highlights.material.size = resolution * (0.028 + 0.049 * lift + 0.012 * dawn);
      highlights.material.opacity = 0.65 + 0.33 * Math.cos(t * 5) ** 2;
      for (const { active, restored, i, shine } of petals) {
        const { hinge, glass, colours, medallion, figures, halo, shine: beam, edge, spark } = pendants[i];
        const stage = Number(restored);
        const phase = t * 2.16 - i * 1.047;
        hinge.position.z = lift * (34 + 9 * Math.sin(phase));
        hinge.rotation.order = 'ZXY';
        hinge.rotation.x = lift * (0.14 + 0.14 * Math.cos(phase));
        hinge.rotation.y = lift * (0.32 * Math.sin(phase));
        glass.material.map = glass.material.emissiveMap = colours[stage];
        glass.material.emissiveIntensity = 0.25 + shine * 0.68 + dawn * 0.06;
        glass.material.specular.setScalar(restored ? 0.22 : 0.013);
        medallion.material.map = figures[stage];
        halo.visible = spark.visible = active;
        beam.material.opacity = active ? 1 : 0;
        edge.material.opacity = active ? 0.87 : restored ? 0.19 : 0;
        sparks[i].material.opacity = 0.2 + 0.5 * lift + 0.35 * dawn;
      }
      sun.visible = dawn > 0;
      sun.material.opacity = dawn;
      iris.position.z = 32 + lift * 62 + dawn * 9;
      crown.material.opacity = lift * 0.5 + dawn * 0.77;
      pigeon.position.y = fan * 15;
      pigeon.position.z = 27 + fan * 54 + dawn * 7;
      pigeon.rotation.y = fan * Math.cos(t * 3) * 0.22;
      for (const socket of wings) {
        socket.visible = fan > 0;
        const side = Math.sign(socket.position.x);
        socket.rotation.z = side * (-16 + fan * 56 + fan * 4 * Math.cos(t * 4)) * radians;
        socket.rotation.y = -side * (0.14 + 0.13 * Math.sin(t * 4));
        socket.scale.setScalar(0.29 + 0.71 * fan);
        if (socket.position.x < 0) socket.scale.x *= -1;
      }
      flyers.visible = lift > 0;
      if (lift > 0) {
        for (let j = 0; j < flyers.count; j++) {
          const [x, y] = polar(j * 30 + orbit * 260, 329 - (j % 3) * 14);
          flight.position.set(x, -y, 95 + 12 * Math.sin(j * 31 + t));
          flight.rotation.set(
            0.88 * Math.sin(t * 9 + j),
            0.13 * Math.sin(t + j),
            Math.PI - Math.atan2(x, -y),
          );
          flight.scale.setScalar(lift * (0.9 + 0.15 * (j % 3)));
          flight.updateMatrix();
          flyers.setMatrixAt(j, flight.matrix);
        }
        flyers.instanceMatrix.needsUpdate = true;
      }
      renderer.render(scene, eye);
    }
    return { draw, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
