import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { shadow, table } from './MiniatureSet';
import { lettering } from './CinemaEngraving';

const { PI, sin, cos } = Math;
const { smoothstep, lerp } = T.MathUtils;

function cup(parent: T.Group, side: number) {
  const w = workshop();
  const porcelain = w.metal(side === 1 ? 0xece3cf : 0x2b2841, 52);
  porcelain.side = T.DoubleSide;
  const wall = [
    [0, 7],
    [23, 7],
    [24, 12],
    [32, 18],
    [38, 33],
    [40, 52],
    [37, 52],
    [35, 37],
    [30, 24],
    [19, 15],
    [0, 15],
  ];
  w.add(
    new T.LatheGeometry(
      wall.map(([r, h]) => new T.Vector2(r, h)),
      32,
    ),
    porcelain,
    0,
    0,
    0,
  );
  w.spindle(porcelain, 53, 47, 5, 0, 3, 0);
  w.hoop(w.gold, 51, 2, 0, 6, 0, true);
  w.hoop(w.gold, 39, 2, 0, 52, 0, true);
  w.hoop(w.brass, 38, 1.6, 0, 45, 0, true);
  w.hoop(w.gold, 14, 4, side * 43, 33, 0);
  w.gem(side === 1 ? w.ruby : w.gold, 7, 10, 0, 32, 37);
  const handle = w.finish();
  handle.position.set(78 * side, 0, 0);
  parent.add(handle);
  shadow(parent, 55).position.x = 78 * side;
  const brew = new T.Mesh(new T.CylinderGeometry(36, 35, 2, 36), w.metal(0x993e16, 67, 0.135));
  handle.add(brew);
  const steam = Array.from({ length: 3 }, (_, i) => {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0),
      new T.Vector3(-5, 16, 0),
      new T.Vector3(7, 29, 1),
      new T.Vector3(1, 55, 0),
    ]);
    const plume = new T.Mesh(
      new T.TubeGeometry(path, 17, 1.9, 5, false),
      new T.MeshBasicMaterial({ color: 0xffead6, transparent: true, depthWrite: false }),
    );
    plume.position.set(-17 + i * 17, 45, i === 1 ? -8 : 10);
    handle.add(plume);
    return plume;
  });
  return (p: number, fill: number) => {
    brew.position.y = 17 + 29 * fill;
    brew.scale.x = brew.scale.z = 0.55 + 0.45 * Math.sqrt(fill);
    brew.visible = fill > 0.018;
    for (let j = 0; j < steam.length; j++) {
      const plume = steam[j];
      plume.scale.y = (0.773 + 0.157 * cos(p * 8 + j)) * fill;
      plume.rotation.y = sin(p * 8 + j) * PI;
      plume.material.opacity = 0.51 * smoothstep(fill, 0.65, 0.96);
    }
    return brew.position.y;
  };
}

