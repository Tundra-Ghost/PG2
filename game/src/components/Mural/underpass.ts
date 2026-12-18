import * as T from 'three';
import { actor } from '../Roost/CastModel';
import { cast } from '../Roost/CastData';
import { prefersCalm } from '../../settings';
import { anchors } from './woodcut';
import { concrete, gleam } from './concrete';
import type { Direction } from './Backdrop';

// A damp brick retaining wall beneath the viaduct. The paint occupies a
// 1500 × 850 panel, so each landmark's registration point is also a crane mark.
function bridge(scene: T.Scene, map: T.Texture, flare: T.Texture) {
  const stone = concrete();
  const masonry = new T.Mesh(new T.PlaneGeometry(1870, 1080), new T.MeshBasicMaterial({ map: stone }));
  masonry.position.z = -5;
  scene.add(masonry);
  const pigment = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const art = new T.Mesh(new T.PlaneGeometry(1500, 850), pigment);
  scene.add(art);
  const brass = 0xac743f,
    iron = 0x2c303c;
  function batch(geometry: T.BufferGeometry, capacity: number) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshPhongMaterial({ specular: 0x767487, shininess: 27 }),
      capacity,
    );
    mesh.count = 0;
    scene.add(mesh);
    const piece = new T.Object3D();
    return (x: number, y: number, z: number, w: number, h: number, d: number, tone: number, angle = 0) => {
      piece.position.set(x, y, z);
      piece.rotation.z = angle;
      piece.scale.set(w, h, d);
      piece.updateMatrix();
      mesh.setMatrixAt(mesh.count, piece.matrix);
      mesh.setColorAt(mesh.count++, new T.Color(tone));
    };
  }
  const box = batch(new T.BoxGeometry(1, 1, 1), 160);
  const drum = batch(new T.CylinderGeometry(1, 1, 1, 20), 60);
  box(0, -455, 255, 2600, 52, 1000, 0x292237);
  box(0, -423, 36, 1860, 12, 74, 0x24202c);
  box(0, 469, 75, 2080, 68, 143, iron);
  box(0, 434, 145, 2080, 12, 18, brass);
  box(0, 421, 28, 2080, 10, 54, 0x32212a);
  for (let n = -11; n <= 11; n++) {
    box(n * 90, 474, 158, 64, 9, 17, brass, n % 2 ? 0.77 : -0.77);
    box(n * 90, 447, 159, 7, 7, 10, 0xbe8f64, Math.PI / 4);
  }
  for (let i = -8; i <= 8; i++) box(i * 117, -431, 260, 4, 5, 570, 0x0c0a12);
  for (const side of [-1, 1]) {
    const x = side * 815;
    box(x, 0, 34, 86, 990, 68, iron);
    box(x, 0, 76, 36, 960, 20, 0x151b29);
    for (const z of [-33, 33]) box(x + z, 0, 85, 8, 990, 27, brass);
    for (let i = -3; i <= 3; i++) {
      box(x, 117 * i, 87, 82, 24, 10, 0x454555);
      box(x, 117 * i, 95, 13, 13, 13, brass, Math.PI / 4);
    }
    const X = side * 723;
    box(X, 365, 58, 150, 14, 54, iron);
    box(X, 362, 121, 65, 23, 75, brass);
    box(X, 296, 121, 58, 116, 58, iron);
    for (let i = -2; i <= 2; i++) box(X, 296 + 20 * i, 155, 71, 4, 6, brass);
    const bulb = new T.Mesh(
      new T.BoxGeometry(47, 102, 53),
      new T.MeshBasicMaterial({ color: side === 1 ? 0xb0efff : 0xffd487 }),
    );
    bulb.position.set(X, 296, 122);
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: flare,
        color: side === 1 ? 0x51c6fc : 0xff953c,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.set(X, 296, 158);
    glow.scale.set(275, 350, 1);
    scene.add(bulb, glow);
  }
  [0xbb6742, 0x8165ae, 0x368d90].forEach((color, i) => {
    const x = [-626, -567, 555][i],
      z = [202, 244, 211][i],
      r = i === 1 ? 21 : 31;
    drum(x, -428 + r, z, r, r * 2, r, color);
    for (const h of [0, r * 2]) drum(x, -428 + h, z, r + 2, 5, r + 2, brass);
    drum(x, -425 + r * 2, z, r, 3, r, color);
    drum(x + 13, -334, z, 4, 130, 4, 0xb57441, i === 2 ? -0.36 : 0.31);
  });
  // Rain is deliberately in front of the wall only, never a reflected cast.
  const rain = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ color: 0xace1ff, transparent: true, opacity: 0.19, depthWrite: false }),
    94,
  );
  const drop = new T.Object3D();
  rain.frustumCulled = false;
  scene.add(rain);
  const sweep = new T.Sprite(
    new T.SpriteMaterial({
      map: flare,
      blending: T.AdditiveBlending,
      color: 0xffbd73,
      opacity: 0,
      depthWrite: false,
    }),
  );
  sweep.scale.set(480, 480, 1);
  scene.add(sweep);
  return {
    stone,
    animate(t: number, action: Direction, age: number, still: boolean) {
      rain.visible = !still;
      if (!still) {
        for (let i = 0; i < rain.count; i++) {
          drop.position.set(
            -940 + ((i * 177.5) % 1880),
            560 - ((t * (512 + (i % 5) * 67) + i * 111.8) % 1120),
            60 + ((i * 377) % 470),
          );
          drop.rotation.z = -0.16;
          drop.scale.set(1.15, 10 + (i % 17), 1);
          drop.updateMatrix();
          rain.setMatrixAt(i, drop.matrix);
        }
        rain.instanceMatrix.needsUpdate = true;
      }
      const spot = anchors[action.focus];
      if (spot) sweep.position.set(spot[0] - 750, 425 - spot[1], 14);
      sweep.material.opacity =
        spot && !still && !action.zoom ? 0.85 * Math.sin(Math.min(1, age * 0.45) * Math.PI) : 0;
    },
  };
}

