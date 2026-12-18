import { ink, ivory, type Plate } from './plate';

function Knife({ p }: { p: Plate }) {
  const { gold, sky, light, accent, url, use, motion } = p;
  return (
    <>
      <path
        d="M0 0H35Q24 -65 79 -184Q29 -142 9 -74L-6 -60 1 -64Q-11 -24 0 0"
        fill={url('steel')}
        stroke={ink}
        strokeWidth="3.5"
      />
      <path d="M0 0Q-11 -45 19 -89L11 -84 35 -122 23 -109Q42 -147 79 -184Q7 -71 18 -4L6 -20Z" fill={light} />
      <path d="M17 -15Q14 -90 72 -166Q42 -110 41 -83L37 -85 30 -43 21 -30 27 -31 31 -5Z" fill={sky} />
      <path d="M20 -22Q21 -47 36 -90L29 -78Z" fill={ivory} />
      <path
        d="M-19 -24Q-5 -3 48 -10L63 -26 52 -3 27 11 27 66 10 71 4 9 -15 0Z"
        fill={gold}
        stroke={ink}
        strokeWidth="3.4"
      />
      <path d="M8 16 26 9 25 48 9 61Z" fill={ink} />
      <path d="M9 24 24 18M10 34 26 27M10 46 26 39M12 56 25 50" stroke={accent} strokeWidth="3" />
      {use('cab', 'translate(15 0) scale(1.24)')}
      <g className={motion('glint')}>{use('star', 'translate(24 -105) scale(1.2)', '#fff')}</g>
    </>
  );
}

export function knife(p: Plate) {
  const { gold, hue, shade, light, sky, accent, url, use, motion } = p;
  return {
    behind: (
      <>
        <path d="M176 27A109 109 0 0 0 69 213Q8 53 176 27" fill={light} stroke={sky} strokeWidth="2" />
        <path
          d="M-9 198Q94 205 140 132L125 166Q177 87 310 78L288 85 326 85Q254 116 231 186L261 157 206 266 140 347 38 284Q93 254 -9 198"
          fill={shade}
          stroke={ink}
          strokeWidth="4"
        />
        <path d="M245 143Q279 112 289 110L260 153 286 135 254 206 207 220Z" fill={ink} />
        <g className={motion('drift')}>
          {use('star', 'translate(70 88) scale(.73)', ivory)}
          {use('star', 'translate(58 112) scale(.4)', light)}
          <path d="M55 75 43 109 36 107 43 96 29 102ZM44 137 29 162 37 143 21 151Z" fill={ink} />
        </g>
      </>
    ),
    head: (
      <>
        <path
          d="M68 143Q114 51 178 31L171 41Q245 59 266 153L253 148 287 186 256 183 267 210 215 207 181 177Q209 138 171 105L156 102 155 115 109 123Z"
          fill={url('lacquer')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M68 143Q101 76 173 39Q131 89 213 121L165 106 171 135 163 126 159 145 146 122 98 135Z"
          fill={ink}
        />
        <path
          d="M70 141Q116 56 172 37Q143 86 195 143L172 123 167 141 148 110Z"
          fill={url('rim')}
          stroke={gold}
          strokeWidth="2"
        />
        <path d="M112 109 158 53 148 96 149 78 155 101 141 96Z" fill={ink} />
        <path d="M87 130Q108 92 147 78Q123 91 110 111L109 105Z" fill={sky} />
        <path d="M155 64Q162 64 181 115" fill="none" stroke={gold} strokeDasharray="2 2" strokeWidth="1.3" />
        {use('cab', 'translate(132 98) rotate(39) scale(.9)')}
        <path
          d="M171 61Q194 54 243 123L209 94 226 136 237 135 244 154 195 130 214 155 160 89 198 106Z"
          fill={url('ash')}
        />
        <path
          d="M78 182Q163 194 217 118L208 158 231 148 219 205Q126 283 78 182Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="3"
        />
        <path
          d="M81 186Q136 196 198 150Q140 202 98 194Q157 232 205 163L186 192 210 174Q194 200 143 222L165 215Q133 230 109 205Z"
          fill={accent}
        />
        <path d="M102 194 165 188 148 194 178 186 143 201Z" fill={ink} />
        <path d="M91 187Q132 193 191 156L155 179 149 177 127 187 131 189Z" fill={gold} />
      </>
    ),
    coat: (
      <>
        <path
          d="M43 255 20 281 52 281 72 239 94 213 132 236 220 198 274 149 245 204 306 185 283 237Q310 237 328 303V441H-12V356Q3 289 43 255Z"
          fill={url('lacquer')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M7 340Q43 269 142 264L108 254 230 196 213 221 284 187 171 272 219 258 112 309 82 348 69 342 144 279 61 309Z"
          fill={url('velvet')}
        />
        <path d="M24 316Q116 353 212 233L152 309 259 248 277 275 310 249 330 441H0V351Z" fill={ink} />
        <path d="M243 269Q260 198 302 191L270 216 283 214Z" fill={url('hatch')} />
        <path d="M81 244Q69 275 119 268L101 288 80 273 53 267Z" fill={url('velvet')} />
        <path d="M59 263Q87 237 111 243L102 255 163 229 106 261 145 247 82 275 106 257Z" fill={accent} />
        <path d="M177 236 218 223 268 188 235 195 279 134 199 189Z" fill={ink} />
        <path d="M256 156 189 222 261 182 249 179Z" fill={hue} />
        <path d="M71 307Q138 309 262 215Q198 289 71 307" fill={gold} />
        {use('lace', 'translate(181 280) rotate(-44) scale(1.42)')}
        {use('cab', 'translate(184 282) rotate(30) scale(1.23)')}
        <path d="M75 428Q82 367 217 302L214 315 264 295 226 319 212 316 124 380Z" fill={url('ash')} />
        <path
          d="M122 361Q174 320 229 301"
          stroke={gold}
          strokeWidth="2.2"
          strokeDasharray="3 4"
          fill="none"
        />
        <path
          d="M155 315A38 38 0 1 0 185 366Q140 380 155 315Z"
          fill={url('rim')}
          stroke={ink}
          strokeWidth="2.3"
        />
        <path d="M149 325Q121 367 170 378Q120 363 149 325Z" fill={light} />
        {use('star', 'translate(167 344) scale(.9)', gold)}
        {use('star', 'translate(102 338) scale(.33)', light)}
        {use('star', 'translate(116 314) scale(.5)', sky)}
        <g transform="translate(172 377) rotate(16)">
          <Knife p={p} />
        </g>
        <g transform="translate(124 394) rotate(-5) scale(-.85 .85)">
          <Knife p={p} />
        </g>
        <path
          d="M0 374Q55 368 144 441H0M323 352Q256 339 167 443H327Z"
          fill={url('velvet')}
          stroke={gold}
          strokeWidth="3"
        />
        {[-18, -7, 4, 15].map((d, j) =>
          use(
            'pinion',
            'translate(9 407) rotate(' + (d - 91) + ') scale(1.53 ' + (1 + j * 0.24) + ')',
            undefined,
            1,
            j,
          ),
        )}
        {[-18, -7, 4, 15].map((d, j) =>
          use(
            'pinion',
            'translate(311 398) rotate(' + (d + 81) + ') scale(1.53 ' + (2 - j * 0.24) + ')',
            undefined,
            1,
            j,
          ),
        )}
      </>
    ),
  };
}
