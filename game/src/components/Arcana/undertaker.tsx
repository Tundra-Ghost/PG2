import { ink, ivory, type Plate } from './plate';

function Relic({ p }: { p: Plate }) {
  const { gold, sky } = p;
  return (
    <g>
      <path
        d="M-31 -20C-35 -40 5 -47 24 -25Q38 -13 22 11L14 15 11 28 7 26 3 31 0 28 -7 32 -9 27 -16 29 -19 14Q-35 9 -31 -20Z"
        fill={gold}
        stroke={ink}
        strokeWidth="4"
      />
      <path
        d="M-27 -11C-25 -17 -4 -8 -6 0C-9 13 -31 10 -27 -11M4 -3Q31 -27 23 -2Q17 10 9 6Q3 6 4 -3M-9 18 -2 5 4 17 -1 15ZM-16 22 -11 16 -12 29ZM-6 29 -7 20 -4 23ZM2 28 3 19 6 23ZM9 26 11 15 15 17Z"
        fill={ink}
      />
      <path d="M-29 -20Q-18 -45 16 -28L2 -27 15 -22Q-4 -29 -29 -20" fill={ivory} />
      <path d="M-17 5 -21 -2 -17 -9 -13 -2ZM14 4 10 -2 14 -10 18 -2Z" fill={sky} />
      <path d="M-10 -36 -3 -28 -6 -25 1 -19 -4 -25 -2 -29 -6 -35Z" fill={ink} />
    </g>
  );
}

