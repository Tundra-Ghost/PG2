import * as T from 'three';
import { workshop } from './CinemaSet';
import { table, shadow } from './MiniatureSet';
import type { Miniature } from './Miniature';
const { smoothstep, lerp } = T.MathUtils;
const tau = 2 * Math.PI;

/** A ribbon microphone with a heartbeat indicator and a tuned pickup. */
export function microphone(): Miniature {
  const group = table();
  const { black, brass, gold, light, spindle, hoop, box, metal, add, finish } = workshop();
  const chrome = metal(0xa0a6aa, 76);
  const enamel = metal(0x23283e, 70, 0.21);
  spindle(black, 66, 75, 10, 0, 5, 0);
  spindle(gold, 60, 62, 6, 0, 13, 0);
  spindle(enamel, 19, 42, 24, 0, 26, 0);
  spindle(brass, 11, 11, 47, 0, 52, 0);
  spindle(chrome, 17, 17, 12, 0, 63, 0);
  box(brass, 139, 12, 18, 0, 77);
  const ring = new T.CatmullRomCurve3([
    new T.Vector3(-53, 9, 0),
    new T.Vector3(-125, 9, 29),
    new T.Vector3(-159, 7, -16),
    new T.Vector3(-108, 5, -68),
    new T.Vector3(93, 4, -53),
    new T.Vector3(171, 8, 9),
    new T.Vector3(145, 6, 57),
  ]);
  add(new T.TubeGeometry(ring, 52, 4, 7, false), black, 0, 0, 0);
  spindle(brass, 6, 6, 23, 145, 17, 57);
  for (const x of [-1, 1]) {
    box(brass, 11, 77, 17, 64 * x, 110);
    add(new T.CylinderGeometry(11, 11, 33, 12), gold, 60 * x, 140, 0, Math.PI / 2);
    box(light, 2, 60, 1, 64 * x, 110, 9);
  }
  group.add(finish());
  const mic = workshop();
  const red = mic.metal(0xe60b2b, 43, 0.3);
  mic.add(new T.CapsuleGeometry(43, 45, 7, 32), enamel, 0, 0, 0);
  for (const y of [-42, -30, -18, -6, 6, 18, 30, 42]) {
    const r = y > 22 || y < -22 ? Math.sqrt(43 ** 2 - (Math.abs(y) - 22) ** 2) : 43;
    mic.hoop(chrome, r, 3.5, 0, y, 0, true);
  }
  mic.spindle(gold, 29, 41, 12, 0, 50, 0);
  mic.box(gold, 8, 99, 7, 0, 1, 44);
  mic.hoop(gold, 14, 3, 0, -1, 48);
  mic.sphere(red, 13, 0, -1, 48);
  const head = mic.finish();
  head.position.y = 140;
  group.add(head);
  return {
    group,
    tableau: 0.355,
    seek(p) {
      const phase = (p * 4 + 0.09) % 1;
      const pulse = Math.exp(-135 * (phase - 0.51) ** 2) + 0.52 * Math.exp(-230 * (phase - 0.7) ** 2);
      red.emissiveIntensity = 0.17 + 4 * pulse;
      head.rotation.x = -0.12 + 0.28 * smoothstep(p, 0, 0.86) - pulse * 0.055;
    },
  };
}

// The Regent's son's single ticket. The flap turns on the crease and
// the ticket lifts from the slot, always in front of the open flap.
export function ticket(): Miniature {
  const group = table();
  const post = workshop();
  const paper = post.metal(0xf1be89, 9);
  paper.specular.setHex(0x311308);
  const burgundy = post.metal(0x8b1526, 18);
  post.box(paper, 244, 116, 4, 0, 0, -8);
  post.box(paper, 244, 106, 4, 0, -5, 9);
  for (let i = -5; i <= 5; i++) {
    post.box(i % 2 ? burgundy : post.black, 14, 5, 1, i * 21, -48, 12, 0.24);
  }
  const envelope = post.finish();
  envelope.position.set(0, 62, 0);
  group.add(envelope);
  shadow(group, 75).scale.set(1.55, 0.39, 1);
  const cover = workshop();
  const fold = new T.Shape();
  fold.moveTo(-122, 0);
  fold.lineTo(122, 0);
  fold.lineTo(122, -36);
  fold.lineTo(0, -77);
  fold.lineTo(-122, -36);
  fold.closePath();
  cover.add(new T.ExtrudeGeometry(fold, { depth: 3, bevelEnabled: false }), paper, 0, 0, -1.5);
  cover.hoop(cover.gold, 19, 3, 0, -59, 3);
  cover.add(new T.CylinderGeometry(17, 17, 6, 10), burgundy, 0, -59, 3, 0, Math.PI / 2);
  cover.gem(cover.gold, 7, 11, 0, -59, 7);
  const flap = cover.finish();
  flap.position.set(0, 58, 13);
  envelope.add(flap);
  const w = workshop();
  w.box(w.gold, 65, 34, 3);
  w.box(w.black, 61, 30, 2, 0, 0, 1);
  w.box(w.ivory, 59, 28, 1, 0, 0, 2);
  for (let j = 0; j < 7; j++) w.box(w.brass, 1.6, 2, 1, 14, j * 4 - 12, 3);
  for (let j = -1; j <= 1; j++) w.gem(w.ruby, 5, 7, j * 7 - 6, 6 - Math.abs(j) * 3, 4);
  w.box(w.ruby, 17, 3, 1, -6, -3, 4);
  w.box(w.black, 27, 1, 1, -6, -9, 4);
  const slip = w.finish();
  envelope.add(slip);
  return {
    group,
    tableau: 0.9,
    seek(p) {
      const open = smoothstep(p, 0.08, 0.43),
        lift = smoothstep(p, 0.34, 0.77),
        fly = smoothstep(p, 0.63, 0.97);
      envelope.rotation.set(-0.18, 0.26 - p * 0.37, 0.045 - open * 0.12);
      flap.rotation.x = -(0.03 + open * 3.35);
      slip.position.set(8 - 27 * lift + 18 * fly, 8 + 104 * lift, 61 * fly);
      slip.rotation.z = lerp(-0.4, 0.26, lift) + 0.06 * Math.sin(8 * p);
      slip.rotation.x = fly * 0.25;
    },
  };
}

