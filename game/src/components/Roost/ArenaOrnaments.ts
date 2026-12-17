import { inlay, lacquer } from './ArenaCarving';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Fighter } from './types';
import type { chessSet } from '../Board3D/staunton';

const BRASS = 0xe3ad51,
  SILVER = 0xdbe3ff,
  DARK = 0x24172a,
  RED = 0xf12936,
  ICE = 0x5decff,
  VIOLET = 0xc065ff;
/**
 * Each ornament is one shared model. Pearl wings, siege equipment and badges
 * stay attached to their owner through captures, knockback and promotions.
 */
function sculpt(id: string) {
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.translate(x, y, z);
    const ink = new T.Color(color);
    const rgb = new Float32Array(geo.getAttribute('position').count * 3);
    for (let i = 0; i < rgb.length; i += 3) ink.toArray(rgb, i);
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(geo);
  }
  function oval(c: number, x: number, y: number, z: number, w: number, h = w, d = w, angle = 0) {
    add(new T.SphereGeometry(1, 12, 10).scale(w, h, d).rotateZ(angle), c, x, y, z);
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    add(new T.BoxGeometry(w, h, d).rotateZ(angle), c, x, y, z);
  }
  function point(c: number, x: number, y: number, z: number, r: number, h: number, angle = 0) {
    add(new T.ConeGeometry(r, h, 8).rotateZ(angle), c, x, y, z);
  }
  function hoop(c: number, y: number, r: number, weight = 0.024) {
    add(new T.TorusGeometry(r, weight, 6, 26).rotateX(Math.PI / 2), c, 0, y, 0);
  }
  const sides = [-1, 1];
  switch (id) {
    // Full miniature props for the telegraphed lane events.
    case 'train':
      box(0x2c2835, 0, 0.32, 0, 2.58, 0.48, 0.68);
      box(SILVER, 0, 0.58, 0, 2.6, 0.33, 0.75);
      box(BRASS, 0.08, 0.26, 0, 2.48, 0.08, 0.735);
      box(RED, 0, 0.79, 0, 2.65, 0.098, 0.8);
      box(BRASS, 0, 0.88, 0, 1.76, 0.1, 0.52);
      for (const s of sides) {
        for (let n = -4; n <= 4; n++)
          box(n === 4 ? ICE : 0xffba54, n * 0.261, 0.57, s * 0.386, 0.187, 0.19, 0.044);
        for (const x of [-0.96, -0.63, 0.63, 0.96]) oval(DARK, x, 0.18, s * 0.271, 0.158, 0.158, 0.1);
        oval(0xffefac, 1.29, 0.416, s * 0.207, 0.066, 0.073, 0.076);
      }
      break;
    case 'broom':
      for (let n = -4; n <= 4; n++)
        box(n % 2 ? 0xc46b19 : BRASS, -0.27, 0.127, n * 0.093, 0.63, 0.193, 0.093, 0.076);
      box(RED, -0.064, 0.213, 0, 0.145, 0.19, 0.893, 0.11);
      box(0x8b553d, 0.04, 0.294, 0, 0.187, 0.178, 0.94, 0.06);
      box(BRASS, 0.85, 1.05, 0, 0.121, 2.294, 0.121, -0.802);
      break;
    case 'wall':
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 3; j++)
          box(i === 1 ? 0x806977 : 0x514956, (j - 1) * 0.285, 0.07 + i * 0.12, 0, 0.269, 0.11, 0.38);
      for (const s of sides) box(BRASS, s * 0.322, 0.15, 0, 0.051, 0.298, 0.417);
      break;
    case 'bread':
      oval(0xb5550f, 0, 0.082, 0, 0.356, 0.107, 0.193);
      oval(0xffb638, 0, 0.122, 0, 0.345, 0.134, 0.181);
      for (const x of [-0.15, 0, 0.15]) {
        const surface = x === 0 ? 0.247 : 0.233;
        add(new T.SphereGeometry(1, 10, 6).scale(0.031, 0.019, 0.105).rotateY(-0.48), 0x743810, x, surface, 0);
        add(
          new T.SphereGeometry(1, 10, 6).scale(0.022, 0.019, 0.095).rotateY(-0.48),
          0xffeb97,
          x + 0.024,
          surface + 0.007,
          0,
        );
      }
      break;
    case 'cup':
      add(new T.CylinderGeometry(0.217, 0.35, 0.72, 28), 0x402069, 0, 0.37, 0);
      hoop(BRASS, 0.08, 0.35);
      hoop(BRASS, 0.72, 0.214);
      hoop(BRASS, 0.55, 0.247);
      oval(BRASS, 0, 0.805, 0, 0.09);
      oval(VIOLET, 0, 0.422, 0.285, 0.08, 0.13, 0.05);
      break;
    case 'boss':
      hoop(RED, 0.13, 0.394, 0.036);
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          const x = s * (0.35 - i * 0.052);
          point(i === 0 ? BRASS : 0xba2352, x, 0.724 - i * 0.075, -0.17, 0.069, 0.548, -s * 0.51);
        }
      oval(RED, 0, 0.52, 0.165, 0.079, 0.11, 0.046);
      break;
    case 'phantom':
    case 'ghost':
      hoop(id === 'ghost' ? ICE : VIOLET, 0.47, 0.314, 0.031);
      hoop(SILVER, 0.33, 0.277, 0.019);
      for (const s of sides) point(ICE, 0.27 * s, 0.621, 0, 0.07, 0.415, -s * 0.54);
      break;
    case 'berserker':
      hoop(DARK, 0.37, 0.241);
      for (const s of sides) {
        point(RED, s * 0.187, 1.053, 0, 0.114, 0.344, -s * 0.45);
      }
      break;
    case 'stampede':
      hoop(DARK, 0.365, 0.23, 0.046);
      for (const s of sides) {
        point(BRASS, s * 0.287, 0.533, 0.11, 0.093, 0.315, -s * 0.736);
        oval(RED, s * 0.242, 0.431, 0.133, 0.08);
      }
      break;
    case 'pegasus':
      for (const s of sides)
        for (let i = 0; i < 4; i++) {
          oval(
            i === 0 ? BRASS : SILVER,
            s * (0.31 - i * 0.038),
            0.724 - i * 0.092,
            -0.133,
            0.053,
            0.291 - i * 0.023,
            0.087,
            -s * (0.482 + i * 0.16),
          );
        }
      break;
    case 'bomb':
      hoop(RED, 0.36, 0.15, 0.048);
      box(DARK, 0.047, 0.779, 0, 0.063, 0.278, 0.066, -0.43);
      oval(RED, 0.132, 0.899, 0, 0.117, 0.138, 0.097);
      point(0xff9028, 0.169, 1.01, 0, 0.097, 0.226, -0.48);
      break;
    case 'pickpocket':
      for (const s of sides) oval(BRASS, s * 0.214, 0.38, 0.07, 0.125, 0.149, 0.133);
      hoop(DARK, 0.497, 0.208, 0.037);
      hoop(BRASS, 0.609, 0.198, 0.029);
      break;
    case 'mimic':
      for (const s of sides) oval(VIOLET, s * 0.188, 0.56, 0, 0.147, 0.138, 0.147);
      hoop(BRASS, 0.377, 0.163);
      break;
    case 'union':
      box(BRASS, 0.174, 0.611, 0.041, 0.036, 0.75, 0.036);
      box(RED, 0.298, 0.91, 0.045, 0.242, 0.154, 0.035);
      oval(BRASS, 0.175, 1.013, 0.041, 0.04);
      break;
    case 'freight':
      for (const s of sides) {
        box(DARK, s * 0.286, 0.49, 0, 0.127, 0.42, 0.283);
        oval(BRASS, s * 0.286, 0.536, 0.165, 0.089);
      }
      hoop(BRASS, 0.293, 0.339);
      break;
    case 'fortress':
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * i) / 4;
        add(
          new T.BoxGeometry(0.11, 0.339, 0.128).rotateY(a),
          i % 2 ? BRASS : SILVER,
          0.29 * Math.cos(a),
          0.413,
          0.29 * Math.sin(a),
        );
      }
      hoop(BRASS, 0.54, 0.372);
      break;
    case 'sniper':
      add(new T.CylinderGeometry(0.073, 0.119, 0.59, 16).rotateZ(-1.33), DARK, 0.167, 0.978, 0.016);
      add(new T.CylinderGeometry(0.087, 0.092, 0.085, 16).rotateZ(-1.33), BRASS, 0.425, 1.043, 0.016);
      oval(RED, 0, 1.089, 0, 0.059);
      break;
    case 'wrecking':
      box(BRASS, 0.237, 0.538, 0.09, 0.114, 0.468, 0.077, -0.65);
      oval(DARK, 0.306, 0.69, 0.155, 0.17);
      point(RED, 0.371, 0.889, 0.172, 0.064, 0.15, -0.35);
      break;
    case 'oracle':
      add(new T.TorusGeometry(0.148, 0.034, 6, 24), BRASS, 0, 0.6, 0.194);
      oval(VIOLET, 0, 0.6, 0.191, 0.107);
      break;
    case 'healer':
      box(0x20fbb0, 0, 0.509, 0.238, 0.393, 0.105, 0.096);
      box(0x20fbb0, 0, 0.509, 0.238, 0.105, 0.41, 0.096);
      break;
    case 'zealot':
      for (const s of sides) point(RED, s * 0.25, 0.741, -0.115, 0.078, 0.763, -s * 0.374);
      break;
    case 'enraged': {
      // A broken floating halo clasped behind the monarch, with a fan of quills.
      add(new T.TorusGeometry(0.51, 0.042, 6, 36, 5.6).rotateZ(-1.25), BRASS, 0, 0.81, -0.24);
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.36;
        point(i % 2 === 0 ? RED : BRASS, 0.498 * Math.sin(a), 0.81 + 0.498 * Math.cos(a), -0.23, 0.052, 0.23, -a);
        oval(0xff9072, 0.498 * Math.sin(a), 0.81 + 0.498 * Math.cos(a), -0.18, 0.037);
      }
      for (const s of sides)
        for (let i = 0; i < 3; i++)
          oval(
            i % 2 ? RED : DARK,
            s * (0.35 - i * 0.04),
            0.56 - 0.087 * i,
            -0.204,
            0.076,
            0.36,
            0.046,
            -s * (0.69 + i * 0.19),
          );
      break;
    }
    case 'shrapnel':
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        add(
          new T.ConeGeometry(0.077, 0.246, 5).rotateX(0.9).rotateY(a),
          i % 2 ? RED : DARK,
          0.25 * Math.sin(a),
          0.35,
          0.25 * Math.cos(a),
        );
      }
      break;
    case 'fireproof':
      for (const s of sides) point(ICE, s * 0.242, 0.48, 0.1, 0.093, 0.61, -s * 0.31);
      hoop(ICE, 0.216, 0.265, 0.043);
      break;
    case 'tip':
    case 'hoard':
      for (let n = 0; n < (id === 'tip' ? 3 : 5); n++)
        add(
          new T.CylinderGeometry(0.113, 0.113, 0.05, 14),
          n % 2 ? 0xffda68 : BRASS,
          0.119,
          0.246 + n * 0.053,
          0.307,
        );
      if (id === 'hoard') oval(RED, 0.122, 0.52, 0.31, 0.083);
      break;
    case 'cache':
      box(0x854630, 0, 0.31, 0.306, 0.37, 0.198, 0.178);
      box(BRASS, 0, 0.38, 0.306, 0.386, 0.05, 0.189);
      box(SILVER, 0, 0.31, 0.41, 0.054, 0.083, 0.04);
      break;
    case 'mask':
      oval(SILVER, 0, 0.563, 0.197, 0.242, 0.187, 0.077);
      for (const s of sides) oval(DARK, s * 0.095, 0.59, 0.27, 0.066, 0.026, 0.017, -s * 0.27);
      break;
    case 'talons':
    case 'trample':
      for (const s of sides)
        for (let i = 0; i < 3; i++)
          point(
            id === 'talons' ? SILVER : RED,
            s * (0.21 + 0.068 * i),
            0.27,
            0.22,
            0.044,
            0.32 + 0.04 * i,
            -s * (0.4 + i * 0.12),
          );
      if (id === 'trample') hoop(BRASS, 0.23, 0.383, 0.046);
      break;
    case 'banner':
      box(BRASS, -0.21, 0.662, 0, 0.035, 0.89, 0.035);
      box(0x49dfeb, -0.324, 0.953, 0, 0.2, 0.24, 0.04);
      point(BRASS, -0.21, 1.125, 0, 0.065, 0.13);
      break;
    case 'march':
    case 'wake':
    case 'flight':
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          const y = id === 'march' ? 0.29 : id === 'wake' ? 0.48 : 0.96;
          oval(
            id === 'wake' ? VIOLET : id === 'march' ? BRASS : ICE,
            s * (0.264 + i * 0.032),
            y - 0.041 * i,
            0.106,
            0.044,
            0.181,
            0.059,
            -s * (0.61 + i * 0.27),
          );
        }
      break;
    case 'veil':
      for (let i = 0; i < 8; i++)
        oval(0x9ab3ed, 0.27 * Math.cos(i * 0.785), 0.532, 0.24 * Math.sin(i * 0.785), 0.065, 0.23, 0.067);
      break;
    case 'fury':
      for (let i = 0; i < 6; i++)
        point(i % 2 ? RED : 0xff8428, -0.19 - 0.022 * i, 0.94 - i * 0.077, -0.01, 0.078, 0.42, 0.58 + i * 0.094);
      break;
    case 'hide':
    case 'rampart':
      for (const s of sides) {
        box(id === 'hide' ? 0xac5639 : SILVER, s * 0.297, 0.426, 0, 0.127, 0.45, 0.342, -s * 0.22);
        for (let i = 0; i < 3; i++) oval(BRASS, s * (0.262 + 0.019 * i), 0.336 + i * 0.101, 0.177, 0.032);
      }
      if (id === 'rampart') hoop(DARK, 0.671, 0.351, 0.049);
      break;
    case 'lance':
      box(BRASS, 0.26, 0.682, 0.23, 0.041, 1.046, 0.041, -0.189);
      point(0xffed82, 0.371, 1.26, 0.23, 0.09, 0.338, -0.189);
      break;
    case 'vision':
      for (const s of sides) {
        add(new T.TorusGeometry(0.089, 0.022, 6, 14), BRASS, s * 0.108, 0.89, 0.167);
        oval(ICE, s * 0.108, 0.89, 0.168, 0.082, 0.082, 0.041);
      }
      break;
    case 'portent':
      hoop(VIOLET, 1.147, 0.281);
      for (let i = 0; i < 5; i++)
        oval(BRASS, 0.28 * Math.sin(1.257 * i), 1.147, 0.28 * Math.cos(1.257 * i), 0.045);
      break;
    case 'salve':
      for (const s of sides) {
        oval(0x18efb4, s * 0.26, 0.43, 0.15, 0.096, 0.179, 0.096);
        box(BRASS, s * 0.26, 0.59, 0.15, 0.096, 0.084, 0.096);
      }
      break;
    case 'hymn':
      for (const s of sides)
        for (let i = 0; i < 4; i++) {
          const x = s * (0.14 + i * 0.073),
            h = 0.205 + i * 0.123;
          add(new T.CylinderGeometry(0.029, 0.037, h, 8), BRASS, x, 0.395 + h / 2, -0.102);
          oval(SILVER, x, 0.395 + h, -0.102, 0.043, 0.026, 0.043);
        }
      break;
    case 'wraith':
    case 'martyr':
      for (const s of sides)
        add(
          new T.TorusGeometry(0.243, 0.042, 6, 21, 4.21).rotateZ(0.37).rotateY(0.71 * s),
          id === 'wraith' ? ICE : RED,
          s * 0.182,
          0.895,
          -0.047,
        );
      if (id === 'martyr') oval(RED, 0, 0.66, 0.24, 0.125, 0.164, 0.098);
      break;
    case 'reap':
      box(DARK, -0.332, 0.711, 0.164, 0.038, 1.069, 0.038);
      add(new T.TorusGeometry(0.339, 0.052, 4, 22, 1.89).rotateZ(1.13), SILVER, -0.005, 1.009, 0.164);
      break;
    case 'sunfire':
      for (let i = 0; i < 10; i++) {
        const a = i * 0.628;
        point(0xffbb20, 0.328 * Math.sin(a), 0.901 + 0.328 * Math.cos(a), -0.17, 0.063, 0.217, -a);
      }
      break;
    case 'brake':
      add(new T.TorusGeometry(0.163, 0.031, 5, 24), RED, 0, 0.451, 0.297);
      for (let i = 0; i < 3; i++) box(BRASS, 0, 0.451, 0.297, 0.031, 0.333, 0.031, i * 1.047);
      break;
    case 'ram':
      box(DARK, 0, 0.47, 0.325, 0.681, 0.22, 0.133);
      for (let i = -2; i <= 2; i++)
        add(new T.ConeGeometry(0.067, 0.154, 5).rotateX(Math.PI / 2), BRASS, i * 0.132, 0.47, 0.455);
      break;
    case 'bastion':
      oval(0x288bc6, 0, 0.468, 0.34, 0.23, 0.279, 0.054);
      oval(BRASS, 0, 0.468, 0.38, 0.167, 0.19, 0.04);
      break;
    case 'reload':
      for (let i = 0; i < 5; i++) {
        const x = 0.064 * (i - 2);
        box(BRASS, x, 0.334, 0.286, 0.049, 0.212, 0.043);
        point(RED, x, 0.47, 0.286, 0.03, 0.083);
      }
      break;
    case 'scope':
      add(new T.CylinderGeometry(0.09, 0.066, 0.406, 12).rotateX(Math.PI / 2), DARK, 0, 1.036, 0.092);
      oval(ICE, 0, 1.036, 0.296, 0.083, 0.082, 0.026);
      break;
    case 'salvage':
      for (let i = 0; i < 8; i++)
        box(
          i % 2 ? SILVER : BRASS,
          0.298 * Math.sin(i * 0.785),
          0.297,
          0.298 * Math.cos(i * 0.785),
          0.142,
          0.129,
          0.144,
          0.4,
        );
      break;
    case 'breach':
      box(BRASS, -0.29, 0.602, 0.194, 0.038, 0.853, 0.046, 0.092);
      box(DARK, -0.308, 0.973, 0.194, 0.307, 0.172, 0.192, 0.092);
      box(SILVER, -0.42, 0.967, 0.194, 0.082, 0.202, 0.215, 0.092);
      break;
    case 'powder':
      // Sealed red charges around the base leave evolution ornaments visible.
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * i) / 4;
        add(new T.CylinderGeometry(0.049, 0.049, 0.179, 7), RED, 0.286 * Math.sin(a), 0.211, 0.286 * Math.cos(a));
      }
      for (const y of [0.156, 0.269]) hoop(BRASS, y, 0.329, 0.018);
      oval(0xffc03c, 0, 0.339, 0.307, 0.043, 0.09, 0.036, -0.41);
      break;
    case 'regalia':
      hoop(BRASS, 0.927, 0.221);
      for (let i = 0; i < 6; i++)
        point(BRASS, 0.18 * Math.cos(i * 1.047), 0.99, 0.18 * Math.sin(i * 1.047), 0.062, 0.187);
      break;
    default:
      hoop(BRASS, 0.441, 0.253);
  }
  const combined = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return combined;
}

