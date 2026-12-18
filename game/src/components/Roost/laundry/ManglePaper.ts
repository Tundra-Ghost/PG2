import { Casting, type Finish, type Point } from './MangleFoundry';

const ivory: Finish = [0xfff2ca, -2],
  gold: Finish = [0xeab979, -2],
  paper: Finish = [0xffe1a6, -2],
  bloom: Finish = [0xfffcf2, -2],
  violet: Finish = [0x673b79, -2],
  ink: Finish = [0x372147, -2],
  plum: Finish = [0x966080, -2],
  dusk: Finish = [0xc5856a, -2];

export function voucher() {
  const strip = new Casting();
  for (let i = 0; i < 32; i++) {
    const y = i / 32,
      z = (i + 1) / 32;
    const pleat = [-0.65, -0.36, -0.346, 0.346, 0.36, 0.65];
    for (let j = 1; j < pleat.length; j++) {
      const a = pleat[j - 1],
        b = pleat[j];
      strip.facet([0xffe7b5, 3], [a, y, 0], [a, z, 0], [b, z, 0]);
      strip.facet([0xffe7b5, 3], [a, y, 0], [b, z, 0], [b, y, 0]);
    }
  }
  return strip.buffer();
}

/** The same rook impression on the wet strip and the folded pigeon.
 * The separate wings open from a pair of independent reverse creases. */
export function dove() {
  const b = new Casting();
  const throat: Point = [-0.619, 0.182, 0.067],
    cowl: Point = [-0.286, 0.149, 0.052],
    bill: Point = [-0.998, 0.249, 0.036],
    cheek: Point = [-0.677, 0.305, 0.183],
    chin: Point = [-0.76, 0.297, 0.012],
    forehead: Point = [-0.726, 0.485, 0.016],
    cap: Point = [-0.516, 0.567, 0],
    nape: Point = [-0.36, 0.439, 0.027],
    eye: Point = [-0.581, 0.405, 0.163];
  b.facet(violet, bill, chin, throat);
  b.facet(ink, bill, chin, [-0.767, 0.379, 0.05]);
  b.facet(paper, chin, forehead, cheek);
  b.facet(gold, chin, cheek, throat);
  b.facet(ivory, forehead, cap, eye);
  b.facet(bloom, forehead, eye, cheek);
  b.facet(paper, cap, nape, eye);
  b.facet(ivory, eye, nape, cheek);
  b.facet(gold, cheek, nape, cowl);
  b.facet(paper, cheek, cowl, throat);
  b.disk(ink, [-0.61, 0.395, 0.182], 0.046, 0.009, 9);
  b.disk(bloom, [-0.621, 0.41, 0.189], 0.012, 0.004, 7);
  const keel: Point = [-0.442, -0.499, 0.068],
    breast: Point = [-0.703, -0.102, 0.013],
    shoulder: Point = [-0.289, -0.104, 0.211],
    tail: Point = [1.156, -0.164, -0.103];
  b.facet(bloom, throat, breast, shoulder);
  b.facet(ivory, breast, keel, shoulder);
  b.facet(plum, throat, cowl, shoulder);
  b.facet(gold, cowl, [0.452, -0.006, -0.089], shoulder);
  b.facet(ink, shoulder, [-0.477, 0.139, 0.156], [-0.511, 0.139, 0.154]);
  b.facet(paper, [-0.244, 0.122, -0.07], [0.809, 0.044, -0.094], keel);
  b.facet(gold, keel, [0.674, -0.494, -0.155], tail);
  b.facet(plum, [0.119, -0.313, 0.011], tail, [0.915, -0.452, -0.105]);
  b.facet(ivory, [0.119, -0.313, 0.011], [1.118, 0.047, -0.118], tail);
  b.facet(bloom, [0.219, -0.102, 0.022], [1.118, 0.047, -0.118], [0.533, -0.23, 0.02]);
  b.facet(dusk, keel, [0.067, -0.582, 0.139], [0.517, -0.349, 0.133]);
  // This plane carries the seal. Retain its physical width as the wing opens.
  const right: Point = [0.516, -0.323, 0.211];
  b.facet(ivory, keel, shoulder, right);
  b.facet(paper, shoulder, [0.321, 0.049, 0.178], right);
  b.facet(gold, keel, [0.051, -0.566, 0.101], right);
  b.disk(ink, [-0.048, -0.245, 0.23], 0.216, 0.009, 28);
  b.rim(violet, [-0.048, -0.245, 0.243], 0.234, 0.01, 28);
  b.plate(
    ivory,
    [-0.048, -0.245, 0.239],
    [
      [-0.117, -0.127],
      [-0.117, -0.089],
      [-0.083, -0.081],
      [-0.067, 0.039],
      [-0.114, 0.05],
      [-0.114, 0.13],
      [-0.068, 0.13],
      [-0.068, 0.096],
      [-0.028, 0.096],
      [-0.028, 0.13],
      [0.028, 0.13],
      [0.028, 0.096],
      [0.068, 0.096],
      [0.068, 0.13],
      [0.114, 0.13],
      [0.114, 0.05],
      [0.067, 0.039],
      [0.083, -0.081],
      [0.117, -0.089],
      [0.117, -0.127],
    ],
    0.012,
    0,
  );
  b.bar(ink, [-0.048, -0.316, 0.253], 0.037, 0.082, 0.009, 0);
  return b.buffer();
}

export function wing(far: boolean) {
  const b = new Casting();
  const hinge: Point = [0, 0, 0],
    back: Point = [0.436, -0.09, -0.018];
  const tip: Point = far ? [0.332, 1.176, -0.08] : [1.138, 1.048, 0.042];
  const shoulder: Point = far ? [-0.149, 0.703, 0.016] : [0.34, 0.567, 0.187];
  const fold: Point = far ? [0.287, 0.598, 0.151] : [0.651, 0.553, 0.262];
  const trailing: Point = far ? [0.644, 0.501, 0.117] : [1.199, 0.539, 0.163];
  const feather: Point = far ? [0.599, 0.856, 0.023] : [1.372, 0.826, 0.014];
  const edge: Point = far ? [0.848, 0.214, 0.133] : [1.242, 0.29, 0.13];
  const last: Point = far ? [0.62, 0.063, 0.013] : [1.13, 0.107, 0.058];
  b.facet(far ? gold : bloom, hinge, shoulder, tip);
  b.facet(far ? paper : ivory, hinge, tip, fold);
  b.facet(far ? dusk : gold, fold, tip, feather);
  b.facet(far ? violet : plum, hinge, fold, feather);
  b.facet(gold, hinge, feather, trailing);
  b.facet(ivory, hinge, trailing, edge);
  b.facet(violet, hinge, edge, last);
  b.facet(far ? dusk : paper, hinge, last, back);
  return b.buffer();
}
