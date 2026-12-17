import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kind } from './types';

// Details are baked into the master carving. One draw per piece, including
// the prongs, setting, wing feathers, reins and the waved gold fillet.
export function inlay(original: T.BufferGeometry, kind: Kind, white: boolean) {
  const parts = [original];
  const gold = white ? 0xcf8625 : 0xe6a549;
  const gem = white ? 0x00c5bb : 0xf12d60;
  const shade = white ? 0x502215 : 0x1d1937;
  const side = [1, -1];
  function add(g: T.BufferGeometry, tint: number, x: number, y: number, z: number) {
    const part = g.index ? g.toNonIndexed() : g;
    part.translate(x, y, z);
    const values = new Float32Array(3 * part.getAttribute('position').count),
      color = new T.Color(tint);
    for (let i = 0; i < values.length; i += 3) color.toArray(values, i);
    part.setAttribute('color', new T.BufferAttribute(values, 3));
    parts.push(part);
  }
  function band(y: number, r: number, width: number, c = gold) {
    add(new T.TorusGeometry(r, width, 5, 32).rotateX(Math.PI / 2), c, 0, y, 0);
  }
  if (kind === 'pawn') {
    band(0.203, 0.204, 0.014);
    band(0.41, 0.204, 0.014);
    // A fine diadem distinguishes the pawn head from the bishop's mitre.
    band(0.536, 0.175, 0.018, white ? shade : gold);
    add(new T.OctahedronGeometry(0.043), gold, 0, 0.54, 0.182);
  } else {
    band(0.24, 0.251, 0.018);
    band(0.289, kind === 'rook' ? 0.244 : 0.176, 0.014, shade);
    if (kind === 'knight') {
      for (const s of side) {
        const rein = new T.CatmullRomCurve3([
          new T.Vector3(0.26, 0.734, s * 0.102),
          new T.Vector3(0.15, 0.607, s * 0.141),
          new T.Vector3(-0.012, 0.552, s * 0.172),
          new T.Vector3(-0.192, 0.734, s * 0.125),
        ]);
        add(new T.TubeGeometry(rein, 14, 0.016, 5, false), gold, 0, 0, 0);
        add(new T.OctahedronGeometry(0.044), gem, 0.13, 0.913, 0.157 * s);
      }
    } else if (kind === 'rook') {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        add(
          new T.BoxGeometry(0.049, 0.174, 0.014).rotateY(a),
          shade,
          0.235 * Math.sin(a),
          0.507,
          0.235 * Math.cos(a),
        );
        add(new T.ConeGeometry(0.046, 0.067, 4).rotateY(a), gold, 0.22 * Math.sin(a), 0.592, 0.22 * Math.cos(a));
      }
      band(0.357, 0.244, 0.021);
    } else {
      const height = kind === 'king' ? 0.78 : kind === 'queen' ? 0.719 : 0.62;
      band(height - 0.12, 0.163, 0.018);
      const count = kind === 'bishop' ? 2 : 4;
      for (const s of side)
        for (let i = 0; i < count; i++) {
          const feather = new T.SphereGeometry(1, 8, 5)
            .scale(0.041, 0.137 - i * 0.014, 0.029)
            .rotateZ(-s * (0.78 + i * 0.104));
          add(feather, i % 2 ? 0xffd982 : gold, s * (0.14 + 0.022 * i), height - 0.125 + i * 0.062, 0.093);
        }
      if (kind === 'king') add(new T.OctahedronGeometry(0.069), gem, 0, 1.266, 0.064);
      if (kind === 'bishop') band(0.784, 0.204, 0.018);
    }
    const z = kind === 'rook' ? 0.253 : kind === 'knight' ? 0.208 : 0.184;
    const y = kind === 'rook' ? 0.332 : kind === 'knight' ? 0.392 : kind === 'bishop' ? 0.559 : 0.635;
    for (const s of side) {
      add(new T.BoxGeometry(0.126, 0.126, 0.027).rotateZ(0.785), gold, 0, y, s * z);
      add(new T.OctahedronGeometry(0.061).scale(1, 1.28, 0.76), gem, 0, y, s * (z + 0.012));
    }
  }
  return mergeGeometries(parts);
}

/** Analytic softbox and grazing reflections over the district lights. The
 * bright edge on dark enamel keeps a knight legible over a black square. */
export function lacquer(white: boolean) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: white ? 45 : 74,
    specular: white ? 0x64564a : 0x697686,
  });
  material.customProgramCacheKey = () => (white ? 'roost-porcelain' : 'roost-obsidian');
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 toEye=normalize(vViewPosition);
      float edge=1.0-clamp(dot(normal,toEye),0.0,1.0);
      vec3 reflected=reflect(-toEye,normal);
      float pane=smoothstep(.89,1.0,dot(reflected,vec3(-.708,.518,.48)));
      float strip=smoothstep(.94,.995,dot(reflected,vec3(.795,.43,-.426)));
      float inlay=smoothstep(.18,.55,diffuseColor.r-diffuseColor.b);
      vec3 lightTint=mix(${white ? 'vec3(.67,.74,1.)' : 'vec3(.37,.55,1.)'},vec3(1.,.75,.28),inlay);
      outgoingLight += lightTint * (edge*edge*.39 + pane*.17 + strip*.22);
      outgoingLight += diffuseColor.rgb*inlay*max(0.,normal.y)*.19;
      ${white ? 'outgoingLight*=.93;' : 'outgoingLight+=vec3(.006,.01,.022)*(1.-inlay);'}
      #include <opaque_fragment>
    `,
    );
  };
  return material;
}