export function ornaments(set: ReturnType<typeof chessSet>) {
  const carvings = new Map<T.BufferGeometry, T.BufferGeometry>();
  const ivory = lacquer(true),
    obsidian = lacquer(false);
  const geos = new Map<string, T.BufferGeometry>();
  const polish = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 42,
    specular: 0x544c55,
    emissive: 0x140b16,
  });
  function make(id: string) {
    let g = geos.get(id);
    if (!g) {
      g = sculpt(id);
      geos.set(id, g);
    }
    return new T.Mesh(g, polish);
  }
  function fighter(unit: Fighter, royal: boolean, phase = 1, charged = false) {
    const group = new T.Group();
    if (unit.hidden) {
      group.add(make('cup'));
    } else {
      const model = set.make(unit.kind, !unit.enemy);
      const original = model.geometry;
      if (!carvings.has(original)) carvings.set(original, inlay(original, unit.kind, !unit.enemy));
      model.geometry = carvings.get(original)!;
      model.material = unit.enemy ? obsidian : ivory;
      group.add(model);
      if (unit.boss) group.add(make('boss'));
      if (unit.boss && phase > 1) group.add(make('enraged'));
      if (unit.evo) group.add(make(unit.evo));
      if (unit.mutation) group.add(make(unit.mutation));
      if (charged && unit.kind === 'pawn') group.add(make('powder'));
      if (royal && unit.kind === 'pawn') group.add(make('regalia'));
      if (unit.kind === 'knight' && unit.enemy) group.rotation.y = Math.PI;
    }
    return group;
  }
  return {
    fighter,
    make,
    dispose() {
      ivory.dispose();
      obsidian.dispose();
      carvings.forEach((g) => g.dispose());
      polish.dispose();
      geos.forEach((g) => g.dispose());
    },
  };
}
