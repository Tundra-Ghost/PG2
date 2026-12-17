import * as T from 'three';
import { lettering } from './CinemaEngraving';
import { workshop } from './CinemaSet';
import type { Miniature } from './Miniature';
import { shadow, table } from './MiniatureSet';
import { cathedralBell } from './CathedralBell';

const { PI, cos, sin } = Math;
const { smoothstep, lerp } = T.MathUtils;
const marble = 0x99afc8;
const slate = 0x384463;

// These are carved stationers on plinths. The fan hinge is separate from
// the body tilt so the watch can lower its wings before bowing its heads.
function carving(hue: number, snow = false) {
  const w = workshop();
  const stone = w.metal(hue, 26, 0.115);
  stone.specular.setHex(0x726785);
  const throat = w.metal(0x2c6775, 26, 0.24);
  const ice = new T.MeshBasicMaterial({ color: 0xe0fcff });
  const contour = w.metal(0x26344c, 18);
  contour.specular.setHex(0x422846);
  for (const side of [-1, 1]) {
    w.spindle(stone, 5, 5, 26, side * 9, 14, 1, 8);
    for (let j = -1; j <= 1; j++)
      w.add(new T.ConeGeometry(4, 23, 6), stone, side * 9 + j * 5, 3, 10, 0, PI / 2, j * 0.37);
  }
  w.hoop(w.gold, 6, 2, 9, 10, 1, true);
  const mount = w.finish();
  const bird = workshop();
  bird.add(new T.SphereGeometry(1, 12, 8).scale(24, 32, 29), stone, 0, 22, -3, 0, 0.4);
  bird.add(new T.SphereGeometry(1, 12, 8).scale(19, 27, 19), throat, 0, 44, 9, 0, -0.088);
  bird.hoop(w.gold, 17, 2.2, 0, 53, 10, true);
  bird.sphere(stone, 18, 0, 65, 13);
  bird.add(new T.ConeGeometry(7, 19, 6), w.brass, 0, 62, 36, 0, 1.84);
  for (const side of [-1, 1]) {
    bird.sphere(w.gold, 5, side * 12, 67, 24);
    bird.sphere(contour, 3.8, side * 12, 67, 26);
    bird.sphere(w.light, 1.5, side * 11, 68, 29);
    bird.add(new T.OctahedronGeometry(1).scale(10, 4, 26), stone, side * 7, 13, -32, 0, 0.09);
  }
  if (snow) {
    bird.add(new T.SphereGeometry(1, 12, 7).scale(16, 7, 16), ice, 0, 79, 13);
    bird.add(new T.SphereGeometry(1, 12, 7).scale(23, 6, 21), ice, 0, 44, -16);
  }
  const body = bird.finish();
  body.position.y = 19;
  mount.add(body);
  const wings = [-1, 1].map((side) => {
    const fan = workshop();
    for (let i = 0; i < 5; i++) {
      fan.add(
        new T.OctahedronGeometry(1).scale(7, 31 - i * 1.6, 8),
        i % 2 ? stone : contour,
        side * (i + 3),
        -14 + i,
        -i * 5,
        0,
        0.13 * i,
      );
      fan.box(w.gold, 1.4, 24, 2, side * (i + 7), -13 + i, -i * 6);
    }
    fan.sphere(stone, 13, 0, 0, -9);
    const wing = fan.finish();
    wing.position.set(side * 18, 36, 0);
    body.add(wing);
    return wing;
  });
  const pose = (stand: number, spread: number) => {
    body.rotation.x = 0.438 * (1 - stand);
    body.position.y = 15 + stand * 4;
    wings[0].rotation.z = -0.12 - spread * 1.82;
    wings[1].rotation.z = 0.12 + spread * 1.82;
  };
  pose(0.91, 0);
  return { mount, body, pose, stone, ice };
}

