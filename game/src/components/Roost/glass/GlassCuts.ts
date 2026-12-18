// The glassmaker's full-size cartoon. SVG and the kiln use the same lead lines.
// All measurements are in a square 800 units across. Noon is the pawn.
export type Cut = {
  d: string;
  fill: string;
  edge?: string;
  width?: number;
  turn?: number;
  opacity?: number;
};
export type Point = [number, number];
export const ink = '#080a21',
  lead = '#180e25',
  gold = '#efaf51',
  brass = '#985526',
  cream = '#fff4c9';
export const stone = '#2b2c58';
export const radius = 264;
export const radians = Math.PI / 180;

export const hues = [
  ['#571230', '#be222d', '#ff4c23', '#ff9c39', '#ffde72', '#ffffd2'],
  ['#18337e', '#164ada', '#1775fa', '#27c6ff', '#89fbfe', '#eeffff'],
  ['#3e128a', '#6c29d0', '#b240ed', '#ff75df', '#ffc6ef', '#fffbeb'],
  ['#054551', '#007668', '#03b69b', '#11e1bc', '#9cfbc7', '#fffbd3'],
  ['#751951', '#bd1969', '#fc3878', '#ff7194', '#ffb679', '#fff2b8'],
  ['#913e0c', '#d96c05', '#ffab06', '#ffdd4b', '#fff5a7', '#ffffe6'],
];
const slate = ['#0e1333', '#1b2246', '#252f54', '#373e69', '#595d84', '#878ca7'];
const opal = ['#1a1846', '#272971', '#364ab2', '#4380bc', '#78e7e5', '#e7ffe7'];

export function cut(
  d: string,
  fill: string,
  edge?: string,
  width?: number,
  turn?: number,
  opacity?: number,
): Cut {
  return { d, fill, edge, width, turn, opacity };
}
function pt(x: number, y: number) {
  return Number(x.toFixed(2)) + ' ' + Number(y.toFixed(2));
}
export function polar(angle: number, r: number): Point {
  return [r * Math.sin(angle * radians), -r * Math.cos(angle * radians)];
}
export function round(r: number, x = 0, y = 0) {
  return (
    'M' +
    pt(x, y - r) +
    'a' +
    r +
    ' ' +
    r +
    ' 0 1 1 0 ' +
    2 * r +
    'a' +
    r +
    ' ' +
    r +
    ' 0 1 1 0 ' +
    -2 * r +
    'Z'
  );
}
function polygon(...coords: Point[]) {
  return 'M' + coords.map((p) => pt(...p)).join('L') + 'Z';
}
export const star = 'M0 -24Q1 -2 13 0Q1 2 0 24Q-1 2 -13 0Q-1 -2 0 -24Z';
export const flight =
  'M-18 3Q-13 -2 -8 0L-14 -17 -10 -14 -10 -17Q-2 -14 -1 -5Q4 -13 17 -11L12 -8 18 -9 3 3 12 7 10 11Q1 6 -8 7Z';

// A double lancet with the foot tucked under the central oculus. The ridges
// follow these same points in three dimensions, so hinges never expose seams.
function tracery() {
  const right: Point[] = [];
  const curve = (a: Point, b: Point, c: Point, d: Point) => {
    for (let j = 0; j < 10; j++) {
      const t = j / 10,
        v = 1 - t;
      right.push(
        [0, 1].map(
          (k) => a[k] * v ** 3 + 3 * b[k] * v * v * t + 3 * c[k] * t * t * v + d[k] * t ** 3,
        ) as Point,
      );
    }
  };
  curve([0, -99], [81, -78], [133, -38], [107, 37]);
  curve([107, 37], [82, 112], [51, 124], [0, 158]);
  return [
    ...right,
    [0, 158] as Point,
    ...right
      .slice(1)
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  ];
}
export const contour = tracery();
export const arch = polygon(...contour);
function shard(a: Point, b: Point, t: number): Point {
  return [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t];
}

