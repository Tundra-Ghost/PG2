import * as T from 'three';
import { tableSet } from '../Board3D/silversmith';
import { type Kind, size } from './movement';

export type Actor = { kind: Kind; at: number; echo?: boolean };
export type Snapshot = { actors: Actor[]; walls: number[]; reduced: boolean };
const point = (to: number) => new T.Vector3((to % size) - 2.5, 0, Math.floor(to / size) - 2.5);

// One static lacquer floor and one material pass for all its seams. The
// shadows also fall on the empty squares when the three voices cross.
function inlay() {
  const canvas = document.createElement('canvas');
  const tile = 160;
  canvas.width = canvas.height = tile * size;
  const g = canvas.getContext('2d')!;
  let seed = 72313;
  const next = () => (seed = Math.imul(seed, 48271) >>> 0) / 0x100000000;
  for (let i = 0; i < size * size; i++) {
    const x = i % size,
      y = Math.floor(i / size),
      ivory = (x + y) % 2 === 0;
    g.save();
    g.translate(x * tile, y * tile);
    g.beginPath();
    g.rect(0, 0, tile, tile);
    g.clip();
    const shine = g.createLinearGradient(0, 0, tile * 0.7, tile);
    shine.addColorStop(0, ivory ? '#ead5ae' : '#374659');
    shine.addColorStop(1, ivory ? '#bd9b77' : '#1a2332');
    g.fillStyle = shine;
    g.fillRect(0, 0, tile, tile);
    for (let j = 0; j < 68; j++) {
      g.strokeStyle = j % 2 ? '#d8ddff12' : '#221a430b';
      g.lineWidth = next() ** 3 * 4 + 0.5;
      g.beginPath();
      let a = next() * 2 * tile;
      g.moveTo(a, 0);
      for (let step = 0; step < tile; step += 4) {
        a += next() * 13 - 9;
        g.lineTo(a, step);
      }
      g.stroke();
    }
    for (let j = 0; j < 2100; j++) {
      g.fillStyle = next() < 0.5 ? '#fffde115' : '#1b1c2d14';
      g.fillRect(next() * tile, next() * tile, 1 + next() * 2, 1 + next() * 1.3);
    }
    g.lineWidth = 2;
    g.strokeStyle = '#0f0a1488';
    g.strokeRect(1, 1, tile - 2, tile - 2);
    g.strokeStyle = '#fff2ca77';
    g.beginPath();
    g.moveTo(2, tile);
    g.lineTo(2, 2);
    g.lineTo(tile, 2);
    g.stroke();
    g.fillStyle = ivory ? '#483021ad' : '#c3d3ee95';
    g.font = '600 24px Georgia, serif';
    g.fillText(String.fromCharCode(97 + x) + (size - y), 8, 29);
    g.restore();
  }
  const skin = new T.CanvasTexture(canvas);
  skin.colorSpace = T.SRGBColorSpace;
  skin.anisotropy = 2;
  return skin;
}

