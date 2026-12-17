import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { lettering } from './CinemaEngraving';
import { peal, ascent } from './BelfryCues';
import { roll, stamp, haze, type Point } from './BelfryWorkshop';

const { PI, sin, cos, exp } = Math;
const { smoothstep } = T.MathUtils;

// Between blows, let the bronze swing from one extreme to the next.
// Dampen the last arc so the numeral hangs still as the city wakes.
function swing(p: number) {
  const interval = p < peal[1] ? 0 : 1;
  const phase = (PI * (p - peal[interval])) / (peal[interval + 1] - peal[interval]);
  const settle = 1 - smoothstep(p, peal[2], 0.991);
  return (interval ? -1 : 1) * cos(phase) * settle;
}

function bell() {
  const w = workshop();
  const bronze = w.metal(0xb26c35, 30);
  bronze.specular.setHex(0xcd7742);
  const patina = w.metal(0x125150, 28, 0.27);
  patina.specular.setHex(0x061119);
  const gold = w.metal(0xfbaf3f, 49, 0.25);
  const rim = w.metal(0xd97924, 52, 0.13);
  const iron = w.metal(0x271f32, 51);
  iron.specular.setHex(0x584957);
  const contour = [
    [0, -38],
    [29, -39],
    [41, -45],
    [48, -61],
    [54, -120],
    [61, -137],
    [76, -153],
    [92, -164],
    [102, -164],
    [101, -157],
    [93, -146],
    [79, -135],
    [71, -116],
    [65, -88],
    [62, -57],
    [58, -42],
    [48, -34],
    [32, -30],
    [13, -29],
    [0, -29],
  ].map(([r, y]) => new T.Vector2(r, y));
  w.add(new T.LatheGeometry(contour, 56), bronze, 0, 0, 0);
  for (const [r, y, tube] of [
    [100, -161, 4],
    [95, -148, 3],
    [72, -116, 2],
    [63, -61, 3],
    [60, -47, 2],
    [53, -37, 3],
  ]) {
    w.hoop(y === -161 ? rim : gold, r, tube, 0, y, 0, true);
  }
  w.spindle(patina, 74, 91, 17, 0, -134, 0, 48);
  for (let i = 0; i < 32; i++) {
    const a = (PI * i) / 16;
    w.add(
      new T.OctahedronGeometry(1).scale(6, 11, 3),
      i % 4 ? gold : w.ruby,
      83 * sin(a),
      -134,
      83 * cos(a),
      0,
      -0.735,
      a,
    );
    w.add(new T.OctahedronGeometry(1).scale(4, 7, 3), patina, 61 * sin(a), -54, 61 * cos(a), 0, -0.2, a);
  }
  const tablet = workshop();
  tablet.box(gold, 92, 46, 4);
  tablet.box(patina, 86, 39, 5);
  lettering(tablet, tablet.light, 'XIII', 24, 0, 0, 5);
  for (const side of [-1, 1]) {
    for (const y of [-15, 15]) tablet.sphere(tablet.gold, 2.5, side * 39, y, 3);
    for (let j = 0; j < 3; j++) {
      const d = side * (51 + j * 2);
      roll(
        tablet,
        gold,
        [
          [side * 45, 9 - 11 * j, -2],
          [d, 12 - 11 * j, -10],
          [side * 62, 18 - 11 * j, -27],
        ],
        2.3,
        8,
      );
    }
  }
  const plate = tablet.finish();
  plate.position.set(0, -88, 68);
  plate.rotation.x = -0.16;
  for (const s of [-1, 1]) {
    w.hoop(gold, 16, 4, s * 19, -23, 0);
    w.gem(w.ruby, 7, 14, s * 42, -10, 0);
  }
  w.spindle(iron, 13, 21, 31, 0, -17, 0);
  w.box(iron, 114, 15, 25, 0, -7, 0);
  w.box(w.brass, 122, 4, 28, 0, 1, 0);
  w.add(new T.CylinderGeometry(19, 19, 38, 24), gold, 0, 0, 0, 0, PI / 2);
  w.add(new T.CylinderGeometry(13, 13, 39, 24), patina, 0, 0, 1, 0, PI / 2);
  w.sphere(w.ruby, 9, 0, 0, 20);
  const body = w.finish();
  body.name = 'XIII';
  body.add(plate);
  body.position.set(0, 128, 0);
  body.rotation.x = -0.102;
  const hammer = workshop();
  hammer.spindle(iron, 6, 4, 147, 0, -72, 0);
  hammer.sphere(gold, 17, 0, -140, 0);
  hammer.spindle(iron, 5, 8, 29, 0, -155, 0);
  const clapper = hammer.finish();
  clapper.name = 'striker';
  clapper.position.y = -36;
  body.add(clapper);

  const cable = workshop();
  for (let j = 0; j < 23; j++) {
    cable.add(
      new T.TorusGeometry(12, 3, 6, 16).scale(1, 1.5, 1),
      j % 3 === 0 ? gold : iron,
      0,
      j * 26 + 21,
      -13,
      0,
      0,
      j % 2 ? 0.35 : -1.22,
    );
  }
  const chain = cable.finish();
  chain.position.y = 128;
  const flash = haze(164, 0xff8e2f);
  flash.position.set(0, -166, 101);
  body.add(flash);
  const flare = haze(590, 0xdb8534);
  flare.position.set(0, 34, -126);
  return {
    body,
    chain,
    flare,
    seek(p: number) {
      const a = swing(p);
      body.rotation.z = 0.38 * a;
      // The striker moves relative to the casting, contacting the lip on
      // the same normalized frames on which each bronze tone is scheduled.
      clapper.rotation.z = -0.536 * a;
      let resonance = 0;
      for (const hit of peal) if (p >= hit) resonance += exp(-15.7 * (p - hit));
      rim.emissiveIntensity = 0.1 + 1.78 * resonance;
      flash.material.opacity = 0.82 * resonance;
      flare.material.opacity = 0.11 + 0.69 * resonance;
    },
  };
}

