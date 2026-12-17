import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { squareAt } from './ArenaProjection';
import type { Battle } from './types';

const silver = 0xfef1c1;
function carve(id: string) {
  const parts: T.BufferGeometry[] = [];
  function add(shape: T.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    const rgb = new T.Color(color),
      attr = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < attr.length; i += 3) rgb.toArray(attr, i);
    g.setAttribute('color', new T.BufferAttribute(attr, 3));
    g.translate(x, y, z);
    parts.push(g);
  }
  const hoop = (color: number, r: number, y: number) =>
    add(new T.TorusGeometry(r, 0.02, 5, 26).rotateX(-Math.PI / 2), color, 0, y);
  const bar = (x: number, y: number, z: number, w: number, h: number, l: number, c: number, a = 0) =>
    add(new T.BoxGeometry(w, h, l).rotateY(a), c, x, y, z);
  const orb = (x: number, y: number, z: number, s: number, c: number) =>
    add(new T.IcosahedronGeometry(s, 1), c, x, y, z);
  switch (id) {
    case 'roots':
      for (let i = 0; i < 3; i++) {
        const path = new T.CatmullRomCurve3(
          Array.from({ length: 12 }, (_, j) => {
            const t = j / 11,
              a = i * 2.094 + t * 2.76;
            return new T.Vector3(
              Math.cos(a) * (0.43 - 0.205 * t),
              0.035 + t * 0.114,
              Math.sin(a) * (0.43 - 0.205 * t),
            );
          }),
        );
        add(new T.TubeGeometry(path, 12, 0.035, 5, false), 0x875328);
        for (let k = 0; k < 3; k++) {
          const p = path.getPoint(0.24 + k * 0.33);
          add(
            new T.OctahedronGeometry(0.046)
              .scale(1, 2, 1)
              .rotateZ(0.6 + k)
              .rotateY(i * 2),
            k % 2 ? 0x79ff79 : 0xb2e735,
            p.x,
            p.y + 0.047,
            p.z,
          );
        }
      }
      break;
    case 'flood':
      for (let j = -1; j <= 1; j++) {
        const wave = new T.CatmullRomCurve3(
          Array.from(
            { length: 13 },
            (_, i) => new T.Vector3((i - 6) / 13, 0.066 + 0.04 * Math.sin(i + j), j * 0.278 + 0.057 * Math.cos(i)),
          ),
        );
        add(new T.TubeGeometry(wave, 16, 0.043, 5, false), 0x34c7ff);
        add(new T.TubeGeometry(wave, 16, 0.016, 4, false), 0xc4feff, 0, 0.044);
      }
      break;
    case 'abandoned':
      for (let i = -1; i <= 1; i++) {
        const z = 0.211 * Math.abs(i);
        add(new T.CylinderGeometry(0.06, 0.115, 0.25, 10), 0x9b6ad6, 0.217 * i, 0.135, z);
        orb(0.217 * i, 0.311, z, 0.093, 0xdeb9fe);
      }
      break;
    case 'rewind':
    case 'delayed':
      hoop(id === 'rewind' ? 0xffb051 : 0x9bdeff, 0.35, 0.043);
      for (let i = 0; i < 12; i++)
        bar(
          0.29 * Math.sin(i * 0.524),
          0.05,
          0.29 * Math.cos(i * 0.524),
          0.021,
          0.024,
          i % 3 === 0 ? 0.094 : 0.054,
          silver,
          i * 0.524,
        );
      bar(0, 0.073, -0.124, 0.037, 0.035, 0.26, silver);
      bar(0.092, 0.073, 0.007, 0.182, 0.035, 0.035, silver);
      break;
    case 'squirrel':
      // Tail and acorn
      add(new T.SphereGeometry(0.117, 10, 8).scale(1, 1.4, 1), 0xe77431, 0.252, 0.21, 0.14);
      add(new T.CylinderGeometry(0.088, 0.148, 0.093, 10), 0x683923, 0.252, 0.317, 0.14);
      bar(0.252, 0.396, 0.14, 0.03, 0.08, 0.032, silver);
      break;
    case 'tax':
      for (let i = 0; i < 4; i++)
        add(
          new T.CylinderGeometry(0.133, 0.133, 0.049, 12),
          i % 2 ? 0xffb72d : silver,
          0.24,
          0.042 + i * 0.054,
          0.155,
        );
      break;
    case 'hex':
      hoop(0xe088fa, 0.365, 0.042);
      for (let i = 0; i < 6; i++)
        add(
          new T.ConeGeometry(0.049, 0.235, 5),
          0xf784ff,
          0.344 * Math.cos(i * 1.047),
          0.143,
          0.344 * Math.sin(i * 1.047),
        );
      break;
    case 'arc':
      for (const a of [-1, 1]) {
        for (let i = 0; i < 3; i++)
          add(
            new T.BoxGeometry(0.043, 0.185, 0.04).rotateZ(i % 2 === 0 ? 0.6 : -0.6),
            i === 1 ? silver : 0x38f9ff,
            a * (0.306 + 0.034 * i),
            0.116 + i * 0.151,
            0.05,
          );
      }
      break;
    case 'wind':
      for (let i = -1; i <= 1; i++) {
        const path = new T.CatmullRomCurve3(
          Array.from(
            { length: 9 },
            (_, j) => new T.Vector3((j - 4) / 11, 0.067 + 0.044 * Math.sin(j * 0.7), 0.24 * i),
          ),
        );
        add(new T.TubeGeometry(path, 10, 0.018, 5, false), 0xc5efff);
        add(new T.ConeGeometry(0.077, 0.115, 6).rotateZ(-Math.PI * 0.5), silver, 0.374, 0.047, i * 0.24);
      }
      break;
    case 'sweep':
    case 'train':
      for (const sign of [-1, 1])
        bar(0, 0.022, sign * 0.241, 1, 0.034, 0.041, id === 'sweep' ? 0xffc54d : 0xe1ebff);
      if (id === 'train') for (let i = 0; i < 4; i++) bar((i - 1.5) / 4, 0.016, 0, 0.066, 0.019, 0.677, 0x815b41);
      break;
    default:
      hoop(0xffcb70, 0.405, 0.041);
  }
  const all = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return all;
}

