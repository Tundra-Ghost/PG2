import { ink, ivory, ochre, bronze, type Plate } from './plate';

const teeth = Array.from({ length: 12 }, (_, j) => {
  const a = (Math.PI * j) / 6;
  const pt = (r: number, x = a) => Math.round(r * Math.cos(x)) + ' ' + Math.round(r * Math.sin(x));
  return (
    'M0 0L' +
    pt(82, a - 0.26) +
    ' ' +
    pt(82, a - 0.18) +
    ' ' +
    pt(100, a - 0.12) +
    ' ' +
    pt(100, a + 0.12) +
    ' ' +
    pt(82, a + 0.18) +
    ' ' +
    pt(82, a + 0.26) +
    'Z'
  );
}).join('');

function Gear({ p }: { p: Plate }) {
  return (
    <>
      <path d={teeth} fill={p.gold} />
      <circle r="74" fill={ink} stroke={bronze} strokeWidth="3" />
      <path d="M0 -70V70M60 35 -60 -35M60 -35 -60 35" fill="none" stroke={ochre} strokeWidth="15" />
      <path d="M-57 34Q-21 20 -17 22L-22 12ZM59 33 16 18 27 11ZM0 64 -5 28H4Z" fill={ivory} />
      <circle r="61" fill="none" stroke={ochre} strokeWidth="2.8" />
      <circle r="22" fill={ink} stroke={ivory} strokeWidth="5" />
    </>
  );
}

function Watch({ p }: { p: Plate }) {
  const { sky, accent, gold, url, use, motion } = p;
  return (
    <>
      <path d="M-10 -60V-93H11V-60Z" fill={gold} stroke={ink} strokeWidth="4" />
      <circle cy="-96" r="14" fill="none" stroke={gold} strokeWidth="5" />
      <circle r="71" fill={gold} stroke={ink} strokeWidth="4" />
      <circle r="66" fill="none" stroke={ink} strokeWidth="2" strokeDasharray="2.6 4" />
      <circle r="60" fill={ink} stroke={bronze} strokeWidth="3" />
      <circle r="49" fill={url('ash')} stroke={sky} strokeDasharray="1 4" strokeWidth="6" />
      <circle r="43" fill={ink} stroke={gold} />
      <g transform="translate(26 4) scale(.16)">
        <Gear p={p} />
      </g>
      <g transform="translate(8 23) scale(.15)">
        <Gear p={p} />
      </g>
      <g transform="translate(-18 19) scale(.15)">
        <Gear p={p} />
      </g>
      <path
        d="M-4 11 -2 -26 -7 -30 0 -45 7 -30 2 -26 3 11Z"
        fill={gold}
        stroke={ink}
        transform="rotate(57)"
      />
      <path
        d="M-3 11 -2 -21 -6 -26 0 -35 6 -26 2 -21 3 11Z"
        fill={ivory}
        stroke={ink}
        transform="rotate(-58)"
      />
      <g className={motion('tick')}>
        <path d="M-2 20 -1 -42 0 -48 1 -42 2 20Z" fill={accent} />
        <circle cy="15" r="3.2" fill={ink} stroke={accent} strokeWidth="2" />
      </g>
      {use('cab', 'scale(.63)')}
      {use('star', 'translate(-46 -42) scale(1.11)', ivory)}
    </>
  );
}