export function mount(canvas: HTMLCanvasElement, initial: Snapshot, failed: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  // Board.module.css uses the same orthographic aperture. Never fit to a
  // stale screen size during rotation or move the touch grid with a pawn.
  const camera = new T.OrthographicCamera(-3.24, 3.24, 3.21, -2.97, 0.2, 26);
  camera.position.set(0, 9, Math.sqrt(19));
  camera.lookAt(0, 0, 0);
  const set = tableSet(scene);
  const skin = inlay();
  const oak = new T.MeshPhongMaterial({ color: 0x321c21, shininess: 24 });
  const brass = new T.MeshPhongMaterial({ color: 0xc28a49, shininess: 46, specular: 0xffdeab });
  const slate = new T.MeshPhongMaterial({ map: skin, shininess: 15, specular: 0x1c1925 });
  const dark = new T.MeshPhongMaterial({ color: 0x18233a, shininess: 22, specular: 0x343e6d });
  const echoGlass = [0x56c3ea, 0xb79afa].map(
    (color) =>
      new T.MeshPhongMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.73,
        shininess: 80,
        side: T.FrontSide,
      }),
  );
  const box = new T.BoxGeometry();
  const surface = new T.PlaneGeometry(6, 6);
  const tile = new T.Mesh(surface, slate);
  tile.rotation.x = -Math.PI / 2;
  tile.receiveShadow = true;
  scene.add(tile);
  const cube = (
    parent: T.Object3D,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    const m = new T.Mesh(box, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  };
  cube(scene, oak, 0, -0.19, 0, 6.4, 0.32, 6.4);
  cube(scene, brass, 0, -0.147, 0, 6.435, 0.046, 6.435);
  cube(scene, dark, 0, -0.04, 0, 6.36, 0.023, 6.36);
  for (const side of [-1, 1]) {
    for (const width of [3.025, 3.15]) {
      cube(scene, brass, width * side, 0.005, 0, 0.035, 0.04, 2 * width);
      cube(scene, brass, 0, 0.005, width * side, 2 * width, 0.04, 0.035);
    }
  }
  const pillars = new T.Group();
  scene.add(pillars);
  let walls: number[] | undefined;
  const models = new Map<string, T.Mesh>();
  let inactive = false;
  let frame: number | undefined;
  let state: Snapshot = initial;
  function cancel() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }
  function render() {
    if (!inactive && !document.hidden) renderer.render(scene, camera);
  }
  function setBoard(snapshot: Snapshot) {
    if (inactive) return;
    cancel();
    state = snapshot;
    if (walls !== snapshot.walls) {
      walls = snapshot.walls;
      pillars.clear();
      for (const at of walls) {
        const { x, z } = point(at);
        cube(pillars, dark, x, 0.124, z, 0.93, 0.25, 0.93).castShadow = true;
        cube(pillars, brass, x, 0.25, z, 0.88, 0.014, 0.88);
        cube(pillars, oak, x, 0.27, z, 0.817, 0.04, 0.817);
      }
    }
    const moving: { mesh: T.Mesh; from: T.Vector3; to: T.Vector3; arc: number }[] = [];
    const used = new Set<string>();
    snapshot.actors.forEach(({ kind, echo, at }, i) => {
      const key = kind + (echo ? '-echo' : '');
      used.add(key);
      let mesh = models.get(key);
      const to = point(at);
      if (!mesh) {
        mesh = set.make(kind, true);
        if (echo) {
          mesh.material = echoGlass[i % 2];
          mesh.castShadow = false;
        }
        mesh.scale.setScalar(echo ? 0.71 : 1.04);
        if (kind === 'knight') mesh.rotation.y = -0.49;
        mesh.position.copy(to);
        scene.add(mesh);
        models.set(key, mesh);
      }
      if (mesh.position.distanceToSquared(to) > 0.001 && !snapshot.reduced && !document.hidden) {
        moving.push({ mesh, from: mesh.position.clone(), to, arc: kind === 'knight' ? 0.56 : 0.19 });
      } else mesh.position.copy(to);
    });
    for (const [key, mesh] of models)
      if (!used.has(key)) {
        scene.remove(mesh);
        models.delete(key);
      }
    if (!moving.length) {
      render();
      return;
    }
    const start = performance.now();
    function fly(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / 310));
      for (const { mesh, from, to, arc } of moving) {
        mesh.position.lerpVectors(from, to, t * t * (3 - 2 * t));
        mesh.position.y += 4 * t * (1 - t) * arc;
      }
      render();
      frame = t < 1 && !inactive ? requestAnimationFrame(fly) : undefined;
    }
    fly(start);
  }
  function resize() {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * scale),
      h = Math.round(canvas.clientHeight * scale);
    if (!w || !h || inactive) return;
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    render();
  }
  function hide() {
    if (document.hidden) cancel();
    else setBoard(state);
  }
  function lost(e: Event) {
    e.preventDefault();
    inactive = true;
    cancel();
    failed();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  canvas.addEventListener('webglcontextlost', lost);
  document.addEventListener('visibilitychange', hide);
  resize();
  setBoard(initial);
  return {
    setBoard,
    dispose() {
      inactive = true;
      cancel();
      canvas.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', hide);
      watcher.disconnect();
      set.dispose();
      for (const o of [box, surface, skin, brass, dark, oak, slate, ...echoGlass]) o.dispose();
      renderer.dispose();
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    },
  };
}
