import { ink, ivory, type Plate } from './plate';

function Ruff({ p }: { p: Plate }) {
  const { light, gold, url } = p;
  return (
    <>
      <path
        d="M0 0Q-38 -34 -23 -108L-5 -103 3 -119 22 -96Q9 -59 0 0"
        fill={url('crown')}
        stroke={ink}
        strokeWidth="2.3"
      />
      <path d="M0 -2Q-25 -66 -12 -91L-9 -84 -4 -95 11 -91Z" fill={url('cheek')} />
      <path d="M0 -4Q-7 -53 -13 -85Q-4 -61 -5 -93L9 -83 -4 -86Z" fill={ivory} />
      <path d="M-25 -96 -6 -91 4 -104 19 -87 18 -79 4 -95 -4 -84 -24 -88Z" fill={gold} stroke={ink} />
      <path d="M-18 -79 -12 -69 -19 -64 -22 -71Z" fill={light} />
      <path d="M-14 -81 -10 -75 -13 -74 -10 -65 -17 -72 -20 -71Z" fill={p.shade} />
      <path d="M-23 -91Q-18 -39 -3 -22L-4 -45 -13 -39Z" fill={p.accent} opacity=".7" />
    </>
  );
}

export function swarm(p: Plate) {
  const { gold, light, hue, shade, url, use, motion } = p;
  return {
    behind: (
      <>
        <g className={motion('flock')}>
          {use('dove', 'translate(54 99) rotate(-15) scale(1.3)', ink)}
          {use('dove', 'translate(71 61) rotate(-9) scale(.7)', ink)}
          {use('dove', 'translate(22 133) rotate(-34) scale(.6)', ink)}
          {use('dove', 'translate(269 88) rotate(29) scale(-1.34 1.34)', ink)}
          {use('dove', 'translate(222 55) rotate(14) scale(-.78 .78)', ink)}
          {use('dove', 'translate(286 122) rotate(11) scale(-.66 .66)', ink)}
        </g>
        <path
          d="M281 237Q245 159 269 137L272 157 293 130Q299 164 310 177L299 175 324 251Z"
          fill={hue}
          stroke={ink}
          strokeWidth="3"
        />
        <path d="M52 305 0 217 38 234 43 209 62 228Z" fill={shade} stroke={gold} strokeWidth="2" />
      </>
    ),
    head: (
      <>
        <path d="M111 99Q107 83 97 56Q138 99 188 51L196 70 215 80 190 94Z" fill={shade} />
        <path
          d="M105 110 97 54 124 67 138 30 154 67 194 38 187 78 224 69 193 97Z"
          fill={gold}
          stroke={ink}
          strokeWidth="3.5"
        />
        <path d="M106 70 127 79 136 49 151 79 178 63 174 86 125 101Z" fill={shade} />
        <path d="M115 77 131 84 137 61 145 82 172 71 166 89 121 97Z" fill={ink} />
        <path d="M88 111Q166 39 226 122L221 132Q160 69 94 123Z" fill={gold} stroke={ink} strokeWidth="2.4" />
        <path d="M99 108Q141 72 186 94L126 92Z" fill={ivory} />
        {use('cab', 'translate(138 82) scale(1.26)')}
        {use('cab', 'translate(97 113) rotate(39) scale(.71)')}
        {use('cab', 'translate(188 97) rotate(-39) scale(.68)')}
        {use('star', 'translate(138 32) scale(.73)', ivory)}
        <path
          d="M205 114Q239 156 225 214Q235 183 222 158Q224 205 195 217Q219 178 201 165Z"
          fill={gold}
          stroke={ink}
          strokeWidth="2"
        />
        {use('cab', 'translate(207 141) scale(1.7)')}
        <path d="M158 135 191 134 157 139 176 141 150 145 171 151 152 150 158 156 146 152Z" fill={hue} />
        <path d="M141 162 150 172 140 171 133 180 133 169 125 167Z" fill={shade} />
      </>
    ),
    coat: (
      <>
        <path
          d="M16 270 87 274 156 318 262 199 321 248V443H0V319Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="4"
        />
        <path d="M-5 351Q60 318 97 360Q170 387 321 293V446H0Z" fill={url('lacquer')} />
        <path d="M294 291Q253 391 86 368L99 423 51 383Q134 471 278 343L208 420Q290 403 314 337Z" fill={ink} />
        <path
          d="M246 276Q294 226 304 189Q332 254 277 305L314 292 258 385 271 336 200 385Z"
          fill={url('rim')}
          stroke={ink}
          strokeWidth="3"
        />
        <path
          d="M0 365Q163 457 293 301M46 402Q148 489 249 343"
          stroke={gold}
          strokeWidth="3"
          strokeDasharray="3 2"
          fill="none"
        />
        <path
          d="M6 261 33 289 17 253 41 267 34 243 72 288 54 268 56 287 90 316 60 310 63 326 22 306Z"
          fill={url('velvet')}
        />
        <path d="M266 310Q274 239 302 200L303 223 298 220 287 251 295 241 279 274Z" fill={url('velvet')} />
        {use('lace', 'translate(17 242) rotate(11) scale(.89 1)')}
        {use('cab', 'translate(44 288) rotate(-17) scale(.91)')}
        {[71, 54, 37, 20, 3].map((a, j) => (
          <g key={a} transform={'translate(122 351) rotate(' + a + ') scale(1 ' + (1.58 - j * 0.21) + ')'}>
            <Ruff p={p} />
          </g>
        ))}
        {[-71, -52, -34, -15].map((a, j) => (
          <g key={a} transform={'translate(122 349) rotate(' + a + ') scale(.95 ' + (1.02 - j * 0.07) + ')'}>
            <Ruff p={p} />
          </g>
        ))}
        <path
          d="M21 351Q91 378 130 351Q186 365 256 316L236 340Q193 403 144 399L127 422 98 393Z"
          fill={url('velvet')}
          stroke={gold}
          strokeWidth="2.6"
        />
        <path d="M40 364 100 380 82 389 129 399 175 383 159 380 225 360 157 371 128 390Z" fill={hue} />
        {use('lace', 'translate(214 335) scale(-1.35 1.35) rotate(-23)')}
        {use('cab', 'translate(124 354) scale(2.08)')}
        <g className={motion('wingbeat')}>
          {use('dove', 'translate(264 390) rotate(-18) scale(1.74)', gold)}
          {use('dove', 'translate(42 400) rotate(8) scale(-1.3 1.3)', gold)}
          {use('dove', 'translate(189 407) rotate(25) scale(.88)', ivory)}
          {use('dove', 'translate(109 405) rotate(-15) scale(.66)', ivory)}
          {use('star', 'translate(217 394) scale(.62)', light)}
        </g>
        <path d="M43 202Q23 210 10 214M32 193H15M53 207 30 224" stroke={light} strokeWidth="2" />
      </>
    ),
  };
}
