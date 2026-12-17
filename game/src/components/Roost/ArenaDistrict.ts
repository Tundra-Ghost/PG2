import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAIL, DEPTH } from './ArenaProjection';

type Climate = 'leaves' | 'haze' | 'wind' | 'rain' | 'snow' | 'embers' | 'pollen' | 'mist';
interface District {
  climate: Climate;
  accent: string;
  casing: string;
  metal: string;
  ivory: string;
  ebony: string;
  gloss: number;
}
function place(
  climate: Climate,
  accent: string,
  casing: string,
  metal: string,
  ivory: string,
  ebony: string,
  gloss: number,
): District {
  return { climate, accent, casing, metal, ivory, ebony, gloss };
}
export const districts: District[] = [
  place('leaves', '#ffbc5b', '#4a2211', '#e2ae58', '#ffdbaa', '#241921', 29),
  place('haze', '#56efe2', '#142b37', '#8aa9a8', '#d3e4d8', '#0c2430', 47),
  place('wind', '#ffbf70', '#36201f', '#ffce79', '#ffe2ad', '#221626', 61),
  place('rain', '#f270ff', '#251334', '#789bdf', '#cfcdff', '#111043', 91),
  place('snow', '#bf95ff', '#241837', '#bdacee', '#eedaff', '#291541', 46),
  place('snow', '#ff4464', '#3a101d', '#c0985d', '#ffcebb', '#2a0a22', 57),
  place('pollen', '#81ffa7', '#11332c', '#c9bd65', '#dfffe2', '#08332f', 78),
  place('rain', '#6cdfff', '#102943', '#e8ad68', '#c6eaff', '#092547', 102),
  place('mist', '#d9acff', '#302638', '#bb8e59', '#ebdcfc', '#251a39', 28),
  place('embers', '#ff9837', '#412316', '#fdaf55', '#ffe6b7', '#331119', 69),
];

