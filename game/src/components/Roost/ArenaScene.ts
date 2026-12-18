import * as T from 'three';
import { tableSet } from '../Board3D/silversmith';
import { webglAvailable } from '../Board3D/webgl';
import { prefersCalm, motionScale } from '../../settings';
import { makeSeals } from './ArenaSeals';
import { weather } from './ArenaWeather';
import { hazards } from './ArenaHazard';
import { pennants } from './Pennants';
import { fracture } from './ArenaBreak';
import { fittings, districts } from './ArenaDistrict';
import { hardwareDetail, profiles, monitor, preference, qualityListener, type Detail } from './ArenaQuality';
import { arenaFx } from './ArenaFx';
import { makeFloor, districtLight, type FloorOptions } from './ArenaFloor';
import { ornaments } from './ArenaOrnaments';
import { RAIL, DEPTH, frameArena, squareAt, projectCell } from './ArenaProjection';
import type { ArenaProps } from './Arena';
import type { Battle } from './types';

interface Flight {
  group: T.Group;
  to: T.Vector3;
  from: T.Vector3;
  event: 'stride' | 'switch' | 'spawn' | 'fade' | 'hit' | 'idle';
  size: number;
  selected: boolean;
}

function table(scene: T.Scene, canvas: HTMLCanvasElement, w: number, h: number, d: number) {
  const { gloss, casing, metal } = districts[d];
  const hardware = fittings(d, w, h);

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const surface = new T.Mesh(
    new T.PlaneGeometry(w + 2 * RAIL, h + 2 * RAIL),
    new T.MeshPhongMaterial({
      map: texture,
      alphaTest: 0.45,
      shininess: gloss,
      specular: gloss > 70 ? 0x504452 : 0x252025,
    }),
  );
  surface.receiveShadow = true;
  surface.rotation.x = -Math.PI / 2;
  const box = new T.BoxGeometry();
  const steel = new T.MeshPhongMaterial({ color: casing, shininess: 26 });
  const brass = new T.MeshPhongMaterial({ color: metal, shininess: 45 });
  const frame = new T.Group();
  frame.add(surface, hardware);
  for (const [y, depth, overhang] of [
    [-DEPTH / 2 - 0.006, DEPTH - 0.012, 0],
    [-0.051, 0.041, 0.022],
    [-DEPTH + 0.037, 0.045, 0.009],
  ]) {
    for (const side of [-1, 1]) {
      const width = w + 2 * (RAIL + overhang),
        height = h + 2 * (RAIL + overhang);
      const material = overhang ? brass : steel;
      const front = new T.Mesh(box, material),
        edge = new T.Mesh(box, material);
      front.position.set(0, y, side * (height / 2 - 0.13));
      edge.position.set(side * (width / 2 - 0.13), y, 0);
      front.scale.set(width, depth, 0.26);
      edge.scale.set(0.26, depth, height - 0.52);
      frame.add(front, edge);
    }
  }
  const chasms = new T.Group();
  frame.add(chasms);
  scene.add(frame);
  function pits(b: Battle) {
    chasms.clear();
    for (const at of b.holes) {
      const center = squareAt(at, w, h);
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const neighbour = at + dz * w + dx;
        if ((dx === 0 || Math.floor(at / w) === Math.floor(neighbour / w)) && b.holes.includes(neighbour))
          continue;
        const wall = new T.Mesh(box, steel);
        wall.scale.set(dx ? 0.034 : 1, DEPTH, dx ? 1 : 0.034);
        wall.position.set(center.x + dx * 0.514, -DEPTH / 2 - 0.001, center.z + dz * 0.514);
        chasms.add(wall);
      }
    }
  }
  return {
    texture,
    pits,
    dispose() {
      scene.remove(frame);
      hardware.geometry.dispose();
      hardware.material.dispose();
      surface.geometry.dispose();
      surface.material.dispose();
      texture.dispose();
      box.dispose();
      steel.dispose();
      brass.dispose();
    },
  };
}

