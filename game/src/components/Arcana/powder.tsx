import { Mantle } from './plumage';
import { ink, ivory, ochre, bronze, type Plate } from './plate';

const sparks = Array.from(
  { length: 16 },
  (_, j) => 'M0 0q' + (j % 2 ? '-8 -12 0 -30l-1 -5 -1 5q-7 20 2 30' : '5 -22 -1 -48l3 -4 -1 4q6 20 -1 48'),
);
function Burst({ p }: { p: Plate }) {
  return (
    <>
      <circle r="58" fill={p.url('aura')} />
      {sparks.map((d, j) => (
        <path
          key={j}
          d={d}
          transform={'rotate(' + j * 22.5 + ')'}
          stroke={j % 2 ? p.sky : p.light}
          fill={ivory}
          strokeWidth=".8"
        />
      ))}
      {p.use('star', 'scale(1.4)', ivory)}
    </>
  );
}

function Rocket({ p }: { p: Plate }) {
  const { hue, light, gold, url, use } = p;
  return (
    <>
      <path d="M-16 37V138H17V37Z" fill={url('lacquer')} stroke={ink} strokeWidth="3" />
      <path d="M-13 46V134H-9V46Z" fill={hue} />
      <path d="M-9 48V138M10 48V138" stroke={light} strokeWidth="1" />
      <path
        d="M-16 56Q-6 71 16 55V65Q0 76 -16 64ZM-16 87Q0 100 16 87V95Q0 108 -16 95Z"
        fill={gold}
        stroke={bronze}
      />
      {use('cab', 'translate(0 80) scale(.72)')}
      <path d="M-24 42 0 0 24 42Q0 54 -24 42Z" fill={url('rim')} stroke={ink} strokeWidth="3" />
      <path d="M-23 41 2 8 -4 33 11 24 22 42Z" fill={hue} />
      <path d="M-24 40Q0 48 24 40V46Q0 54 -24 46Z" fill={gold} stroke={ink} />
      {use('star', 'translate(-8 31) scale(.55)', ivory)}
    </>
  );
}

function Lens({ p }: { p: Plate }) {
  const { hue, gold, light, use, url, motion } = p;
  return (
    <>
      <circle r="33" fill={url('ash')} stroke={ink} strokeWidth="4" />
      <circle cx="-3" cy="-4" r="31" fill={gold} stroke={bronze} strokeWidth="2" />
      <circle cx="-3" cy="-4" r="29" fill="none" stroke={ink} strokeDasharray="1 4" />
      <circle cx="-3" cy="-4" r="25" fill={url('velvet')} stroke={ink} strokeWidth="2" />
      <path d="M-24 3Q-32 -23 -6 -26Q10 -27 17 -15Q-6 -22 -24 3" fill={hue} />
      <path d="M-23 -5Q-22 -23 -6 -24L-11 -21 -8 -21Z" fill={light} />
      <path d="M-19 11Q2 28 19 1Q7 13 -19 11" fill={hue} />
      <path d="M-16 1 -1 -18 3 -18 -13 1M-8 2 6 -16 7 -15Z" fill={ivory} opacity=".5" />
      <g className={motion('facets')}>{use('star', 'translate(-16 -18) scale(.72)', ivory)}</g>
    </>
  );
}

function Bomb({ p }: { p: Plate }) {
  const { light, gold, url, use, motion } = p;
  return (
    <>
      <path d="M98 329C132 259 28 313 45 253Q50 239 36 235" stroke={ink} fill="none" strokeWidth="9" />
      <path
        d="M98 329C132 259 28 313 45 253Q50 239 36 235"
        stroke={ochre}
        fill="none"
        strokeWidth="4"
        strokeDasharray="4 1"
      />
      <path d="M98 329C132 259 28 313 45 253Q50 239 36 235" stroke={light} fill="none" />
      <g transform="rotate(-10 103 379)">
        <path d="M82 335V304Q103 294 124 304V335Z" fill={gold} stroke={ink} strokeWidth="3" />
        <path d="M86 319V305H91V317ZM113 317V302H121V318Z" fill={bronze} />
        <circle cx="103" cy="386" r="71" fill={url('ash')} stroke={ink} strokeWidth="4" />
        <circle cx="104" cy="389" r="66" fill={ink} stroke={gold} strokeWidth="2" />
        <path d="M43 381Q56 312 123 333Q64 342 54 399L56 355Z" fill={url('steel')} />
        <path d="M43 379Q53 329 91 333L76 338 83 340Q57 346 43 379" fill={light} />
        <path
          d="M50 409Q100 385 160 413Q137 365 167 388L150 357Q139 356 118 351Q90 339 50 409"
          fill={url('hatch')}
        />
        <path d="M43 391Q88 369 160 378" fill="none" stroke={ochre} strokeWidth="2" />
        <path d="M44 396Q88 374 163 382" fill="none" stroke={ochre} strokeDasharray="2 5" strokeWidth="1.6" />
        <path
          d="M55 383 83 377 76 350 99 368 108 338 115 363 139 348 126 374 153 375 132 391 148 410 117 404 107 431 97 405 69 422 81 395Z"
          fill={url('rim')}
          stroke={gold}
          strokeWidth="1.7"
        />
        {use('star', 'translate(105 385) scale(1.75)', ivory)}
        {use('star', 'translate(105 385) rotate(90) scale(.87 1.5)', ivory)}
      </g>
      <g transform="translate(38 234)">
        <g className={motion('spark')}>
          <Burst p={p} />
          <circle r="45" fill={url('fire')} />
          {use('star', 'rotate(32) scale(1.2)', light)}
        </g>
      </g>
    </>
  );
}

