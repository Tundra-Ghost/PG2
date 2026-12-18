import {
  blue,
  brass,
  Chair,
  count,
  gold,
  ink,
  mint,
  Move,
  Rays,
  red,
  sea,
  shade,
  Star,
  tide,
  white,
  wine,
  type Beat,
  type Frame,
} from './GlassTools';

// The scenic plate is painted on the *back* of the lantern. The lit disc
// shows through the sky panes and changes the colour of the leaded glass.
const palettes = [
  [wine, red],
  [tide, sea],
  [blue, shade],
  [wine, blue],
  [blue, tide],
  [wine, shade],
  [tide, sea],
  [tide, blue],
  [shade, wine],
  [blue, tide],
];

export function Sky({ id }: { id: number }) {
  const [a, b] = palettes[id];
  const winter = id === 9;
  return (
    <>
      {winter && <circle cx="300" cy="300" r="252" fill={blue} opacity=".37" />}
      <g
        transform={`translate(300 337) rotate(${id * 13})`}
        opacity={winter ? 0.94 : 0.74}
        stroke={a}
        strokeWidth="3"
      >
        {count(20).map((i) => (
          <g key={i} transform={`rotate(${i * 18})`}>
            <path
              d="M0-310L95.8-295L41-125L0-45Z"
              fill={i % 3 ? a : b}
              fillOpacity={winter ? 0.53 : i % 2 ? 0.24 : 0.13}
              strokeOpacity=".4"
            />
            <path d="M0-310L95.8-295L0-159Z" fill={i % 2 ? b : a} fillOpacity=".6" strokeOpacity=".55" />
          </g>
        ))}
      </g>
      <g opacity=".8">
        {count(24).map((i) => (
          <circle key={i} cx={110 + ((47 * i) % 370)} cy={90 + ((79 * i) % 218)} r={(i % 3) + 1} fill={white} />
        ))}
        {[
          [228, 130],
          [89, 259],
          [142, 175],
          [349, 110],
          [473, 203],
          [424, 168],
          [297, 185],
          [508, 282],
        ].map(([x, y], i) => (
          <Star key={i} x={x} y={y} size={i % 2 ? 8 : 11} delay={i * 600} />
        ))}
      </g>
    </>
  );
}

export function Skyline({ y = 379 }: { y?: number }) {
  return (
    <g transform={`translate(0 ${y})`} opacity=".48">
      {count(17).map((i) => (
        <g key={i} transform={`translate(${31 * i + 46} ${-37 - ((i * 47) % 111)})`}>
          <path d="M0 158V0L22-10L30 6V158Z" fill={i % 3 ? tide : shade} />
          {i % 3 === 1 && <path d="M6-1V-28H13L15-72L17-28H23V0Z" fill={shade} />}
          <path d="M7 7V46M18 2V38" stroke={gold} strokeWidth="5" strokeDasharray="8 7" strokeLinecap="butt" />
        </g>
      ))}
      <path
        d="M31-23L102-55L130-14L176-56L240-6L287-41L303-30L374-72L409-30L465-57L540-11L569-24V62H31Z"
        fill={shade}
      />
    </g>
  );
}

function Bough({ reverse = false }: { reverse?: boolean }) {
  return (
    <g transform={reverse ? 'translate(600 0) scale(-1 1)' : undefined}>
      <path
        d="M43 415Q115 269 51 128L66 108L101 190L110 130L161 50L121 135L112 207L127 181L188 148L212 121L211 84L218 109L254 73L245 98L280 94L241 106L194 157L212 153L256 114L217 163L159 174L132 194L115 235L112 294L153 259L175 217L171 253L221 215L185 251L214 247L153 273L111 322L98 428Z"
        fill={ink}
      />
      <path d="M61 353Q102 276 79 205L96 228L86 192L108 241L104 286L92 306L91 284Z" fill={shade} />
      <path d="M136 176L179 151M156 251L168 232M232 110L249 100" fill="none" stroke={white} strokeWidth="4" />
      <g fill={red} stroke={wine} strokeWidth={3}>
        <circle cx="186" cy="165" r="6" />
        <circle cx="174" cy="170" r="5" />
        <circle cx="184" cy="179" r="6" />
      </g>
    </g>
  );
}

