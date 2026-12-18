import * as T from 'three';
import { webglAvailable } from '../Board3D/webgl';
import { miniature, type Miniature } from './Miniature';
import { isBelfryMoment, type BelfryMoment } from './BelfryCues';
import { miniatureStage } from './MiniatureSet';
import type { Moment } from './winter/direction';
import { cast } from './CastData';
import { actor } from './CastModel';
import { mouth } from './CastVoice';
import { ease, gesture, type Cut, type Prop } from './CinemaCues';
import { stageProp, furniture, plumage, illumination } from './CinemaSet';
import { districtTexture } from './ArenaArt';

const colors = [
  0xffb158, 0x53e3ad, 0xff9a52, 0xeb47f0, 0xaca8ff, 0xff3f36, 0x4cfaec, 0x639aff, 0xbcf172, 0xfad27f,
];

// Leave room for the beak of the bird on the back rail. Its body sits
// slightly behind its mark so its bill does not intersect the front rank.
const railOffset = 100;
const railDepth = -405;
const railX = (id: number) => (id >= 8 ? 105 : -105);
const perch = (aspect: number, three: boolean) =>
  T.MathUtils.clamp(321 + 64 * (aspect - 1), 312, 411) + (three ? railOffset : 0);

function performer(id: number, map: T.Texture) {
  const rig = cast(id);
  const mount = new T.Group();
  const model = actor(mount, rig, map, true);
  const fan = plumage(rig.accent);
  model.chest.add(fan);
  fan.position.set(-157, 130, 144);
  // A brass-edged cape conceals the base of the sculpted bust when a bird
  // takes flight. It follows the breastbone, not the screen.
  const cape = new T.Mesh(
    new T.CylinderGeometry(222, 165, 160, 21),
    new T.MeshPhongMaterial({ color: 0x13162a, specular: 0x322c26 }),
  );
  cape.scale.z = 0.51;
  cape.position.set(0, -93, 0);
  model.chest.add(cape);
  const fix = (cut: Cut, elapsed: number, calm: boolean, aspect: number) => {
    const i = cut.marks.indexOf(id);
    mount.visible = cut.visible.includes(id);
    if (!mount.visible) return;
    const talking = cut.speaker === id;
    const t = calm ? 0 : cut.start + elapsed;
    const motion = gesture(cut.shot.action, cut.shot.seconds, elapsed, talking, calm);
    const side = i === 2 || cut.marks.length === 1 ? 0 : i === 0 ? -1 : 1;
    const face = side === 0 ? (id >= 8 ? -1 : 1) : -side;
    const width = perch(aspect, cut.marks.length === 3);
    const x = (i === 2 ? railX(id) : side * width) + face * motion.x;
    const z = i === 2 ? railDepth : talking ? 25 : -16;
    mount.position.set(x, motion.y + (i === 2 ? 32 : 0), z);
    mount.scale.set(face, 1, 1);
    mount.rotation.y = -face * (0.08 + 0.049 * motion.stride);
    model.pose(t, Infinity, 0, calm, talking ? mouth(cut.notes, elapsed) : 0);
    model.head.rotation.z += motion.pitch;
    model.chest.rotation.z += motion.tilt;
    model.head.position.x += motion.extend;
    model.wing.rotation.x += motion.wing * 0.45;
    model.coat.emissiveIntensity = talking ? 1.07 : 0.69;
    model.coat.color.setScalar(talking || cut.speaker === -2 ? 0.99 : 0.5);
    fan.visible = motion.wing > 0.015;
    fan.rotation.set(-motion.wing * 0.55, 0, -0.25 - 1.15 * motion.wing);
    fan.scale.setScalar(Math.min(1, motion.wing * 2.6));
  };
  return { mount, fix, model };
}

/** Equal spacing in world coordinates preserves real depth and scale on dolly
 * moves. The two performers keep the same left/right screen relationship. */