export function hazards(scene: T.Scene) {
  const cache = new Map<string, T.BufferGeometry>();
  const paint = new T.MeshPhongMaterial({ vertexColors: true, shininess: 47, emissive: 0x271625 });
  const forecast = new T.Group(),
    attack = new T.Group();
  scene.add(forecast, attack);
  function build(parent: T.Group, b: Battle, kind: string, tiles: number[]) {
    if (!tiles.length) return;
    if (!cache.has(kind)) cache.set(kind, carve(kind));
    const model = new T.InstancedMesh(cache.get(kind)!, paint, tiles.length);
    const matrix = new T.Matrix4();
    tiles.forEach((at, i) => model.setMatrixAt(i, matrix.makeTranslation(squareAt(at, b.w, b.h))));
    model.name = kind;
    parent.add(model);
  }
  function reset(group: T.Group) {
    for (const child of group.children) if (child instanceof T.InstancedMesh) child.dispose();
    group.clear();
  }
  function begin(b: Battle, previous?: Battle) {
    reset(forecast);
    reset(attack);
    if (previous?.phase === 'enemy' && b.phase !== 'enemy' && previous.hazard)
      build(attack, previous, previous.hazard, previous.danger);
    if (b.hazard) build(forecast, b, b.hazard, b.danger);
    if (b.delayed)
      build(
        forecast,
        b,
        'delayed',
        b.delayed.filter((i) => !b.danger.includes(i)),
      );
  }
  function tick(t: number, ms: number) {
    for (const child of forecast.children) {
      const kind = child.name;
      child.scale.y = kind === 'delayed' ? 1 : 0.9 + 0.27 * Math.sin(t * 4);
      child.position.y = kind === 'abandoned' ? 0.075 + 0.064 * Math.cos(t * 3) : 0.008;
      child.position.z = kind === 'flood' ? 0.064 * Math.sin(t * 3) : 0;
      child.position.x = kind === 'wind' ? 0.072 * Math.cos(t * 5) : 0;
    }
    attack.visible = attack.children.length > 0 && ms < 455;
    if (attack.visible) {
      const lift = Math.sin((Math.PI * ms) / 455);
      attack.scale.y = 1 + lift * 3;
      attack.position.y = 0.24 * lift;
    }
    return attack.visible;
  }
  return {
    begin,
    tick,
    dispose() {
      reset(forecast);
      reset(attack);
      scene.remove(forecast, attack);
      cache.forEach((g) => g.dispose());
      paint.dispose();
    },
  };
}
