import * as T from 'three';
import { marks, sigils } from './sigils';
import type { Moment } from './winter/direction';
import { stageProp, workshop } from './CinemaSet';
import { mapleLeaf } from '../ParkMenu/mapleCanopy';

const { smoothstep, lerp } = T.MathUtils;
export type Miniature = { group: T.Group; seek: (progress: number) => void; tableau: number };

/** A velvet dais replaces the shared actor desk for close views. */
export function miniatureStage() {
  const { box, black, brass, gold, hoop, spindle, gem, sphere, light, metal, finish } = workshop();
  const ebony = metal(0x101529, 28);
  ebony.specular.setHex(0x292531);
  spindle(black, 194, 208, 160, 0, -203, 282, 24);
  for (const r of [210, 222, 244, 300, 316]) {
    hoop(gold, r, 1.8, 0, -157, 282, true);
  }
  box(ebony, 3600, 52, 1040, 0, -187, 120);
  box(brass, 3600, 10, 4, 0, -165, 638);
  for (let i = -30; i <= 30; i++) {
    const x = i * 34;
    gem(i % 3 ? brass : gold, 6, 12, x, -161, 30);
    gem(brass, 4, 8, x, -161, 510);
    if (i % 6 === 0) {
      box(brass, 8, 1, 330, x, -160, -160);
      gem(gold, 6, 12, x, -155, 0);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (262 + 69 * i),
        y = -48 + i * 37,
        z = 64 - i * 52;
      spindle(black, 21, 26, 160, x, -95, z, 8);
      spindle(brass, 19, 21, 22, x, y - 22, z);
      for (const r of [20, 25]) hoop(gold, r, 2, x, y - 13, z, true);
      spindle(brass, 5, 12, 62, x, y + 15, z, 8);
      sphere(light, 11, x, y + 47, z);
      gem(light, 7, 22, x, y + 58, z);
    }
  }
  return finish();
}

/** A small carved board stands on the projection plinth. Distances are in
 * scene units and zero height is the top of the inlay. */
function table() {
  const { black, gold, brass, ivory, box, gem, finish } = workshop();
  box(black, 436, 23, 216, 0, -15, 0);
  box(gold, 440, 3, 220, 0, -7, 0);
  box(brass, 439, 6, 219, 0, -24, 0);
  box(gold, 429, 2.2, 209, 0, -3.5, 0);
  for (let row = -1; row <= 1; row++) {
    for (let file = -3; file <= 3; file++) {
      box((row + file) % 2 ? ivory : black, 58.8, 4, 58.8, file * 60, -2, row * 60);
    }
  }
  for (let i = -7; i <= 7; i++) gem(gold, 3, 5, i * 28, -15, 108);
  const group = finish();
  group.position.set(0, -104, 282);
  return group;
}

function shadow(group: T.Group, r: number) {
  const s = new T.Mesh(
    new T.CircleGeometry(r, 32),
    new T.MeshBasicMaterial({
      color: 0x140816,
      transparent: true,
      opacity: 0.59,
      depthWrite: false,
    }),
  );
  s.rotation.x = -Math.PI / 2;
  group.add(s);
  return s;
}