// A scalloped return beneath the stage. The projectionist's little chair
// lives in the keystone until it steps into the scene in the last reel.
function Stage({ id, y }: { id: number; y: number }) {
  const [a, b] = palettes[id];
  return (
    <g>
      <path d={`M57 ${y - 1}H548V550H57Z`} fill={ink} />
      <g transform={`translate(0 ${y})`}>
        <path d="M78-2Q142-13 212-2H345Q415-10 522-2L493 9H111Z" fill={white} />
        <path d="M84 10H526M129 18H475" fill="none" stroke={brass} strokeWidth={3} />
        <path d="M184 0H256M336 0H415" stroke={shade} strokeWidth={5} opacity=".6" />
      </g>
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(600 0) scale(-1 1)' : undefined}>
          <path d="M106 453H296L279 526L191 510Z" fill={b} fillOpacity=".75" />
          <path d="M112 455Q197 497 241 453H263Q229 509 174 500Z" fill={a} stroke={ink} strokeWidth={7} />
          <path d="M198 522Q174 489 249 491L272 465L294 539Z" fill={a} stroke={ink} strokeWidth={6} />
          <path d="M145 460Q216 497 254 456M197 514Q222 483 274 501" stroke={brass} strokeWidth="3" fill="none" />
          <path
            d="M211 494L236 482L262 482L257 469L285 482L245 492L237 486L222 501Z"
            fill={gold}
            stroke={ink}
            strokeWidth={3}
          />
          <Star x={198} y={466} size={8} />
        </g>
      ))}
      <circle cx="300" cy="492" r="48" fill={ink} stroke={brass} strokeWidth="3" />
      <circle cx="300" cy="492" r="39" fill={gold} stroke={wine} strokeWidth="6" />
      {id === 9 ? <Star x={300} y={492} size={25} color={red} /> : <Chair x={298} y={513} s={0.61} />}
    </g>
  );
}

function Park({ finale, beat }: { finale: boolean } & Frame) {
  return (
    <>
      <Skyline y={387} />
      <Bough />
      <Bough reverse />
      <g transform={`translate(${finale ? 356 : 353} 159)`}>
        <circle r="74" fill={gold} opacity=".45" />
        <circle r="58" fill={white} stroke={ink} strokeWidth={3} opacity=".84" />
        <Rays from={67} to={104} />
        <path d="M-14 272L-6 64L-18 52L-20 39H20L18 52L6 64L15 272Z" fill={ink} />
        <path d="M-6 72L-4 245L-1 72ZM-16 46H16V50H-16Z" fill={brass} />
        <path d="M-32-30L-19 38H19L32-30Z" fill={gold} stroke={ink} strokeWidth={8} />
        <path d="M-29-27L-10-25L-7 34L-19 34ZM28-28L10-25L7 34L17 34Z" fill={brass} stroke={ink} strokeWidth={3} />
        <Move size={beat === 2 ? 1.14 : 0.92}>
          <path d="M-6 18Q-13 6 0-19Q13 7 6 18Z" fill={white} />
          <circle className="vit-glow" r="34" fill={white} opacity=".29" />
          <Star x={0} y={2} size={23} />
        </Move>
        <path d="M-42-28V-38L-31-40Q-27-54-7-59L-4-80L0-95L5-81L8-59Q28-53 31-40L42-38V-28Z" fill={ink} />
        <path d="M-35-34L-20-39H27L36-34ZM-21-44Q-14-55-2-55L-10-44Z" fill={brass} />
        <path d="M-40-37L-30-44Q-24-55-10-57L-24-45L-27-39Z" fill={white} />
      </g>
    </>
  );
}

