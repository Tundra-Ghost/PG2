import type { ReactNode } from 'react';
import s from '../Keepsake.module.css';

// Colours are intentionally stepped. Thin, almost white reflections sit along
// the rolled edge, with a second dimmer reflection off the table to the right.
const rolls = {
  brass: ['#633224', '#ffca72', '#fff5b9', '#dda151', '#aa572b', '#72341c', '#502119', '#d27a38', '#ffdc84'],
  bronze: [
    '#522435',
    '#be6233',
    '#f6ba6e',
    '#ffe198',
    '#c06133',
    '#984620',
    '#6d2d1e',
    '#3c1722',
    '#613021',
    '#aa6a38',
  ],
  chrome: ['#263451', '#85aec2', '#effaff', '#b1d6ec', '#7893a6', '#384664', '#1d293c', '#4d6f91', '#c7e9fc'],
  edge: ['#ffe2a9', '#c48442', '#ffed9d', '#bd6c30', '#80472d', '#64301e', '#ad692d', '#ffda85'],
  nickel: ['#fffce1', '#a2daeb', '#ebffff', '#7ba2c0', '#3a4d72', '#253653', '#a7c5d7'],
  steel: ['#82acb9', '#293e53', '#376477', '#1c3048', '#0c142b', '#414b69'],
  copper: ['#ffe9aa', '#e8854b', '#ffe9ab', '#d56245', '#a34832', '#60222b', '#cb7050'],
  lip: ['#f9da9a', '#fff9bc', '#c57933', '#602130', '#d3934a'],
  slat: ['#86acbf', '#f5feff', '#7d98ad', '#294662', '#152036', '#7cadc6'],
  paper: ['#ffecbd', '#ffe9bb', '#e0c08b', '#f9dda4', '#d4aa74', '#8d6249'],
  chalk: ['#becbc9', '#ffffff', '#e1f0ef', '#dce8e0', '#8fb5c8', '#516d96'],
  turquoise: ['#327c91', '#7cecf2', '#41f5dc', '#2ea598', '#246d87', '#163f56', '#076378'],
  silk: ['#761b31', '#aa2a42', '#ed6d48', '#9f203d', '#410f2c'],
  ruby: ['#fff2bd', '#ff9c75', '#e23341', '#94071d', '#440f26'],
  opal: ['#fffce5', '#81fff1', '#04c3b5', '#096988', '#102748'],
  ember: ['#fffbc5', '#ffa54a', '#f04931', '#7c1727', '#290e25'],
  amber: ['#fffdd9', '#ffff8c', '#ffc026', '#ef6111', '#ae2e0c'],
  blue: ['#f6fffc', '#b6feff', '#47cffe', '#2155d8', '#1c1d62'],
  moon: ['#fbfff3', '#bbfbff', '#78c7e7', '#5783be', '#2b3c67'],
  dawn: ['#ffffd0', '#ffdb71', '#ec9446', '#8f502f', '#42202c'],
  beam: ['#fffbd3', '#a7e7f6', '#2aaaf7', '#522e9d', '#142955'],
} as const;
type Alloy = keyof typeof rolls;
type Material = Alloy | 'pool' | 'aura' | 'grain' | 'score';
export type Brush = (name: Material) => string;
export type Drawing = (paint: Brush) => ReactNode;
export const ink = '#150f20',
  dark = '#351623',
  light = '#fff3bc';
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const radial = new Set(['ruby', 'opal', 'amber', 'ember', 'blue', 'moon', 'dawn', 'beam']);
const horizontal = new Set(['chrome', 'brass', 'bronze', 'chalk', 'silk']);
function varnish(material: Material, id: string) {
  if (material === 'pool' || material === 'aura') {
    const tint = material === 'aura' ? '#ff8428' : '#559aff';
    return (
      <radialGradient key={id} id={id}>
        <stop stopColor={tint} stopOpacity=".75" />
        <stop stopColor={tint} stopOpacity=".43" offset=".34" />
        <stop stopColor={tint} stopOpacity="0" offset="1" />
      </radialGradient>
    );
  }
  if (material === 'grain' || material === 'score') {
    return material === 'grain' ? (
      <pattern key={id} id={id} patternUnits="userSpaceOnUse" width="27" height="31">
        <path
          d="M1 9l4-1m14 18 5-2M8 4l13-3M5 18l4-1M0 30l6-2"
          stroke="#090815"
          strokeOpacity=".32"
          strokeWidth=".9"
        />
        <path
          d="M1 10l4-1m14 18 5-2m-11-9 3-1M8 21l7-2M0 31l6-2"
          stroke="#fff6c1"
          strokeOpacity=".42"
          strokeWidth=".9"
        />
        <path d="M11 8h1m12 5h2M4 26h1" stroke="#290d20" opacity=".58" strokeWidth="1.6" />
      </pattern>
    ) : (
      <pattern key={id} id={id} patternUnits="userSpaceOnUse" width="5" height="5">
        <path d="M-1 1L1-1M-1 6L6-1M4 6L6 4" stroke="#110a1e" strokeOpacity=".54" strokeWidth="1.4" />
      </pattern>
    );
  }
  const colours = rolls[material];
  const stops = colours.map((color, i) => (
    <stop key={i} stopColor={color} offset={i / (colours.length - 1)} />
  ));
  if (radial.has(material)) {
    const centre = material === 'ruby' || material === 'opal' ? '30%' : '43%';
    return (
      <radialGradient key={id} id={id} cx={centre} cy={centre} r="65%">
        {stops}
      </radialGradient>
    );
  }
  const axis = horizontal.has(material)
    ? 'horizontal'
    : material === 'lip' || material === 'slat'
      ? 'vertical'
      : 'diagonal';
  return (
    <linearGradient
      key={id}
      id={id}
      x2={axis === 'vertical' ? '0%' : '100%'}
      y2={axis === 'horizontal' ? '4%' : '100%'}
    >
      {stops}
    </linearGradient>
  );
}

// One private paint server per SVG. Collect just the finishes used by this
// drawing before emitting defs, so 15 thumbnails don't allocate 15 full sets.
export function strike(draw: Drawing, prefix: string) {
  const used = new Set<Material>();
  const object = draw(name => {
    used.add(name);
    return 'url(#' + prefix + name + ')';
  });
  return (
    <>
      <defs>{[...used].map(name => varnish(name, prefix + name))}</defs>
      {object}
    </>
  );
}

export function sparkle(x: number, y: number, r = 11, tint = '#ffffe6') {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + r / 12 + ')'} pointerEvents="none">
      <g className={s.catch} fill={tint}>
        <path d="M0-13Q1-1 11 0Q1 1 0 13Q-1 1-11 0Q-1-1 0-13Z" />
        <circle r="2" />
      </g>
    </g>
  );
}

export function stud(p: Brush, x: number, y: number, r = 4, stone: Alloy = 'edge') {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + r / 6 + ')'}>
      <circle cy="1" r="6.4" fill={ink} />
      <circle r="6" fill={p('edge')} />
      <circle r="4.3" fill={p(stone)} stroke={ink} strokeWidth="1" />
      <path d="M-3-1Q-2-4 1-3" stroke="#fff5bd" strokeWidth="1.4" />
    </g>
  );
}