export function frameShot(
  camera: T.PerspectiveCamera,
  cut: Cut,
  seconds: number,
  aspect: number,
  still: boolean,
) {
  const { shot, side } = cut;
  const portrait = shot.camera === 'close' || shot.camera === 'reverse';
  const handoff = portrait && cut.speaker >= 0 && !!cut.projection;
  const focus = (shot.camera === 'prop' && cut.prop) || handoff;
  const tight = portrait && !handoff;
  const orbit = shot.camera === 'orbit';
  const progress = still ? 0.5 : ease(seconds / shot.seconds);
  const pan = progress - 0.5;
  const three = cut.marks.length === 3;
  const width = perch(aspect, three);
  const margin = three ? 1450 : 1290;
  const shake = still
    ? 0
    : shot.action === 'strike'
      ? Math.exp(-14 * Math.abs(seconds - 0.43)) * 13 * Math.sin(seconds * 81)
      : 0;
  // Portrait phones reframe the two-shot around the gap between the beaks.
  let h = Math.max(shot.camera === 'wide' ? 884 : 792, Math.min(three ? 1480 : 1270, margin / aspect));
  let x = side * 22,
    y = 46 + Math.max(0, 1.43 - aspect) * 108,
    z = 0,
    yaw = (cut.index % 2 ? 1 : -1) * pan * 0.11;
  let pitch = 0.022;
  if (orbit) {
    yaw = pan * (three ? 0.19 : 0.45);
    pitch = 0.084 - 0.14 * progress;
  }
  if (shot.moment) {
    // Fit the miniature, including its top and near corners. No camera
    // motion in reduced mode, which uses the most descriptive single pose.
    x = 0;
    y = 0;
    z = 282;
    yaw = pan * 0.27;
    pitch = 0.28 - pan * 0.16;
    h = Math.max(360, 518 / aspect);
    if (shot.moment === 'hatBox') {
      pitch = 0.346 - pan * 0.345;
      yaw = -0.115 + pan * 0.373;
      h = Math.max(366, 451 / aspect);
      y = 5;
    } else if (shot.moment === 'chimeDrum') {
      pitch = 0.31 + pan * 0.178;
      yaw = 0.114 - pan * 0.477;
      h = Math.max(361, 465 / aspect);
      y = -6;
    } else if (shot.moment === 'fourCandles') {
      pitch = 0.105 - pan * 0.084;
      yaw = pan * 0.287;
      h = Math.max(392, 458 / aspect);
      y = 14;
    } else if (shot.moment === 'skySong') {
      pitch = -0.014 - pan * 0.244;
      yaw = 0.173 * pan;
      h = Math.max(508 + pan * 189, (529 + pan * 204) / aspect);
      y = 37 + pan * 78;
    } else if (shot.moment === 'suspended' || shot.moment === 'collapse' || shot.moment === 'topple') {
      h = Math.max(419, 533 / aspect);
      y = -11;
      pitch = shot.moment === 'topple' ? 0.173 - pan * 0.19 : 0.324 + pan * 0.16;
      yaw = 0.102 + pan * 0.24;
    } else if (shot.moment === 'bind' || shot.moment === 'unlock') {
      h = Math.max(h, 421);
      y = 8;
      pitch = 0.169 - pan * 0.134;
      yaw = pan * 0.226;
    } else if (shot.moment === 'circuit') {
      h = Math.max(h, 402);
      pitch = 0.597 + pan * 0.291;
      y = -27;
    } else if (shot.moment === 'tea') {
      h = Math.max(h, 403);
      pitch = 0.258 - pan * 0.25;
      y = 0;
    } else if (shot.moment === 'windows') {
      h = Math.max(h, 391);
      pitch = 0.113 - pan * 0.071;
      y = 12;
    } else if (shot.moment === 'berth' || shot.moment === 'listing' || shot.moment === 'bridge') {
      h = Math.max(413, 538 / aspect);
      y = -10;
      pitch = shot.moment === 'listing' ? 0.47 - pan * 0.18 : 0.219 - pan * 0.176;
      yaw = shot.moment === 'bridge' ? -0.49 - pan * 0.112 : pan * 0.29;
    } else if (shot.moment === 'waterline') {
      h = Math.max(h, 410);
      y = -5;
      pitch = 0.54 + pan * 0.54;
    } else if (shot.moment === 'rations' || shot.moment === 'depth') {
      h = Math.max(h, 388);
      y = 6;
      pitch = 0.17 - pan * 0.12;
    } else if (shot.moment === 'shoots') {
      h = Math.max(h, 378);
      pitch = 0.77 - pan * 0.49;
      y = -68;
    } else if (
      shot.moment === 'garden' ||
      shot.moment === 'signal' ||
      shot.moment === 'gates' ||
      shot.moment === 'vent'
    ) {
      h = Math.max(shot.moment === 'vent' ? 467 : 416, 533 / aspect);
      pitch = 0.262 - pan * 0.135;
      y = 6;
    } else if (shot.moment === 'windfall' || shot.moment === 'heartbeat' || shot.moment === 'widow') {
      h = Math.max(h, 397);
      y = 10;
      pitch = 0.173 - pan * 0.082;
    } else if (shot.moment === 'westDoor' || shot.moment === 'muster' || shot.moment === 'offDuty') {
      h = Math.max(h, 411);
      y = 13;
      pitch = 0.137 - pan * 0.09;
    } else if (shot.moment === 'needle' || shot.moment === 'testimony') {
      const moment = shot.moment === 'testimony' ? pan + 0.5 : pan - 0.5;
      h = Math.max(h, 393);
      pitch = 0.31 - moment * 0.112;
      y = 1;
      yaw = moment * 0.118;
    } else if (shot.moment === 'toll' || shot.moment === 'fitSeal' || shot.moment === 'memorial') {
      h = Math.max(shot.moment === 'fitSeal' ? 414 : 395, 544 / aspect);
      y = 13;
      pitch = 0.128 - pan * 0.08;
      yaw = shot.moment === 'fitSeal' ? 0.28 - pan * 0.38 : pan * 0.27;
    } else if (shot.moment === 'bill' || shot.moment === 'silver' || shot.moment === 'script') {
      h = Math.max(393, 551 / aspect);
      y = 11;
      pitch = 0.168 - pan * 0.125;
    } else if (shot.moment === 'shuffle' || shot.moment === 'landing' || shot.moment === 'curtain') {
      h = Math.max(h, 413);
      pitch = 0.228 - pan * 0.084;
      y = 7;
    } else if (shot.moment === 'doubleStep') {
      h = Math.max(h, 384);
      pitch = 0.253 - pan * 0.22;
    } else if (shot.moment === 'pharmacy' || shot.moment === 'bags' || shot.moment === 'ledger') {
      h = Math.max(h, 378);
      y = 8;
      pitch = 0.132 - pan * 0.066;
    } else if (shot.moment === 'forecast') {
      pitch = 0.5 - pan * 0.2;
      y = -34;
    } else if (shot.moment === 'fissure') {
      y = -28;
      pitch = 0.15;
    } else if (shot.moment === 'prices' || shot.moment === 'ticker' || shot.moment === 'zero') {
      pitch = 0.175 - pan * 0.12;
    } else if (shot.moment === 'freight') {
      y = -32;
      pitch = 0.32 - pan * 0.15;
    }
  } else if (tight) {
    // Lock framing to the eye line, leaving space in front of the bill.
    const subject = cast(cut.subject);
    x = side * (width - (subject.ex - 314) - (shot.camera === 'reverse' ? 58 : 91));
    y = 314 - subject.ey - 57 + Math.max(0, 1 - aspect) * 60;
    if (three && side === 0) {
      y += 32;
      x = railX(cut.subject);
      z = railDepth;
    }
    h = Math.max(557, 493 / Math.max(0.62, aspect));
    yaw = side * ((shot.camera === 'close' ? -0.085 : 0.105) + pan * 0.1);
    pitch = shot.camera === 'reverse' ? -0.033 : 0.042;
  } else if (focus) {
    // Silent inserts isolate the token. A spoken insert keeps its owner's
    // face in frame rather than framing a pair of headless coats.
    const solo = cut.speaker < 0;
    x = solo ? 0 : side * (width - 92) * 0.48;
    y = solo ? -28 : 56;
    z = 282;
    h = solo ? Math.max(337, 261 / aspect) : Math.max(558, (three ? 735 : 613) / Math.max(0.51, aspect));
    yaw = pan * (solo ? 0.53 : 0.27);
    pitch = solo ? 0.19 - pan * 0.16 : 0.09 - pan * 0.08;
  } else if (cut.marks.length === 1) {
    h = Math.max(741, 641 / aspect);
  }
  // At a panoramic aspect the horizontal angle of view is already wide.
  // Reduce travel to keep the outer corners inside the scenery.
  yaw *= Math.min(1, 2.2 / aspect);
  h *= 1.02 - pan * (shot.camera === 'wide' ? 0.16 : 0.085);
  const distance = h / (2 * Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)));
  camera.position.set(x + Math.sin(yaw) * distance, y + distance * pitch, z + Math.cos(yaw) * distance);
  camera.lookAt(x + shake, y + shake * 0.41, z);
}

