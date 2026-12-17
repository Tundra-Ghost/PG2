import court from '../../assets/roost/cast0.webp';
import guild from '../../assets/roost/cast1.webp';
import council from '../../assets/roost/cast2.webp';
import crown from '../../assets/roost/cast3.webp';

import stationmaster from '../../assets/roost/stationmaster.webp';
import winter from '../../assets/roost/cast4.webp';

// Anchors in local 627px atlas quadrants. The Crown and the Regent each use a full sheet.
// Head turn centre, eye, jaw hinge, beak tip, voice pitch, syllable time, colour.
type Rig = [number, number, number, number, number, number, number, number, number, number, number];
const rigs: Rig[] = [
  [357, 183, 425, 81, 468, 108, 575, 163, 373, 0.171, 0xff9329],
  [329, 221, 404, 130, 454, 153, 548, 211, 505, 0.167, 0x6bd4fc],
  [393, 201, 462, 115, 503, 141, 594, 188, 206, 0.248, 0x28f3e1],
  [364, 247, 424, 141, 480, 160, 592, 213, 198, 0.191, 0xff8c18],
  [354, 302, 425, 219, 463, 240, 565, 280, 298, 0.228, 0xffaf3c],
  [340, 295, 422, 219, 458, 245, 559, 282, 440, 0.137, 0x8afff7],
  [354, 214, 430, 136, 475, 159, 574, 202, 301, 0.185, 0xfbac39],
  [361, 240, 441, 146, 473, 175, 594, 222, 536, 0.127, 0xff27a2],
  [371, 217, 453, 128, 492, 150, 596, 209, 234, 0.182, 0x9be144],
  [363, 208, 433, 118, 470, 143, 583, 206, 269, 0.178, 0xf4db8b],
  [365, 258, 447, 184, 489, 208, 593, 268, 351, 0.155, 0x977cff],
  [355, 247, 445, 172, 481, 191, 587, 258, 187, 0.224, 0xff3018],
  [365, 267, 435, 178, 474, 206, 547, 247, 158, 0.235, 0xd938ff],
  [371, 235, 460, 157, 509, 183, 594, 234, 427, 0.236, 0x31ffe4],
  [379, 233, 422, 163, 469, 199, 590, 238, 532, 0.199, 0xffcd57],
  [381, 202, 451, 111, 502, 135, 594, 190, 249, 0.269, 0xbfff42],
  [346, 208, 437, 117, 481, 146, 574, 196, 149, 0.151, 0xff3612],
  [365, 247, 459, 178, 501, 197, 590, 239, 291, 0.159, 0x30f4cc],
];
export function cast(id: number) {
  const index = id === 9 ? 17 : id > 9 ? id - 1 : id;
  const slot = rigs[index] ? index : 0;
  const [cx, cy, ex, ey, jx, jy, tx, ty, hz, beat, accent] = rigs[slot];
  const cell = slot === 17 ? 0 : slot > 12 ? slot - 13 : slot;
  const map =
    slot === 17 ? stationmaster : slot > 12 ? winter : [court, guild, council, crown][Math.floor(slot / 4)];
  const ix = cell % 2,
    iy = Math.floor(cell / 2) % 2;
  const span = slot === 12 || slot === 17 ? 1 : 0.5;
  const trim = slot === 6 ? 3.6 : slot === 2 ? 1.2 : 0;
  return { slot, cx, cy, ex, ey, jx, jy, tx, ty, hz, beat, accent, map, ix, iy, span, trim };
}
export type CastRig = ReturnType<typeof cast>;
