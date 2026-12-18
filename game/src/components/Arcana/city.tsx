import { ink, ivory, ochre, type Plate } from './plate';

const blocks =
  'M-5 258V142H6V132H9V124H12V101H13V124H16V133H19V142H24V204H27V183L41 172V239H43V219H49V151L53 145V133H57V111H58V133H61V145H64V151H68V236H71V179H74V165H77V175H80V252H233V199H249V135H251V144L263 147V214H266V170H269V165H271V139H272V162H276V168H279V228H283V187H289V109H292V105H295V97H298V82H299V97H302V104H306V117H309V171H316V157H325V335H-5Z';
const roofs =
  'M-2 286V217H6V212H12V227H18V251H21V216L27 190V165H28V191L33 216V225H38V241H48V234H51V228H58V236H63V283H259V254H267V232H274V226H282V209H286V216H289V253H296V212H299V199H306V181H308V199H311V211H318V201H325V328H-2Z';
const rays = Array.from({ length: 64 }, (_, j) => {
  const a = (Math.PI * j) / 32;
  const pt = (r: number, x = a) =>
    Math.round(160 + r * Math.cos(x)) + ' ' + Math.round(151 + r * Math.sin(x));
  return 'M' + pt(92) + 'L' + pt(159, a + 0.009) + ' ' + pt(92, a + 0.022) + 'Z';
}).join('');
const stars =
  'M15 89h2v2h-2ZM79 39h3v3h-3ZM65 55h2v2h-2ZM37 112h1v1h-1ZM29 69h1v1h-1ZM29 129h2v2h-2ZM102 18h1v1h-1ZM77 100h2v2h-2ZM57 18h1v1h-1ZM113 65h2v2h-2ZM97 25h1v1h-1ZM38 175h1v2h-1ZM21 149h2v1h-2ZM79 166h1v2h-1ZM23 60h1v2h-1Z';

export function City({ p }: { p: Plate }) {
  const { i, sky, light, hue, shade, use, url, gold, motion } = p;
  return (
    <>
      <path fill={url('sky')} d="M0 0H320V440H0Z" />
      <path d={rays} fill={light} opacity=".33" transform={'rotate(' + i * 3 + ' 160 151)'} />
      <g transform={'translate(0 ' + [6, 15, -6, 0, -7, 12, 3, 0, 5][i] + ')'}>
        <circle cx="160" cy="151" r="124" fill={hue} stroke={gold} strokeWidth="1.8" />
        <circle
          cx="160"
          cy="151"
          r="119"
          fill={url('sky')}
          stroke={light}
          strokeDasharray="1 4"
          strokeWidth="4"
        />
        <circle cx="160" cy="151" r="115" fill={light} opacity={i === 2 ? 0.19 : 0.85} />
        <circle cx="160" cy="151" r="107" fill={url('aura')} stroke={shade} strokeWidth=".5" />
        <circle cx="160" cy="151" r="103" fill="none" stroke={hue} strokeWidth="3" strokeDasharray="2 6" />
        <circle cx="160" cy="151" r="95" fill="none" stroke={ivory} strokeWidth="1" />
      </g>
      <path
        d="M0 117Q33 107 80 118L156 124H43L64 128H0M320 174L233 172L285 176H224L320 182M0 188H114L0 197M320 209L159 223H320"
        fill={sky}
        opacity=".64"
      />
      <g transform={i % 2 ? 'translate(320) scale(-1 1)' : undefined}>
        <path d={blocks} fill={shade} opacity=".87" stroke={sky} strokeWidth=".85" />
        <path d={blocks} fill={url('windows')} opacity=".47" />
        <path
          d="M20 148V202M61 152V205M40 178V231M291 111V175M304 109V178M250 144V192M275 173V212"
          stroke={sky}
          strokeWidth="1.4"
        />
        <path d={roofs} fill={ink} stroke={light} strokeWidth=".5" />
        <path
          d="M9 220V241M27 213V242M56 244V257M285 222V251M303 213V226"
          stroke={sky}
          strokeDasharray="5 2"
          strokeWidth="3"
        />
        <path d="M0 299 320 256V436H0Z" fill={ink} />
      </g>
      <g className={motion('twinkle')} fill={ivory}>
        <path d={stars} />
        <path d={stars} transform="translate(320 12) scale(-1 1)" />
        {use('star', 'translate(29 92) scale(.62)')}
        {use('star', 'translate(279 63) scale(.49)')}
        {use('star', 'translate(94 25) scale(.31)')}
        {use('star', 'translate(296 139) scale(.39)')}
      </g>
    </>
  );
}

export function Border({ p }: { p: Plate }) {
  const { i, light, shade, sky, use, gold, motion } = p;
  return (
    <>
      <path d="M0 0H320V440H0Z" fill="none" stroke={ink} strokeWidth="14" />
      <path d="M4 4H316V436H4Z" fill="none" stroke={gold} strokeWidth="2" />
      <path d="M7 7H313V433H7Z" fill="none" stroke={ochre} strokeWidth=".85" />
      {[
        undefined,
        'translate(320) scale(-1 1)',
        'translate(0 440) scale(1 -1)',
        'translate(320 440) scale(-1)',
      ].map((t, j) => (
        <g key={j} transform={t}>
          <path d="M2 2H97L65 8H50L9 49V70L2 99Z" fill={ink} />
          <path
            d="M4 115V4H127M7 76L12 46 49 11 78 7M7 7V43L45 7Z"
            fill="none"
            stroke={gold}
            strokeWidth="1.7"
          />
          <path d="M10 10H39L10 38Z" fill={shade} stroke={sky} strokeWidth=".55" />
          {use('lace', 'translate(10 41) scale(.7 -.76) rotate(8)')}
          {use('star', 'translate(14 14) rotate(45) scale(.58)', light)}
          <path d="M17 47Q16 32 28 33Q26 37 17 47M48 18Q31 18 34 27L37 23Z" fill={gold} />
        </g>
      ))}
      <g className={motion('facets')}>
        {use('star', 'translate(40 19) rotate(45) scale(.31)', ivory)}
        {use('star', 'translate(280 421) rotate(45) scale(.31)', ivory)}
      </g>
      <path d="M117 5Q147 12 160 28Q173 12 203 5H117Z" fill={ink} stroke={gold} strokeWidth="1.4" />
      <path d="M137 8 160 19 183 8 160 12Z" fill={gold} />
      {use('cab', 'translate(160 15) scale(.77)')}
      <path d="M76 435L137 429 160 413 183 429 244 435Z" fill={ink} stroke={gold} strokeWidth="1.3" />
      <path d="M130 434 160 422 190 434 160 428Z" fill={i === 8 ? sky : gold} />
      {use('cab', 'translate(160 426) scale(.72)')}
    </>
  );
}