export function moveProp(object: T.Group, cut: Cut, t: number, still: boolean) {
  const { prop, shot, side } = cut;
  const p = still ? 0.5 : ease(t / shot.seconds);
  const clock = still ? 0 : cut.start + t;
  const wobble = still ? 0 : Math.sin(clock * 2.7);
  const passing = shot.action === 'offer' ? 1 : shot.action === 'take' ? -1 : 0;
  const handoff = shot.camera === 'prop' || shot.camera === 'close' || shot.camera === 'reverse';
  // Leave room above the projector for the birds to lean and speak.
  // A spoken exchange stays low at both ends of its arc. Restore the full
  // size for the next silent insert, even on a rewind or a reduced-motion cut.
  const shared = cut.speaker >= 0 && !handoff;
  object.scale.setScalar(shared ? 0.82 : 1);
  let x = side * passing * (1 - p * 2) * (handoff ? 58 : 86);
  let y = (shared ? -41 : -17) + 7 * wobble;
  let rot = prop === 'feather' || prop === 'key' ? -0.42 : 0;
  if (prop === 'feather') {
    y += 38 * Math.sin(p * Math.PI);
    x += 24 * wobble;
    rot += wobble * 0.24;
  }
  if (prop === 'bell') rot = 0.34 * wobble;
  if (prop === 'broom') {
    rot = 0.61 + 0.39 * wobble;
    x += 38 * wobble;
  }
  if (prop === 'pear' && !still && cut.speaker < 0) {
    const fall = ease(t / 0.89);
    y += (1 - fall) * 300 + 33 * Math.sin(Math.PI * T.MathUtils.clamp((t - 0.89) / 0.42, 0, 1));
  }
  if ((prop === 'pawn' || prop === 'rook') && !still && cut.speaker < 0) {
    const slide = ease((p - 0.2) / 0.5);
    x += 145 * (slide - 0.5);
    y += 44 * Math.sin(slide * Math.PI);
  }
  if (prop === 'clock') {
    const hand = object.getObjectByName('secondHand');
    if (hand) hand.rotation.z = (-Math.PI / 30) * (Math.floor(clock) + ease((clock % 1) * 8));
  }
  if (shot.action === 'strike' && !still)
    y += 36 * Math.sin(Math.PI * T.MathUtils.clamp((t - 0.42) / 0.68, 0, 1));
  object.rotation.set(0.093 * Math.cos(clock * 1.9), 0.33 * Math.sin(clock * 1.28), rot);
  object.position.set(x, y, 280);
}