export function clock(p: Plate) {
  const { light, accent, gold, url, use, motion } = p;
  return {
    behind: (
      <>
        <g transform="translate(162 159) scale(1.42)">
          <g className={motion('train')}>
            <path d={teeth} fill={ink} stroke={gold} strokeWidth=".83" />
            <circle r="86" fill={url('rim')} stroke={gold} strokeWidth="2" />
            <circle r="82" fill="none" stroke={ink} strokeWidth="4" strokeDasharray="1 3" />
            <circle r="74" fill="none" stroke={ink} strokeWidth="11" strokeDasharray="2 36.74" />
            <circle r="66" fill="none" stroke={ink} strokeWidth="1" />
          </g>
        </g>
        <g transform="translate(242 101) scale(.46)">
          <g className={motion('train')}>
            <Gear p={p} />
          </g>
        </g>
        <g transform="translate(272 157) scale(.31)">
          <Gear p={p} />
        </g>
      </>
    ),
    head: (
      <>
        <path
          d="M74 137Q85 104 138 69L128 86 177 68 157 90 201 79 194 94 228 94 215 108 246 121 222 124 234 150Q194 115 158 104L163 111 145 104 147 111 117 110Z"
          fill={url('crown')}
          stroke={ink}
          strokeWidth="2.4"
        />
        <path
          d="M94 115 120 96 119 104 156 82 144 99 194 86 173 102 209 98 202 105 234 119 212 116 224 136 167 99 178 91 153 103 157 95Z"
          fill={ivory}
        />
        <path d="M165 127 226 118 223 142 153 144Z" fill={ink} stroke={gold} strokeWidth="1.6" />
        <path d="M165 134 219 124 186 135Z" fill={accent} />
        <g transform="translate(211 131) scale(.27)">
          <Gear p={p} />
        </g>
        {use('cab', 'translate(210 130) scale(.89)')}
        <path
          d="M162 155Q203 288 217 143Q211 214 165 139"
          fill="none"
          stroke={gold}
          strokeWidth="2.7"
          strokeDasharray="3 2"
        />
        <circle cx="131" cy="146" r="34" fill={ink} fillOpacity=".18" stroke={ink} strokeWidth="8" />
        <circle cx="131" cy="146" r="34" stroke={gold} fill={accent} fillOpacity=".13" strokeWidth="5" />
        <circle cx="131" cy="146" r="28" stroke={light} fill="none" strokeWidth="3" strokeDasharray="1 4" />
        <path
          d="M107 137Q112 118 135 120L109 146 116 133ZM137 171 156 143 148 159 152 154 143 169Z"
          fill={ivory}
          opacity=".69"
        />
        <path
          d="M98 186Q112 192 142 188L121 196 148 201 140 211 158 225 111 219 136 245Q98 237 91 215L86 228 84 211 66 238Q69 196 98 186Z"
          fill={url('crown')}
          stroke={ink}
          strokeWidth="2"
        />
        <path
          d="M73 222Q74 197 107 190L85 202 108 196 101 202 124 198 110 206 142 220 119 216 130 226 97 208 119 231 93 211 107 237 88 209Z"
          fill={ivory}
        />
      </>
    ),
    coat: (
      <>
        <path
          d="M10 432Q38 351 35 296L94 276 121 323 192 225 235 188 308 274 328 441Z"
          fill={ink}
          stroke={gold}
          strokeWidth="3"
        />
        <path
          d="M77 262 102 301 133 328 189 237 222 226 211 275 302 209 281 307 319 269 327 443H114L38 352 49 303Z"
          fill={url('ash')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M111 311 112 349 214 246 194 286 282 230 244 316 307 258 283 363 316 346V439H75Z"
          fill={url('lacquer')}
        />
        <path
          d="M103 322 104 416 173 328 207 267 195 239 178 253 183 271 121 323 122 315 85 272 39 292 90 328Z"
          fill={url('crown')}
          stroke={ink}
          strokeWidth="2"
        />
        <path d="M115 318 109 390 140 351 128 359 145 324Z" fill={ivory} />
        <path d="M170 410 268 251 230 321 272 299Z" fill={gold} />
        <path
          d="M43 320Q108 366 185 246Q156 303 172 336Q139 329 118 347L124 302Z"
          fill={url('prism')}
          stroke={ink}
          strokeWidth="3"
        />
        {use('cab', 'translate(119 312) rotate(14) scale(1.39)')}
        <path
          d="M100 336Q106 316 130 323L106 357 94 334 86 318Z"
          fill={url('crown')}
          stroke={ink}
          strokeWidth="1.6"
        />
        <path d="M104 349 117 323 99 325Z" fill={ivory} />
        {use('lace', 'translate(247 290) rotate(48) scale(1.4)')}
        <path d="M159 378 216 305 204 345 209 341 187 380Z" fill={url('hatch')} />
        <path
          d="M225 319Q224 381 266 377Q287 375 293 321"
          fill="none"
          stroke={gold}
          strokeWidth="2.4"
          strokeDasharray="3 3"
        />
        {use('cab', 'translate(257 375) rotate(11) scale(.8)')}
        <g transform="translate(284 388) scale(.45)">
          <Gear p={p} />
        </g>
        <g transform="translate(218 416) scale(.33)">
          <Gear p={p} />
        </g>
        <path
          d="M266 269Q206 463 89 365Q221 433 279 317M267 269Q220 190 61 253"
          fill="none"
          stroke={gold}
          strokeWidth="4"
          strokeDasharray="5 3"
        />
        <g transform="translate(78 348) rotate(-12)">
          <Watch p={p} />
        </g>
        {use('cab', 'translate(266 266) rotate(-28) scale(1.39)')}
        {[-19, -4, 8, 18].map((d, j) =>
          use(
            'pinion',
            'translate(168 439) rotate(' + (d + 109) + ') scale(1.5 ' + (1.8 - j * 0.13) + ')',
            undefined,
            1,
            j,
          ),
        )}
      </>
    ),
  };
}
