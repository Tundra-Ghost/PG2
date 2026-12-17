import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { shadow } from './MiniatureSet';
import { lettering } from './CinemaEngraving';
import { stand, roll, haze, type Point } from './BelfryWorkshop';

const { PI, sin, cos } = Math;
const { smoothstep } = T.MathUtils;

// Crumple the upper left corner into the wall. Paper tape runs over the
// creases. Recalculating normals makes each old fold catch the lamp.
function dented() {
  const box = new T.BoxGeometry(260, 84, 6, 24, 12);
  const pos = box.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    const crease = Math.max(0, 1 - Math.abs(0.57 * (x + 118) + (y - 8)) * 0.067);
    const dent = Math.max(0, 1 - Math.hypot(x + 114, y - 18) * 0.018);
    pos.setXYZ(i, x + 8 * dent * crease, y - 4 * dent * crease, pos.getZ(i) - 16 * dent * crease);
  }
  box.computeVertexNormals();
  return box;
}

function parcel() {
  const w = workshop();
  const paper = w.metal(0xb77945, 14);
  const hem = w.metal(0x784021, 19);
  const label = w.metal(0xf5d699, 22);
  for (const m of [paper, hem, label]) m.specular.setHex(0x2f2030);
  const ink = new T.MeshBasicMaterial({ color: 0x482039 });
  const lining = w.metal(0x591a35, 37);
  lining.specular.setHex(0x2e1935);
  w.box(hem, 260, 10, 137, 0, 6, 0);
  w.add(dented(), paper, 0, 46, 66);
  w.box(paper, 260, 84, 6, 0, 46, -66);
  for (const side of [-1, 1]) {
    w.box(paper, 6, 84, 129, 127 * side, 46, 0);
    w.box(hem, 9, 7, 134, 126 * side, 84, 0);
    w.box(lining, 7, 66, 118, 123 * side, 45, 0);
    w.box(w.brass, 19, 8, 147, 119 * side, 5, 0);
    w.box(w.brass, 10, 24, 4, 124 * side, 15, 71);
    w.sphere(w.gold, 3, 124 * side, 20, 73);
  }
  for (const side of [-1, 1]) {
    w.box(hem, 261, 5, 7, 0, 85, side * 66);
    w.box(lining, 249, 17, 4, 0, 77, side * 61);
  }
  w.box(lining, 249, 4, 128, 0, 68, 0);
  // The inventory tag is off square, with a black postmark and a
  // perforated lower edge. The wax bears the chime's roman numeral.
  const tag = workshop();
  tag.box(label, 129, 60, 3);
  tag.box(ink, 111, 1.2, 1, 0, 1, 2);
  lettering(tag, ink, 'LOST', 18, 0, 15, 2);
  lettering(tag, ink, 'PROPERTY', 14, 0, -12, 2);
  for (let j = -9; j <= 9; j++) tag.box(hem, 2, 3, 2, j * 6, -29, 1);
  for (const side of [-1, 1]) {
    tag.gem(hem, 4, 5, side * 58, 23, 1.5);
    tag.gem(hem, 4, 5, side * 58, -21, 1.5);
  }
  const ticket = tag.finish();
  ticket.position.set(-10, 43, 72);
  ticket.rotation.z = -0.062;
  const seal = workshop();
  seal.add(new T.CylinderGeometry(23, 21, 8, 16), w.ruby, 0, 0, 0, 0, PI / 2);
  seal.hoop(ink, 19, 1.4, 0, 0, 5);
  lettering(seal, w.light, 'XIII', 10, 0, 0, 6);
  const wax = seal.finish();
  wax.position.set(87, 37, 74);
  wax.rotation.z = 0.158;
  const base = w.finish();
  base.add(ticket, wax);
  const top = workshop();
  top.box(paper, 271, 12, 145, 0, 14, 72);
  top.box(hem, 268, 2, 139, 0, 7, 72);
  top.box(lining, 254, 3, 132, 0, 5, 72);
  top.box(paper, 272, 24, 6, 0, 8, 144);
  top.box(hem, 273, 3, 6, 0, -4, 144);
  for (const side of [-1, 1]) {
    top.box(paper, 8, 21, 145, side * 132, 8, 72);
    top.box(label, 19, 1, 145, side * 92, 20, 72);
    top.box(w.gold, 2, 3, 127, side * 120, 3, 72);
    top.box(w.gold, 253, 3, 2, 0, 3, 72 + side * 59);
    for (let j = 0; j < 8; j++)
      top.gem(j % 2 ? w.gold : w.brass, 3, 5, side * (75 + (j % 3) * 15), 3, 24 + 13 * j);
    top.add(new T.CylinderGeometry(8, 8, 37, 10), w.brass, side * 88, 0, 0, PI / 2);
  }
  const lid = top.finish();
  lid.position.set(0, 88, -70);
  base.add(lid);
  return { base, lid };
}