function motes(location: number) {
  const count = 144;
  const leaves = location === 0 || location === 8;
  const geo = new T.OctahedronGeometry(1);
  const mat = new T.MeshBasicMaterial({
    color: leaves ? 0xec9740 : 0xffeedb,
    transparent: true,
    opacity: leaves ? 0.68 : 0.61,
    depthWrite: false,
  });
  const mesh = new T.InstancedMesh(geo, mat, count);
  const node = new T.Object3D();
  mesh.frustumCulled = false;
  const update = (t: number) => {
    for (let j = 0; j < count; j++) {
      const fall = (j * 83 + t * (leaves ? 109 : 45) * (1 + (j % 9) / 17)) % 1350;
      node.position.set(
        ((j * 577) % 2641) - 1320 + 55 * Math.sin(t * 0.91 + j),
        965 - fall,
        ((j * 47) % 1600) - 1220,
      );
      const size = (j % 4 === 1 ? 1.8 : 1) * (leaves ? 4 : 1.6);
      node.scale.set(size, size * (leaves ? 2.1 : 1), size * 0.32);
      node.rotation.set(t * 1.31 + j, t * 2.32 + j * 3, j + Math.sin(t));
      node.updateMatrix();
      mesh.setMatrixAt(j, node.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, update };
}

export function createDirector(
  canvas: HTMLCanvasElement,
  cuts: Cut[],
  location: number,
  ready: (ok: boolean) => void,
) {
  if (!webglAvailable()) return;
  const gl = new T.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'low-power' });
  const context = gl.getContext();
  const debug = context.getExtension('WEBGL_debug_renderer_info');
  const software =
    debug && /swiftshader|llvmpipe|software/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(24, 1, 10, 13000);
  const key = new T.DirectionalLight(0xffe9cf, 1.45);
  key.position.set(0.36, 0.83, 1);
  const rim = new T.DirectionalLight(colors[location], 3.16);
  rim.position.set(-0.75, 0.6, -1);
  const glow = new T.PointLight(0xffbc55, 75000, 1170);
  const keyFill = new T.HemisphereLight(0xffecf9, 0x5d5687, 0.79);
  const light = illumination(location);
  scene.add(light.group);
  const dust = motes(location);
  const desk = furniture();
  const stage = cuts.some((c) => c.shot.moment) ? miniatureStage() : undefined;
  if (stage) scene.add(stage);
  scene.add(key, rim, glow, keyFill, desk, dust.mesh);
  scene.background = new T.Color(0x080e1b);
  const texture = districtTexture(location);
  const loader = new T.TextureLoader();
  const maps = new Map<string, T.Texture>();
  const actors: ReturnType<typeof performer>[] = [];
  const events = new Map<Moment, Miniature>();
  const special = new Set<BelfryMoment>();
  function addMoment(id: Moment, act: Miniature) {
    act.group.visible = false;
    events.set(id, act);
    scene.add(act.group);
  }
  for (const { shot } of cuts) {
    const id = shot.moment;
    if (!id || events.has(id)) continue;
    if (isBelfryMoment(id)) special.add(id);
    else addMoment(id, miniature(id));
  }
  const objects = new Map<Prop, T.Group>();
  for (const cut of cuts)
    if (cut.prop && !objects.has(cut.prop)) {
      const prop = stageProp(cut.prop);
      scene.add(prop);
      objects.set(cut.prop, prop);
    }
  let live = true,
    suspended = false,
    loaded = false;
  const blocked = () => {
    if (live) {
      live = false;
      ready(false);
    }
  };
  const lost = (event: Event) => {
    event.preventDefault();
    suspended = true;
    if (live) ready(false);
  };
  const restored = () => {
    suspended = false;
    if (!live || !loaded) return;
    resize();
    ready(true);
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  const ids = [...new Set(cuts.flatMap((c) => c.marks))];
  const urls = [...new Set([texture.url, ...ids.map((id) => cast(id).map)])];
  const sky = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ color: 0xaba7c2 }));
  sky.position.set(0, 100, -1900);
  scene.add(sky);
  const pending = urls.map(
    (url) =>
      new Promise<void>((resolve, reject) => {
        const tex = loader.load(
          url,
          (map) => {
            map.colorSpace = T.SRGBColorSpace;
            map.anisotropy = 2;
            if (url === texture.url) {
              map.repeat.set(0.996 / texture.cols, 0.996 / texture.rows);
              map.offset.set(
                (texture.column + 0.002) / texture.cols,
                (texture.rows - 1 - texture.row + 0.002) / texture.rows,
              );
              sky.material.map = map;
            }
            resolve();
          },
          undefined,
          reject,
        );
        maps.set(url, tex);
      }),
  );
  if (special.size) {
    pending.push(
      import('./BelfryMiniatures').then(({ belfry }) => {
        if (!live) return;
        for (const id of special) addMoment(id, miniature(id, belfry));
      }),
    );
  }
  let current: Cut | undefined,
    elapsed = 0,
    still = false,
    aspect = 1;
  const draw = () => {
    if (!current || !live || suspended || !loaded) return;
    const cut = current,
      t = still ? 0 : cut.start + elapsed;
    for (const member of actors) member.fix(cut, elapsed, still, aspect);
    for (const [id, prop] of objects) {
      prop.visible = id === cut.projection;
      if (prop.visible) moveProp(prop, cut, elapsed, still);
    }
    desk.visible = !cut.shot.moment;
    const airborne = cut.shot.moment === 'skySong';
    if (stage) stage.visible = !desk.visible && !airborne;
    light.group.visible = !airborne;
    for (const [moment, act] of events) {
      act.group.visible = moment === cut.shot.moment;
      if (act.group.visible)
        act.seek(still ? act.tableau : T.MathUtils.clamp(elapsed / cut.shot.seconds, 0, 1));
    }
    frameShot(camera, cut, elapsed, aspect, still);
    glow.position.set(cut.shot.moment ? 0 : cut.side * 231, 65, airborne ? 496 : 364);
    glow.color.setHex(cut.speaker >= 0 ? cast(cut.speaker).accent : 0xffb85c);
    glow.intensity = cut.shot.moment ? 23500 : 71800 + 12300 * Math.sin(t * 3.4);
    light.update(t, !!cut.projection);
    dust.update(t);
    gl.render(scene, camera);
  };
  const resize = () => {
    if (!live || suspended) return;
    const w = Math.max(canvas.clientWidth, 1),
      h = Math.max(canvas.clientHeight, 1);
    const density = Math.min(
      window.devicePixelRatio || 1,
      1.8,
      Math.sqrt((software ? 430000 : 1400000) / (w * h)),
    );
    gl.setSize(w * density, h * density, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const art = sky.material.map?.image as HTMLImageElement | undefined;
    const landscape = art ? (art.width * texture.rows) / (art.height * texture.cols) : 2;
    // Keep the whole rear plane beyond the pan limits of the prop camera
    // and orbit. Winter locations use narrower 3:2 atlas tiles.
    const overscan = Math.max(2420 + aspect * 1450, 2200 * aspect);
    const height = Math.max(2550, Math.min(3300, 2750 / aspect), overscan / landscape);
    sky.scale.set(height * landscape, height, 1);
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  Promise.all(pending)
    .then(() => {
      if (!live) return;
      for (const id of ids) {
        const actor = performer(id, maps.get(cast(id).map)!);
        actors.push(actor);
        scene.add(actor.mount);
      }
      loaded = true;
      if (!suspended) restored();
    })
    .catch(blocked);
  return {
    render(cut: Cut, time: number, calm: boolean) {
      current = cut;
      elapsed = time;
      still = calm;
      draw();
    },
    dispose() {
      live = false;
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      observer.disconnect();
      actors.forEach(({ model, mount }) => {
        model.dispose();
        scene.remove(mount);
      });
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          if (o.material.map instanceof T.CanvasTexture) o.material.map.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      light.dispose();
      maps.forEach((t) => t.dispose());
      gl.dispose();
      queueMicrotask(() => {
        if (!canvas.isConnected) gl.forceContextLoss();
      });
    },
  };
}