function thermos() {
  const w = workshop();
  const iron = w.metal(0x193745, 84);
  const chrome = w.metal(0xb0cada, 85);
  const cork = w.metal(0x754524, 21);
  // Model from the lip up. During each pour the assembly tips around
  // this pivot so the stream stays attached, even through the tremor.
  w.spindle(chrome, 19, 18, 22, 0, 11, 0);
  w.spindle(iron, 29, 19, 17, 0, 30, 0);
  w.spindle(iron, 29, 29, 81, 0, 78, 0);
  w.spindle(chrome, 29, 29, 13, 0, 123, 0);
  for (const h of [42, 51, 107, 114]) w.hoop(w.gold, 29, 2, 0, h, 0, true);
  w.hoop(w.black, 16, 3, 0, 2, 0, true);
  w.spindle(cork, 9, 9, 7, 0, 1, 0);
  // The fare stamp on a thermos from the station.
  lettering(w, w.light, 'IV', 16, 0, 64, 30);
  w.box(chrome, 32, 8, 8, -24, 5, 0);
  w.sphere(w.gold, 6, -28, 5, 0);
  const flask = w.finish();
  const lid = workshop();
  lid.spindle(chrome, 21, 22, 18, 0, 0, 0);
  lid.hoop(w.brass, 21, 2, 0, 9, 0, true);
  const cap = lid.finish();
  flask.add(cap);
  const grip = workshop();
  const wing = grip.metal(0x242344, 45, 0.091);
  wing.specular.setHex(0x686198);
  const secondary = grip.metal(0x10152b, 33, 0.096);
  secondary.specular.setHex(0x535372);
  // Gold-edged primaries reach around the thermos. The wrist stays on
  // the camera side as the flask changes hands between cups.
  for (let i = 0; i < 5; i++) {
    const y = 4 + i * 11;
    const x = 37 + 2 * i;
    const tilt = 0.422 - i * 0.093;
    grip.add(
      new T.OctahedronGeometry(1).scale(53 - i * 3, 11, 8),
      i % 2 ? wing : secondary,
      x,
      y,
      39 - i,
      tilt,
    );
    grip.box(grip.gold, 69 - i * 4, 1.8, 1.3, x, y, 46 - i, tilt);
  }
  grip.add(new T.SphereGeometry(1, 12, 8).scale(29, 23, 17), wing, 84, 34, 29);
  grip.add(new T.SphereGeometry(1, 12, 8).scale(19, 18, 32), secondary, 93, 35, 1);
  grip.hoop(grip.gold, 15, 3, 87, 35, 46);
  grip.gem(grip.ruby, 10, 14, 87, 35, 50);
  grip.gem(grip.light, 4, 7, 87, 35, 56);
  const feathers = grip.finish();
  const bracket = workshop();
  bracket.spindle(secondary, 7, 10, 1, 0, 0.5, 0, 12);
  for (const y of [0.108, 0.42, 0.514, 0.92]) bracket.spindle(grip.gold, 11, 11, 0.049, 0, y, 0, 12);
  const lever = bracket.finish();
  lever.position.set(181, 16, -45);
  const post = workshop();
  post.spindle(secondary, 21, 29, 15, 181, 8, -45, 10);
  post.sphere(post.gold, 12, 181, 16, -45);
  return { flask, cap, feathers, lever, base: post.finish() };
}

export function tea(): Miniature {
  const group = table();
  const left = cup(group, -1),
    right = cup(group, 1);
  const { flask, cap, feathers, lever, base } = thermos();
  const stream = new T.Mesh(
    new T.CylinderGeometry(4, 2.7, 1, 12),
    new T.MeshPhongMaterial({ color: 0xbc591e, emissive: 0x683107, specular: 0xffe7a5 }),
  );
  const start = new T.Vector3(),
    end = new T.Vector3(),
    dir = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const hand = new T.Group();
  hand.add(flask);
  group.add(hand, stream, feathers, lever, base);
  return {
    group,
    tableau: 0.737,
    seek(p) {
      const first = smoothstep(p, 0.092, 0.353);
      const cross = smoothstep(p, 0.385, 0.57);
      const second = smoothstep(p, 0.597, 0.862);
      const release = smoothstep(p, 0.862, 0.989);
      const leftY = left(p, first),
        rightY = right(p, second);
      const pour =
        smoothstep(p, 0.018, 0.093) - smoothstep(p, 0.35, 0.408) + smoothstep(p, 0.535, 0.612) - release;
      const shake = sin(p * 152) * sin(p * PI * 2) ** 4 * 0.052;
      hand.position.set(
        lerp(-78, 73, cross) + shake * 58,
        102 + 16 * (1 - pour) + sin(cross * PI) * 29 + shake * 44,
        0,
      );
      // The handle changes sides as the Crown reaches for the other cup.
      hand.rotation.y = cross * PI;
      flask.rotation.z = -1.799 + 0.921 * pour + shake;
      cap.position.set(-43 - 41 * shake, 3 + 28 * shake, -2);
      cap.rotation.z = 0.39 + shake;
      hand.updateMatrix();
      flask.updateMatrix();
      feathers.position.set(0, 84, 0).applyMatrix4(flask.matrix).applyMatrix4(hand.matrix);
      feathers.rotation.z = -0.17 + shake * 1.53;
      feathers.updateMatrix();
      dir.set(93, 35, -4).applyMatrix4(feathers.matrix).sub(lever.position);
      lever.scale.y = dir.length();
      lever.quaternion.setFromUnitVectors(up, dir.normalize());
      const amount = sin(PI * first) + sin(PI * second);
      start.copy(hand.position);
      end.set(cross < 0.5 ? -78 : 78, cross < 0.5 ? leftY : rightY, 0);
      stream.position.lerpVectors(start, end, 0.5);
      dir.subVectors(start, end);
      stream.scale.set(Math.sqrt(amount), dir.length(), Math.sqrt(amount));
      stream.quaternion.setFromUnitVectors(up, dir.normalize());
      stream.visible = amount > 0.001;
    },
  };
}