export function pane(i: number, restored: boolean): Cut[] {
  const c = restored ? hues[i] : slate;
  const lines = [cut(arch, c[0], ink, 13)];
  // Pairing opposite facets keeps the silhouette balanced even when a cell is dark.
  for (let j = 0; j < 20; j++) {
    const start = contour[j * 2],
      end = contour[(j * 2 + 2) % 40],
      m = contour[j * 2 + 1];
    const a = polar(j * 18, 58),
      b = polar((j + 1) * 18, 58);
    const pivot = shard(m, [0, 0], 0.18 + (j % 3) * 0.035);
    const value = (j * 13 + i * 3) % 5;
    lines.push(
      cut(polygon(a, start, pivot), c[(value % 3) + 1], ink, 2.1),
      cut(polygon(a, pivot, b), c[2 + (value % 4)], ink, 2.1),
      cut(polygon(pivot, start, m, end), c[value % 4], ink, 2.1),
      cut(polygon(end, b, pivot), c[1 + ((value + 2) % 3)], ink, 2.1),
      cut(polygon(start, m, shard(m, pivot, 0.26)), c[5], undefined, undefined, 0, 0.64),
    );
  }
  const trim = restored ? gold : '#80708a';
  lines.push(
    cut('M-30 96 0 76 30 96 0 132Z', ink, trim, 2),
    cut('M-18 96 0 83 18 96 0 121Z', c[2], c[4], 2),
    cut('M0 85 10 96 0 118 -4 96Z', c[5]),
    cut('M0 -97 13 -83 0 -70 -13 -83Z', c[1], trim, 2),
    cut('M0 -93 4 -84 0 -75 -5 -84Z', c[5]),
    cut(round(73), ink, trim, 4),
    cut(round(68), c[0], c[4], 1.7),
  );
  for (let j = 0; j < 18; j++) {
    const a = j * 20;
    lines.push(cut(polygon(polar(a, 67), polar(a + 20, 67), polar(a + 7, 28)), c[1 + (j % 3)], ink, 1.8));
  }
  lines.push(cut(round(58), c[2], ink, 2), cut(round(54), c[4], c[5], 2));
  for (let j = 0; j < 12; j++)
    lines.push(cut('M-6 -53 0 -29 6 -53Z', c[5], undefined, undefined, 30 * j, 0.83));
  lines.push(cut(round(42), c[5], undefined, undefined, 0, 0.8));
  for (let j = 0; j < 4; j++) {
    lines.push(
      cut('M-6 -69 0 -78 6 -69 0 -60Z', ink, trim, 1.5, 90 * j),
      cut('M-2 -69 0 -74 2 -69 0 -64Z', c[5], undefined, undefined, 90 * j),
    );
  }
  lines.push(cut(arch, 'none', trim, 5));
  return lines;
}

const silhouettes = [
  'M-33 39V33L-22 26 -15 11 -15 6 -21 3 -21 -4 -13 -7A21 21 0 1 1 13 -7L21 -4 21 3 15 6 15 11 22 26 33 33 33 39Z',
  'M-35 39V32L-27 26Q-32 7 -6 -9L-24 0 -38 -6 -16 -33 -19 -50 -5 -43 5 -50 8 -44Q37 -37 29 18L22 14 24 26 35 32 35 39Z',
  'M-33 39V32L-19 24 -15 8 -22 4 -22 -3 -16 -7Q-29 -19 -5 -44A7 7 0 1 1 5 -44L7 -39 -6 -20 -1 -17 12 -34Q27 -19 16 -7L22 -3 22 4 15 8 19 24 33 32 33 39Z',
  'M-34 39V31L-23 25 -19 3 -23 -3 -23 -11 -32 -17 -32 -41H-18V-30H-8V-41H8V-30H18V-41H32V-17L23 -11 23 -3 19 3 23 25 34 31 34 39Z',
  'M-35 39V32L-21 24 -16 6 -24 3 -24 -4 -32 -27A6 6 0 1 1 -24 -31L-14 -21 -14 -35A6 6 0 1 1 -8 -39L0 -23 8 -39A6 6 0 1 1 14 -35L14 -21 24 -31A6 6 0 1 1 32 -27L24 -4 24 3 16 6 21 24 35 32 35 39Z',
  'M-35 39V32L-22 24 -17 5 -23 0 -23 -7C-46 -33 -14 -41 -4 -24V-37H-14V-46H-4V-55H4V-46H14V-37H4V-24C14 -41 46 -33 23 -7V0L17 5 22 24 35 32 35 39Z',
];
const bevels = [
  'M-17 -26Q-10 -45 9 -38Q-7 -36 -13 -14ZM-14 0H15L-10 3Z',
  'M-27 -10 -8 -32 -9 -26 -2 -29 -11 -20 -15 -21ZM8 -38Q29 -24 17 15Q19 -24 8 -20L11 -26 2 -17Z',
  'M-14 -15Q-15 -26 -3 -37L-8 -24ZM-17 0H15L-13 3Z',
  'M-27 -35V-20H17L-23 -17H-28ZM-16 -9H19L-17 -5Z',
  'M-25 -22 -10 -9 -11 -26 -5 -11 0 -14 7 -11 11 -27 10 -9 24 -21 18 -6H-19ZM-19 -2H16L-13 2Z',
  'M-21 -12Q-32 -26 -19 -28Q-8 -30 -5 -13Q-27 -34 -21 -12M22 -14Q22 -25 10 -23Q27 -33 22 -14M-19 -4H19L-18 0Z',
];
export function crest(i: number, restored: boolean): Cut[] {
  const c = restored ? hues[i] : slate;
  const rim = restored ? gold : '#a29bb3';
  const lines = [
    cut(silhouettes[i], ink, ink, 9),
    cut(silhouettes[i], ink, rim, 3),
    cut(bevels[i], restored ? cream : c[5]),
    cut('M-28 34 -20 29H21L26 34Z', rim),
    cut('M-19 29 -14 27H20L-4 31Z', c[5]),
  ];
  if (i === 1) lines.push(cut('M-13 -22 -4 -23 -9 -18Z', c[4]), cut('M-19 20Q-15 1 5 -9L-9 6 -5 4Z', rim));
  else
    lines.push(
      cut('M-16 24 -10 8 -8 21 0 24Z', c[3]),
      cut('M4 5 15 22 10 22Z', c[2]),
      cut('M-5 14 0 6 5 14 0 20Z', rim),
    );
  return lines;
}