function Taper({ p }: { p: Plate }) {
  const { sky, hue, light, url, gold, motion } = p;
  return (
    <>
      <path d="M-10 0V105H12V0Z" fill={url('crown')} stroke={ink} strokeWidth="3" />
      <path d="M7 3H10V102H5Z" fill={hue} />
      <path
        d="M-13 0Q0 -5 13 0V24C13 27 9 28 8 24L5 11V39Q2 45 -1 39V28Q-2 10 -8 19Q-10 23 -13 20Z"
        fill={url('rim')}
        stroke={ink}
        strokeWidth="1.5"
      />
      <path d="M-16 107 -21 96H21L15 107H9L5 115 -3 117 -10 107Z" fill={gold} stroke={ink} strokeWidth="3" />
      <path d="M-1 -14 0 4" stroke={ink} strokeWidth="3" />
      <g className={motion('flame')}>
        <circle cy="-27" r="62" fill={url('aura')} />
        <path
          d="M1 -4Q-18 -7 -11 -33L-10 -20Q0 -28 -5 -49Q14 -41 9 -18L13 -21Q14 -7 1 -4Z"
          fill={sky}
          stroke={light}
          strokeWidth="1.3"
        />
        <path d="M0 -4Q-5 -7 0 -21L2 -35Q11 -17 0 -4Z" fill="#fff" />
      </g>
    </>
  );
}
export function undertaker(p: Plate) {
  const { sky, light, hue, accent, gold, url, use, motion } = p;
  return {
    behind: (
      <>
        <path
          d="M57 290C-42 185 142 194 65 125C79 167 18 147 18 100C34 136 22 96 71 97C40 95 39 45 76 28Q59 54 89 73L79 58Q117 98 78 109C172 168 12 206 57 290"
          fill={sky}
          opacity=".55"
        />
        <path
          d="M203 305Q350 274 261 191C195 129 338 117 260 53Q283 93 241 97Q251 86 240 68Q233 97 208 105L198 170Z"
          fill={hue}
          opacity=".74"
        />
        <g className={motion('wraiths')}>
          {use('dove', 'translate(45 86) rotate(-28) scale(.99)', light)}
          {use('dove', 'translate(268 121) rotate(42) scale(-1.14 1.14)', light)}
          {use('star', 'translate(33 118) scale(.44)', ivory)}
          {use('star', 'translate(288 142) scale(.64)', ivory)}
        </g>
      </>
    ),
    head: (
      <>
        <path
          d="M182 112C177 130 201 166 194 236Q225 195 214 168L239 248Q265 229 244 197Q281 207 260 258Q299 224 264 179L276 189Q257 147 241 109Z"
          fill={url('ash')}
          stroke={ink}
          strokeWidth="3"
        />
        <path
          d="M202 124 200 207 207 168 210 189 216 151 233 207 232 180 247 209 228 130 262 177 232 106Z"
          fill={ink}
        />
        <path
          d="M189 127 198 174 197 151 207 174 207 131 215 158 223 133 247 175 228 120Z"
          fill={url('hatch')}
        />
        <path d="M76 36Q161 15 215 51L192 125 83 111Z" fill={url('lacquer')} stroke={ink} strokeWidth="4" />
        <path
          d="M84 47Q108 42 120 45L105 84 106 57 94 99ZM172 42Q187 49 208 53L196 95 150 83 189 78Z"
          fill={ink}
        />
        <path
          d="M78 37C90 62 201 78 215 51C208 35 136 15 78 37Z"
          fill={url('ash')}
          stroke={gold}
          strokeWidth="1.75"
        />
        <path d="M91 39Q159 22 199 50Q164 31 91 39" fill={sky} />
        <path d="M82 76Q154 48 205 88L196 116 86 104Z" fill={url('velvet')} stroke={gold} strokeWidth="2" />
        <path
          d="M39 99Q124 61 254 128C218 132 190 151 150 120C110 93 80 120 39 99"
          fill={ink}
          stroke={gold}
          strokeWidth="2.2"
        />
        <path d="M39 99Q132 52 253 128Q155 105 122 100L142 94Q90 110 39 99" fill={url('ash')} />
        <path d="M46 99Q83 72 155 88Q87 79 46 99M162 98 224 119 190 111Z" fill={sky} />
        <g transform="translate(173 93) rotate(17) scale(.69)">
          <Relic p={p} />
        </g>
        {use('cab', 'translate(213 138) scale(.68)')}
        <path d="M213 146Q215 198 205 216" stroke={gold} strokeWidth="2" strokeDasharray="2 2" fill="none" />
        {use('cab', 'translate(205 218) scale(.56)')}
        <path
          d="M116 162Q115 190 103 192Q115 182 108 173Q118 172 116 162M132 168 123 183 129 167"
          fill={sky}
        />
      </>
    ),
    coat: (
      <>
        <path
          d="M16 439Q1 307 61 271L106 317 199 257Q245 210 291 232Q328 289 331 365V444Z"
          fill={url('ash')}
          stroke={ink}
          strokeWidth="5"
        />
        <path
          d="M80 253 71 279 54 259 56 288 78 296 71 319 99 331 95 348 157 363 195 244 175 235 193 213 157 223 158 250 143 246 114 294 99 274 96 289Z"
          fill={url('crown')}
          stroke={ink}
          strokeWidth="2"
        />
        <path
          d="M85 274 106 330 149 269 134 323 154 356 125 346 105 363Q105 330 71 278L98 314ZM162 267 168 244 177 235Z"
          fill={ivory}
        />
        <path
          d="M57 249 66 283 108 351 109 440H14V325L32 303 16 294Z"
          fill={ink}
          stroke={gold}
          strokeWidth="2.4"
        />
        <path d="M68 366 71 319 94 357 79 309 37 314 47 281 31 296 64 286Z" fill={hue} />
        <path
          d="M121 344Q172 292 181 245Q200 207 297 182L243 247 291 241 146 377 130 436 115 443Z"
          fill={ink}
          stroke={gold}
          strokeWidth="3.2"
        />
        <path
          d="M141 350Q175 297 202 243Q210 224 267 201L240 235 247 215 213 236 182 292 205 268Z"
          fill={hue}
        />
        <path
          d="M197 259Q168 332 148 390L171 347 172 364 217 316 253 305 231 319 301 287 321 298 359 438H113Z"
          fill={ink}
        />
        <path d="M170 325Q278 249 241 275Z" fill={accent} />
        {use('lace', 'translate(265 207) scale(-.87 .93)')}
        <path d="M26 335 90 372 108 423 34 406Z" fill={url('ash')} />
        <path d="M62 361 109 411 56 388 35 417 41 378 28 381 21 353Z" fill={ink} />
        {use('lace', 'translate(99 424) scale(-1.45 -1.5) rotate(-6)')}
        <path d="M167 296Q214 199 275 208Q212 204 167 296" fill={sky} />
        <path
          d="M108 338Q152 317 184 357L146 346 133 348 164 396 128 379 117 421 103 370 64 399 74 352 35 362 53 325 79 336 47 309Q79 302 108 338"
          fill={url('prism')}
          stroke={ink}
          strokeWidth="3"
        />
        <path d="M43 356Q85 329 102 337L86 334 97 343 62 353 61 348Z" fill={hue} />
        <path
          d="M128 317Q86 293 90 330Q71 345 93 357C107 379 128 355 125 348Q158 342 128 317"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="2"
        />
        <path
          d="M108 315 119 324 131 322 130 333 135 338 122 347 113 363 99 350 86 346 88 336 101 329Z"
          fill={ink}
        />
        {use('cab', 'translate(105 339) scale(1.72)')}
        <path d="M105 355Q136 439 192 341Q126 449 105 355" fill={gold} />
        <path d="M105 355Q130 488 206 350" fill="none" stroke={gold} strokeWidth="3" strokeDasharray="4 2" />
        <g transform="translate(249 278) scale(.78)">
          <Taper p={p} />
        </g>
        <g transform="translate(289 289) scale(.66)">
          <Taper p={p} />
        </g>
        <g transform="translate(205 249)">
          <Taper p={p} />
        </g>
        <path d="M165 352H306L253 378 236 413 222 377Z" fill={gold} stroke={ink} strokeWidth="3.5" />
        <path d="M203 364H268L239 379Z" fill={ink} />
        <g transform="translate(302 412) rotate(111)">
          {[0, 11, 21, 30, 39].map((d, j) =>
            use('pinion', 'rotate(' + d + ') scale(1.38 ' + (1.63 - j * 0.08) + ')', undefined, 1, j),
          )}
        </g>
        <path
          d="M225 443 261 383 250 416 275 397 285 378 291 389 321 365V445Z"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="2"
        />
        {use('cab', 'translate(281 410) scale(1.12)')}
      </>
    ),
  };
}