function theft() {
  const group = table();
  const clock = stageProp('clock'),
    rook = stageProp('rook'),
    pawn = stageProp('pawn');
  const hand = clock.getObjectByName('secondHand')!;
  const target = 60;
  rook.scale.setScalar(0.51);
  pawn.scale.setScalar(0.42);
  clock.scale.setScalar(0.64);
  group.add(rook, pawn, clock);
  const mount = workshop();
  mount.hoop(mount.brass, 69, 3, 0, 0, -13);
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    mount.gem(mount.gold, 3, 7, 69 * Math.sin(a), 69 * Math.cos(a), -10);
  }
  const halo = mount.finish();
  const collar = workshop();
  collar.hoop(collar.gold, 57, 2.4, 0, 61, 0, true);
  collar.hoop(collar.gold, 40, 1.5, 0, -22, 0, true);
  rook.add(collar.finish());
  group.add(halo);
  const shade = shadow(group, 34),
    footing = shadow(group, 29);
  const pieces = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshPhongMaterial({
      color: 0xffe4a9,
      emissive: 0xffac3f,
      emissiveIntensity: 0.62,
      shininess: 68,
    }),
    92,
  );
  pieces.frustumCulled = false;
  const chip = new T.Object3D();
  const wake = new T.Mesh(
    new T.TorusGeometry(1, 0.024, 6, 72),
    new T.MeshBasicMaterial({
      color: 0xffde86,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  wake.position.set(target, 9, 0);
  wake.rotation.x = Math.PI / 2;
  group.add(pieces, wake);
  return {
    group,
    tableau: 0.376,
    seek(p: number) {
      // The pieces meet before the rook arrives on its destination square.
      const meet = smoothstep(p, 0.087, 0.343),
        follow = smoothstep(p, 0.343, 0.457);
      const loss = smoothstep(p, 0.343, 0.418);
      const gain = smoothstep(p, 0.57, 0.89);
      clock.position.set(8, 171 + 13 * gain, -47);
      clock.rotation.set(-0.04, 0.22 - 0.33 * p, -0.11 + 0.17 * gain);
      halo.position.copy(clock.position);
      halo.rotation.z = p * 0.45 + gain * 0.26;
      hand.rotation.z = -0.24 - Math.PI * 2 * gain;
      const x = lerp(-120, target - 57, meet) + 57 * follow;
      rook.position.set(x, 41.6, 0);
      shade.position.set(x + 3, 0.45, 1);
      const scale = 0.42 * (1 - loss);
      pawn.position.set(target + 28 * loss, scale * 81.5 + 31 * loss, 0);
      pawn.rotation.z = -loss * 1.26;
      pawn.scale.setScalar(scale);
      pawn.visible = footing.visible = loss < 1;
      footing.position.set(target + 4, 0.44, 0);
      footing.scale.setScalar(1 - loss);
      const shock = smoothstep(p, 0.343, 0.6);
      wake.visible = shock > 0 && shock < 1;
      wake.scale.setScalar(17 + shock * 105);
      wake.material.opacity = (1 - shock) * 0.86;
      pieces.visible = p > 0.343 && p < 0.913;
      if (!pieces.visible) return;
      for (let i = 0; i < pieces.count; i++) {
        const v = ((i * 71) % 97) / 97;
        const age = T.MathUtils.clamp((p - 0.343 - v * 0.043) / (0.37 + 0.15 * v), 0, 1);
        const rise = smoothstep(age, 0.14, 1);
        const a = i * 2.4 + 4.6 * rise;
        const r = (1 - (1 - age) ** 5) * (1 - age) * (51 + 93 * v);
        const y =
          lerp(12 + ((i * 37) % 57), clock.position.y, rise) + Math.sin(Math.PI * age) * ((i % 7) * 9 - 23);
        chip.position.set(
          lerp(target, clock.position.x, rise) + r * Math.cos(a),
          y,
          lerp(0, -39, rise) + r * 0.68 * Math.sin(a),
        );
        chip.rotation.set(i + age * 9, a, age * 13);
        const size = (2 + 3 * v) * Math.sin(Math.PI * age) ** 0.45;
        chip.scale.set(size, size * (1.2 + v), size);
        chip.updateMatrix();
        pieces.setMatrixAt(i, chip.matrix);
      }
      pieces.instanceMatrix.needsUpdate = true;
    },
  };
}

// In close-up show the same engravings the player will see on the draft.
// Hatchlings and Night courier demonstrate a real compatible pair.
const seals = ['hatch', 'fuse', 'courier', 'overtime', 'watch'] as const;
function engraving(i: number) {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const sigil = sigils[seals[i]];
  ctx.fillStyle = '#14162e';
  ctx.fillRect(0, 0, 160, 160);
  ctx.strokeStyle = sigil.color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(80, 80, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.translate(20, 20);
  ctx.scale(5, 5);
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(marks[sigil.mark]));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const face = new T.Mesh(new T.CircleGeometry(22.7, 32), new T.MeshBasicMaterial({ map }));
  face.position.set(0, 11, 4.1);
  return face;
}

/** The same five silhouettes sit across from three brass receptacles.
 * Only the chosen slips approach the player. */
function contract() {
  const group = table();
  const slots: T.Group[] = [];
  const cards: T.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const { box, black, gold, light, finish } = workshop();
    box(gold, 98, 5, 48);
    box(black, 94, 5, 44, 0, 1);
    box(light, 70, 3, 6, 0, 3);
    const slot = finish();
    slot.position.set((i - 1) * 116, 6, 50);
    slots.push(slot);
    group.add(slot);
  }
  for (let i = 0; i < 5; i++) {
    const { black, gold, brass, ivory, gem, box, hoop, finish } = workshop();

    box(gold, 67, 96, 4, 0, 0);
    box(black, 63, 92, 3, 0, 0, 1);
    box(ivory, 58, 87, 2, 0, 0, 2);
    for (let j = 0; j < 2; j++) box(brass, j ? 21 : 36, 1.8, 1, 0, -25 - j * 7, 4);
    hoop(gold, 23, 1.6, 0, 11, 4);
    for (const side of [-1, 1]) gem(brass, 1.7, 3, side * 22, -30, 4);
    const card = finish();
    const face = engraving(i);
    if (face) card.add(face);
    cards.push(card);
    group.add(card);
  }
  const selection = [0, -1, 1, -1, 2];
  return {
    group,
    tableau: 0.94,
    seek(p: number) {
      for (let i = 0; i < 3; i++) {
        const fill = smoothstep(p, 0.432 + i * 0.025, 0.59 + i * 0.025);
        slots[i].scale.set(fill, 1, 1);
        slots[i].visible = fill > 0;
      }
      cards.forEach((card, i) => {
        const index = selection[i],
          picked = index >= 0;
        const lift = smoothstep(p, 0.025 + i * 0.045, 0.32 + i * 0.04);
        const seat = picked ? smoothstep(p, 0.58 + index * 0.058, 0.8 + index * 0.058) : 0;
        const decline = picked ? 0 : smoothstep(p, 0.63, 0.9);
        const x = (i - 2) * 77;
        card.position.set(
          lerp(x, index === -1 ? x : (index - 1) * 116, seat),
          lerp(lerp(7 + 2 * i, 149 - 4 * Math.abs(i - 2), lift), 58, seat) +
            12 * Math.sin(Math.PI * lift) -
            35 * decline,
          lerp(lerp(-24, -57, lift), 50, seat) - 67 * decline,
        );
        card.rotation.set(
          lerp(-1.55, -0.1, lift),
          -0.046 * (i - 2) * lift,
          -0.083 * (i - 2) * lift * (1 - seat),
        );
        card.scale.setScalar(0.62 + 0.38 * lift - 0.29 * decline);
      });
    },
  };
}

function sweep() {
  const group = table(),
    broom = stageProp('broom');
  broom.scale.setScalar(0.8);
  group.add(broom);
  const leaves = new T.InstancedMesh(
    mapleLeaf(),
    new T.MeshPhongMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      color: 0xf2450a,
      emissive: 0x520f03,
    }),
    23,
  );
  group.add(leaves);
  leaves.frustumCulled = false;
  const leaf = new T.Object3D();
  return {
    group,
    tableau: 0.67,
    seek(p: number) {
      const pass = smoothstep(p, 0.16, 0.73);
      const rise = smoothstep(p, 0.71, 0.98);
      const x = -170 + 318 * pass;
      const angle = 0.26 - 0.48 * pass;
      broom.rotation.z = angle;
      broom.position.set(x - 77 * Math.sin(angle), 86 + 39 * rise, 21 - 14 * rise);
      for (let i = 0; i < leaves.count; i++) {
        const u = (i % 8) / 7;
        const k = smoothstep(p, 0.13 + 0.37 * u, 0.38 + 0.37 * u);
        leaf.position.set(
          294 * (u - 0.5) + (1 - k) * 21 * Math.cos(i * 81) + 28 * Math.sin(k * Math.PI),
          5 + Math.sin(k * Math.PI) * (23 + (i % 5) * 15),
          lerp(Math.cos(1.5 * i) * 81, Math.floor(i / 8) * 60 - 60, k),
        );
        leaf.rotation.set(
          -Math.PI / 2 + Math.sin(k * Math.PI) * 2,
          k * Math.PI * 2,
          lerp((i * 31) % 6, 0.14, k),
        );
        leaf.scale.setScalar(15);
        leaf.updateMatrix();
        leaves.setMatrixAt(i, leaf.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
    },
  };
}

const moments: Record<Moment, () => Miniature> = { capture: theft, contract, sweep };
export const miniature = (id: Moment) => moments[id]();