export function radialFrame(): Cut[] {
  const lines = [
    cut(round(385), ink, gold, 3),
    cut(round(378), stone, brass, 4),
    cut(round(367), ink, gold, 3),
  ];
  for (let j = 0; j < 6; j++) {
    const angle = j * 60 + 30;
    lines.push(
      cut('M0 -116 -64 -249 0 -358 64 -249Z', opal[1], brass, 4, angle),
      cut('M0 -116 -40 -232 0 -312 40 -232Z', opal[2], ink, 4, angle),
      cut('M0 -129 -13 -209 0 -267 13 -209Z', opal[4], ink, 4, angle),
      cut('M-62 -342Q0 -320 0 -169Q0 -320 62 -342L0 -361Z', ink, gold, 3, angle),
      cut(
        'M-141 -324Q-100 -363 -32 -348Q-80 -334 -137 -267C-111 -327 -87 -299 -105 -286Q-99 -296 -113 -296M141 -324Q100 -363 32 -348Q80 -334 137 -267C111 -327 87 -299 105 -286Q99 -296 113 -296',
        opal[0],
        brass,
        2.5,
        angle,
      ),
      cut(
        'M-101 -335 -73 -342 -86 -329 -120 -312ZM101 -335 73 -342 86 -329 120 -312Z',
        opal[3],
        gold,
        1.7,
        angle,
      ),
      cut('M-49 -339Q0 -321 0 -250Q0 -321 49 -339L0 -355Z', opal[2], brass, 2, angle),
      cut(round(31, 0, -324), opal[0], gold, 3, angle),
      cut(
        'M0 -350Q16 -340 9 -332Q23 -340 25 -324Q23 -306 9 -315Q16 -305 0 -299Q-16 -305 -9 -315Q-23 -306 -25 -324Q-23 -340 -9 -332Q-16 -340 0 -350Z',
        opal[3],
        opal[5],
        1.4,
        angle,
      ),
      cut('M0 -349 -6 -330 -25 -324 -6 -318 0 -299 6 -318 25 -324 6 -330Z', ink, gold, 1.6, angle),
      cut('M0 -337 6 -324 0 -311 -6 -324Z', opal[4], cream, 1.7, angle),
      cut('M0 -282 11 -257 0 -227 -11 -257Z', opal[0], gold, 3, angle),
      cut('M0 -271 4 -256 0 -239 -4 -256Z', cream, undefined, undefined, angle),
    );
  }
  return lines;
}

export function band(): Cut[] {
  const lines: Cut[] = [];
  for (let j = 0; j < 72; j++) {
    const d = 5 * j;
    lines.push(cut('M-12 -373 0 -380 12 -373 0 -369Z', j % 3 === 0 ? gold : brass, undefined, undefined, d));
    if (j % 6 === 0) {
      lines.push(
        cut('M-21 -369 0 -398 21 -369 0 -345Z', ink, gold, 3, d),
        cut('M-12 -370 0 -389 12 -370 0 -353Z', opal[3], cream, 2, d),
        cut('M0 -386 6 -371 0 -354 -4 -371Z', opal[5], undefined, undefined, d),
      );
    }
  }
  return lines;
}