function Kitchen() {
  return (
    <>
      <Skyline />
      <Bough />
      <g fill={ink}>
        <path d="M101 412L131 287L125 276L135 260L147 277L141 287L131 412ZM478 411L465 267H485L503 411Z" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(0 ${285 + i * 39})`}>
            <path d="M95 0H505V32H95Z" fill={shade} stroke={ink} strokeWidth="5" />
            <path d="M91 0H505M104 28H492" stroke={brass} strokeWidth="4" />
            <path d="M118 10H221M142 18H180M287 17H451M391 10H476" stroke={wine} strokeWidth="3" />
          </g>
        ))}
        <path d="M63 385Q116 338 144 395Q109 370 93 397L124 429H101ZM536 381Q503 353 474 381Q503 371 514 394L488 427H514Z" />
        <path d="M94 283Q172 257 216 281Q272 278 342 281Q414 269 504 282V290H94Z" fill={white} />
        <path d="M64 425H538V447H64Z" stroke={brass} strokeWidth="4" />
      </g>
    </>
  );
}

function Station({ beat }: Frame) {
  return (
    <>
      <Skyline y={389} />
      <g fill={tide} stroke={ink} strokeWidth="6">
        <path d="M50 173L528 74V96L50 197Z" />
        <path d="M47 191L550 91V100L47 205Z" />
        <path d="M80 423V201L94 179L109 190V425Z" />
        <path d="M76 320V190L235 159Q95 199 104 330Z" />
        <path d="M60 83L200 143L246 74L322 116L366 60L377 62L326 129L249 90L206 157L63 98Z" />
      </g>
      <g transform="translate(157 148)" fill={ink}>
        <path d="M-5-20H5V32H-5Z" />
        <circle r="42" cy="45" stroke={brass} strokeWidth={3} />
        <circle r="31" cy="45" fill={white} />
        <circle r="24" cy="45" fill="none" stroke={ink} strokeWidth={4} strokeDasharray="1 12" />
        <path d="M-13 37L0 45L5 24" fill="none" stroke={ink} strokeWidth={5} />
      </g>
      <Move x={[0, -94, -230][beat]} delay={100}>
        <path d="M38 407V338L70 297H826V407Z" fill={tide} stroke={ink} strokeWidth={7} />
        {count(12).map((i) => (
          <path
            key={i}
            d="M0 0H48V37H0Z"
            transform={`translate(${80 + i * 62} 311)`}
            fill={gold}
            stroke={ink}
            strokeWidth={5}
          />
        ))}
        <path d="M50 371H823M45 381H824" stroke={brass} strokeWidth={5} />
      </Move>
      <path d="M60 407H529" stroke={ink} strokeWidth={5} />
    </>
  );
}

function Exchange() {
  return (
    <>
      <Skyline y={378} />
      <g fill={shade} stroke={ink} strokeWidth={6}>
        <path d="M63 427H111V206Q113 153 176 132L209 116Q294 86 391 141Q445 168 462 207V427H520V44H63Z" />
        <path d="M88 323V235C88 156 214 102 300 98Q491 123 492 249V344" stroke={gold} fill="none" />
        <path d="M63 399H516V420H63Z" fill={wine} />
        {count(8).map((i) => (
          <path key={i} d="M0 0L10 18L0 37L-10 18Z" fill={gold} transform={`translate(${135 + 48 * i} 376)`} />
        ))}
      </g>
      <g transform="translate(300 104)">
        <Rays from={41} to={61} color={gold} />
        <circle r="38" fill={ink} stroke={brass} strokeWidth="4" />
        <path d="M0-30L20 0L0 30L-20 0Z" fill={gold} />
        <path d="M0-20L12 0L0 20L-12 0Z" fill={wine} />
      </g>
    </>
  );
}

export function Arrow({ x, y, angle = 0, size = 1 }: { x: number; y: number; angle?: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path d="M-69-10L18-12L2-35L65-1L4 34L16 13L-68 12L-56 2Z" fill={red} stroke={white} strokeWidth="7" />
      <path d="M-46-4L34-4L22-13L51 0L-41 4Z" fill={wine} />
    </g>
  );
}

function Rooftops({ beat }: Frame) {
  return (
    <>
      <Skyline y={364} />
      <path d="M43 192L140 149L202 197L273 136L339 196L405 167L512 248V435H43Z" fill={wine} fillOpacity=".5" />
      {[
        [60, 229],
        [155, 180],
        [272, 220],
        [475, 264],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`} fill={shade}>
          <path d="M-50 0L-25-32L-15-28L-10-54H18L21-26L50-8L63 0V199H-50Z" />
          <path d="M-33 12H-19V72H-33ZM-5 12H10V72H-5ZM22 12H37V72H22Z" fill={gold} />
          <path d="M-38-20L-11-39L-5-57L22-51L12-42L-4-43Z" fill={white} />
        </g>
      ))}
      <path d="M39 308L126 266L183 318V430H39ZM36 382L236 371L304 347L548 375V430H41Z" fill={blue} />
      <path d="M61 291L119 251L161 279M48 378L213 367L302 345L525 371" fill="none" stroke={brass} strokeWidth="9" />
      <path d="M124 83Q213 174 355 123T513 145" fill="none" stroke={ink} strokeWidth={4} />
      {[
        [188, 125, 21],
        [249, 139, 5],
        [310, 135, -12],
        [369, 119, -21],
        [420, 105, -4],
      ].map(([x, y, angle], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${angle})`}>
          <path d="M-6-4H6V15H-6Z" fill={ink} />
          <circle cy="19" r="8" fill={white} stroke={ink} strokeWidth="3" />
        </g>
      ))}
      <Move opacity={beat === 2 ? 1 : 0} y={beat === 2 ? 0 : 19} delay={520}>
        <Arrow x={221} y={111} angle={-6} size={0.54} />
        <Star x={174} y={105} size={13} />
      </Move>
      <Move opacity={beat === 2 ? 1 : 0} y={beat === 2 ? 0 : 19}>
        <Arrow x={398} y={127} angle={167} size={0.56} />
        <Star x={451} y={156} size={11} />
      </Move>
    </>
  );
}

function Steeple() {
  return (
    <>
      <Skyline y={391} />
      <path
        d="M72 422V124L245 35H553V422H518V306Q520 135 300 95Q114 163 114 255V405Z"
        fill={tide}
        stroke={ink}
        strokeWidth="13"
      />
      <path d="M94 317Q65 139 299 79Q538 126 536 276" fill="none" stroke={brass} strokeWidth="5" />
      <path d="M76 294H119V318H78ZM193 86L220 71L232 126L209 137ZM369 68L416 80L389 129L352 111Z" fill={ink} />
      <path
        d="M44 403L133 327V313H145V298H156V269L163 294L180 320V370L460 372L508 315L535 322V429H48Z"
        fill={shade}
      />
      {count(6).map((i) => (
        <g key={i} transform={`translate(${275 + i * 39} ${395 - i * 14})`}>
          <path d="M0 0H65V73H0Z" fill={ink} />
          <path d="M-3 0H47V7H-3Z" fill={brass} />
        </g>
      ))}
    </>
  );
}

export function Rose({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <circle r="91" fill={ink} stroke={brass} strokeWidth="4" />
      {count(12).map((i) => (
        <g key={i} transform={`rotate(${i * 30})`}>
          <path d="M0-81Q29-49 0-19Q-29-49 0-81Z" fill={i % 2 ? red : sea} />
          <path d="M0-69L8-56L0-36L-7-57Z" fill={i % 2 ? gold : mint} />
          <circle cx="19" cy="-72" r="4" fill={white} />
        </g>
      ))}
      <circle r="28" fill={wine} stroke={gold} strokeWidth="4" />
      <Star x={0} y={0} size={20} />
    </g>
  );
}

function Guardhouse() {
  return (
    <>
      <g fill={shade} stroke={ink} strokeWidth="9">
        <path d="M49 424V82H555V422H488V304Q481 178 300 129Q117 180 112 304V424Z" />
        <path
          d="M48 401V382Q55 349 105 345L152 332Q182 301 190 248Q202 283 222 295Q236 255 252 262Q281 268 300 182Q327 275 347 262Q364 255 387 295Q407 275 410 248Q428 325 472 342L544 389V435H44Z"
          fill={wine}
          fillOpacity=".53"
        />
        <path
          d="M179 345V290Q184 203 300 164Q392 191 417 291V328M239 410V283Q242 226 300 192Q355 212 361 284V406"
          fill="none"
          opacity=".7"
        />
        <path d="M66 342H536V375H66Z" fill={tide} />
      </g>
      <Rose x={300} y={132} size={0.77} />
      <Rose x={106} y={228} size={0.45} />
      <Rose x={494} y={228} size={0.45} />
      <path d="M60 376L539 382V430H60Z" fill={ink} />
      <path d="M72 380L539 386L480 420L101 420Z" fill={wine} stroke={brass} strokeWidth="4" />
      {count(8).map((i) => (
        <path
          key={i}
          d="M-15 0L0-11L15 0L0 12Z"
          transform={`translate(${104 + i * 53} 403)`}
          fill={shade}
          stroke={brass}
          strokeWidth="2"
        />
      ))}
    </>
  );
}

function FernLeaf() {
  return (
    <g fill={sea} stroke={ink} strokeWidth="4">
      <path d="M0 0Q-1-29 20-48Q32-61 33-87Q11-78 0-57Q-16-90-32-94L-30-66L-56-85Q-50-41-30-29L-33-52Q-32-31 0 0Z" />
      <path d="M-1-5L-16-45L-26-69L-12-47M2-26L16-56" stroke={mint} strokeWidth={2} fill="none" />
    </g>
  );
}

function Nursery() {
  return (
    <>
      <path
        d="M30 413V33H569V416H514V303Q486 148 300 111Q111 151 89 307V416Z"
        fill={tide}
        stroke={ink}
        strokeWidth="11"
      />
      <g fill="none" stroke={tide} strokeWidth="5" opacity=".8">
        <path d="M95 382C107 215 165 114 300 109Q492 117 507 365M205 382Q194 157 300 109Q403 145 414 356M300 71V403M57 235Q300 108 537 235M57 297Q300 213 537 297" />
      </g>
      <path d="M82 252Q98 52 300 81Q535 72 524 273" fill="none" stroke={gold} strokeWidth="6" />
      <path d="M54 351Q209 337 311 355T546 351V435H54Z" fill={tide} />
      <path d="M42 351Q213 337 301 354T537 351" stroke={ink} strokeWidth="9" fill="none" />
      {[
        [116, 354, 13, 1.2],
        [107, 309, -12, 1.6],
        [477, 342, 12, 1.7],
        [507, 274, 12, 1.15],
        [207, 107, 168, 0.75],
        [406, 114, 186, 0.94],
        [276, 94, 180, 0.55],
        [486, 194, 180, 0.86],
      ].map(([x, y, angle, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(${s})`}>
          <FernLeaf />
        </g>
      ))}
      <path d="M279 359Q330 322 358 368T418 343L431 385L280 402Z" fill={ink} />
    </>
  );
}

