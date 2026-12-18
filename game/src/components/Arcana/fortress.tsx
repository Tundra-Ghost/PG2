import { ink, ivory, ochre, bronze, type Plate } from './plate';

function Visor({ p }: { p: Plate }) {
  const { gold, sky, light, url, use, motion } = p;
  return (
    <>
      <path
        d="M62 141C62 82 84 52 142 55C208 48 233 95 235 152L245 224Q151 266 53 225Z"
        fill={ink}
        stroke={gold}
        strokeWidth="2.7"
      />
      <path d="M82 137Q105 112 144 117Q183 115 217 132L200 182 147 212 103 188Z" fill={url('cheek')} />
      {[undefined, 'translate(292 0) scale(-1 1)'].map((t, j) => (
        <g key={j} transform={t}>
          <path d="M76 115 83 176 97 172 102 180 118 178 140 205 129 182 142 165 134 133Z" fill={ink} />
          <g transform="translate(107 149) rotate(21)">
            <ellipse rx="13" ry="14" fill={url('iris')} stroke={ochre} strokeWidth="2" />
            <circle cx="2" cy="0" r="8.7" fill={ink} />
            <circle cx="-1" cy="-4" r="3" fill="#fff" className={motion('sheen')} />
          </g>
          <path
            d="M45 85 84 125 90 168 126 187 121 212 140 232 73 210 59 173 51 174 63 157Z"
            fill={url('steel')}
            stroke={ink}
            strokeWidth="3.5"
          />
          <path
            d="M45 85 78 121 87 171 81 164 85 186 120 203 73 187 66 149Z"
            fill={url('lacquer')}
            stroke={gold}
            strokeWidth="2.3"
          />
          <path d="M56 114 74 126 75 141 65 129 75 170 70 154Z" fill={sky} />
          <path
            d="M51 103 64 143 52 132 59 147 44 138 21 91 55 119Z"
            fill={gold}
            stroke={ink}
            strokeWidth="2.3"
          />
          <path d="M26 106 53 136 44 134Z" fill={bronze} />
          {use('cab', 'translate(74 158) rotate(-16) scale(.79)')}
          <path d="M84 177 123 191 122 195 90 187 100 192Z" fill={gold} />
        </g>
      ))}
      <path
        d="M63 118Q131 135 145 164Q172 130 229 118Q223 47 144 48Q78 49 63 118Z"
        fill={url('steel')}
        stroke={ink}
        strokeWidth="4"
      />
      <path d="M84 115Q88 71 127 60Q99 86 101 111L108 94 112 110 118 85 129 126Z" fill={url('rim')} />
      <path d="M153 66Q184 83 183 113L204 98 200 110 215 103Q192 58 153 66" fill={ink} />
      <path
        d="M58 110 135 130 120 52 130 42 145 52 161 40 175 56 155 132 230 108 247 122 212 130 150 161 140 161 81 129 51 121Z"
        fill={gold}
        stroke={ink}
        strokeWidth="2.4"
      />
      <path d="M145 67 162 53 145 135 129 52Z" fill={ink} />
      {use('cab', 'translate(145 125) scale(1.56)')}
      <path d="M118 187Q146 127 174 187L147 221Z" fill={url('steel')} stroke={ink} strokeWidth="3" />
      <path d="M146 167 168 186 147 215Z" fill={ink} />
      <path
        d="M123 187Q137 152 146 161Q158 156 171 186L160 179 155 184 146 171 133 183 128 179Z"
        fill={ivory}
      />
      <path d="M136 182 140 173 129 180ZM155 182 152 173 164 180ZM139 185 146 175 144 210Z" fill={light} />
    </>
  );
}

function Pauldron({ p }: { p: Plate }) {
  const { sky, light, gold, url, use } = p;
  return (
    <>
      <path d="M-30 166 4 97 98 43 121 113 31 182Z" fill={url('ash')} stroke={ink} strokeWidth="4" />
      <path
        d="M-11 152Q15 113 104 83L76 104 79 113 14 155 49 113Z"
        fill={url('rim')}
        stroke={gold}
        strokeWidth="2"
      />
      <path
        d="M-18 119 18 32 46 54 54 7 89 53 91 23 123 66 22 97Z"
        fill={url('steel')}
        stroke={ink}
        strokeWidth="3.5"
      />
      <path d="M54 10 73 64 89 65 76 33 97 52 91 27 121 65 98 61 51 76Z" fill={ink} />
      <path d="M18 33 29 88 41 83 29 60 47 77 45 57Z" fill={sky} />
      <path
        d="M29 87Q56 72 111 59M20 129Q55 105 94 97"
        fill="none"
        stroke={sky}
        strokeWidth="1.7"
        strokeDasharray="2 3"
      />
      <path d="M-14 109Q54 65 116 59L132 69Q88 69 -4 127Z" fill={gold} stroke={ink} strokeWidth="2" />
      {use('cab', 'translate(57 85) rotate(-30) scale(1.13)')}
      {use('star', 'translate(55 8) scale(.67)', light)}
    </>
  );
}