// Three depth planes of spires, cornices and gables. The panes use one
// batched geometry with world x driving the travelling wave of lamplight.
function rooftops() {
  const w = workshop();
  const windows: Point[] = [];
  const lamplight = new T.ShaderMaterial({
    uniforms: { progress: { value: 0 } },
    vertexShader: `
     varying vec3 windowAt;
     void main(){
        windowAt=instanceMatrix[3].xyz;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     uniform float progress;
     varying vec3 windowAt;
     void main(){
       float delay=sin(windowAt.x*2.543+windowAt.y*.023);
       float time=progress-.666-windowAt.x*.000284+delay*.029;
       float lit=smoothstep(-.04,.08,time);
       float bloom=exp(-25.*abs(time-.08));
       float distanceFade=smoothstep(160.,700.,-windowAt.z);
       vec3 dusk=mix(vec3(.004,.009,.026),vec3(.029,.033,.095),distanceFade);
       vec3 lamp=mix(dusk,vec3(1.,.41+.21*delay,.097)*(1.-.51*distanceFade),lit);
       gl_FragColor=vec4(lamp+vec3(.96,.74,.31)*bloom,1.);
       #include <colorspace_fragment>
     }`,
  });
  const colours = [0x393560, 0x191c3a, 0x090d21];
  for (let layer = 0; layer < 3; layer++) {
    const wall = new T.MeshBasicMaterial({ color: colours[layer] });
    const slate = new T.MeshBasicMaterial({ color: [0x242355, 0x0e1232, 0x090b21][layer] });
    const roof = new T.MeshBasicMaterial({ color: [0x554979, 0x393460, 0x181a35][layer] });
    const depth = 200 * layer - 668;
    for (let j = -17; j <= 17; j++) {
      const i = j + 17 + layer * 29;
      const z = depth + ((i * 41) % 72);
      const x = j * 76 + (layer - 1) * 29;
      const y = -14 - 70 * layer + 37 * sin(i * 3.023) + 32 * cos(i * 4.21);
      const spire = i % 5 === 0 || i % 7 === 1;
      const width = 69 + ((i * 97) % 19);
      w.box(wall, width, 582, 81, x, y - 291, z);
      w.box(roof, width + 1, 5, 84, x, y - 3, z);
      if (spire) {
        w.box(wall, 48, 105, 50, x, y + 33, z);
        w.spindle(slate, 3, 38, 100, x, y + 135, z, 4);
        w.spindle(roof, 1, 4, 41, x, y + 190, z, 6);
        for (const h of [49, 78]) w.box(roof, 54, 6, 56, x, y + h, z);
        for (const s of [-1, 1]) {
          w.box(roof, 7, 82, 7, x + s * 25, y + 54, z + 18);
          w.spindle(slate, 0, 10, 39, x + s * 25, y + 110, z + 18, 5);
          windows.push([x + s * 9, y + 64, z + 26]);
        }
      } else {
        w.spindle(slate, 12, width * 0.72, 33, x, y + 16, z, 4);
        if (i % 2) w.box(wall, 10, 28, 11, x + 16, y + 26, z + 9);
      }
      for (let row = 0; row < 6; row++) {
        for (let col = -2; col <= 2; col++) {
          if ((i * 3 + col + row * 2) % 7 === 0) continue;
          windows.push([x + col * 13, y - 21 - 29 * row, z + 41]);
        }
      }
    }
  }
  const panes = new T.InstancedMesh(new T.PlaneGeometry(6, 13), lamplight, windows.length);
  const matrix = new T.Matrix4();
  windows.forEach(([x, y, z], i) => panes.setMatrixAt(i, matrix.makeTranslation(x, y, z)));
  const town = w.finish();
  town.add(panes);
  return {
    town,
    seek(p: number) {
      lamplight.uniforms.progress.value = p;
    },
  };
}