// Each end of the knot feeds away from the viewer around the parcel.
// Trim both helices by complete tube rings as the cord runs out.
function thread(side: number) {
  const braid = workshop();
  const points: Point[] = [
    [4, 80, 79],
    [53, 80, 81],
    [106, 82, 78],
    [129, 91, 77],
    [135, 107, 65],
    [125, 110, 30],
    [118, 109, -46],
    [106, 107, -71],
    [94, 74, -75],
    [99, 5, -74],
  ];
  const line = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(side * x, y, z)));
  const fr = line.computeFrenetFrames(117, false);
  for (let h = 0; h < 2; h++) {
    const strand = fr.normals.map((n, i) => {
      const a = i * 1.66 + h * PI;
      return line
        .getPointAt(i / 117)
        .addScaledVector(n, sin(a))
        .addScaledVector(fr.binormals[i], cos(a));
    });
    braid.add(
      new T.TubeGeometry(new T.CatmullRomCurve3(strand), 117, 1.79, 5, false),
      h ? braid.ivory : braid.brass,
      0,
      0,
      0,
    );
  }
  const cord = braid.finish();
  return {
    cord,
    seek(p: number) {
      const start = 30 * Math.floor(117 * p);
      for (const strand of cord.children) {
        const geo = (strand as T.Mesh).geometry;
        // Workshop batches are non-indexed. A ring is five pairs of triangles.
        geo.setDrawRange(start, geo.getAttribute('position').count - start);
      }
    },
  };
}

function bow() {
  const w = workshop();
  for (const side of [-1, 1]) {
    roll(
      w,
      w.ivory,
      [
        [0, 0, 0],
        [20 * side, 24, 1],
        [46 * side, 23, 3],
        [38 * side, 7, 2],
        [0, 0, 2],
        [18 * side, -19, 4],
        [33 * side, -26, 6],
      ],
      2.8,
      37,
    );
    w.gem(w.brass, 4, 6, 33 * side, -26, 6);
  }
  w.sphere(w.gold, 8, 0, 0, 6);
  const knot = w.finish();
  knot.position.set(0, 80, 86);
  return knot;
}

function paperHat() {
  const w = workshop();
  const paper = w.metal(0xffe5a5, 17, 0.137);
  paper.specular.setHex(0x443022);
  const foil = w.metal(0x962039, 37, 0.126);
  const ink = new T.MeshBasicMaterial({ color: 0x7c112c });
  const paperSides = new T.CylinderGeometry(0.8, 62, 121, 12, 1, true).toNonIndexed();
  paperSides.computeVertexNormals();
  w.add(paperSides, paper, 0, 59, 0);
  w.hoop(foil, 61, 4, 0, 0, 0, true);
  w.hoop(w.gold, 58, 2, 0, 7, 0, true);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    w.gem(i % 2 ? w.gold : foil, 6, 9, 53 * sin(a), 16, 53 * cos(a));
    w.gem(foil, 2.5, 5, 16 * sin(a), 89, 16 * cos(a));
  }
  // A handmade cream panel and the same red numeral as the paper hat in
  // Cathedral Square. Keep it on the angled face, clear of the brim.
  const patch = workshop();
  patch.box(paper, 40, 52, 4);
  lettering(patch, ink, '4', 36, 0, 0, 4);
  const number = patch.finish();
  number.position.set(0, 47, 39);
  number.rotation.x = -0.456;
  const hat = w.finish();
  hat.add(number);
  const pom = workshop();
  for (let j = 0; j < 9; j++) {
    const a = j * 2.39;
    pom.sphere(j % 2 ? foil : pom.gold, 6, 8 * cos(a), 4 * sin(1.7 * j), 8 * sin(a));
  }
  const tuft = pom.finish();
  tuft.position.y = 122;
  hat.add(tuft);
  return { hat, tuft };
}

export function hatBox(): Miniature {
  const group = stand();
  shadow(group, 80).scale.x = 1.93;
  const { base, lid } = parcel(),
    { hat, tuft } = paperHat();
  const knot = bow(),
    left = thread(-1),
    right = thread(1);
  const bloom = haze(104, 0xffa358);
  bloom.position.set(0, 158, -17);
  // A flattened cone lies on its side in the recess. The brim stays
  // full width as the hat tips up on its edge and the paper opens.
  const hinge = new T.Group();
  hat.rotation.set(-PI / 2, 0, -PI / 2);
  hinge.add(hat);
  group.add(base, hinge, knot, left.cord, right.cord, bloom);
  return {
    group,
    tableau: 0.916,
    seek(p) {
      const tug = smoothstep(p, 0.044, 0.141);
      const unravel = smoothstep(p, 0.142, 0.262);
      knot.visible = unravel < 1;
      knot.scale.set(1 + 0.26 * tug - 0.99 * unravel, 1 - 0.42 * tug - 0.55 * unravel, 1);
      knot.rotation.z = unravel * 0.66;
      left.seek(smoothstep(p, 0.148, 0.339));
      right.seek(smoothstep(p, 0.193, 0.361));
      const open = smoothstep(p, 0.307, 0.532);
      const bounce = sin(PI * smoothstep(p, 0.532, 0.659));
      lid.rotation.x = -open * 1.735 + 0.108 * bounce;
      const rise = smoothstep(p, 0.476, 0.716),
        fold = smoothstep(p, 0.551, 0.764);
      const settle = sin(PI * smoothstep(p, 0.717, 0.88));
      hinge.position.set(-54 * (1 - rise), 77 + 6 * sin(PI * rise) + 3 * settle, 0);
      hinge.rotation.set(
        0,
        (PI / 2 + 0.036) * smoothstep(p, 0.514, 0.749),
        (PI / 2) * rise - 0.047 * settle,
        'YZX',
      );
      hat.scale.z = 0.075 + 0.925 * fold;
      tuft.position.x = 8 * settle;
      bloom.material.opacity = 0.55 * rise - 0.18 * fold;
    },
  };
}