export function powder(p: Plate) {
  const { light, hue, shade, gold, flame, url, use, motion } = p;
  return {
    behind: (
      <>
        <g transform="translate(65 76) scale(1.18)">
          <g className={motion('bloom')}>
            <Burst p={p} />
          </g>
        </g>
        <g transform="translate(231 43) scale(.56)">
          <Burst p={p} />
        </g>
        <g transform="translate(257 84) rotate(-7)">
          <Rocket p={p} />
        </g>
        <g transform="translate(287 120) rotate(17)">
          <Rocket p={p} />
        </g>
        <g transform="translate(221 125) rotate(-22)">
          <Rocket p={p} />
        </g>
      </>
    ),
    head: (
      <>
        <path
          d="M111 108Q171 78 205 116L218 130 230 163 201 145 139 131Z"
          fill={url('ash')}
          stroke={ink}
          strokeWidth="3"
        />
        <path d="M161 103Q200 101 225 142L178 117 163 118ZM177 131 216 149 219 155 181 138Z" fill={gold} />
        <path
          d="M144 80 123 59Q139 54 160 70Q156 45 170 24Q166 45 191 56L184 44Q223 75 252 46Q247 65 217 76L252 73 219 93 204 94 230 106 187 104Z"
          fill={flame}
          stroke={ink}
          strokeWidth="2.6"
        />
        <path d="M160 80 169 68 168 45Q177 77 212 69L207 77 228 72Q207 92 167 88" fill={hue} />
        <path d="M170 80Q188 91 215 78L196 90 175 91Z" fill={light} />
        <g transform="translate(98 107) rotate(15) scale(.65 .84)">
          <Lens p={p} />
        </g>
        <g transform="translate(153 95) rotate(13) scale(1.02 .94)">
          <Lens p={p} />
        </g>
        {use('cab', 'translate(194 124) rotate(-20) scale(.72)')}
      </>
    ),
    coat: (
      <>
        <Mantle p={p} />
        <path
          d="M321 253Q259 202 213 271L160 354 262 412L322 368Z"
          fill={flame}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M325 262Q275 217 230 260L251 251 228 273Q269 242 319 288M302 267 276 309 319 331Z"
          fill={ink}
        />
        <path d="M314 273 183 372 172 324 279 256 324 251Z" fill={shade} stroke={gold} strokeWidth="3" />
        <path d="M178 330 315 251 232 313Z" fill={hue} />
        {[0, 1, 2, 3].map((n) => (
          <g key={n} transform={'translate(' + (195 + n * 29) + ' ' + (323 - n * 19) + ') rotate(-33)'}>
            <path d="M-11 -29Q0 -40 11 -29V44H-11Z" fill={url('rim')} stroke={ink} strokeWidth="3" />
            <path d="M-11 -28Q0 -21 11 -28V-22Q0 -15 -11 -22M-12 29H12V36H-12Z" fill={gold} />
            <path d="M-11 5H10V24H-11Z" fill={shade} stroke={bronze} />
            <path d="M-8 -23V1H-6V-19ZM-2 -19H1V-2H-1Z" fill={ivory} opacity=".62" />
            {use('star', 'translate(0 14) scale(.5)', ivory)}
          </g>
        ))}
        <Bomb p={p} />
        <g transform="translate(262 415) rotate(112)">
          {[-13, -3, 7, 16, 24, 31].map((d, j) =>
            use('pinion', 'rotate(' + d + ') scale(1.74 ' + (1.9 - j * 0.09) + ')', undefined, 1, j),
          )}
        </g>
        <path
          d="M224 437 239 375 255 394 286 346 296 374 330 347V447Z"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="3"
        />
        <path d="M250 431 259 403 259 419 281 387 269 405 299 387 309 375 310 425Z" fill={ink} />
        {use('lace', 'translate(311 389) scale(-.72 .91)')}
        {use('cab', 'translate(273 409) scale(1.38)')}
        {use('star', 'translate(272 394) scale(.82)', light)}
      </>
    ),
  };
}