/** Batch the table's cast metal hardware as one vertex-coloured mesh. */
export function fittings(d: number, w: number, h: number) {
  const { casing, accent, metal } = districts[d];
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: string, x: number, y: number, z: number) {
    const part = g.index ? g.toNonIndexed() : g;
    const values = new Float32Array(part.getAttribute('position').count * 3),
      rgb = new T.Color(color);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    part.setAttribute('color', new T.BufferAttribute(values, 3));
    part.translate(x, y, z);
    parts.push(part);
  }
  const sides = [-1, 1];
  for (const a of sides)
    for (const b of sides) {
      const x = (a * (w + RAIL)) / 2,
        z = (b * (h + RAIL)) / 2;
      const point = (g: T.BufferGeometry, color: string, y: number, dx = 0, dz = 0) =>
        add(g, color, x + dx, y, z + dz);
      const band = (r: number, y: number, c = metal) =>
        point(new T.TorusGeometry(r, 0.019, 5, 20).rotateX(Math.PI / 2), c, y);
      point(new T.CylinderGeometry(0.176, 0.193, DEPTH, 8), metal, -DEPTH * 0.4);
      point(new T.CylinderGeometry(0.153, 0.153, 0.045, 12), casing, 0.045);
      band(0.151, 0.071);
      switch (d) {
        case 0: // Inset lanterns with fluted caps
        case 8: // Aviary cages
          point(new T.CylinderGeometry(0.081, 0.109, 0.226, 8), d === 8 ? casing : accent, 0.17);
          for (let i = 0; i < (d === 8 ? 10 : 4); i++) {
            const t = (i * 2 * Math.PI) / (d === 8 ? 10 : 4);
            point(
              new T.CylinderGeometry(0.009, 0.012, 0.26, 5),
              metal,
              0.187,
              0.112 * Math.sin(t),
              0.112 * Math.cos(t),
            );
          }
          point(new T.ConeGeometry(0.166, 0.127, 8), metal, 0.355);
          point(new T.OctahedronGeometry(0.049), accent, 0.435);
          break;
        case 1: // Round signal lights
          point(new T.CylinderGeometry(0.127, 0.124, 0.216, 16), casing, 0.154);
          for (const y of [0.124, 0.221, 0.276]) band(0.123, y);
          point(new T.SphereGeometry(0.091, 10, 6), accent, 0.283);
          break;
        case 2: // Exchange bullion
          for (let i = 0; i < 4; i++)
            point(
              new T.BoxGeometry(0.247 - i * 0.024, 0.059, 0.242 - i * 0.024).rotateY(0.785),
              i === 2 ? accent : metal,
              0.09 + i * 0.058,
            );
          break;
        case 3:
          for (let i = 0; i < 4; i++)
            point(
              new T.BoxGeometry(0.223, 0.044, 0.221).rotateY(i * 0.46),
              i % 2 ? '#39e4ff' : accent,
              0.101 + i * 0.067,
            );
          break;
        case 4:
        case 5:
          for (let i = -1; i <= 1; i++)
            point(
              new T.ConeGeometry(0.069, i === 0 ? 0.438 : 0.251, 6).rotateZ(i * 0.24),
              i === 0 ? accent : metal,
              i === 0 ? 0.269 : 0.167,
              -i * 0.104,
            );
          break;
        case 6:
          for (let j = 0; j < 7; j++) {
            const t = (2 * Math.PI * j) / 7;
            point(
              new T.OctahedronGeometry(0.053).scale(1, 2.16, 1).rotateX(0.57).rotateY(t),
              j % 2 ? metal : accent,
              0.137,
              Math.sin(t) * 0.093,
              Math.cos(t) * 0.093,
            );
          }
          point(new T.IcosahedronGeometry(0.079), accent, 0.22);
          break;
        case 7:
          point(new T.CylinderGeometry(0.101, 0.101, 0.194, 14), casing, 0.156);
          for (let i = 0; i < 3; i++) band(0.11, 0.114 + i * 0.043, '#d59b5a');
          point(new T.CylinderGeometry(0.148, 0.139, 0.059, 14), metal, 0.272);
          break;
        case 9:
          point(new T.CylinderGeometry(0.112, 0.122, 0.113, 12), metal, 0.119);
          for (let i = 0; i < 10; i++) {
            const t = i * 0.6283;
            point(
              new T.BoxGeometry(0.041, 0.081, 0.072).rotateY(t),
              metal,
              0.145,
              0.135 * Math.sin(t),
              0.135 * Math.cos(t),
            );
          }
          band(0.086, 0.188, casing);
          point(new T.OctahedronGeometry(0.071), accent, 0.189);
      }
    }
  for (const side of sides) {
    for (let i = 0; i < w; i++) {
      const x = (1 - w) * 0.5 + i;
      const z = side * (h * 0.5 + RAIL + 0.009);
      switch (d) {
        case 3:
        case 5:
        case 1:
          add(new T.BoxGeometry(0.835, 0.033, 0.032), i % 2 === 0 && d === 3 ? '#29ffff' : accent, x, -0.145, z);
          break;
        case 7:
          add(new T.TorusGeometry(0.058, 0.018, 6, 18), metal, x, -0.152, z);
          break;
        default:
          add(new T.BoxGeometry(0.087, 0.087, 0.042).rotateZ(Math.PI / 4), i % 2 ? metal : accent, x, -0.144, z);
      }
    }
    for (let i = 1; i < h; i++) {
      const x = side * (w + RAIL) * 0.5,
        z = i - h * 0.5;
      add(new T.BoxGeometry(0.055, 0.012, 0.055).rotateY(0.785), i % 2 ? metal : accent, x, 0.008, z);
    }
  }
  const hardware = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 64, specular: 0x887b55 }),
  );
  for (const p of parts) p.dispose();
  hardware.castShadow = true;
  return hardware;
}