function partyHat() {
  const w = workshop();
  const paper = new T.MeshBasicMaterial({ color: 0xffe7bb });
  const ink = new T.MeshBasicMaterial({ color: 0x9a2341 });
  w.spindle(paper, 0.4, 24, 43, 0, 21, 0, 10);
  w.hoop(w.ruby, 24, 2, 0, 1, 0, true);
  w.sphere(w.gold, 6, 0, 44, 0);
  for (let j = 0; j < 8; j++)
    w.gem(j % 2 ? w.ruby : w.gold, 3, 4, 20 * sin((j * PI) / 4), 8, 20 * cos((j * PI) / 4));
  w.box(paper, 21, 24, 2, 0, 13, 21);
  lettering(w, ink, '4', 18, 0, 13, 23);
  return w.finish();
}

export function watch(release = false): Miniature {
  const group = table();
  const bell = cathedralBell();
  bell.tower.position.set(0, 12, -60);
  bell.tower.scale.setScalar(0.95);
  bell.key.visible = release;
  group.add(bell.tower);
  const row = [marble, 0x72889d, marble].map((hue, i) => {
    const guard = carving(hue);
    const child = i === 1;
    guard.mount.scale.setScalar(child ? 0.79 : 1.19);
    guard.mount.position.set((i - 1) * 124, 2, child ? 51 : 33);
    guard.mount.rotation.y = (1 - i) * 0.46;
    const shade = shadow(group, child ? 30 : 41);
    shade.position.set(guard.mount.position.x, 0.8, guard.mount.position.z);
    group.add(guard.mount);
    return guard;
  });
  const hat = partyHat();
  group.add(hat);
  const pin = new T.Vector3(0, 76, 13);
  return {
    group,
    tableau: release ? 0.92 : 0.79,
    seek(p) {
      const note = smoothstep(p, 0.03, 0.198);
      const elapsed = p - 0.198;
      const chime = note * Math.exp(-Math.max(0, elapsed) * 4);
      const arc = release ? chime * cos(Math.max(0, elapsed) * 21) : 0;
      bell.hinge.rotation.x = arc * 0.19;
      bell.hinge.rotation.z = arc * -0.135;
      bell.clapper.rotation.x = -arc * 0.53;
      for (let i = 0; i < 3; i++)
        bell.lamps[i].color.setHex(0xffdb81).multiplyScalar(release ? 0.174 + note * 0.77 : 0.081);
      bell.light.color.setHex(0xffdb81).multiplyScalar(release ? 0.38 + chime : 0.23);
      for (let i = 0; i < 3; i++) {
        const turn = release
          ? smoothstep(p, 0.267 + 0.047 * i, 0.67 + 0.047 * i)
          : smoothstep(p, 0.111 + 0.074 * i, 0.315 + 0.074 * i);
        const stand = release ? 1 - smoothstep(p, 0.429, 0.78) : turn;
        row[i].pose(stand, release ? 1 - turn : turn);
      }
      const child = row[1];
      const rest = release ? smoothstep(p, 0.662, 0.923) : 0;
      child.mount.updateMatrix();
      child.body.updateMatrix();
      hat.position.copy(pin).applyMatrix4(child.body.matrix).applyMatrix4(child.mount.matrix);
      hat.position.x += 69 * rest;
      hat.position.y = lerp(hat.position.y, 2, rest) + 9 * sin(rest * PI);
      hat.position.z = lerp(hat.position.z, 63, rest);
      hat.rotation.x = child.body.rotation.x * (1 - rest);
      hat.rotation.z = -sin(rest * PI) * 0.46;
      hat.scale.setScalar(0.79);
    },
  };
}