/** A twelve-car sealed goods train. One revolution advances every wagon
 * past the platform. A covered bend takes the cars behind the station. */
export function freight(): Miniature {
  const { spindle, hoop, black, brass, gold, add, box, finish, metal, light } = workshop();
  const iron = metal(0x343443, 32, 0.11);
  const group = new T.Group();
  group.position.set(0, -85, 282);
  spindle(black, 174, 179, 23, 0, -11, 0, 60);
  spindle(brass, 112, 125, 42, 0, -42, 0);
  hoop(gold, 178, 2, 0, -7, 0, true);
  for (const r of [111, 145]) hoop(brass, r, 4, 0, 5, 0, true);
  // Keep the blank wall behind the lead car. The rails run behind the wall.
  box(iron, 185, 133, 45, 0, 66, -27);
  box(brass, 194, 9, 52, 0, 132, -27);
  for (const x of [-80, 80]) {
    box(brass, 10, 118, 8, x, 69, 0);
    box(gold, 4, 118, 3, x, 69, 5);
  }
  const station = workshop();
  const dial = station.metal(0x2b615d, 50, 0.4);
  station.box(station.gold, 98, 34, 12, 0, 103, 1);
  station.box(dial, 94, 30, 9, 0, 103, 4);
  for (const x of [-26, 0, 26]) {
    station.box(light, 13, 3, 4, x + 3, 108, 10, 0.79);
    station.box(light, 13, 3, 4, x + 3, 99, 10, -0.79);
  }
  const lamp = metal(0xe9271a, 30, 0.6);
  for (const x of [-59, 59]) {
    box(gold, 14, 21, 5, x, 104, 0);
    add(new T.SphereGeometry(6, 8, 8), lamp, x, 104, 4);
  }
  group.add(finish(), station.finish());
  const car = workshop();
  const coat = car.metal(0x48324c, 38, 0.26);
  car.box(coat, 57, 51, 34, 0, 45, 128);
  car.box(car.black, 61, 6, 38, 0, 73, 128);
  car.box(car.brass, 65, 5, 33, 0, 18, 128);
  car.box(car.brass, 34, 41, 2, 0, 47, 146);
  car.box(coat, 31, 37, 3, 0, 47, 147);
  for (let i = -3; i <= 3; i++) car.box(car.brass, 28, 1, 2, 0, 47 + i * 5, 149);
  for (const x of [-23, 23]) {
    car.box(car.brass, 2, 49, 5, x, 46, 144);
    car.add(new T.CylinderGeometry(8, 8, 9, 16), car.black, x * 0.75, 14, 144, 0, Math.PI / 2);
    car.add(new T.CylinderGeometry(3, 3, 2, 10), car.gold, x * 0.75, 14, 149, 0, Math.PI / 2);
  }
  car.gem(car.gold, 7, 10, 0, 48, 150);
  car.gem(car.ruby, 5, 7, 0, 48, 154);
  const first = car.finish();
  const train = new T.Group();
  const node = new T.Object3D();
  for (const mesh of first.children) {
    if (!(mesh instanceof T.Mesh)) continue;
    const cars = new T.InstancedMesh(mesh.geometry, mesh.material, 12);
    for (let i = 0; i < 12; i++) {
      node.rotation.y = (i * tau) / 12;
      node.updateMatrix();
      cars.setMatrixAt(i, node.matrix);
    }
    train.add(cars);
  }
  group.add(train);
  return {
    group,
    tableau: 0.51,
    seek(p) {
      train.rotation.y = -tau * p;
      lamp.emissiveIntensity = 0.9 + 0.45 * Math.sin(p * tau * 3);
    },
  };
}