function theatre(gl: T.WebGLRenderer, camera: T.PerspectiveCamera, canvas: HTMLCanvasElement, b: Battle) {
  const scene = new T.Scene();
  const set = tableSet(scene, b.spec.finish);
  const district = b.spec.district;
  set.light([1, 3, 4, 5, 7, 8].includes(district));
  gl.shadowMap.type = T.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  const atmosphere = weather(scene, district, b.w, b.h);
  const warnings = hazards(scene);
  const shards = fracture(scene);
  const flags = b.spec.goal === 'turf' ? pennants(scene) : undefined;
  const bossLight = new T.PointLight(0xff2845, 0, 3.9);
  scene.add(bossLight);
  let kick = 0;
  let priorPpu: number | undefined;

  const decor = ornaments(set);
  const board = table(scene, canvas, b.w, b.h, district);
  const actors = new T.Group();
  actors.matrixAutoUpdate = false;
  const fx = arenaFx(scene);
  const focus = new T.PointLight(0xffc065, 0, 2.87);
  const ambience = new T.DirectionalLight(districtLight[b.spec.district] ?? '#f9b171', 0.48);
  ambience.position.set(-3, 2, -3);
  scene.add(actors, focus, ambience);
  const ring = new T.Mesh(new T.TorusGeometry(0.411, 0.025, 6, 46), new T.MeshBasicMaterial({ color: 0xffeda0 }));
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  const units = new Map<number, T.Group>();
  let prior: Battle | undefined;
  let flights: Flight[] = [];
  let animation = 0;
  let lane: { prop: T.Mesh; start: T.Vector3; end: T.Vector3 } | null = null;
  function hazard(previous?: Battle) {
    if (lane) scene.remove(lane.prop);
    lane = null;
    if (previous?.phase !== 'enemy' || !previous.danger.length) return;
    const type = previous.storm?.startsWith('Express train') ? 'train' : previous.hazard;
    if (type !== 'sweep' && type !== 'train') return;
    const prop = decor.make(type === 'sweep' ? 'broom' : 'train');
    const start = position(Math.min(...previous.danger)),
      end = position(Math.max(...previous.danger));
    // A short express can end in the middle of the board. Rise out
    // of the track there instead of clipping pieces on safe squares.
    if (type !== 'train' || !previous.spec.material) {
      start.x -= 1.13;
      end.x += 1.13;
    }
    lane = { prop, start, end };
    scene.add(prop);
  }

  function position(at: number) {
    return squareAt(at, b.w, b.h);
  }
  function animate(ms: number) {
    let busy = false;
    if (lane) {
      const u = Math.min(1, ms / 480);
      const { prop, start, end } = lane;
      prop.position.lerpVectors(start, end, u);
      prop.position.y = 0.15 + 0.11 * Math.sin(Math.PI * u);
      prop.rotation.y = -0.11 * Math.sin(Math.PI * u);
      prop.scale.setScalar(Math.min(1, u * 6, (1 - u) * 6));
      prop.visible = u < 1;
      busy = prop.visible;
    }
    for (const { group, to, from, event, size, selected } of flights) {
      const stride = Math.min(1, ms / 232);
      let scale = size;
      group.visible = true;
      group.position.copy(to);
      group.rotation.z = 0;
      if (event === 'stride' && stride < 1) {
        const t = stride * stride * (3 - 2 * stride);
        group.position.lerpVectors(from, to, t);
        group.position.y += Math.sin(t * Math.PI) * 0.63;
        group.rotation.z = -Math.sign(to.x - from.x) * Math.sin(t * Math.PI * 2) * 0.093;
        busy = true;
      } else if (event === 'switch' && ms < 430) {
        const u = ms / 430;
        // The new side is visible immediately. Bow and settle under the seal.
        const arc = Math.sin(u * Math.PI);
        group.position.y += 0.21 * arc;
        group.rotation.z = -0.24 * Math.sin(2 * Math.PI * u) * arc;
        scale *= 1 + 0.16 * arc;
        busy = true;
      } else if (event === 'spawn' && ms < 290) {
        scale *= Math.max(0.01, 1 - (1 - ms / 290) ** 3);
        group.position.y += 0.44 * (1 - ms / 290);
        busy = true;
      } else if (event === 'fade') {
        if (ms >= 270) {
          group.visible = false;
          continue;
        }
        const t = Math.max(0, (ms - 123) / 147);
        scale *= 1 - t * t;
        group.position.y += 0.19 * t;
        group.rotation.z = t * 1.55;
        busy = true;
      } else if (event === 'hit' && ms < 356) {
        const t = Math.max(0, (ms - 133) / 223);
        group.rotation.z = Math.sin(13 * t) * (1 - t) * 0.25;
        busy = true;
      }
      group.scale.setScalar(scale);
      if (selected) group.position.y += 0.078;
    }
    const debris = shards.tick(ms);
    return fx.tick(ms) || busy || debris;
  }
  function draw(
    options: FloorOptions,
    calm: boolean,
    angle: number,
    refresh: boolean,
    quality: Detail,
    speed: number,
  ) {
    const battle = options.battle;
    // Use an oblique projection for figures in Top view. Their feet stay on
    // the exact tap grid while crowns, horses and mitres show their profiles.
    actors.matrix.makeShear(0, 0, 0, angle === 0 ? -0.31 : 0, 0, 0);
    actors.matrixWorldNeedsUpdate = true;
    const time = calm || quality === 'Battery' ? 0 : performance.now() * 0.001;
    const shadowChange = gl.shadowMap.enabled !== profiles[quality].shadows;
    gl.shadowMap.enabled = profiles[quality].shadows;
    atmosphere.tick(time, quality, calm, !!battle.storm);
    const monarch = battle.bossPhase === 2 ? battle.units.find((u) => u.boss && !u.hidden) : undefined;
    bossLight.intensity = monarch ? 2.75 + 0.7 * Math.sin(time * 5) : 0;
    if (monarch) {
      bossLight.position.copy(position(monarch.at));
      bossLight.position.y = 0.93;
    }
    ambience.color.set(battle.storm ? '#ff355f' : districtLight[district]);
    ambience.intensity = (battle.storm ? 1.19 : 0.89) + 0.072 * Math.sin(time);

    const pos = options.selected === null ? null : position(options.selected);
    ring.visible = !!pos;
    if (pos) {
      focus.position.copy(pos);
      focus.position.y = 1.16;
      ring.position.copy(pos);
      ring.position.y = 0.067;
    }
    focus.intensity = pos ? 1.23 : 0;
    if (refresh) {
      // Three allocates immutable texture storage. Changing quality resizes
      // the source canvas, so release the old allocation before uploading.
      if (priorPpu !== undefined && priorPpu !== options.ppu) board.texture.dispose();
      priorPpu = options.ppu;
      board.texture.needsUpdate = true;
    }
    const next = prior?.seq !== battle.seq;
    const actorsChanged = battle !== prior;
    if (actorsChanged) {
      actors.clear();
      units.clear();
      flights = [];
      board.pits(battle);
      for (const at of battle.bread) {
        if (battle.units.some((u) => u.at === at) || battle.danger.includes(at)) continue;
        const reward = decor.make('bread');
        reward.position.copy(position(at));
        reward.rotation.y = 0.55;
        actors.add(reward);
      }
      for (const [index, value] of Object.entries(battle.terrain)) {
        if (value === 'wall') {
          const obstacle = decor.make('wall');
          obstacle.position.copy(position(+index));
          actors.add(obstacle);
        }
      }
      for (const u of battle.units) {
        const group = decor.fighter(u, battle.turn <= (battle.royalUntil ?? 0), battle.bossPhase, battle.charged);
        const prev = prior?.units.find((p) => p.id === u.id);
        actors.add(group);
        units.set(u.at, group);
        const hit = battle.fx.some((f) => f.type === 'strike' && f.at === u.at);
        flights.push({
          group,
          from: position(prev?.at ?? u.at),
          to: position(u.at),
          size: 1,
          selected: false,
          event: !prev ? 'spawn' : prev.at !== u.at ? 'stride' : prev.enemy !== u.enemy ? 'switch' : hit ? 'hit' : 'idle',
        });
      }
      for (const u of prior?.units ?? []) {
        if (battle.units.some((v) => v.id === u.id)) continue;
        const group = decor.fighter(u, false, prior?.bossPhase, prior?.charged);
        actors.add(group);
        flights.push({ group, from: position(u.at), to: position(u.at), event: 'fade', size: 1, selected: false });
      }
    }
    for (const flight of flights) {
      flight.selected = options.selected !== null && units.get(options.selected) === flight.group;
      flight.size = flight.group.children.length > 1 ? 0.872 : 0.85;
      // At high tilt keep neighbouring bases clear of the nearer ranks.
      if (angle > 36) flight.size -= 0.045;
    }
    if (next) {
      hazard(prior);
      warnings.begin(battle, prior);
      const shattered = shards.begin(battle, prior);
      kick =
        battle.phase === 'won' || shattered || battle.fx.some((f) => f.cue === 'bossPhase' || f.type === 'mayhem')
          ? 1
          : battle.fx.some((f) => f.type === 'boom')
            ? 0.66
            : battle.fx.some((f) => f.type === 'strike')
              ? 0.32
              : 0;
      fx.begin(battle);
      animation = performance.now();
    }
    prior = battle;
    const ms = calm ? 1000 : Math.max(0, (performance.now() - animation) / speed);
    const moving = animate(ms);
    const raising = flags?.tick(battle, time, ms, angle === 0);
    const attacking = warnings.tick(time, ms);
    if (gl.shadowMap.enabled && (refresh || shadowChange || moving || ms < 650)) gl.shadowMap.needsUpdate = true;
    // A brief dolly on impact. Return the camera to the exact tactical projection
    // before seals, square hit tests or subsequent frames use it.
    const impact = ms - (battle.fx.some((f) => f.type === 'move') ? 113 : 0);
    const recoil = impact < 0 ? 0 : kick * Math.max(0, 1 - impact / 362) ** 2;
    if (recoil > 0) {
      const pos = camera.position.clone();
      camera.position.multiplyScalar(1 - 0.014 * recoil);
      camera.position.x += 0.042 * recoil * Math.sin(ms * 0.061);
      gl.render(scene, camera);
      camera.position.copy(pos);
      camera.updateMatrixWorld();
    } else gl.render(scene, camera);
    return moving || !!raising || attacking || recoil > 0;
  }
  function pick(x: number, y: number) {
    const raycaster = new T.Raycaster();
    raycaster.setFromCamera(new T.Vector2(x, y), camera);
    let distance = Infinity,
      owner: null | number = null;
    for (const [square, model] of units) {
      const hit = raycaster.intersectObject(model, true)[0];
      if (hit && hit.distance < distance) {
        distance = hit.distance;
        owner = square;
      }
    }
    return owner;
  }
  return {
    draw,
    pick,
    dispose() {
      atmosphere.dispose();
      warnings.dispose();
      shards.dispose();
      flags?.dispose();
      board.dispose();
      decor.dispose();
      fx.dispose();
      set.dispose();
      ring.material.dispose();
      ring.geometry.dispose();
      scene.clear();
      gl.dispose();
    },
  };
}