export function memorial(): Miniature {
  const group = table();
  const base = workshop();
  const ash = base.metal(0x414263, 19);
  ash.specular.setHex(0x404159);
  for (let i = 0; i < 3; i++) base.box(ash, 407 - 12 * i, 9, 166 - 15 * i, 0, 5 + i * 9, 0);
  base.box(base.gold, 409, 2, 168, 0, 8, 0);
  group.add(base.finish());
  const tablet = workshop();
  tablet.box(ash, 164, 162, 32, 0, 82, 0);
  tablet.box(base.brass, 159, 156, 33, 0, 82, 0);
  const granite = tablet.metal(0x1b2139, 22);
  granite.specular.setHex(0x2d2734);
  tablet.box(granite, 151, 149, 34, 0, 82, 0);
  tablet.box(base.gold, 176, 6, 44, 0, 166, 0);
  tablet.hoop(base.gold, 21, 3, 0, 147, 4);
  tablet.gem(base.light, 10, 17, 0, 146, 19);
  lettering(tablet, base.light, 'ROSE BELL', 17, 0, 113, 19);
  for (let j = 0; j < 8; j++) {
    const y = 91 - j * 10;
    for (const side of [-1, 1]) {
      const len = (j * 7 + side * 13) % 22;
      tablet.box(base.gold, 31 + len, 2, 2, side * 38, y, 18);
      tablet.gem(base.brass, 2, 3, side * 8, y, 18);
    }
  }
  const stele = tablet.finish();
  stele.position.set(0, 28, -5);
  group.add(stele);
  const statues = [-1, 1].map((side) => {
    const guard = carving(side === -1 ? slate : marble);
    guard.mount.position.set(137 * side, 29, -9);
    guard.mount.scale.setScalar(1.31);
    group.add(guard.mount);
    return guard;
  });
  return {
    group,
    tableau: 0.827,
    seek(p) {
      const angle = smoothstep(p, 0.154, 0.79);
      stele.rotation.y = (1 - angle) * PI;
      for (let i = 0; i < statues.length; i++) {
        const spin = smoothstep(p, 0.082 + i * 0.143, 0.527 + i * 0.143);
        const side = i === 0 ? -1 : 1;
        statues[i].mount.rotation.y = side * lerp(1.9, -0.35, spin);
        statues[i].mount.position.z = -9 + spin * 27;
        statues[i].pose(0.27 + spin * 0.71, 0.18 * sin(PI * spin));
      }
    },
  };
}

// The brass strip at the west door divides two seasons. Snow stays on
// one side of the line, even before it coats the heads of the first birds.
export function westDoor(): Miniature {
  const group = table();
  const w = workshop();
  const glass = new T.MeshBasicMaterial({ color: 0xd04a6f });
  const winter = new T.MeshBasicMaterial({ color: 0x9edaf6 });
  const stone = w.metal(slate, 22);
  stone.specular.setHex(0x474564);
  w.box(stone, 187, 162, 67, 0, 81, -61);
  w.box(w.brass, 194, 8, 72, 0, 162, -61);
  w.box(w.black, 52, 86, 6, 0, 43, -26);
  w.gem(w.black, 26, 33, 0, 83, -26);
  for (const side of [-1, 1]) {
    w.box(w.brass, 25, 79, 7, side * 13, 41, -23);
    w.box(w.gold, 5, 89, 8, side * 31, 46, -23);
    w.box(w.gold, 5, 44, 9, side * 16, 103, -23, 0.78 * side);
    w.gem(w.light, 3, 6, side * 5, 47, -18);
    w.spindle(stone, 24, 26, 184, side * 79, 92, -38, 8);
    w.spindle(w.brass, 0.4, 28, 72, side * 79, 214, -38, 8);
    for (const y of [32, 113, 172]) w.spindle(w.gold, 26, 26, 5, side * 79, y, -38, 8);
    for (let j = -1; j <= 1; j++) {
      w.box(j ? glass : winter, 5, 32, 3, side * 79 + j * 11, 143, -14);
      w.gem(w.light, 4, 8, side * 79 + j * 11, 159, -14);
    }
    w.gem(w.gold, 8, 16, side * 79, 241, -38);
  }
  w.add(new T.CylinderGeometry(35, 35, 38, 24), w.black, 0, 152, -38, 0, PI / 2);
  w.hoop(w.gold, 35, 2.5, 0, 152, -18);
  w.hoop(w.brass, 29, 3, 0, 152, -18);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    w.box(i % 2 ? winter : glass, 6, 19, 3, 18 * sin(a), 152 + 18 * cos(a), -18, -a);
  }
  w.gem(w.light, 9, 11, 0, 152, -16);
  w.box(w.gold, 4, 2, 194, -9, 1, 0);
  w.box(winter, 3, 2, 194, 1, 1, 0);
  const west = w.finish();
  west.position.x = 56;
  group.add(west);
  const queue = westQueue(group);
  const snow = new T.InstancedMesh(
    new T.OctahedronGeometry(2),
    new T.MeshBasicMaterial({ color: 0xdbecff }),
    72,
  );
  snow.frustumCulled = false;
  const transform = new T.Matrix4();
  group.add(snow);
  return {
    group,
    tableau: 0.74,
    seek(p) {
      queue(p);
      for (let k = 0; k < snow.count; k++) {
        const x = 63 + ((k * 97) % 136) + 8 * sin(p * PI * 3 + k);
        const y = 9 + ((k * 41 + 544 - p * 455) % 217);
        const z = ((k * 79) % 160) - 67;
        snow.setMatrixAt(k, transform.makeTranslation(x, y, z));
      }
      snow.instanceMatrix.needsUpdate = true;
    },
  };
}

