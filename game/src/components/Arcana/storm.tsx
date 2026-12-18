import { ink, ivory, type Plate } from './plate';

function Lightning({ p }: { p: Plate }) {
  const { sky, light, url, motion } = p;
  const jag = 'M0 -78 -5 -32 14 -48 24 -35 9 -9 38 -1 32 21 -2 56 13 24 -11 30 14 -4 1 -8 14 -33 -11 -20Z';
  return (
    <>
      <circle r="63" fill={url('aura')} />
      <path d={jag} fill={sky} stroke={sky} strokeWidth="4" />
      <path d={jag} fill={light} className={motion('charge')} />
      <path d="M-4 -39 16 -43 9 -16 34 -2 24 21 6 37 26 4 4 -7 17 -40Z" fill="#fff" />
      <path
        d="M9 1 -20 6 -24 -1 -52 18 -26 -6 -20 2 8 0M18 -36 25 -54 41 -51 47 -70 44 -46 28 -50Z"
        fill={ivory}
        className={motion('charge')}
      />
    </>
  );
}

export function storm(p: Plate) {
  const { sky, light, hue, gold, url, use, motion } = p;
  return {
    behind: (
      <>
        <path d="M20 105Q111 7 265 57Q178 38 123 83L136 87 92 91 60 118 81 93Z" fill={hue} />
        <path d="M33 111Q116 18 289 67Q177 49 111 83L119 75Z" fill={sky} />
        <g transform="translate(70 71) rotate(-15)">
          <Lightning p={p} />
        </g>
        <g transform="translate(265 108) rotate(18) scale(1.04)">
          <Lightning p={p} />
        </g>
        <path
          d="M226 235Q266 166 317 170L307 204 327 174V286L273 313Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="3"
        />
      </>
    ),
    head: (
      <>
        <path
          d="M114 107Q149 64 205 54L186 63 203 62 208 70 233 60 211 83 242 78 218 101 243 98 217 123Q185 85 114 107"
          fill={url('prism')}
          stroke={ink}
          strokeWidth="3"
        />
        <path d="M148 89 181 71 175 82 202 74 183 87 215 82 203 92 229 88 201 102Z" fill={sky} />
        <path d="M157 110 192 92 173 118 195 112 174 137Z" fill={ink} />
        <path
          d="M81 137Q91 112 136 104L122 121Q94 117 91 136ZM185 173Q203 157 197 134L193 145 181 151Z"
          fill={sky}
        />
        <path
          d="M120 162Q148 165 166 108L151 132 157 113 146 123 159 94 145 101 162 65 158 94 178 84 164 108 178 105 156 145 149 142 138 163 140 173 122 186 129 174Z"
          fill={sky}
          stroke={ink}
          strokeWidth="1.1"
        />
        <path d="M160 73 151 97 173 89 158 108 172 107 153 137 162 111 151 115 161 96 149 98Z" fill={ivory} />
        {use('cab', 'translate(197 131) rotate(29) scale(1.23)')}
      </>
    ),
    coat: (
      <>
        <path
          d="M64 228Q65 317 170 288Q229 240 257 136L272 203Q304 209 327 185V440H0V291Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M167 316Q225 262 254 172L251 212 273 187 275 217 296 193Q293 250 167 316Z"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="3"
        />
        <path d="M61 242 76 282 119 302 164 286 141 322 86 339 112 318 60 301 0 353V286Z" fill={url('ash')} />
        <path
          d="M34 302Q85 348 183 286L207 272 187 303Q245 228 287 228L325 202 314 287 263 301 273 343 214 383 142 389Z"
          fill={url('lacquer')}
          stroke={ink}
          strokeWidth="3"
        />
        <path d="M67 315Q164 330 225 272L211 308 318 226 249 302 257 282Q221 337 87 337Z" fill={gold} />
        <path d="M54 300 106 343 209 323 247 295 230 332 339 254V441H0V329Z" fill={url('ash')} />
        <path
          d="M53 297 98 371 214 326 142 377 239 358 171 382 179 389 317 315 289 355 328 341V442H0V338Z"
          fill={ink}
        />
        <path
          d="M133 318 106 359 123 359 108 411 157 338 142 345 163 302Z"
          fill={sky}
          stroke={gold}
          strokeWidth="2"
        />
        <path d="M0 363 56 325 49 349 136 384 51 368 82 376 33 386 42 367 0 399Z" fill={url('lacquer')} />
        <path
          d="M194 320 211 327 282 282 221 300 209 307 261 268 232 276 306 228"
          stroke={sky}
          fill="none"
          strokeDasharray="3 4"
          strokeWidth="1.75"
        />
        {use('cab', 'translate(140 321) rotate(23) scale(1.38)')}
        {use('lace', 'translate(208 313) scale(-1.25 1.25) rotate(14)')}
        <path
          d="M30 300 31 310 55 323 77 367 97 371 88 350 61 323Z"
          fill={url('rim')}
          stroke={ink}
          strokeWidth="2"
        />
        {use('lace', 'translate(47 322) scale(1.21 1.21) rotate(-11)')}
        <g transform="translate(244 396) rotate(-39)">
          <path d="M0 -234 6 62H-6Z" fill={ivory} stroke={gold} strokeWidth="2.4" />
          <path
            d="M-13 -47 0 -79 14 -47 9 43 0 57 -7 46Z"
            fill={url('lacquer')}
            stroke={gold}
            strokeWidth="2.4"
          />
          {use('cab', 'translate(0 -47) scale(1.24)')}
          <g transform="translate(0 -234)">
            <circle r="44" fill={url('aura')} />
            <g className={motion('spark')}>
              {use('star', 'scale(1.63)', '#fff')}
              {use('star', 'rotate(46) scale(1.2)', light)}
            </g>
            <g transform="rotate(165) scale(.71)">
              <Lightning p={p} />
            </g>
          </g>
        </g>
        <g transform="translate(311 372) rotate(90)">
          {[-15, -3, 9, 21].map((d, j) =>
            use('pinion', 'rotate(' + d + ') scale(1.35 ' + (1.62 - j * 0.14) + ')', undefined, 1, j),
          )}
        </g>
        <path
          d="M262 443 259 401 282 413 275 383 323 343V444Z"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="3"
        />
        <g className={motion('charge')}>
          <path d="M3 423 47 371 40 399 93 363 58 397 70 396 38 423 46 399 25 412 27 401Z" fill={sky} />
          {use('star', 'translate(99 373) scale(.66)', ivory)}
        </g>
      </>
    ),
  };
}