/** One renderer per encounter. Selection changes update the tabletop while
 * the camera, model cache and in-flight animations remain intact. */
export function mountArena(host: HTMLDivElement, initial: ArenaProps, onFailure: () => void) {
  let props = initial;
  let canvas = document.createElement('canvas');
  let gl: T.WebGLRenderer | undefined;
  if (initial.settings.board3d && webglAvailable()) {
    try {
      gl = new T.WebGLRenderer({ antialias: true, alpha: true, canvas, powerPreference: 'low-power' });
    } catch {
      // Failed GL initialisation may have already claimed the first canvas.
      canvas = document.createElement('canvas');
    }
  }
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 100);
  const initialDetail = hardwareDetail(gl?.getContext());
  let adaptive = monitor(initialDetail);
  let mode = preference();
  let detail = mode === 'Auto' ? adaptive.detail() : mode;
  let idle = 0,
    priorActive = 0;

  const floor = makeFloor(() => {
    dirty = true;
    request();
  });
  const mounted = gl ? theatre(gl, camera, floor.canvas, initial.battle) : null;
  const flat = gl ? null : canvas.getContext('2d');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.arenaRenderer = gl ? 'three' : 'flat';
  host.prepend(canvas);
  const seals = makeSeals(host);
  let width = 0,
    height = 0,
    tilt = -1;
  let id = 0,
    dirty = true,
    layout = true,
    disposed = false;
  const { w, h } = initial.battle;
  function lost(e: Event) {
    e.preventDefault();
    if (!disposed) onFailure();
  }
  canvas.addEventListener('webglcontextlost', lost);
  function reframe(angle: number) {
    width = host.clientWidth;
    height = host.clientHeight;
    tilt = angle;
    frameArena(camera, w, h, width, height, tilt);
    canvas.dataset.detail = mounted ? detail : 'Flat';
    canvas.dataset.climate = districts[initial.battle.spec.district].climate;
    if (gl) {
      const profile = profiles[detail];
      gl.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, profile.dpr, profile.width / width, profile.height / height),
      );
      gl.setSize(width, height, false);
    } else {
      const first = projectCell(camera, 0, w, h, width, height);
      canvas.style.left = first.left - RAIL * first.width + 'px';
      canvas.style.top = first.top - RAIL * first.height + 'px';
      canvas.style.width = (w + RAIL * 2) * first.width + 'px';
      canvas.style.height = (h + RAIL * 2) * first.height + 'px';
    }
    for (const el of host.querySelectorAll<HTMLButtonElement>('[data-square]')) {
      const rect = projectCell(camera, +el.dataset.square!, w, h, width, height);
      Object.assign(el.style, {
        left: rect.left + 'px',
        top: rect.top + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px',
        clipPath: rect.clipPath,
      });
    }
    layout = false;
  }
  function render() {
    id = 0;
    if (disposed || document.hidden || !host.clientWidth || !host.clientHeight) return;
    const now = performance.now();
    if (priorActive && mode === 'Auto' && adaptive.sample(now - priorActive)) {
      detail = adaptive.detail();
      layout = dirty = true;
    }
    const angle = mounted ? props.tilt : 0;
    if (layout || width !== host.clientWidth || height !== host.clientHeight || angle !== tilt) reframe(angle);
    const { battle, selected, settings } = props;
    const options = {
      battle,
      selected,
      coordinates: settings.showCoordinates,
      contrast: settings.highContrast,
      legal: settings.showLegalMoves || selected === null ? props.legal : [],
      flat: !!flat,
      ppu: flat ? 136 : profiles[detail].ppu,
    };
    const refresh = dirty;
    if (dirty) {
      floor.paint(options);
      if (flat) {
        canvas.width = floor.canvas.width;
        canvas.height = floor.canvas.height;
        flat.drawImage(floor.canvas, 0, 0);
      }
      dirty = false;
    }
    const calm = !!props.paused || settings.reduceMotion || prefersCalm();
    const casting = seals.render(battle, camera, width, height, calm, motionScale(settings.animationSpeed));
    const active =
      mounted?.draw(options, calm, tilt, refresh, detail, motionScale(settings.animationSpeed)) || casting;
    priorActive = active && mounted ? now : 0;
    if (active) request();
    else if (mounted && !calm && profiles[detail].fps)
      idle = window.setTimeout(request, 1000 / profiles[detail].fps);
  }
  function request() {
    window.clearTimeout(idle);
    if (!id && !disposed) id = requestAnimationFrame(render);
  }
  function update(next: ArenaProps) {
    const a = props,
      b = next;
    props = b;
    if (
      a.paused !== b.paused ||
      a.selected !== b.selected ||
      a.battle !== b.battle ||
      a.settings !== b.settings ||
      a.legal.join() !== b.legal.join() ||
      a.tilt !== b.tilt
    ) {
      dirty = true;
      request();
    }
  }
  const unlisten = qualityListener(() => {
    mode = preference();
    adaptive = monitor(initialDetail);
    detail = mode === 'Auto' ? adaptive.detail() : mode;
    layout = dirty = true;
    priorActive = 0;
    request();
  });
  const resume = () => {
    priorActive = 0;
    request();
  };
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  motion?.addEventListener?.('change', resume);
  document.addEventListener('visibilitychange', resume);
  const resize = new ResizeObserver(request);
  resize.observe(host);
  render();
  return {
    update,
    pick(clientX: number, clientY: number) {
      const rect = host.getBoundingClientRect();
      return (
        mounted?.pick(
          ((clientX - rect.left) * 2) / rect.width - 1,
          1 - ((clientY - rect.top) * 2) / rect.height,
        ) ?? null
      );
    },
    dispose() {
      disposed = true;
      if (id) cancelAnimationFrame(id);
      motion?.removeEventListener?.('change', resume);
      document.removeEventListener('visibilitychange', resume);
      unlisten();
      window.clearTimeout(idle);
      resize.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      mounted?.dispose();
      floor.dispose();
      seals.dispose();
      canvas.remove();
    },
  };
}