export function stage(
  host: HTMLCanvasElement,
  url: string,
  action: () => Direction,
  ready: (on: boolean) => void,
) {
  const gl = new T.WebGLRenderer({ canvas: host, antialias: true, alpha: false });
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b0c19);
  const camera = new T.PerspectiveCamera(32, 1, 10, 7000);
  const lamp = new T.DirectionalLight(0xffdfbd, 1.32);
  lamp.position.set(-1, 2, 3);
  const edge = new T.DirectionalLight(0x88c5ff, 1.96);
  edge.position.set(2, 3, -1);
  scene.add(lamp, edge, new T.HemisphereLight(0xd0dcff, 0xffbb9c, 0.84));
  let live = true,
    suspended = false,
    loaded = false,
    visible = false;
  const loader = new T.TextureLoader();
  const textures = new Set<T.Texture>();
  const performers = new Map<number, { mount: T.Group; body: ReturnType<typeof actor> }>();
  let pending = 3;
  function accept(map: T.Texture) {
    if (!live) return;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 2;
    map.needsUpdate = true;
    if (!--pending) {
      loaded = true;
      resize();
    }
  }
  for (const id of [0, 7]) {
    const rig = cast(id);
    textures.add(
      loader.load(rig.map, (tex) => {
        if (!live) return;
        const mount = new T.Group();
        const body = actor(mount, rig, tex, true);
        mount.visible = false;
        const cloak = new T.Mesh(
          new T.CylinderGeometry(202, 260, 200, 18),
          new T.MeshPhongMaterial({ color: 0x181421, specular: 0x7b5234 }),
        );
        cloak.position.set(-20, -81, 0);
        cloak.scale.z = 0.56;
        body.chest.add(cloak);
        scene.add(mount);
        performers.set(id, { mount, body });
        accept(tex);
      }),
    );
  }
  const art = loader.load(url, accept),
    flare = gleam();
  const set = bridge(scene, art, flare);
  textures.add(art);
  textures.add(flare);
  textures.add(set.stone);
  const born = performance.now();
  let last = -100,
    handle = 0,
    pan = 0,
    lift = 0,
    dx = 0,
    dy = 0;
  const point = (e: PointerEvent) => {
    const box = host.getBoundingClientRect();
    dx = T.MathUtils.clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1);
    dy = T.MathUtils.clamp(1 - ((e.clientY - box.top) / box.height) * 2, -1, 1);
  };
  function tick(now: number) {
    if (!live || suspended || !loaded || document.hidden) return;
    handle = requestAnimationFrame(tick);
    const a = action(),
      calm = prefersCalm();
    if (now - last < 41) return;
    const t = (now - born) / 1000,
      age = Math.max((now - a.since) / 1000, 0);
    if (calm && last >= a.since && pan === dx && lift === dy && visible) return;
    last = now;
    pan = calm ? dx : pan + (dx - pan) * 0.1;
    lift = calm ? dy : lift + (dy - lift) * 0.1;
    const aspect = camera.aspect;
    const target = anchors[a.focus];
    const drift = calm ? 0 : Math.sin(t * 0.52);
    const speaking = a.speaker !== undefined;
    const full = Math.max(990, 1700 / aspect);
    // Reverse onto the speaker. Move the camera with their mark so
    // the painted beak and the performer's eyeline never coincide.
    const seat = a.speaker === 7 ? 1 : -1;
    const dolly = calm ? 0 : Math.exp(-age * 1.8) * 0.055;
    const sceneHeight = speaking
      ? Math.min(1030, 1270 / aspect) * (1 + dolly)
      : a.zoom
        ? Math.min(762, 1020 / aspect)
        : full;
    const push = calm || !target || speaking || a.zoom ? 0 : Math.max(0, 1 - age / 2.5) ** 2;
    const offset = target ? (target[0] - 750) * 0.28 * push : 0;
    const tx = speaking
      ? seat * sceneHeight * aspect * 0.158
      : a.zoom
        ? pan * (750 - sceneHeight * aspect * 0.39)
        : offset + pan * 13;
    const ty = speaking
      ? -Math.max(20, (1030 - sceneHeight) * 0.46)
      : a.zoom
        ? lift * (425 - sceneHeight * 0.37)
        : lift * 6;
    const depth = (sceneHeight * (1 - 0.19 * push)) / (2 * Math.tan((16 * Math.PI) / 180));
    camera.position.set(tx + drift * 39 + pan * 56, ty + 55 + lift * 25, depth);
    camera.lookAt(tx, ty, 0);
    set.animate(t, a, age, calm);
    for (const [id, { mount, body }] of performers) {
      mount.visible = a.speaker === id;
      if (!mount.visible) continue;
      const sign = id === 7 ? -1 : 1;
      const factor = 1 - 425 / depth;
      const scale = factor * Math.min(sceneHeight / 742, (sceneHeight * aspect) / 1285);
      mount.position.set(
        tx - sign * sceneHeight * aspect * 0.27 * factor,
        ty - sceneHeight * (aspect < 1.2 ? 0.253 : 0.209) * factor,
        425,
      );
      mount.scale.set(scale * sign, scale, scale);
      body.pose(t, Math.max(0, age - 0.08), pan * 0.4 * sign, calm);
      if (!calm) {
        body.wing.rotation.x += 0.32 * Math.sin(Math.min(Math.PI, age * 2));
        body.head.rotation.z += 0.08 * Math.sin(Math.min(Math.PI, age * 4));
      }
    }
    gl.render(scene, camera);
    if (!visible) {
      visible = true;
      ready(true);
    }
  }
  function resize() {
    if (!live || suspended) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (w < 2 || h < 2) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const scale = Math.min(devicePixelRatio || 1, 2, 1600 / w);
    gl.setSize(w * scale, h * scale, false);
    last = -100;
    cancelAnimationFrame(handle);
    tick(performance.now());
  }
  const lost = (event: Event) => {
    event.preventDefault();
    suspended = true;
    visible = false;
    cancelAnimationFrame(handle);
    ready(false);
  };
  const restore = () => {
    suspended = false;
    resize();
  };
  host.addEventListener('webglcontextlost', lost);
  host.addEventListener('webglcontextrestored', restore);
  document.addEventListener('visibilitychange', resize);
  host.addEventListener('pointermove', point);
  host.addEventListener('pointerdown', point);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  return () => {
    live = false;
    cancelAnimationFrame(handle);
    host.removeEventListener('webglcontextlost', lost);
    host.removeEventListener('webglcontextrestored', restore);
    document.removeEventListener('visibilitychange', resize);
    host.removeEventListener('pointermove', point);
    host.removeEventListener('pointerdown', point);
    observer.disconnect();
    performers.forEach(({ mount, body }) => {
      scene.remove(mount);
      body.dispose();
    });
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        o.geometry.dispose();
        o.material.dispose();
        if (o instanceof T.InstancedMesh) o.dispose();
      }
    });
    textures.forEach((tex) => tex.dispose());
    gl.dispose();
  };
}