// The city beyond the park changes from winter moonlight to sunrise.
export function oculus(sun: boolean): Cut[] {
  const tone = sun ? ['#581941', '#be3448', '#f66238', '#ffbb42', '#ffde69', cream] : opal;
  const lines = [
    cut(round(140), ink, brass, 6),
    cut(round(136), brass, gold, 4),
    cut(round(131), ink, cream, 1.6),
    cut(round(118), tone[0], gold, 3),
  ];
  for (let j = 0; j < 36; j++) {
    const t = j * 10;
    lines.push(cut('M0 0 -10 -117 10 -117Z', tone[1 + (j % 3)], ink, 1.7, t));
    if (j % 3 === 0) lines.push(cut('M-6 -125 0 -130 6 -125 0 -120Z', tone[4], gold, 1, t));
  }
  lines.push(
    cut(round(95), tone[4], ink, 4),
    cut(round(89), tone[3], cream, 2),
    cut(round(80, -5, -5), tone[5], tone[4], 5),
  );
  for (let j = 0; j < 18; j++) lines.push(cut('M-4 -78 0 -62 4 -78Z', tone[4], undefined, undefined, j * 20));
  lines.push(
    cut(
      'M-115 5H-104V-15H-89V-2H-81V-24H-76V-30H-74V-43H-72V-30H-69V-24H-65V9H-51V-2H-45V6H36V-15H47V-37H53V-41H60V-35H66V-7H73V-17L83 -29V-9H92V-17H96V-57H100V-17H107V-3H114L94 58 -93 57Z',
      tone[2],
      ink,
      2.8,
    ),
    cut(
      'M-111 19H-101V-1H-88V19H-85V-5H-73V7H-62V-11L-50 -16V11H43V6H53V-8H63V0H74V14H78V5H84V-3H89V18H99V6H111Q84 110 0 113Q-85 111 -111 19Z',
      ink,
    ),
    cut(
      'M-80 -3V8H-77V-3ZM-89 5V15H-92V5ZM-68 -21V-4H-70V-21ZM83 1V8H86V1ZM59 -31V-19H56V-31ZM98 -11V-3H102V-11Z',
      gold,
    ),
    cut('M-83 31Q0 55 83 31L67 62 22 84 -55 75Z', tone[1], brass, 2),
    cut('M-59 72Q-15 93 45 72L10 82 26 86 -6 88 9 90 -33 91Z', tone[3]),
    cut('M-96 33 -88 23 -86 -2 -91 -3 -95 -17 -85 -24 -74 -17 -78 -3 -82 -2 -80 23 -71 33Z', ink, gold, 2),
    cut('M-91 -16 -85 -19 -78 -16 -81 -6 -88 -6Z', cream, gold, 1.5),
    cut(
      'M90 48 87 24 73 17 72 7 65 2 69 -10 65 -11 75 -26 85 -24 87 -31 96 -21 94 -11 104 -8 108 6 103 16 94 20Z',
      tone[1],
      ink,
      2,
    ),
    cut('M94 40 91 4 100 -11 89 1 78 -13 86 6 87 11 77 5 89 19 91 37Z', ink),
    cut('M-79 37 75 36 11 42 49 47 -25 49 14 51 -31 54 -15 58 -50 57 -24 46 -65 45Z', tone[4]),
  );
  return lines;
}

export const birdOutline =
  'M-82 -25Q-82 -37 -66 -45Q-56 -71 -31 -69Q-8 -68 -6 -40Q-3 -12 36 2Q56 17 64 50L92 81 65 76 85 93 52 91 65 106 37 106 14 75Q-37 69 -54 39Q-67 8 -52 -18L-55 -26Z';