export function fortress(p: Plate) {
  const { gold, sky, light, url, use, motion } = p;
  return {
    behind: (
      <>
        <path
          d="M0 112 15 102V90H31V105H48V91H58V110L70 114V250H0ZM265 214V85L281 89V103H293V83H316V99H330V220Z"
          fill={url('ash')}
          stroke={gold}
          strokeWidth="2.5"
        />
        <path d="M21 133 25 117 30 133V161H21ZM287 125 291 112 295 125V156H287Z" fill={light} />
        <path d="M0 181Q22 164 74 172L75 278 53 246 23 279Z" fill={url('rim')} stroke={ink} strokeWidth="3" />
        <path
          d="M247 186 308 167 321 193 290 246 259 231Z"
          fill={url('lacquer')}
          stroke={ink}
          strokeWidth="3"
        />
        <path
          d="M192 74Q225 2 263 45Q278 86 241 150L242 112 225 121Z"
          fill={url('rim')}
          stroke={ink}
          strokeWidth="4"
        />
        <path d="M202 77Q246 7 260 51L253 99 253 62 229 85Z" fill={light} className={motion('facets')} />
      </>
    ),
    head: (
      <g className={motion('watch')}>
        <Visor p={p} />
      </g>
    ),
    coat: (
      <>
        <path
          d="M22 288 93 212 147 260 223 198 320 263V440H0Z"
          fill={url('ash')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M79 218 146 259 233 194 190 275 144 307 84 285Z"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="3"
        />
        <path d="M98 241 144 277 216 226 147 292Z" fill={gold} />
        <g transform="translate(0 188)">
          <Pauldron p={p} />
        </g>
        <g transform="translate(320 159) scale(-1.08 1.08)">
          <Pauldron p={p} />
        </g>
        <path
          d="M51 321Q130 313 170 255Q224 310 292 311Q270 409 172 450Q79 437 51 321Z"
          fill={url('steel')}
          stroke={ink}
          strokeWidth="5"
        />
        <path
          d="M62 328Q146 310 170 271Q204 315 280 317Q255 409 172 444Q76 408 62 328Z"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="4"
        />
        <path d="M75 335Q154 306 170 287V429Q96 397 75 335Z" fill={url('ash')} />
        <path
          d="M85 330Q130 324 169 298Q217 328 268 326Q233 398 172 430Q122 404 85 330Z"
          fill="none"
          stroke={gold}
          strokeDasharray="1.4 3"
          strokeWidth="2.5"
        />
        <path
          d="M170 303 247 353 224 355 170 419 109 359 100 349Z"
          fill={url('ash')}
          stroke={sky}
          strokeWidth="1.4"
        />
        <path d="M112 398 166 333 221 390 200 391 172 413 139 384Z" fill={ink} />
        <path
          d="M107 323H123V336H134V323H148V335H159V323H176V335H185V323H202V335H212V323H230L225 349 211 356V380L219 389H122L128 380V356L114 350Z"
          fill={gold}
          stroke={ink}
          strokeWidth="3"
        />
        <path d="M113 350 218 347 210 351 169 351 132 357Z" fill={bronze} />
        <path
          d="M134 342H204M141 341V347M157 341V347M171 341V347M186 341V347"
          stroke={bronze}
          strokeWidth=".85"
        />
        <path
          d="M132 352H207V376L199 380 202 358 180 358 190 363 180 379 176 374H159L145 359 144 379 135 370Z"
          fill={ink}
        />
        {use('cab', 'translate(169 371) scale(1.41)')}
        {use('lace', 'translate(267 331) scale(-1.08 1.08)')}
        {use('lace', 'translate(72 330) scale(1.08)')}
        <g className={motion('glint')}>
          {use('star', 'translate(162 309) scale(1.06)', ivory)}
          {use('star', 'translate(216 345) scale(.5)', ivory)}
        </g>
      </>
    ),
  };
}