function Harbour({ beat }: Frame) {
  return (
    <>
      <Skyline y={352} />
      <g fill="none" stroke={ink}>
        <path d="M65 212Q174 234 224 113Q254 222 498 185" strokeWidth={7} />
        <path d="M225 87V337" strokeWidth={16} />
        <path d="M225 91V337" stroke={brass} strokeWidth={3} />
        {count(9).map((i) => (
          <path
            key={i}
            d={`M${111 + i * 41} ${[213, 201, 169, 142, 167, 181, 187, 190, 190][i]}V234`}
            strokeWidth={3}
          />
        ))}
        <path d="M59 235H502" strokeWidth={14} />
        <path d="M59 235H502" stroke={brass} strokeWidth={3} />
      </g>
      <path d="M53 312Q130 314 193 299Q344 329 544 287V427H55Z" fill={sea} />
      {count(14).map((i) => (
        <path
          key={i}
          d="M0 0Q19 7 46-1L29 6L18 6Z"
          transform={`translate(${85 + i * 29} ${324 + ((i * 29) % 61)})`}
          fill={white}
        />
      ))}
      <Move x={[-104, -73, -27][beat]}>
        <g transform="translate(255 278)" fill={ink}>
          <path d="M-57 15H64L44 35H-40ZM-39 18V-9H-27V-24H6V-8H34V17Z" />
          <path d="M-28 0H-18V10H-28ZM-10 0H0V10H-10ZM8 0H18V10H8Z" fill={gold} />
          <path d="M-19-20H-3V-31H-19ZM21-14L25-5H37L37-15Z" fill={red} />
          <path d="M-21-41Q-33-56-56-49Q-15-73-6-42Z" fill={white} />
        </g>
      </Move>
      <path d="M55 378L556 394V432H53Z" fill={ink} />
      <path d="M66 383L518 397L509 420L88 420Z" fill={brass} />
      <path d="M67 385L490 400M69 393L388 410M273 411L491 415" stroke={shade} strokeWidth="4" />
      <path d="M90 404V291H135V390M490 407V291H530V410" fill={shade} stroke={ink} strokeWidth="7" />
      <path d="M92 310L138 324M92 329L132 343M487 308L539 321M487 327L537 343" stroke={gold} strokeWidth="11" />
    </>
  );
}

export function Snow() {
  return (
    <g fill={white}>
      {[0, 1, 2].map((n) => (
        <g key={n} className="vit-snow" style={{ animationDelay: -n * 1400 + 'ms' }}>
          {count(14).map((i) => (
            <circle
              key={i}
              cx={93 + ((i * 137 + 53 * n) % 433)}
              cy={53 + ((i * 31 + 89 * n) % 341)}
              r={2 + ((i + n) % 3)}
            />
          ))}
        </g>
      ))}
    </g>
  );
}

const sets = [Kitchen, Station, Exchange, Rooftops, Steeple, Guardhouse, Nursery, Harbour];

export function Scenery({ id, beat, y }: { id: number; beat: Beat; y: number }) {
  const Set = sets[id];
  return (
    <>
      <Sky id={id} />
      <g opacity={id === 3 ? 0.64 : id === 0 ? 0.74 : id === 1 ? 0.78 : 0.86}>
        {Set ? <Set beat={beat} /> : <Park finale={id === 9} beat={beat} />}
      </g>
      {[0, 1, 7, 8, 9].includes(id) && <Snow />}
      <Stage id={id} y={y} />
    </>
  );
}