export function singer(): Cut[] {
  return [
    cut(birdOutline, ink, ink, 9),
    cut(birdOutline, ink, cream, 2),
    cut('M-80 -30Q-74 -42 -59 -42L-48 -37 -67 -34 -60 -33Z', cream),
    cut('M-61 -40Q-59 -49 -50 -47L-47 -42Z', gold),
    cut('M-57 -52Q-38 -80 -12 -53Q-33 -64 -49 -56L-42 -58Z', opal[3]),
    cut('M-30 -61Q-10 -58 -11 -36L-20 -49 -18 -37 -27 -44Z', opal[2]),
    cut(round(10, -42, -47), gold, ink, 2.2),
    cut(round(6, -42, -47), ink),
    cut(round(2.7, -44, -49), cream),
    cut('M-52 -27Q-39 -14 -7 -35L-1 -24Q-38 12 -52 -27Z', '#0296ac', ink, 2),
    cut('M-45 -23Q-32 -17 -16 -30L-23 -19 -17 -21 -33 -12Z', opal[4]),
    cut('M-52 -21Q-31 3 -9 -21L2 -13Q-6 9 -29 12L-43 5Z', '#674bc7', ink, 2),
    cut('M-31 3 -17 -5 -23 5 -15 4 -29 11Z', '#eb89ff'),
    cut('M-48 -11Q-32 20 -18 9L6 -8 11 1Q-3 26 -25 21L-41 14Z', '#d64498', ink, 2.4),
    cut('M-43 5 -27 15 -33 6 -23 18 -10 15 -26 24Z', '#ffd3a6'),
    cut('M-40 22Q-11 40 12 7L23 17Q3 40 -16 44Q-38 39 -40 22Z', opal[1], gold, 2),
    cut('M-53 0Q-58 58 9 65Q-74 59 -53 0', opal[3]),
    cut('M-49 23 -38 39 -37 36 -30 48Z', opal[4]),
    cut('M-21 32 -14 39 -20 51 -27 38Z', opal[4], gold, 2),
    cut('M10 50 69 80 43 78 50 87 24 72 51 100 38 94Z', opal[3], ink, 2),
    cut('M9 9Q34 4 59 54L78 75 39 65Q-16 36 9 9Z', opal[1], ink, 3),
    cut('M6 14 30 23 39 36 24 35 16 31 17 42Q0 25 6 14Z', opal[3], ink, 2),
    cut('M10 15 24 19 35 31 22 27 14 22 14 31Z', opal[4]),
    cut('M25 40 40 46 48 44 68 69 44 60 31 52Z', opal[3], ink, 2),
    cut('M29 43 40 55 58 63 47 52 38 52Z', gold),
    cut('M-10 53Q24 77 54 66L50 72Q9 79 -10 53', gold),
    cut('M-28 -71 -16 -100 -14 -79 3 -98 -5 -74 15 -85 5 -62Z', ink, gold, 3),
    cut('M-16 -73 -6 -84 -8 -72 6 -77 1 -67Z', gold),
    cut('M-8 -75 -4 -70 -11 -67 -14 -72Z', opal[4]),
  ];
}

// Feathers are individual bevels on a common articulated wing spar.
export function pinions(): Cut[] {
  const lines: Cut[] = [];
  for (let j = 0; j < 8; j++) {
    const a = -12 + 8 * j,
      h = 214 - j * 13,
      b = h - 38;
    lines.push(
      cut(
        'M3 -7Q62 -45 ' + h + ' -14Q' + (h - 18) + ' 14 ' + b + ' 9L' + (b + 14) + ' 15Q49 35 3 5Z',
        ink,
        gold,
        3.6,
        a,
      ),
      cut(
        'M18 -3Q71 -32 ' + (h - 11) + ' -14L' + (h - 48) + ' 0 ' + (b - 20) + ' 0 ' + (b - 10) + ' 6Z',
        j % 2 ? '#7d56bc' : '#119faf',
        ink,
        2,
        a,
      ),
      cut(
        'M20 0 ' + (h - 12) + ' -14 ' + (b - 9) + ' -1 ' + (b + 1) + ' -6Z',
        cream,
        undefined,
        undefined,
        a,
      ),
      cut('M46 -9 76 -16 112 -13 86 -7Z', opal[4], ink, 2, a),
    );
  }
  lines.push(cut('M-5 21C19 -58 104 -67 149 -57L100 -22 111 -17 76 17 73 34 54 39 44 57Z', opal[0], gold, 4));
  for (let j = 0; j < 6; j++) {
    lines.push(
      cut('M2 8Q34 -35 107 -22L77 -6 84 1 49 10 28 20Z', j % 2 ? opal[3] : '#6640aa', ink, 3, -13 + j * 10),
      cut('M9 12 27 -3 70 -14 43 -2Z', j % 2 ? opal[5] : gold, undefined, undefined, -13 + j * 10),
    );
  }
  return lines;
}