// Cast one set of parts for the whole line. Use the same stance controls
// as the watch. Each bird needs its own stone for the coloured emission,
// while the metal trim, eyes and snow can share instanced draws.
function westQueue(group: T.Group) {
  const shades = [0x722542, 0x25555c, 0x4e355f, 0x385876, slate, marble, 0x8a8ba9, 0x677294, 0x606581];
  const atDoor = 5;
  const { mount, pose, stone, ice } = carving(shades[0], true);
  const stones = shades.map((hue, i) => {
    const face = i === 0 ? stone : stone.clone();
    face.color.setHex(hue);
    face.emissive.setHex(hue);
    shadow(group, 18).position.set(-186 + 41 * i, 0.8, 55 + 13 * sin(i * 0.71));
    return face;
  });
  const shared: { source: T.Mesh; batch: T.InstancedMesh; first: number }[] = [];
  const tinted: { source: T.Mesh; copies: T.Mesh[] }[] = [];
  mount.traverse((source) => {
    if (!(source instanceof T.Mesh)) return;
    if (source.material === stone) {
      const copies = stones.map((colour) => {
        const part = new T.Mesh(source.geometry, colour);
        part.matrixAutoUpdate = false;
        group.add(part);
        return part;
      });
      tinted.push({ source, copies });
    } else {
      const first = source.material === ice ? atDoor : 0;
      const batch = new T.InstancedMesh(source.geometry, source.material, shades.length - first);
      batch.frustumCulled = false;
      group.add(batch);
      shared.push({ source, batch, first });
    }
  });
  return (p: number) => {
    for (let i = 0; i < shades.length; i++) {
      const surge = smoothstep(p, 0.094 + (shades.length - i) * 0.067, 0.339 + (shades.length - i) * 0.067);
      pose(0.849 + 0.133 * sin(i * 5 + p * PI * 3.22), 0);
      mount.position.set(-186 + 41 * i + (i < atDoor ? 6 : -4) * surge, 0, 55 + 13 * sin(i * 0.71));
      mount.scale.setScalar(0.51 + 0.036 * sin(i * 4.24));
      mount.rotation.y = i < atDoor ? 1.08 : -1.37;
      mount.updateMatrixWorld(true);
      for (const { source, copies } of tinted) copies[i].matrix.copy(source.matrixWorld);
      for (const { source, batch, first } of shared) {
        if (i >= first) batch.setMatrixAt(i - first, source.matrixWorld);
      }
    }
    for (const { batch } of shared) batch.instanceMatrix.needsUpdate = true;
  };
}