// The curtain is anchored in world space. The rising camera reveals
// the higher veil and distant stars behind it, independently of the city.
function aurora() {
  const veil = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
     varying vec2 sky;
     void main(){
       sky=position.xy;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     varying vec2 sky;
     uniform float time;
     float drape(vec2 pos,float phase){
       float u=pos.x+.183*pos.y+phase;
       float meander=sin(2.36*u+time*3.)+.52*sin(4.5*u-time*.8);
       float v=u+.117*meander;
       float hem=pos.y-.23*meander-.06*sin(14.*v+time*6.);
       float streaks=.67+.183*sin(v*145.-time*9.)+.128*sin(v*57.+time*13.)+.067*sin(v*290.);
       float fire=exp(-abs(hem)*40.);
       float billow=exp(-abs(hem)*3.)*smoothstep(-.121,.11,hem);
       return .36*fire+billow*streaks;
     }
     void main(){
       vec2 uv=sky/382.;
       float horizon=exp(-abs(uv.y-.023)*1.55);
       vec3 night=vec3(.004,.006,.021)+horizon*vec3(.112,.047,.151);
       float rising=smoothstep(.17,.57,time);
       float resolve=smoothstep(.44,.77,time);
       float green=drape(uv-vec2(-.4,.47+.1*rising),.61);
       float blue=drape(uv*1.38-vec2(.6,.23),3.7);
       float gold=drape(uv*1.19-vec2(.21,.84),.47);
       night+=green*vec3(.004,.77,.47)*rising;
       night+=blue*vec3(.01,.27,.59)*rising;
       night+=gold*vec3(.83,.413,.05)*resolve;
       night+=vec3(.19,.089,.027)*resolve*horizon;
       gl_FragColor=vec4(night,1.);
       #include <colorspace_fragment>
     }`,
  });
  const canopy = new T.Mesh(new T.PlaneGeometry(6700, 4400), veil);
  canopy.position.z = -976;
  const stars = workshop();
  const pale = new T.MeshBasicMaterial({ color: 0xadcafb });
  for (let i = 0; i < 470; i++) {
    const x = ((i * 227) % 3121) - 1560,
      y = 53 + ((i * 83) % 890),
      r = i % 9 ? 0.86 : 1.7;
    stars.gem(i % 5 ? pale : stars.light, r, r * 1.4, x + sin(i * 23) * 24, y, -917);
    if (i % 27 === 0) {
      stars.gem(stars.light, 1.4, 11, x + sin(i * 23) * 24, y, -917);
      stars.box(stars.light, 15, 1, 1, x + sin(i * 23) * 24, y, -917);
    }
  }
  return {
    canopy,
    pinpoints: stars.finish(),
    seek(p: number) {
      veil.uniforms.time.value = p;
    },
  };
}

// The same eighth note first pressed into the barrel rises on each
// pitch of the closing scale. After the last peal the sparks split out
// beyond the two rows of spires.
function risingNotes() {
  const group = new T.Group();
  const notes = ascent.map(({ onset }, i) => {
    const w = workshop();
    const hot = new T.MeshBasicMaterial({
      color: i % 2 ? 0x8bffff : 0xffec98,
      transparent: true,
      depthWrite: false,
    });
    stamp(w, hot);
    const note = w.finish();
    const halo = haze(48, i % 2 ? 0x4dfbff : 0xffaa34);
    note.add(halo);
    group.add(note);
    const start = onset;
    const sign = i % 2 ? 1 : -1;
    const source = 57 * swing(start);
    return (p: number) => {
      const age = (p - start) / 0.417;
      note.visible = age >= 0 && age < 1;
      if (!note.visible) return;
      const ease = 1 - (1 - age) ** 2;
      note.position.set(
        source + sign * ((187 + (i % 3) * 31) * ease + 38 * sin(7 * age)),
        -49 + 451 * age,
        95 - age * 163,
      );
      note.rotation.z = 0.36 * sin(11 * age + i);
      note.scale.setScalar(0.5 + smoothstep(age, 0, 0.31));
      hot.opacity = 1 - smoothstep(age, 0.62, 1);
      halo.material.opacity = 0.64 * hot.opacity;
    };
  });
  const spark = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    192,
  );
  const frame = new T.Object3D();
  const tint = new T.Color();
  spark.frustumCulled = false;
  group.add(spark);
  for (let i = 0; i < spark.count; i++) spark.setColorAt(i, tint.setHex(i % 3 ? 0xffe098 : 0x96ffff));
  return {
    group,
    seek(p: number) {
      for (const update of notes) update(p);
      for (let i = 0; i < spark.count; i++) {
        const hit = i % 3;
        const age = (p - peal[hit] - (0.096 * ((i * 47) % 97)) / 97) / (0.393 + (i % 7) * 0.018);
        const t = T.MathUtils.clamp(age, 0, 1);
        const strength = sin(t * PI);
        const length = 1 + (i % 4);
        const sign = i % 2 ? 1 : -1;
        const x =
          (hit === 1 ? -1 : 1) * 56 +
          sign * ((143 + (i % 23) * 10) * (1 - (1 - t) ** 3) + 32 * sin(t * 10 + i));
        frame.scale.set(length * strength, length * strength * 2.31, length * strength);
        frame.rotation.z = sign * (t - 1.1) + sin(t * 16 + i) * 0.2;
        frame.position.set(x, -46 + (384 + (i % 17) * 23) * t - 97 * t * t, 28 + cos(i * 28) * 156 * t);
        frame.updateMatrix();
        spark.setMatrixAt(i, frame.matrix);
      }
      spark.instanceMatrix.needsUpdate = true;
    },
  };
}

export function skySong(): Miniature {
  const group = new T.Group();
  group.position.z = 282;
  const sky = aurora(),
    city = rooftops(),
    chime = bell(),
    notes = risingNotes();
  group.add(sky.canopy, sky.pinpoints, city.town, chime.chain, chime.body, chime.flare, notes.group);
  return {
    group,
    tableau: 0.813,
    seek(p) {
      sky.seek(p);
      city.seek(p);
      chime.seek(p);
      notes.seek(p);
    },
  };
}
