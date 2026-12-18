/**
 * The viaduct. One continuous print, drawn back to front. All ink, including
 * the spray, is deterministic so the plate can be wiped on in several passes.
 * The pinholes are in the same coordinates as the artwork, not screen pixels.
 */
export const anchors: Array<[number, number]> = [
  [453, 575],
  [750, 488],
  [292, 335],
  [1219, 346],
  [1208, 611],
  [285, 603],
  [749, 784],
  [156, 146],
  [110, 582],
  [1394, 583],
  [423, 108],
  [1078, 107],
  [750, 692],
];

const ink = '#0b101e',
  soot = '#121325',
  chalk = '#f6e8bd',
  sun = '#fff4bd',
  gilt = '#fdbc61',
  rust = '#d26939',
  wine = '#702f42',
  plum = '#693d9d',
  iris = '#b087fa',
  lilac = '#dcbcf5',
  mint = '#97f4d9',
  sea = '#22c3c1',
  pine = '#136677';

const paint = (name: string) => `url(#${name})`;
const outline = (line: string, width: number) => (line ? ` stroke="${line}" stroke-width="${width}"` : '');
const path = (d: string, fill: string, line = '', w = 1) =>
  `<path d="${d}" fill="${fill}"${outline(line, w)}/>`;
const cut = (d: string, line: string, w = 1) => path(d, 'none', line, w);
const dot = (x: number, y: number, r: number, fill: string, line = '', w = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${outline(line, w)}/>`;
const move = (t: string) => (t ? ` transform="${t}"` : '');
const use = (name: string, transform = '', colour = '') =>
  `<use href="#${name}"${move(transform)}${colour ? ` color="${colour}"` : ''}/>`;
const group = (transform: string, content: string, opacity = 1) =>
  `<g${move(transform)}${opacity < 1 ? ` opacity="${opacity}"` : ''}>${content}</g>`;
const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
const mirror = 'translate(1500) scale(-1 1)';
const bilateral = (name: string) => use(name) + use(name, mirror);
const fixed = (n: number) => Math.round(n * 10) / 10;
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const spin = (a: number) => ' rotate(' + a + ')';
const size = (s: number) => ' scale(' + s + ')';
const star = (x: number, y: number, s: number, colour = sun) => use('spark', at(x, y) + size(s), colour);
function random(seed: number) {
  let n = seed;
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function gradient(id: string, stops: string[], axis = 'x2="0" y2="1"') {
  const type = axis === 'radial' ? 'radialGradient' : 'linearGradient';
  const stopsSVG = stops
    .map((colour, i) => `<stop offset="${fixed((i * 100) / (stops.length - 1))}%" stop-color="${colour}"/>`)
    .join('');
  return `<${type} id="${id}" ${type === 'linearGradient' ? axis : ''}>${stopsSVG}</${type}>`;
}
function palette() {
  const cross = 'x2="1" y2="0"',
    angular = 'x2=".6" y2="1"';
  return [
    gradient('bronze', [sun, '#e48c45', '#983f38', '#fdaa50', '#783639'], angular),
    gradient('bisque', [rust, sun, gilt, '#963e31', gilt], cross),
    gradient('twilight', ['#f3ab68', '#da6946', '#663350', '#30244a', soot]),
    gradient('saffron', ['#ffeb9f', '#e78936cc', '#d453262b', '#aa3f1a00'], 'radial'),
    gradient('phantom', [iris, plum + '88', '#36186900'], 'radial'),
    gradient('sunset', ['#ffed9c', '#f37938', '#a94349', '#302143'], 'radial'),
    gradient('slate', ['#575485', '#32354c', '#161c32', ink]),
    gradient('bone', ['#eeddb5', '#8b7896', '#334064', soot]),
    gradient('crown', ['#ffe1a7', '#8e95b8', '#374f73', '#232a45', soot], angular),
    gradient(
      'throat',
      ['#281e4c', '#6050a7', '#b452ac', '#2e749a', '#12acac', '#19556b', '#26263e', soot],
      'x1=".1" y1=".8" x2=".9" y2=".2"',
    ),
    gradient('teal', [mint, sea, pine, '#1c324b'], angular),
    gradient('patina', [mint, '#38beba', '#165769', '#33284a', '#0c1b2c']),
    gradient('orchid', ['#fff3dc', '#cc90ee', '#8540bb', '#402581', '#171832']),
    gradient('beak', [chalk, '#897693', '#23253f', '#101225'], angular),
    gradient('fire', ['#a91b10', '#ef5924', '#ffc448', '#ffe4a6'], 'radial'),
    gradient('amber', [ink, '#501e29', '#ad4526', '#e39a55', chalk]),
    '<path id="spark" d="M0 -23L3 -4 17 0 3 4 0 23 -3 4 -17 0 -3 -4Z" fill="currentColor"/>',
    '<g id="bird">' +
      path(
        'M-28 -12Q-15 -13 -4 -2L0 -4 4 -2Q16 -19 32 -15Q17 -9 3 6L0 12 -3 6Q-16 -7 -28 -12',
        'currentColor',
      ) +
      '</g>',
    '<g id="rivet">' +
      dot(0, 0, 6, ink, gilt, 1.5) +
      dot(0, 0, 4, paint('bronze')) +
      dot(-1, -1, 1.5, sun) +
      '</g>',
  ].join('');
}

// A double impression of the stencil, with a few pinholes left in the paint.
function speckle(seed: number, x: number, y: number, rx: number, ry: number, n: number, colour: string) {
  const roll = random(seed);
  let spots = '';
  for (let i = 0; i < n; i++) {
    const t = roll() * Math.PI * 2,
      distance = 0.52 + roll() * 0.61;
    const r = 1 + Math.floor(roll() ** 4 * 4);
    const px = Math.round(x + Math.cos(t) * rx * distance);
    const py = Math.round(y + Math.sin(t) * ry * distance);
    spots += `M${px} ${py}l${r} -1 1 ${r} -${r} 1z`;
  }
  return path(spots, colour);
}

function chalkBird(long: boolean, colour: string) {
  // The second artist copied the first, then ran out of room for the neck.
  const outline = long
    ? 'M-18 -8Q14 -17 5 -48Q-4 -74 20 -74Q35 -75 39 -55L60 -51 44 -44 34 -44Q25 -42 33 -20C58 35 2 55 -38 28L-63 -4Q-40 10 -18 -8'
    : 'M-21 -5Q4 -12 0 -23Q-4 -47 19 -47Q31 -48 37 -35L59 -29 45 -22 34 -22Q29 -21 33 -14C55 15 9 57 -38 25L-61 -7Q-37 4 -21 -5';
  const feather = 'M-39 5Q-8 -6 6 1Q19 8 5 19Q-17 31 -39 5L-20 9M-34 12L-19 15';
  return group(
    '',
    [
      path(outline, ink, ink, 11),
      group('translate(3 1) rotate(2)', cut(outline, colour, 1.5), 0.8),
      cut(outline, colour, 5),
      cut(feather, colour, 3),
      cut('M-34 6l12 8m-5 -9 16 12m-8 -13 15 11m-5 -12 12 9m-4 -9 6 5', colour, 1.8),
      dot(23, long ? -59 : -35, 4, colour),
      cut(
        long
          ? 'M37 -53l13 2 -15 1M16 -73l-9 -7M20 -72l-2 -11'
          : 'M34 -30l16 2 -16 1M14 -45l-6 -6M18 -45l-1 -9',
        colour,
        3,
      ),
      cut('M-60 37l29 -1 -11 4 35 -1m15 -1 42 -1m-33 6 16 -2', colour, 2),
      speckle(12, 0, 0, 57, 43, 23, colour),
    ].join(''),
  );
}
function ducks(finale: boolean, long: boolean) {
  return (
    group('translate(588 699) rotate(-3)', chalkBird(false, '#ffdea2')) +
    group('translate(907 701) scale(-1 1) rotate(4)', chalkBird(true, '#b9eee3')) +
    (finale
      ? group('translate(750 700) rotate(-7)', chalkBird(long, sun)) +
        group(
          long ? 'translate(30 -4)' : 'translate(30 24)',
          path('M722 591l11 12 6 -17 8 14 9 -13 -1 20 -28 3Z', gilt, sun, 2) + star(769, 590, 0.55),
        )
      : '')
  );
}

// Fine cuts along the leading vane and deeper bites on the underside.
function featherBlock() {
  const blade =
    'M0 0Q1 -5 11 -6Q21 -8 35 -8L25 -5 40 -8Q69 -11 97 -8L107 -2 94 8Q74 13 52 9L44 5 49 9 39 7 29 4 33 7Q1 8 0 0Z';
  return (
    '<g id="blade">' +
    path(blade, 'currentColor', ink, 1.35) +
    path('M0 0Q-2 -9 82 -9Q2 -7 0 0M9 .5Q33 1 92 0Q49 4 9 .5', chalk) +
    path(
      'M9 0Q52 -1 100 -1L85 -7 88 -1 70 -8 83 -1 63 -6 73 -1 46 -6 69 -1 26 -4 55 -1ZM17 2L39 7 31 4 56 8 42 3 70 10 55 4 86 9 70 3 94 5 99 0Z',
      ink,
    ) +
    path(
      'M15 -2L26 -2 35 -3 27 -3ZM40 -4L59 -2 52 -5ZM65 -7L78 -6 86 -4 78 -5ZM28 1L55 1 38 2Z',
      '#fee8df8f',
    ) +
    '</g>'
  );
}
// The tips fan outwards. The scapulars overlap the primaries like roof slates.
function vane(x: number, y: number, endX: number, endY: number, width: number, colour: string) {
  const dx = endX - x,
    dy = endY - y;
  return use(
    'blade',
    at(x, y) +
      spin(fixed((Math.atan2(dy, dx) * 180) / Math.PI)) +
      ' scale(' +
      Math.round(Math.hypot(dx, dy) * 10) / 1000 +
      ' ' +
      fixed(width / 20) +
      ')',
    colour,
  );
}
function wing() {
  const primary = [
    [16, 51, 399, 227, 58],
    [26, 102, 429, 250, 60],
    [39, 154, 435, 260, 62],
    [41, 211, 434, 267, 64],
    [25, 260, 440, 269, 68],
    [58, 307, 437, 273, 65],
    [87, 351, 454, 266, 67],
    [115, 394, 469, 277, 70],
    [177, 417, 470, 290, 67],
    [232, 433, 490, 287, 64],
    [288, 445, 503, 293, 64],
    [342, 464, 536, 301, 72],
    [392, 467, 556, 309, 68],
    [444, 483, 572, 303, 74],
    [494, 493, 610, 323, 73],
  ];
  const coverts = [
    [126, 67, 396, 206, 48],
    [161, 115, 410, 222, 50],
    [195, 152, 420, 226, 49],
    [203, 192, 427, 229, 49],
    [210, 229, 428, 232, 51],
    [229, 271, 440, 245, 52],
    [263, 310, 459, 247, 58],
    [303, 346, 463, 252, 60],
    [344, 368, 475, 258, 64],
    [392, 390, 500, 261, 61],
    [446, 405, 532, 263, 66],
    [489, 411, 552, 262, 67],
    [539, 423, 576, 283, 67],
    [583, 427, 602, 288, 62],
  ];
  const arm = [
    [189, 68, 412, 185, 38],
    [236, 112, 421, 204, 44],
    [251, 145, 436, 217, 53],
    [273, 182, 438, 221, 58],
    [288, 224, 450, 233, 58],
    [313, 264, 462, 232, 65],
    [345, 291, 480, 241, 53],
    [385, 316, 490, 247, 54],
    [424, 335, 507, 247, 57],
    [465, 345, 527, 243, 55],
    [510, 359, 556, 253, 60],
    [555, 352, 584, 254, 56],
  ];
  const inner = [
    [284, 111, 435, 185, 33],
    [306, 156, 455, 202, 38],
    [326, 186, 467, 202, 38],
    [344, 218, 472, 216, 43],
    [366, 250, 480, 215, 44],
    [407, 269, 499, 215, 40],
    [442, 282, 522, 232, 47],
    [475, 289, 536, 232, 42],
    [510, 300, 567, 232, 51],
    [552, 309, 583, 246, 51],
  ];
  const shoulder = [
    [340, 136, 458, 178, 32],
    [361, 160, 458, 191, 31],
    [385, 181, 477, 196, 31],
    [411, 203, 498, 191, 31],
    [440, 221, 519, 207, 37],
    [474, 233, 542, 217, 38],
    [513, 250, 568, 234, 42],
    [545, 267, 596, 237, 44],
  ];
  const layer = (row: number[][], tones: string[]) =>
    row.map(([x, y, a, b, w], i) => vane(x, y, a, b, w, tones[i % tones.length])).join('');
  return (
    '<g id="wing">' +
    path('M74 108Q232 144 358 152Q513 152 665 254L624 476 417 420 222 374 130 310 90 254Z', ink) +
    layer(primary, ['#8c86a7', '#736ca0', '#605990', '#976992']) +
    layer(coverts, ['#244765', '#145c69', '#395774', '#22616e']) +
    layer(arm, ['#baa3b4', '#7598af', '#7b84aa']) +
    layer(inner, ['#5a4c7b', '#76538f', '#404067']) +
    layer(shoulder, ['#cfb8a5', '#ba97a6', '#977e98']) +
    path(
      'M320 110Q405 162 466 166L417 131Q478 169 556 190L636 236 571 264Q532 211 476 204L486 212Q445 192 396 172L421 176Z',
      paint('bone'),
      ink,
      4,
    ) +
    path(
      'M312 101Q375 148 477 171L435 144Q524 198 578 198L604 226Q542 199 492 188L517 206Q462 180 435 180Z',
      chalk,
    ) +
    path(
      'M17 49L157 112 122 63 212 113 172 70 279 131 251 93 345 159 306 117 378 168 269 118 302 146 197 93 242 137 146 84 175 121Z',
      gilt,
    ) +
    path(
      'M23 261Q108 240 163 248L32 266ZM21 49Q126 86 218 153L106 90ZM59 313L189 279 90 307ZM151 383Q222 353 284 317L229 367Z',
      '#ed86f36e',
    ) +
    cut(
      'M182 305l45 -8m-33 20 58 -17m-30 24 31 -10m-13 23 25 -13m29 13 30 -10m-10 24 29 -10m29 -86 62 -22M183 151l49 20m-33 0 58 22m-11 29 39 4m-26 31 23 1',
      mint,
      2,
    ) +
    '</g>'
  );
}

function halo() {
  const spokes = repeat(72, (i) => {
    const a = (i * Math.PI) / 36,
      s = Math.sin(a),
      c = -Math.cos(a);
    const line = (r: number) => Math.round(750 + s * r) + ' ' + Math.round(283 + c * r);
    return 'M' + line(221) + 'L' + line(i % 6 ? (i % 2 ? 244 : 253) : 269);
  });
  return [
    dot(750, 283, 266, ink, gilt, 2),
    dot(750, 283, 256, paint('sunset'), wine, 5),
    dot(750, 283, 239, 'none', sun, 3),
    dot(750, 283, 217, 'none', ink, 31),
    dot(750, 283, 207, 'none', gilt, 3),
    dot(750, 283, 182, 'none', ink, 3),
    dot(750, 283, 162, 'none', '#fff1a480', 13),
    cut(spokes, gilt, 3),
    '<g id="petal">' +
      path('M-26 -209Q-19 -227 0 -229Q21 -226 26 -209L0 -181Z', wine, gilt, 2) +
      path('M-17 -208L0 -221 18 -208 0 -190Z', gilt) +
      path('M-8 -208L0 -214 9 -208 0 -199Z', ink) +
      cut('M-25 -207L-13 -182 -9 -189 0 -175 10 -189 15 -182 25 -207', ink, 3) +
      '</g>',
    repeat(24, (i) => use('petal', at(750, 283) + spin(i * 15))),
    repeat(12, (i) => use('rivet', at(750, 283) + spin(i * 30) + at(0, -256))),
    group('translate(750 283)', cut('M-213 0H213 M0 -207V140 M-130 -130L130 130M-130 130L130 -130', ink, 7)),
    cut(
      'M558 204A215 215 0 0 1 947 197M521 206A242 242 0 0 1 975 201M472 281A278 278 0 0 1 626 29M1028 281A278 278 0 0 0 871 28',
      sun,
      2,
    ),
    star(626, 73, 1.3),
    star(933, 119, 0.8),
    star(954, 133, 0.45),
  ].join('');
}

// The watchman's eye is printed in three rings with one sliver of the sun reflected in the pupil.
function eye() {
  return group(
    'translate(778 168) rotate(-12)',
    [
      path(
        'M-75 -15C-52 -16 -25 -53 12 -41Q30 -40 43 -25L54 -24 45 -19 72 -3Q57 7 49 7Q30 28 6 36C-17 40 -29 28 -45 22L-33 17 -58 16 -48 8 -65 5 -50 -1Z',
        ink,
      ),
      path('M-54 -15Q-6 -55 39 -23L26 -21Q3 -38 -24 -25L-22 -21Z', '#f9b87b'),
      path(
        'M-45 8L-24 -17 -11 -24Q17 -34 36 -13L48 1 39 1 41 8Q24 6 22 20L8 28Q-16 32 -24 16L-37 11Z',
        paint('amber'),
      ),
      dot(0, 0, 24, ink),
      dot(0, 0, 20, paint('fire'), rust, 3),
      repeat(18, (i) => group('rotate(' + i * 20 + ')', path('M0 -12L-1 -20 2 -16Z', i % 2 ? wine : chalk))),
      dot(1, 0, 11, ink),
      dot(-4, -7, 4, '#fff'),
      dot(0, -13, 1.7, sun),
      cut('M-23 -12Q-13 -31 6 -26M-13 23Q18 34 34 6M-35 0L-29 -8', sun, 2.5),
      path('M-49 12Q-29 28 -13 36L-20 35 -5 43 -28 36Z', iris),
    ].join(''),
  );
}
function bill() {
  return [
    path(
      'M842 169Q867 186 894 193C928 202 970 223 983 263Q957 254 932 253Q875 260 825 235L806 224Z',
      ink,
      ink,
      15,
    ),
    path('M829 226L919 229 955 244Q899 260 836 233Z', paint('beak')),
    path('M853 188Q933 195 974 254Q913 220 826 222Z', paint('beak')),
    path('M846 214Q865 189 890 196Q940 210 963 235Q934 213 885 210L877 216Z', '#9e8aa3'),
    path('M874 197Q943 202 978 254L944 225Q918 208 869 204Z', sun),
    path('M852 215Q918 212 966 247Q911 220 851 220Z', ink),
    cut('M841 235Q902 258 948 249M908 201Q950 208 977 251', gilt, 2),
    path('M829 224L889 231 942 246 883 236Z', lilac),
    path(
      'M810 216Q818 209 828 192L826 185Q850 162 877 182Q912 190 918 213Q900 219 888 215L864 204Q845 207 837 217L824 214 816 221Z',
      paint('bone'),
      ink,
      4,
    ),
    path('M824 205Q850 163 889 189L873 185 879 192Q852 180 835 202L830 199Z', sun),
    path('M838 207Q855 184 866 193L899 210 873 204 863 198 852 205Z', ink),
    cut('M885 189L899 198 905 208M878 197L886 200M848 188L855 185M837 196L842 192', chalk, 3),
  ].join('');
}
function down() {
  // Loose overlapping gouge marks turn from violet to green along the curve of the neck.
  const roller = random(37);
  const rows: Array<[number, number, number, number, number, string]> = [
    [617, 256, 123, 349, 10, plum],
    [588, 305, 169, 389, 11, iris],
    [556, 351, 171, 408, 13, '#ea94df'],
    [575, 249, 104, 415, 10, '#847ddd'],
    [745, 338, 127, 395, 10, '#64ccda'],
    [710, 273, 144, 349, 11, sea],
    [648, 206, 119, 318, 13, '#8e9fc5'],
    [760, 223, 78, 300, 12, '#838ba9'],
    [610, 118, 130, 193, 11, '#939dc2'],
  ];
  return rows
    .map(([x, y, width, bottom, n, c]) => {
      const d = repeat(n, () => {
        const px = Math.round(x + width * roller()),
          py = Math.round(y + (bottom - y) * roller());
        const w = 4 + Math.round(roller() * 7),
          h = 6 + Math.round(roller() * 10);
        return `M${px} ${py}l${w} ${h} -${Math.round(w * 0.7)} -3 -${w} -${h + 4}Z`;
      });
      return path(d, c);
    })
    .join('');
}
function guardian() {
  const body =
    'M471 398Q482 320 532 268Q574 211 596 154C619 102 686 65 768 86C823 97 835 145 859 177L851 237 829 239Q834 265 880 306Q953 371 936 455L962 481 875 546H533L445 457Z';
  return [
    path(body, paint('crown'), ink, 14),
    path(
      'M477 394L462 351 493 370 494 316 511 333 523 271 529 285 560 230 560 253 584 187 586 210 609 154 611 191 652 122 648 154Q697 60 788 96Q737 83 702 109L693 127Q678 176 681 205L678 222Q679 274 657 303Z',
      '#263459',
    ),
    path('M631 129Q719 43 813 115Q747 85 684 118L716 108 695 126 687 126 662 145 670 120Z', paint('bone')),
    path('M610 145Q677 54 783 97L757 96Q718 90 676 106L682 104 647 125 656 116Z', sun),
    path(
      'M650 154Q683 104 729 100L701 116 769 95Q800 103 812 124L773 116 783 119 753 126 773 130 743 136 759 133 716 156 733 132 702 147 713 128 669 161 695 134Z',
      '#546987',
    ),
    path('M787 102Q818 115 850 174L835 165 819 139 825 154 792 132 815 137Z', '#d3b394'),
    path(
      'M599 163L576 214 603 172 573 259 602 212 589 255 625 212 604 263 655 233 622 275 698 252 616 338 512 365Z',
      '#222640',
    ),
    path(
      'M717 159L697 176 722 165 694 191 706 186 684 211 713 196 683 241 698 238 678 275 739 247 737 268 801 233 769 246Q820 235 831 202L807 209 816 190 791 187Z',
      '#1a2340',
    ),
    path(
      'M702 241Q737 207 763 208L748 224Q782 212 800 204L773 232 785 227 761 251 760 238 718 258 728 237Z',
      '#536682',
    ),
    path('M752 266L772 246 768 257 795 232 805 234 827 212 825 249 860 297 817 270Z', '#18223e'),
    path(
      'M523 290L532 337 578 253 554 313 592 259 576 303 611 258 605 296 631 273 639 293 651 265 652 306 681 270 681 290 699 266 713 286 729 263 737 283 755 263 766 281 788 257 795 273 822 244 843 272Q931 334 933 443L919 425 931 461 909 444 901 495 550 511 476 436Z',
      paint('throat'),
    ),
    path(
      'M520 309L552 280 525 350 537 331 520 381 569 318 548 379 587 348 585 390 639 352 629 391 681 371 669 409 730 373 716 412 791 403 760 430 835 409 821 437 899 387 890 422 924 394Q943 468 924 492L843 524 513 501 460 464Z',
      paint('slate'),
    ),
    path('M499 345Q536 264 595 192L539 301 545 299 518 349 537 335 507 390 526 373 489 423Z', '#627d9c'),
    path(
      'M523 393L572 356 558 407 582 387 575 416 624 367 613 415 676 394 664 422 728 405 708 434 763 408 757 435 796 417 800 439 854 421 841 435 901 412 883 459 827 465 797 489 706 456 630 472 592 424 514 444Z',
      ink,
    ),
    path(
      'M814 258Q839 312 891 347L859 306Q888 330 908 380L882 365 887 382 841 358 853 378 806 345 827 377 783 353 808 391 771 380 800 405 823 399 848 420 853 406 879 421 871 398 905 410 892 388 923 407 909 380 928 394Q897 325 852 281L832 244Z',
      paint('teal'),
    ),
    path(
      'M833 250Q852 285 876 304Q917 341 931 404L908 357 900 357 886 330 882 333 845 286 851 303 820 258Z',
      mint,
    ),
    path(
      'M573 344L590 311 592 328 615 303 606 335 636 306 624 343 657 324 652 346 675 332 653 366 632 359 617 382 616 351 576 376 588 337Z',
      '#5240a5',
    ),
    path(
      'M671 280L677 329 694 311 688 353 728 323 712 344 741 328 733 348 786 328 768 351 742 361 741 370 716 359 682 378 686 354 650 366 669 333 659 350Z',
      '#d775c5',
    ),
    path('M637 212L669 186 642 230 662 220 624 261 637 232 613 251 615 232Z', '#405575'),
    group('', down(), 0.72),
    cut(
      'M735 111l-18 10m28 -13 -20 13m24 -9 -13 9m48 -11 7 6m-135 21 -15 14m13 -3 -10 15m-13 -7 -10 15m-5 9 -8 17m65 -11 -14 11m34 13 -12 17m73 0 -26 9m17 8 -20 11m83 -15 12 -11m-293 90 33 -52m-25 25 13 -21',
      chalk,
      2,
    ),
    cut(
      'M771 286l23 26 -16 -9m27 -25 19 33 -14 -8m25 13 23 24 -18 -9m-78 -5 21 10m-27 -29 15 16m37 7 8 10m-139 26 22 -9m14 -70 7 22m177 37 13 23',
      mint,
      3,
    ),
    cut(
      'M528 337l10 -28m-22 52 11 -15m-32 38 8 -24m147 -76 -1 26 -6 -9m-34 42 9 -21m45 32 6 -10m12 2 11 -9m16 3 11 -10m-5 50 18 -15m-18 3 8 -11m-45 40 10 -22m-90 9 12 -21m-32 -16 11 -14',
      lilac,
      3,
    ),
    eye(),
    bill(),
    cut(
      'M598 150C624 106 681 75 753 83M779 89Q827 102 859 175M836 245Q834 260 880 304Q937 358 939 420',
      sun,
      4,
    ),
  ].join('');
}

// Paint swipes behind the figure, with a few runs of watery pigment.
function stains() {
  const roll = random(17);
  const drips = repeat(35, (i) => {
    const x = Math.floor(98 + roll() * 1290),
      h = Math.floor(14 + roll() * 57),
      r = (i % 3) + 1;
    return 'M' + x + ' 748v' + h + 'q' + r + ' 13 ' + r * 2 + ' 0v-' + h + 'Z';
  });
  return [
    path(
      'M41 75L279 147 387 123 451 146 585 86 498 132 696 63 835 57 874 123 1172 108 1270 171 1475 85 1409 270 1465 248 1411 438 1455 421 1438 542 1405 500 1444 694 1415 666 1459 744 1242 739 1299 763 1008 756 1147 775 831 768 599 800 534 764 219 781 286 761 38 756 84 716 39 721 62 612 34 624 90 476 36 494 121 406 60 380 21 254 84 297Z',
      ink,
    ),
    group(
      '',
      path(
        'M70 380L210 140 378 256 640 229 898 285 1098 259 1376 130 1429 510 1448 729 1216 711 768 604 476 782 261 755 36 712Z',
        paint('slate'),
      ),
      0.54,
    ),
    path(
      'M53 555L460 483 968 440 1330 545 1435 685 1373 698 1451 729 1396 723 1437 746 1225 748 1300 764 964 755 425 780 631 760 146 757 180 738 37 749 68 677Z',
      ink,
    ),
    path(drips, ink),
    path(
      'M290 794L580 749 452 779 687 758 1107 761 1263 743 1407 774 1100 754 1304 786 1163 772 1198 791 827 777 564 800 627 781 428 803Z',
      '#21465d',
    ),
    speckle(87, 745, 427, 626, 338, 210, '#111829'),
    speckle(48, 748, 455, 649, 312, 138, '#887b986c'),
    cut(
      'M88 517l-42 134m37 -112 -23 77m1342 -215 26 133m-24 -93 16 104M390 779l145 -13M243 772l89 -5m689 -10 252 26m-119 -13 64 11',
      pine,
      3,
    ),
  ].join('');
}

// Pale pinstripes tie the outline together when just a few stencils are filled.
function arch() {
  return [
    path('M340 743V540L443 480 750 487 1089 471 1177 523 1161 750Z', ink),
    group(
      '',
      path('M446 751V603Q750 316 1054 603V751L1011 750Q984 572 750 575Q516 572 489 750Z', paint('slate')),
      0.43,
    ),
    path('M495 748Q521 575 750 575Q979 575 1005 748', paint('slate')),
    cut('M464 747C519 481 981 481 1036 747M481 746C521 515 979 515 1019 746', pine, 5),
    cut(
      'M493 737C543 524 957 524 1007 737M461 737Q521 492 749 536Q980 492 1039 737M411 505L750 532 1089 505',
      mint,
      2,
    ),
    group(
      '',
      cut(
        'M415 732L467 543 512 527 589 523 434 622M1085 732L1033 543 988 527 911 523 1066 622M413 698L515 557M1087 698L985 557M440 665L539 561M1060 665L961 561M460 465L547 507M1040 465L953 507',
        iris,
        4,
      ),
      0.54,
    ),
    group(
      '',
      cut(
        'M486 476L590 509M474 483L522 503M1014 476L910 509M1026 483L978 503M504 495L548 505M996 495L952 505',
        rust,
        2,
      ),
      0.86,
    ),
    cut('M69 747L332 742 559 749M942 748L1184 740 1449 746', gilt, 4),
    path(
      'M453 753L467 778 481 753 999 751 1093 757 1136 748 1280 744 940 741 688 749 345 741 217 750Z',
      paint('bisque'),
    ),
    cut('M434 749L379 754 210 744M1105 752L1239 756 1306 748', chalk, 2),
    cut(
      'M479 343Q503 422 713 451M489 336Q525 427 719 445M946 342Q907 421 780 448M937 331Q903 413 777 442',
      rust,
      5,
    ),
    cut('M479 343Q503 422 713 451M943 337Q899 426 779 445', sun, 1.5),
    repeat(23, (i) => {
      const a = (i - 11) * 0.123;
      return use(
        'rivet',
        at(Math.round(719 + 214 * Math.sin(a)), Math.round(329 + 109 * Math.cos(a))) +
          size(i % 3 ? 0.65 : 1.15),
      );
    }),
    path('M629 432Q709 459 810 433L778 449 795 471 747 514 705 471 714 453Z', ink, gilt, 3),
    path('M750 414L783 458 750 498 714 458Z', paint('bronze'), ink, 4),
    path('M750 429L771 458 750 483 726 458Z', paint('orchid'), ink, 4),
    star(749, 455, 0.9),
  ].join('');
}

function viaduct() {
  const half = [
    path(
      'M306 722L361 666V520L425 471 751 516V543C607 546 485 632 482 741L362 755 383 739Z',
      paint('bronze'),
      ink,
      8,
    ),
    path('M368 722V523L416 495 749 535Q522 565 475 730Z', wine),
    path('M430 488L754 512 750 534 427 516Z', paint('slate'), ink, 4),
    cut('M432 491L749 514M429 514L750 537M473 741C507 600 624 540 750 542', gilt, 5),
    cut('M477 744C531 584 659 556 751 558M432 523L639 537', ink, 5),
    path('M444 554L587 548Q540 584 472 645Z', soot, gilt, 2),
    path('M485 565L560 556 495 613Z', rust),
    path('M486 580L538 565 495 598Z', ink),
    repeat(9, (i) => use('rivet', at(501 + i * 27, 507 + Math.round(i * 2)) + size(0.8))),
    repeat(12, (i) => {
      const a = (i * Math.PI) / 24;
      return cut(
        'M' +
          Math.round(750 - 265 * Math.cos(a)) +
          ' ' +
          Math.round(739 - 177 * Math.sin(a)) +
          'L' +
          Math.round(750 - 312 * Math.cos(a)) +
          ' ' +
          Math.round(739 - 212 * Math.sin(a)),
        ink,
        4,
      );
    }),
    cut('M468 743C492 537 726 537 750 537M472 743C506 548 682 545 750 545', sun, 2),
    // The incised rook towers are the joints of the bridge.
    path(
      'M373 736L374 713 398 696 405 507 380 486V438H413V463H431V432H457V463H474V438H506V482L488 506 492 687 508 711 510 737Z',
      paint('bronze'),
      ink,
      7,
    ),
    path(
      'M387 443H399V477L414 496 405 700 391 716H379L406 689 403 502 386 480ZM435 439H448V466H435ZM481 443H495V473H481Z',
      sun,
    ),
    path('M420 510H477L490 694H404Z', paint('twilight'), ink, 4),
    path('M420 687L427 560 447 527 468 558 474 689Z', ink, gilt, 2),
    path('M434 563L447 544 461 563V631L446 649 431 631Z', paint('sunset')),
    cut('M447 544V646M431 577H462M432 621H461M413 688L484 689M390 714H500M390 483H494M403 495H484', ink, 5),
    cut('M449 544V643M417 684L478 685M393 709H496M400 489H493', sun, 2),
    path('M408 716H491L499 730H386Z', ink),
    path('M415 689L446 656 479 689Z', paint('bisque'), ink, 3),
    use('rivet', at(446, 678) + size(1.3)),
    dot(447, 585, 54, paint('saffron')),
    star(447, 574, 0.8),
    star(503, 442, 0.8),
  ].join('');
  return '<defs><g id="bastion">' + half + '</g></defs>' + bilateral('bastion');
}

function mask() {
  const half = [
    path(
      'M753 508L734 534Q705 511 657 515L629 499 605 458 569 430 644 454 625 436 700 459 751 439Z',
      paint('bronze'),
      ink,
      6,
    ),
    path('M577 433L678 469 664 470 625 462 650 481 623 472 630 487Z', gilt),
    path('M609 451L706 476 741 466 716 483 691 478 659 478Z', wine),
    path('M636 479Q686 463 731 499Q685 518 649 493Z', ink, sun, 3),
    path('M638 477L669 488 656 486 679 498Z', iris),
    path('M660 507L704 512 682 516 676 533 670 548 667 535Z', paint('bronze'), ink, 3),
    path('M676 493L692 489 716 497 711 501Z', sun),
    cut('M588 438L643 459M647 446L695 466 736 474M640 499L675 511 729 512', chalk, 2),
    group('translate(671 546)', path('M0 -13Q2 -7 5 -2A5 7 0 1 1 -5 -2Z', gilt)),
  ].join('');
  return (
    '<defs><g id="mask">' +
    half +
    '</g></defs>' +
    bilateral('mask') +
    path('M750 425L780 464 750 532 720 464Z', paint('bisque'), ink, 5) +
    path('M750 443L765 465 750 492 736 465Z', paint('teal'), ink, 3) +
    star(749, 464, 0.7) +
    star(605, 442, 0.9)
  );
}

// Windows cut by hand in rows, with the odd lamp left burning.
function windows(
  x: number,
  y: number,
  cols: number,
  rows: number,
  stepX: number,
  stepY: number,
  lit: string,
) {
  const roll = random(x + y);
  let light = '',
    shade = '';
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const slit =
        'M' +
        (x + stepX * i) +
        ' ' +
        (y + stepY * j) +
        'h' +
        Math.floor(stepX * 0.52) +
        'v' +
        Math.floor(stepY * 0.62) +
        'h-' +
        Math.floor(stepX * 0.52) +
        'Z';
      if (roll() > 0.48) light += slit;
      else shade += slit;
    }
  return path(shade, '#462f48') + path(light, lit);
}

function skyline() {
  return [
    path(
      'M64 596L76 387 104 393 111 349 134 350 138 416 158 416 160 365 196 366 200 304 215 303 220 412 236 411 239 363 277 366 280 391 292 391 297 351 343 417 350 391 376 394 391 373 399 415 437 403 464 490 393 647Z',
      paint('twilight'),
      ink,
      7,
    ),
    path(
      'M62 483L106 475 107 417 135 423 139 398 175 417 199 426 204 345 219 312 221 443 277 422 300 391 342 442 362 403 389 423 426 414 439 604 61 697Z',
      ink,
    ),
    windows(84, 404, 3, 5, 8, 9, gilt) +
      windows(165, 374, 3, 4, 10, 10, sun) +
      windows(110, 427, 3, 5, 8, 9, lilac),
    windows(360, 430, 6, 5, 10, 11, sun),
    path('M140 555V367L162 351V340L194 329V360L211 375V573Z', paint('slate'), ink, 5),
    path('M140 553V367L162 351V340L194 329V360L173 371V543Z', paint('bronze'), ink, 3),
    cut('M147 522V372L171 357 177 343M158 371V518M169 363V502', ink, 4),
    cut('M180 374V471M188 369V453M198 383V496', gilt, 3),
    path(
      'M210 479L218 429 243 429 243 409 260 406 261 385 315 396 353 378 392 410V513L321 544Z',
      ink,
      rust,
      3,
    ),
    path('M197 515V460L214 435 227 432 226 448 256 472 271 470 271 514Z', paint('orchid'), ink, 5),
    windows(205, 464, 5, 3, 9, 11, sun),
    cut('M65 480L204 470M45 490L175 480M110 461L252 456M374 424L411 406', iris, 2),
    path('M118 533H400V547H118Z', paint('bisque'), ink, 5),
    path('M69 552L145 515 195 548 209 531 404 533 424 596 378 657 389 718 114 729Z', paint('slate'), ink, 4),
    windows(126, 566, 13, 6, 18, 15, '#937596'),
    path('M63 716H391L407 739H74Z', paint('bisque'), ink, 3),
    cut('M127 732L341 728M143 727L309 721M161 741L329 736', ink, 3),
    cut('M80 609Q203 670 385 550M92 621Q217 680 386 559', gilt, 2),
  ].join('');
}
function pawn() {
  return [
    path('M243 504L243 399 257 393 264 380 264 370 319 351 357 376V397L368 406V510Z', ink, gilt, 4),
    path('M249 484V400L318 373V480Z', paint('bronze')),
    path('M311 359L346 380 348 393 323 383 319 444 310 451Z', wine),
    cut('M257 480V409M268 474V402M280 477V396M293 474V391M305 464V389', ink, 5),
    windows(323, 401, 3, 5, 11, 12, sun),
    dot(292, 330, 108, paint('saffron')),
    path(
      'M244 382L247 367 266 356 278 320 255 312 262 296H323L329 312 310 320 318 356 335 364 338 381Z',
      paint('bronze'),
      ink,
      6,
    ),
    dot(294, 271, 34, paint('amber'), ink, 6),
    dot(294, 271, 27, paint('bronze'), sun, 2),
    path('M268 264Q275 243 298 250Q280 250 276 275Z', sun),
    path('M280 320L293 319 283 356 267 359ZM267 300H305L276 307Z', sun),
    cut('M253 366L328 366M256 376L332 376M276 317L323 315', ink, 4),
    cut('M251 369L313 369M295 354L302 329M302 340L306 355', chalk, 2),
    star(274, 245, 1.4),
    star(252, 265, 0.6),
    cut('M124 493L164 478 166 493 216 478 233 479 257 461 389 459', ink, 15),
    cut('M124 493L164 478 166 493 216 478 233 479 257 461 389 459', rust, 7),
    use('rivet', at(241, 469) + size(1.2)),
    use('rivet', at(336, 459) + size(1.2)),
  ].join('');
}
function horse() {
  return [
    path('M1128 510V385L1175 398 1228 302 1300 357 1296 454 1333 490V512Z', ink, rust, 4),
    cut(
      'M1145 392V499L1261 359 1299 377M1161 484H1309M1162 444H1295M1186 408H1298M1213 377H1298M1201 379L1298 484M1265 356V510M1228 362V487',
      gilt,
      3,
    ),
    dot(1206, 340, 130, paint('saffron')),
    path(
      'M1200 256L1212 217 1233 248 1268 251 1307 283 1286 280 1319 317 1293 309 1322 353 1301 342 1319 405 1304 391 1322 421 1308 440H1174Q1177 405 1205 383Q1239 353 1221 323L1186 332 1172 351 1145 359 1126 337 1171 281 1177 255 1181 229Z',
      paint('bronze'),
      ink,
      8,
    ),
    path(
      'M1181 261L1183 244 1199 266 1214 235 1228 255 1260 259 1310 318 1274 297 1302 337 1276 330 1303 371 1288 362 1301 406 1270 381 1269 409 1250 389Q1269 327 1232 300L1221 281 1190 275 1170 287Z',
      wine,
    ),
    path(
      'M1198 261L1193 280 1238 274 1259 289 1251 295 1269 314 1256 314 1277 344 1267 341 1272 373Q1258 329 1226 311L1219 288 1193 295 1179 317 1150 333 1148 346 1138 340 1179 280Z',
      sun,
    ),
    path('M1174 296L1188 287 1205 290 1190 301 1184 301 1183 308Z', ink),
    dot(1187, 295, 3, sun),
    path('M1168 314L1176 324 1161 346 1154 345 1164 332 1154 332ZM1134 336L1141 331 1146 336 1143 342Z', ink),
    path('M1186 429Q1204 397 1233 376L1242 349 1246 367 1257 350 1241 404 1251 395 1277 430Z', ink),
    cut(
      'M1139 319L1150 323M1208 281L1204 268M1186 315L1205 305M1239 312Q1261 353 1224 398M1264 319L1268 333M1242 395L1236 417',
      wine,
      3,
    ),
    path('M1163 427H1308L1324 451H1158Z', paint('bisque'), ink, 5),
    cut('M1183 441H1296', ink, 3),
    star(1209, 232, 1.1),
    star(1261, 256, 0.8),
  ].join('');
}

// The lower two lancets face each other. One contains the overpainted
// monument, the other a bicycle that never made it to ground level.
function lancet() {
  return [
    path('M183 720L207 669V594Q207 532 287 487Q365 519 373 583V687L394 726Z', ink, iris, 4),
    path('M217 693V577Q219 540 288 502Q353 532 363 581V700Z', paint('orchid'), soot, 4),
    path('M224 687V586Q224 543 287 517Q354 547 354 587V687Z', ink),
    cut('M199 711V573Q208 532 288 480Q357 512 375 569V710M211 588H203V694H217M371 590V687H358', lilac, 2),
    cut('M197 593H225M351 593H382M197 676H224M350 676H384M191 710H390', iris, 7),
    cut('M181 719H392M190 729H399M229 666V589Q235 556 286 531Q339 551 346 591V666', gilt, 2),
    dot(287, 609, 122, paint('phantom')),
    use('rivet', at(209, 592)),
    use('rivet', at(370, 592)),
    star(288, 489, 1.3),
    star(215, 546, 0.6, lilac),
  ].join('');
}
function monument() {
  return (
    lancet() +
    [
      path('M220 681L242 656V637H328V660L350 682Z', paint('bronze'), ink, 5),
      cut('M243 655H327M237 666H332', wine, 4),
      path(
        'M253 637L260 614Q221 604 224 560C224 543 241 526 269 532C293 534 285 562 314 576L367 609 341 611 354 619 304 611 299 638 289 639 292 617 270 618 267 638Z',
        paint('bronze'),
        ink,
        6,
      ),
      path('M222 562L201 563 222 547 239 550Z', gilt, ink, 4),
      path('M240 543Q218 586 249 600L247 573 254 577 263 546Z', wine),
      dot(241, 554, 6, ink),
      dot(239, 552, 2.5, sun),
      path('M264 575Q281 552 316 582L347 604 294 599Q253 594 264 575Z', paint('bisque'), ink, 4),
      cut('M271 578L289 584 318 590M265 581L294 594M296 570L283 590M311 580L296 594', wine, 3),
      path('M206 551L224 539 222 526 239 517 268 521 281 530 296 533 291 540Z', paint('bronze'), ink, 5),
      cut('M226 530L264 527 274 531M230 534L241 527', chalk, 2),
      path('M244 633L312 630 331 637 323 645H234Z', paint('bisque'), ink, 3),
      path(
        'M251 689L256 704 270 691 275 706 289 698 267 715ZM295 679L301 691 311 677 316 691 329 683 312 705Z',
        lilac,
      ),
      star(252, 517, 0.6),
    ].join('')
  );
}
function portal() {
  return (
    group(mirror, lancet()) +
    [
      dot(1212, 606, 66, plum, ink, 8),
      dot(1212, 606, 59, paint('orchid'), mint, 4),
      dot(1212, 606, 42, ink, lilac, 2),
      cut('M1163 593Q1187 523 1260 580M1269 594Q1289 633 1232 672M1151 648Q1142 624 1146 607', sun, 3),
      cut('M1148 581Q1168 542 1213 542M1222 558Q1255 565 1260 600M1176 657Q1142 629 1162 586', lilac, 6),
      path('M1077 666L1184 657 1318 663 1313 677 1219 680 1142 695 1083 688Z', paint('orchid'), ink, 5),
      cut('M1088 682L1306 668M1095 693L1183 682M1114 699L1164 698', lilac, 3),
      // Rear wheel halfway through the hoop.
      group(
        'translate(1204 624) rotate(-5)',
        [
          ...[-40, 38].map(
            (x) =>
              dot(x, 9, 26, ink, mint, 4) +
              dot(x, 9, 20, soot, iris, 2) +
              cut('M' + x + ' -11v40m-20 -20h40m-33 -13 26 26m0 -26 -26 26', '#896aab', 1.5),
          ),
          cut('M-39 9L-21 -38H-33M-7 9L-25 -29 23 -27 38 9H-7L26 -34M16 -36H37', gilt, 5),
          dot(-32, -37, 5, sea),
          path('M-33 -16H-61L-67 -33H-32Z', paint('bronze'), ink, 3),
          cut('M-61 -20H-38M-53 -29V-18M-44 -32V-17', wine, 2),
          star(-45, -44, 0.7),
        ].join(''),
      ),
      star(1257, 552, 0.9, mint),
      star(1147, 538, 0.5),
    ].join('')
  );
}

function grate() {
  return [
    path('M458 747L570 739 914 739 1080 747 1004 777 909 772 875 817 744 831 620 823 584 788 532 786Z', ink),
    path('M542 752H969L903 782H603Z', paint('orchid'), ink, 6),
    path('M568 756H942L913 772H596Z', ink),
    cut('M478 759L609 775M880 778L1047 754M523 779L628 785M877 786L994 775', iris, 3),
    path(
      repeat(17, (i) => 'M' + (589 + 19 * i) + ' 754l' + (16 - i * 2) + ' 19h8l' + (2 * i - 16) + ' -19Z'),
      iris,
    ),
    path('M630 783H864L895 802 828 816 661 813 613 800Z', paint('orchid'), ink, 6),
    path('M653 790H853L868 797 831 805H664L639 798Z', soot),
    cut('M654 797H853M704 816L748 821 794 816', lilac, 4),
    // A pair of painted soles and a roller.
    path(
      'M710 747L740 767 724 788 686 791 681 784 704 765ZM776 752L770 786 797 793 819 784 796 775 798 757Z',
      gilt,
      ink,
      4,
    ),
    cut('M686 786L720 783 733 767M778 779L796 786 811 783', wine, 3),
    cut('M735 777L752 789V810H782V796', gilt, 4),
    path('M741 805H839V820H741Z', paint('teal'), ink, 3),
    cut('M744 819L744 829M761 816V837M772 818V828M813 819V834M833 817V822', sea, 4),
    star(846, 802, 0.9),
  ].join('');
}

// Four feathers crossed the tram line and the rain turned purple.
function shower() {
  return [
    path('M38 36L438 131 345 138 227 99 129 107Z', '#542896'),
    cut('M75 45L271 94M108 42L388 123M89 33L290 74M1218 105L1436 47M1271 105L1470 43', iris, 4),
    cut(
      'M96 43L78 83M132 53L100 117M190 68L167 108M259 82L240 150M305 102L274 159M249 52L241 73M1200 112L1211 82M1374 34L1350 87M1422 35L1383 112',
      lilac,
      3,
    ),
    path(
      'M35 100Q82 19 157 47L163 28 164 49Q239 54 268 140Q239 115 213 126Q189 93 141 110Q95 82 74 101Q57 91 35 100Z',
      paint('orchid'),
      ink,
      6,
    ),
    path(
      'M71 99Q89 47 148 49Q105 62 101 91ZM141 108Q133 77 159 48Q144 73 148 107ZM207 118Q201 67 164 50Q224 83 214 121Z',
      soot,
    ),
    cut('M144 104L131 173Q142 193 153 172', gilt, 7),
    cut('M39 96Q90 24 162 50Q242 60 263 134M80 95Q97 59 143 52M149 92Q149 68 160 51', lilac, 4),
    path(
      'M151 149Q154 133 168 138Q183 140 179 158L170 171 185 176 190 202 205 220 195 224 202 248 187 244 203 267 211 270 210 277 193 277 165 236 166 254 157 275 161 279 156 282 140 282 153 252 148 238 125 247 138 212 141 198 129 195 117 166 122 160 130 162 143 177 155 170 155 164 149 161 150 156 146 155Z',
      ink,
      iris,
      3.5,
    ),
    path('M144 145L152 136Q165 125 180 146L189 153Z', ink, lilac, 2),
    path(
      'M149 175L158 180 169 169 160 202 159 182 154 193ZM176 187L179 201 189 217 176 211ZM143 213L142 230 137 235Z',
      chalk,
    ),
    cut('M128 181L141 190M151 198L140 226M174 216L189 237M169 172L162 201M181 193L186 205', plum, 2),
    use('bird', at(184, 56) + spin(-12) + size(0.7), ink),
    use('bird', at(282, 52) + spin(-8) + size(0.8), lilac),
    use('bird', at(343, 81) + spin(15) + size(0.6), iris),
    use('bird', at(241, 21) + spin(19) + size(0.5), iris),
    star(119, 44, 0.7),
    cut(
      'M41 182L129 203M75 166L135 186M181 201L232 224M217 201L296 230M205 198L269 213M190 227L261 252M177 230L245 256M1280 205L1420 124M1252 208L1445 135M1314 213L1425 174M1365 223L1443 184M1298 243L1406 208M1284 262L1461 216',
      iris,
      3,
    ),
  ].join('');
}

// The film spills out of both ends of the print like ribbon.
function reel() {
  return [
    path(
      'M68 510Q45 457 56 391Q75 451 95 483L131 514Q182 579 132 621Q83 679 187 688L382 771Q198 720 161 732Q49 746 54 662L73 611Z',
      paint('patina'),
      ink,
      6,
    ),
    path(
      'M71 632Q42 685 100 707L119 690 107 664 111 626ZM72 474L85 496 101 483 68 438ZM133 697L160 697 181 715 147 717Z',
      ink,
    ),
    cut('M57 410Q73 465 106 475M129 685Q171 722 303 743M106 724Q216 728 335 758', mint, 3),
    repeat(10, (i) =>
      group(at(99 + i * 17, 716 + Math.floor(i * i * 0.35)) + spin(i * 3), path('M0 0h7v6h-7Z', sun)),
    ),
    dot(109, 581, 86, ink, pine, 6),
    dot(109, 581, 74, paint('patina'), mint, 4),
    dot(109, 581, 65, paint('patina'), ink, 8),
    dot(109, 581, 58, ink, mint, 2),
    repeat(8, (i) => group(at(109, 581) + spin(i * 45), path('M-16 -56L-10 -67H12L17 -58 13 -53Z', pine))),
    dot(109, 581, 50, paint('teal')),
    star(67, 518, 0.9, mint),
    star(180, 612, 0.5),
  ].join('');
}

function camera() {
  return (
    reel() +
    [
      // Shoulder camera and the little boom above the slate.
      path('M47 562H132V604H47ZM132 571L166 551V604L132 593Z', ink, mint, 5),
      dot(70, 540, 28, paint('patina'), ink, 6),
      dot(116, 539, 23, paint('patina'), ink, 6),
      repeat(5, (i) => group(at(70, 540) + spin(i * 72), dot(0, -14, 7, ink))) +
        repeat(5, (i) => group(at(116, 539) + spin(i * 72), dot(0, -11, 5, ink))),
      dot(70, 540, 3, sun),
      dot(116, 539, 3, sun),
      cut('M80 608L47 698M99 605L144 689M90 610L98 670', ink, 11),
      cut('M80 608L47 698M99 605L144 689M90 610L98 670', mint, 4),
      path('M63 570H113V597H63Z', paint('patina')),
      cut('M68 577H105M68 582H97M68 587H89', ink, 3),
      cut('M91 476L180 501', ink, 10),
      cut('M91 476L180 501', mint, 3),
      path('M155 488Q157 483 162 484L188 492Q196 501 183 509L160 502Q154 500 155 488Z', ink, mint, 3),
      use('bird', at(164, 448) + spin(11) + size(0.65), mint),
      star(113, 514, 0.5),
    ].join('')
  );
}
function slate() {
  return (
    group(mirror, reel()) +
    [
      // An empty folding chair in front of a clapperboard.
      group(
        'translate(1394 552) rotate(9)',
        [
          path('M-55 -32H50V41H-55Z', ink, mint, 5),
          path('M-55 -48L42 -91 52 -72 -47 -30Z', ink, mint, 4),
          path(
            repeat(4, (i) => 'M' + (i * 23 - 50) + ' -31l8 16h12l-8 -16Z') +
              repeat(4, (i) => 'M' + (i * 21 - 52) + ' ' + (-48 - i * 9) + 'l17 15 11 -5 -17 -14Z'),
            mint,
          ),
          cut('M-43 -3H35M-43 8H-5M7 8H27', pine, 3),
        ].join(''),
      ),
      group(
        'translate(1406 628) rotate(-10)',
        [
          path('M-46 -22L38 -25 39 2 -42 11ZM-36 -62H28V-35H-36Z', paint('patina'), ink, 5),
          cut('M-35 -68V-3M28 -68V-8M-41 74L34 4M30 70L-39 10', ink, 11),
          cut('M-35 -68V-3M28 -68V-8M-41 74L34 4M30 70L-39 10', mint, 4),
          use('rivet', at(-4, 40)),
          star(0, -48, 0.6),
        ].join(''),
      ),
    ].join('')
  );
}

function aerial() {
  return [
    path(
      'M271 152L314 135V121L332 124 366 80 365 151 399 164 390 133 423 105 477 151V102L526 69 508 149 551 156 485 204 381 186Z',
      ink,
      pine,
      5,
    ),
    path(
      'M282 117L375 152 435 164 504 123 495 157 526 151 484 190 434 195 391 182Z',
      paint('patina'),
      ink,
      5,
    ),
    path('M350 136L354 109 366 107 367 149ZM490 99L512 79 504 126 489 144Z', mint),
    path('M393 155L413 112 446 117 462 164 448 180 408 181Z', paint('teal'), ink, 6),
    path('M404 152L423 132 448 155 428 171Z', ink),
    star(426, 152, 0.7),
    cut(
      'M312 144L458 192 540 157M327 158L475 201M370 85V51M342 74L397 61M347 62L390 51M363 96L378 72',
      mint,
      3,
    ),
    cut('M425 124V37M366 101L503 74', ink, 12),
    cut('M425 124V37M366 101L503 74', gilt, 4),
    path('M358 103L380 88 376 108ZM486 72L506 58 500 74 515 82 493 85Z', paint('bisque'), ink, 3),
    use('rivet', at(425, 89) + size(1.4)),
    star(339, 135, 0.8, mint),
  ].join('');
}
function vaneTower() {
  return (
    aerial() +
    path(
      'M457 81L410 89 415 72 434 57 427 47 402 65 390 57 410 36 408 23 418 29 425 16 431 30 450 33 468 52 457 51 472 69 454 60Z',
      paint('teal'),
      ink,
      5,
    ) +
    dot(415, 41, 3, ink) +
    cut('M409 78Q444 63 436 49M447 38L454 42', mint, 3) +
    star(421, 25, 0.55)
  );
}
function register() {
  return (
    group(mirror, aerial()) +
    path(
      'M1036 75Q1028 37 1075 53Q1101 67 1096 34Q1093 18 1111 17L1129 35 1115 34Q1134 86 1079 87Z',
      paint('teal'),
      ink,
      6,
    ) +
    path('M1043 61Q1054 65 1084 68L1070 72 1085 77Q1048 81 1043 61Z', ink) +
    dot(1109, 26, 3, ink) +
    star(1033, 44, 0.7, mint) +
    cut('M1125 91V115M1112 104H1139M1043 102H1064M1053 91V112', mint, 2) +
    dot(1125, 104, 8, 'none', mint, 1.5)
  );
}

// Woven flour sack and the missing ink of a well-used screen. Two small
// repeating tiles keep the whole print portable without image filters.
function rag() {
  const roll = random(101);
  const scratches = (n: number, span: number) =>
    repeat(n, () => {
      const x = Math.round(207 * roll()),
        y = Math.round(151 * roll()),
        l = 1 + Math.floor(span * roll() ** 3);
      return 'M' + x + ' ' + y + 'l' + l + ' -' + Math.ceil(l * 0.29) + ' 1 2 -' + l + ' 1Z';
    });
  return [
    '<defs>',
    '<pattern id="weave" width="9" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">',
    cut('M0 6H9M4 0V11', ink, 1.25),
    cut('M6 11V8M0 4H5M6 0V3', sun, 0.75),
    '</pattern>',
    '<pattern id="sack" width="211" height="155" patternUnits="userSpaceOnUse" patternTransform="rotate(-22)">',
    path(scratches(165, 9), '#09091a9c'),
    path(scratches(73, 6), '#ffe3c16c'),
    path(
      'M34 91l31 -7 -9 6 14 -1 -19 4 6 -5ZM71 50l35 -12 -18 9 8 -1 -20 8ZM117 105l-14 39 10 -40 8 -8 -5 16ZM140 61l28 -4 -33 9 15 -6Z',
      '#09091a82',
    ),
    '</pattern></defs>',
    '<ellipse cx="750" cy="425" rx="726" ry="336" fill="url(#weave)" opacity=".115"/>',
    '<path d="M14 40L379 100 847 45 1156 113 1484 48 1451 448 1493 604 1419 726 710 792 37 746 73 510 17 263Z" fill="url(#sack)" opacity=".64"/>',
  ].join('');
}

// Letterpress hatching and flecks of overspray, on both sides of the stencil.
function flecks() {
  const marks = [
    path(
      'M8 280L178 340 65 338 114 359 49 341 98 367 59 356 108 393 72 376 21 362 104 388ZM1423 366L1492 292 1461 357 1480 342 1447 359 1461 360 1426 379Z',
      pine,
    ),
    path(
      'M90 728L98 777 102 755 109 818 112 746 144 782 149 747 231 761 160 734ZM1173 740L1360 745 1242 766 1301 757 1254 783 1166 791 1232 774 1179 780Z',
      plum,
    ),
    cut(
      'M85 686v87m13 -38v18m25 -56v107m18 -126v94m4 -13v21M1195 697V807m40 -126v90m84 -70v102M954 725V784M310 699V770',
      sea,
      4,
    ),
    cut('M368 691v119M392 724v72M428 697v90M1137 696v89m13 -74v93m-64 -52v39M249 736v50m-38 -45v27', rust, 4),
    cut('M1168 794L1392 752M337 814L117 758M284 776L174 772M576 807L352 795M1380 774L1261 800', gilt, 2.7),
    speckle(143, 155, 745, 126, 80, 83, sea),
    speckle(211, 1306, 748, 131, 63, 68, iris),
    speckle(165, 976, 756, 236, 71, 65, sea),
    speckle(132, 461, 748, 197, 47, 76, gilt),
    speckle(279, 126, 367, 81, 136, 58, plum),
    speckle(84, 1387, 363, 86, 113, 56, sea),
    speckle(27, 481, 103, 99, 81, 39, rust),
    speckle(39, 1045, 84, 106, 69, 47, gilt),
  ];
  return marks.join('');
}

function engraving() {
  // These small etchings stay on the key plate as the color separates.
  const nicks = repeat(15, (i) => 'M' + (570 + i * 12) + ' ' + (418 + Math.floor(i * 2)) + 'l-4 -8');
  const mantle = repeat(13, (i) => 'M' + (446 - i * 6) + ' ' + (268 + i * 10) + 'l-10 16m4 -29 -12 17');
  return [
    '<defs><g id="etch">',
    cut(mantle, '#c4a9e9a9', 1.4),
    cut(
      'M329 349L249 381M333 356L272 380M160 252L205 245M63 261L184 250M250 192L286 191M363 237L388 239M285 239L337 243M259 224L324 233M440 311L449 300M451 323L462 306M476 308L479 282M498 255L510 241M356 210L398 217M419 243L442 235M268 217L311 222M95 158L139 179',
      sun,
      1.7,
    ),
    cut(
      'M352 429L388 385M437 428L477 393M393 427L442 388M427 414L449 385M348 344L386 320M312 378L348 356M318 151L363 179M300 156L339 176M321 189L361 197M356 174L377 183M363 205L413 209M336 224L372 221M426 225L472 225M484 236L502 229',
      iris,
      2,
    ),
    cut(
      'M49 619Q114 756 340 770M481 746L264 761 378 741 406 752M458 773L538 755M467 785L388 767 360 772 346 757',
      gilt,
      2,
    ),
    cut('M102 690Q154 725 247 733M174 706L297 739 265 726M109 705L158 735 154 749 164 727', mint, 2),
    cut(nicks, lilac, 1.7),
    '</g></defs>',
    bilateral('etch'),
    path(
      'M693 128L720 117 697 130 702 131 679 143ZM660 148L672 136 666 148 673 146 661 164ZM824 173L846 179 821 177Z',
      '#d7b6a0',
    ),
    cut(
      'M692 152L682 168M700 154L693 165M663 170L636 199M640 186L621 211M654 165L628 193M619 157L608 177M692 206L661 252M675 214L654 249M712 266L725 261M725 277L734 271M838 195L857 184M795 148L807 154M803 195L783 201M886 236L923 242',
      '#b3acc7',
      1.7,
    ),
    cut(
      'M629 189L607 211M606 211L591 238M732 204L750 209M699 222L712 208M733 221L750 214M729 226L749 217M706 191L733 174M695 197L707 185M904 367L896 349M868 339L853 323M886 388L860 375',
      ink,
      2.4,
    ),
    cut(
      'M612 325L617 345M623 316L632 335M591 305L580 337M644 378L646 354M756 367L776 388M811 365L848 398M808 355L850 388M817 359L840 372M589 356L600 343M683 245L661 266M658 274L643 283M642 289L614 315M801 321L834 352M854 328L885 356',
      mint,
      1.8,
    ),
    path(
      'M745 180L742 188 724 193 729 188ZM771 228L760 236 772 232 769 236 780 225ZM760 255L752 266 768 252 770 244Z',
      iris,
    ),
    speckle(18, 737, 299, 131, 77, 42, '#ffedc461'),
  ].join('');
}

function floodlights() {
  return [
    dot(750, 679, 130, paint('saffron')),
    path('M525 733L663 596 693 588 620 735ZM971 727L845 593 815 588 879 732Z', '#ffe7a32d'),
    path('M610 738L720 583H765L669 738ZM813 727L846 660 930 723Z', '#d995523d'),
    cut('M523 702L600 618M632 709L697 587M842 605L955 713M867 614L925 664', gilt, 2),
    star(684, 619, 0.48),
    star(834, 667, 0.75),
    star(810, 631, 0.27),
  ].join('');
}

/**
 * Standalone SVG image source. Use one texture per distinct state. The first
 * six finds also bring up a common underpainting so every valid route gives
 * the player a fully colored centerpiece, even with a different set of clues.
 */
export function woodcut(layers: readonly number[], finale: boolean, longNeck = false): string {
  const selected = new Set(layers.filter((n) => n >= 0 && n < 12 && Number.isInteger(n)));
  const n = selected.size;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="850" viewBox="0 0 1500 850" stroke-linejoin="round" stroke-linecap="round">',
    ...(n || finale
      ? [
          '<defs>',
          palette(),
          featherBlock(),
          wing(),
          '</defs>',
          stains(),
          group('', flecks(), 0.8),
          group('', halo(), [0.1, 0.18, 0.24, 0.42, 0.75, 1, 1][Math.min(6, n)]),
          group('', bilateral('wing'), Math.min(1, 0.14 + n * 0.15)),
          group('', guardian(), Math.min(1, 0.1 + n * 0.24)),
          arch(),
          selected.has(7) ? shower() : '',
          selected.has(10) ? vaneTower() : '',
          selected.has(11) ? register() : '',
          selected.has(2) ? skyline() + pawn() : '',
          selected.has(3) ? group(mirror, skyline()) + horse() : '',
          selected.has(0) ? viaduct() : '',
          selected.has(1) ? mask() : '',
          selected.has(5) ? monument() : '',
          selected.has(4) ? portal() : '',
          selected.has(6) ? grate() : '',
          selected.has(8) ? camera() : '',
          selected.has(9) ? slate() : '',
          group('', engraving(), Math.min(1, 0.12 + n * 0.21)),
          rag(),
        ]
      : []),
    finale ? floodlights() : '',
    ducks(finale, longNeck),
    '</svg>',
  ].join('');
}
