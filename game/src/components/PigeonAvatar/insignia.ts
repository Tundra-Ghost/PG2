// A 100-unit medallion shared by profile portraits and their standalone chat SVG.
const metal =
  '<linearGradient id="m" x2="1" y2="1"><stop stop-color="#75421a"/><stop offset=".22" stop-color="#ffd976"/><stop offset=".39" stop-color="#fff6b2"/><stop offset=".56" stop-color="#a76524"/><stop offset=".84" stop-color="#ffdb77"/><stop offset="1" stop-color="#78431c"/></linearGradient>';
const gold = 'url(#m)';
function badge(content: string, base = '#061432', lit = '#3477b1') {
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400"><defs>${metal}<radialGradient id="c" cx=".3" cy=".15" r=".92"><stop stop-color="${lit}"/><stop offset="1" stop-color="${base}"/></radialGradient></defs><g fill="url(#c)" stroke="#281621" stroke-width=".55" stroke-linejoin="round">${content}</g></svg>`,
    )
  );
}
function wreath(colour: string, count: number) {
  const tips = Array.from(
    { length: count },
    (_, i) =>
      `<path transform="rotate(${(i * 360) / count} 50 50)" d="M50 1l3 5-3 5-3-5z" fill="${i % 2 ? gold : colour}"/>`,
  ).join('');
  return badge(
    `<circle cx="50" cy="50" r="47" stroke="${gold}" stroke-width="2.25"/><circle cx="50" cy="50" r="43" fill="none" stroke="${colour}" stroke-width="1.6"/><circle cx="50" cy="50" r="40" fill="none" stroke="#ffe29d" stroke-dasharray=".8 2.1"/>${tips}`,
    '#080e1d',
    colour,
  );
}
const frameNames = [
  'full_deck',
  'bronze',
  'parchment_gold',
  'full_set',
  'fridge_magnet',
  'breadcrumb_bloom',
  'aurora',
  'tower1',
  'tower2',
  'tower3',
  'tower4',
  'tower5',
  'ladder',
  'city',
  'graduate',
];
const colours = [
  'b479ff',
  'd28c4c',
  'ffe093',
  'e0e5f0',
  'ee7087',
  'f6c444',
  '20e6d0',
  'f67442',
  'ffaf47',
  '97e680',
  '89d1ff',
  '926bc2',
  '6da0ed',
  '6984ed',
  'db3036',
];
function toque(winter: boolean) {
  return badge(
    `<g transform="rotate(-7 51 17)">
 <path d="M30 21Q32 4 48 4T69 20Z"/><circle cx="48" cy="4.5" r="4.3"/>
 <path d="M31 22Q33 2 49 5Q38 8 38 21M49 5Q58 11 57 22M49 5Q45 8 46 21" stroke="#fff" opacity=".2" fill="none"/>
 <rect x="29" y="15" width="42" height="7" rx="2" stroke="${gold}"/>
 <path d="M31 19H70" stroke="#ffdfba" stroke-width="4.5" stroke-dasharray=".5 1.3" opacity=".38"/>
 <path d="M49 15l4 3.5-4 3.5-4-3.5Z" fill="${gold}"/></g>`,
    winter ? '#530b20' : '#051035',
    winter ? '#f14b5f' : '#5d9ff6',
  );
}
function bread(rare: boolean) {
  return badge(
    `<g transform="rotate(-27 74 36)">
 <rect x="65" y="34" width="31" height="7.5" rx="4" fill="${rare ? gold : 'url(#c)'}"/>
 <path d="M72 35l3 4M78 35l3 4M84 35l3 4M90 35l3 4" fill="none" stroke="#ffe39a" stroke-width="1.6"/></g>`,
    '#873310',
    '#ffbd51',
  );
}
function whistle(park: boolean) {
  return badge(
    `<path d="M30 51Q52 69 58 71Q68 64 72 55" fill="none" stroke-width="1.6" stroke="${park ? gold : '#dedfec'}"/>
 <g transform="rotate(-21 59 72)"><path d="M57 73h13v5H57Z"/><circle cx="58" cy="75" r="5" stroke="${gold}"/><circle cx="58" cy="75" r="2.2" fill="#231e28"/></g>`,
    park ? '#a45b08' : '#394e58',
    park ? '#ffdf76' : '#f5ffff',
  );
}
const art: Record<string, () => string> = {
  beanie: () => toque(false),
  winter_beanie: () => toque(true),
  baguette: () => bread(false),
  golden_baguette: () => bread(true),
  park_whistle: () => whistle(true),
  tin_whistle: () => whistle(false),
  gold_chain: () =>
    badge(
      '<path d="M29 50Q64 91 72 54" stroke="#896122" stroke-width="3.7" fill="none"/><path d="M29 50Q64 91 72 54" stroke="url(#m)" stroke-width="3.5" stroke-dasharray="2 .6" fill="none"/>',
    ),
  halo: () =>
    badge(
      '<ellipse cx="52" cy="10" rx="24" ry="6" fill="none" stroke="#ffc952" opacity=".4" stroke-width="6"/><ellipse cx="52" cy="10" rx="24" ry="6" stroke="#fff4b0" stroke-width="2.3" fill="none"/>',
    ),
  graduation_cap: () =>
    badge(
      '<path d="M34 11V22Q52 18 68 21V11Z"/><path d="M18 10L51 1L84 10L51 19Z" stroke="url(#m)"/><path d="M52 10L24 11V31M22 36L24 30L26 36" fill="none" stroke="url(#m)" stroke-width="1.8"/>',
      '#03030b',
      '#394568',
    ),
  crumb_crown: () =>
    badge(
      '<path d="M34 22L29 7L42 14L52 1L59 14L72 6L68 21Q51 17 34 22" fill="url(#m)"/><path d="M34 19Q51 14 68 18" fill="none"/><path d="M51 11L55 16L51 21L47 16Z"/>',
      '#4a0620',
      '#f63178',
    ),
  bottle_cap: () =>
    badge(
      '<circle cx="78" cy="41" r="7" stroke="url(#m)" stroke-width="2.5" stroke-dasharray="1.4 1.1"/><path d="M78 36L82 41L78 46L74 41Z" fill="url(#m)"/>',
      '#67051c',
      '#ff4467',
    ),
  suspicious_eyes: () =>
    badge('<path d="M45 20Q55 19 64 27L59 26Q51 24 45 20Z" stroke="#20151b" stroke-width="1.8" fill="url(#m)"/>'),
  viktors_monocle: () =>
    badge(
      '<path d="M49 27Q33 29 37 49L38 56" fill="none" stroke="url(#m)" stroke-width="1.4" stroke-dasharray="2 1"/><circle cx="57.5" cy="26.5" r="7.8" stroke="url(#m)" stroke-width="1.75" fill="#53c7ff" fill-opacity=".23"/><path d="M51 26Q52 21 57 21" stroke="white" fill="none"/>',
    ),
  odd_socks: () =>
    badge(
      '<path d="M36 19L32 3H43V10Q58 12 56 20Z" fill="#cc315a"/><path d="M66 20L65 3H55V12Q45 13 47 19Z"/><path d="M33 6H44M55 6H65" stroke="url(#m)" stroke-width="2"/>',
    ),
};
export const feathers: Record<string, string> = {
  rock_dove: '',
  slate: 'brightness(.62) saturate(.76) contrast(1.25)',
  pied_feathers: 'grayscale(1) contrast(1.8) brightness(1.33)',
  golden_feathers: 'sepia(1) saturate(2.6) brightness(1.26)',
  prism_feathers: 'hue-rotate(127deg) saturate(2.6) brightness(1.25)',
};
export const ids = [
  ...Object.keys(feathers).map((key) => 'avatar:' + key),
  ...Object.keys(art).map((key) => 'avatar:' + key),
  ...frameNames.map((key) => 'frame:' + key),
];
const cache = new Map<string, string>();
export function insignia(id: string) {
  const known = cache.get(id);
  if (known) return known;
  const slot = frameNames.indexOf(id.slice(6));
  const image =
    id.startsWith('frame:') && slot >= 0 ? wreath('#' + colours[slot], 10 + slot * 2) : art[id.slice(7)]?.();
  if (image) cache.set(id, image);
  return image;
}
