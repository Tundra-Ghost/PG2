import {
  blue,
  brass,
  Chair,
  count,
  gold,
  ink,
  mint,
  Rays,
  red,
  sea,
  shade,
  Star,
  tide,
  white,
  wine,
} from './GlassTools';
import { Rose, Sky, Skyline, Snow } from './Scenery';
import { Witness } from './Witness';
import './Glass.css';
import './Coda.css';

// The same red knot that distinguished the projectionist's empty chair
// becomes the point where the two beaks meet. Origin at the knot.
function StreetChair() {
  return (
    <g stroke={ink} strokeWidth={6} fill={brass}>
      <path d="M-35 108L-50 16L-8 12L-1 103L-12 102L-16 41L-38 46L-28 108Z" />
      <path d="M-42 11Q-26-3-6 8L-6 20Q-25 13-45 25Z" fill={gold} />
      <path d="M-46 60L-6 54L44 65L4 75Z" fill={gold} />
      <path d="M-46 61L4 71L44 64V78L8 85L-46 72Z" fill={brass} />
      <path d="M-1 78L3 117H16L10 77ZM35 76L40 108H50L46 70Z" />
      <path d="M-35 15L-6 10M-25 33L-20 32M-36 66L0 73L33 71" stroke={white} strokeWidth="3" fill="none" />
      <path d="M-4 5Q-30 13-12 44L-4 31L5 46Q-8 22 5 5Z" fill={wine} strokeWidth={4} />
      <path d="M-17 1L-7-10L1-7L19-16L13 0L19 11L-2 7L-14 16Z" fill={red} strokeWidth="4" />
      <path d="M-10 2L-6-4L0 1Z" stroke="none" fill={white} />
    </g>
  );
}

function SoupHouse() {
  return (
    <g transform="translate(193 149)" stroke={ink} strokeWidth="7">
      <path d="M-171-33L46-89V185H-171Z" fill={shade} />
      <path d="M-160-15L40-67V-52L-160 3Z" fill={brass} />
      <path d="M-127 171V100Q-74 34-32 80V142Z" fill={gold} />
      <path d="M-81 47V190M-137 125L-32 112M-15 169V65L27 50V155Z" fill={gold} />
      <path d="M-124 69L-100 23L22 3L43 49L-112 85Z" fill={wine} />
      <path
        d="M-73 17L-92 76L-66 70L-60 15ZM-38 13L-29 62L-10 58L-16 9ZM3 5L19 52L41 47L18 0Z"
        fill={gold}
        stroke="none"
      />
      <path d="M-107 20L21-1L41 46" fill="none" stroke={white} strokeWidth="6" />
      <g transform="translate(114 12)">
        <path d="M-98-46L50-74L22-36L18-61M-12-59V-29" fill="none" />
        <ellipse rx="54" ry="42" fill={ink} stroke={brass} strokeWidth="5" />
        <ellipse rx="46" ry="35" fill={tide} stroke={gold} strokeWidth="3" />
        {[-20, 20].map((x) => (
          <g key={x} transform={`translate(${x} 1)`}>
            <path d="M-17-2H17Q14 16 0 15Q-15 15-17-2Z" fill={gold} stroke="none" />
            <path d="M-6-8C-11-10-5-11-7-18M4-8C-1-13 8-15 3-24" fill="none" stroke={white} strokeWidth="3" />
          </g>
        ))}
      </g>
    </g>
  );
}

function Street() {
  return (
    <>
      <Sky id={9} />
      <g opacity=".78">
        <Skyline y={349} />
        <SoupHouse />
        <path d="M53 339L223 300L536 349L540 440H63Z" fill={tide} />
        <path d="M95 343L236 308L488 343L539 367" stroke={white} strokeWidth="7" fill="none" />
        <path d="M177 348L266 320L425 354L480 370L205 407Z" fill={gold} opacity=".38" />
        <Chair x={250} y={329} s={0.59} />
        <Chair x={304} y={341} s={0.63} />
        <g transform="translate(431 164)">
          <circle r="52" fill={gold} opacity=".42" />
          <Rays n={12} from={41} to={67} />
          <path d="M-6 177V25H6V177Z" fill={ink} />
          <path d="M-23-19V-24L-5-40L0-57L6-40L24-23L15 26H-15Z" fill={shade} stroke={ink} strokeWidth="6" />
          <path d="M-19-17H18L13 19H-11Z" fill={gold} />
          <path d="M-9-15L-3 22M9-15L3 22" stroke={brass} strokeWidth="4" />
          <Star x={0} y={0} size={20} />
        </g>
      </g>
      <Snow />
      <path d="M60 408Q123 378 210 404L293 397L392 399Q435 378 525 396V548H61Z" fill={white} />
      <path d="M61 429L258 407L541 410V561H57Z" fill={tide} />
      <g stroke={ink} strokeWidth="5" fill={blue}>
        <path d="M68 480L192 423L343 420L519 431V560H63Z" />
        {[0, 1, 2, 3].map((row) => (
          <path
            key={row}
            d="M87 0L220-8L409-3L479 8ZM146-7L180-36M245-3L253-36M350-3L341-36M440 4L407-39"
            fill="none"
            transform={`translate(${(row % 2) * 19} ${453 + row * 34})`}
          />
        ))}
      </g>
      <g fill={sea}>
        <path d="M149 466L208 455L246 455L193 463ZM225 509L254 491L349 500L290 504ZM350 481L392 466L443 483Z" />
        <path d="M199 434L220 424L309 426L265 433ZM376 422L444 437L355 431Z" fill={brass} />
      </g>
      <path
        d="M143 452Q161 442 207 452L157 460M353 472Q389 443 460 463L387 468ZM247 522Q288 507 326 521"
        fill={white}
      />
      <g fill={tide} opacity=".5">
        <ellipse cx="195" cy="407" rx="53" ry="6" />
        <ellipse cx="440" cy="405" rx="52" ry="6" />
      </g>
      {/* Paired tracks in the snow, an echo of the two rows to dinner. */}
      <g fill="none" stroke={brass} strokeWidth="4">
        {[
          [271, 520, -17],
          [322, 501, 6],
          [283, 476, -14],
          [328, 449, 16],
          [306, 425, 3],
        ].map(([x, y, angle], i) => (
          <path
            key={i}
            transform={`translate(${x} ${y}) rotate(${angle}) scale(${1 - i * 0.1})`}
            d="M-13-5L0 4L13-6M0-12V9"
          />
        ))}
      </g>
      <g className="vit-offer">
        <Witness id={8} beat={0} x={195} y={407} size={0.9} nod={-3} lean={-5} wing={5} />
      </g>
      <g className="vit-carrier vit-guest">
        <Witness id={9} beat={0} x={444} y={406} size={0.94} turn nod={-5} wing={16} tail={6} />
      </g>
      <g transform="translate(345 267)">
        <g className="vit-passing">
          <StreetChair />
        </g>
      </g>
      <g className="vit-footlights">
        <Star x={365} y={281} size={11} />
        <Star x={311} y={326} delay={815} />
        <Star x={412} y={437} delay={522} />
      </g>
    </>
  );
}

function KitchenWindow() {
  return (
    <>
      <Sky id={9} />
      <path d="M115 340V248Q148 115 301 83Q461 118 468 244V348Z" fill={blue} opacity=".68" />
      <g transform="translate(269 166)">
        <circle r="63" fill={mint} opacity=".18" />
        <circle r="45" fill={white} />
        <circle r="35" cx="-13" cy="-12" fill={blue} />
        <Star x={-4} y={-13} size={15} />
      </g>
      <Skyline y={367} />
      <Snow />
      <path
        d="M60 365L78 133L189 40H534V354H62ZM150 337Q102 157 301 105Q472 171 438 334Z"
        fillRule="evenodd"
        fill={tide}
        stroke={ink}
        strokeWidth="10"
      />
      <path d="M149 196Q297 280 441 198M199 311L210 155M344 318V121" fill="none" stroke={ink} strokeWidth="8" />
      <path d="M112 263Q97 153 300 85Q496 137 474 311" fill="none" stroke={gold} strokeWidth="5" />
      <path d="M47 334H534V379H47Z" fill={brass} stroke={ink} strokeWidth="7" />
      <g stroke={ink} strokeWidth="6">
        <path d="M100 197V142H165V242H91Z" fill={red} />
        <path d="M111 185V229M141 163V206M154 185V232" fill="none" stroke={wine} />
        <path d="M96 227H160" stroke={gold} />
        <path d="M91 137H179M388 115L483 123" strokeWidth="12" />
        <path d="M435 121V157H449V120" fill={brass} />
        <circle cx="441" cy="188" r="43" fill={shade} />
        <circle cx="441" cy="188" r="33" fill={brass} />
        <path d="M422 171Q437 157 454 167L435 171L418 190Z" stroke="none" fill={gold} />
      </g>
    </>
  );
}

function Bowl() {
  return (
    <g stroke={ink} strokeWidth="5">
      <path d="M-108 0Q-98 54-55 57Q-13 57 0 0Z" fill={sea} />
      <path d="M-91 23Q-63 51-27 32L-41 50L-77 47Z" fill={tide} stroke="none" />
      <path d="M-110 2H1V10L-108 12Z" fill={gold} strokeWidth="3" />
      <path d="M-78 46H-32L-28 58H-82Z" fill={brass} />
      <path d="M-54 11L-39 28L-54 47L-68 28Z" fill={white} strokeWidth="3" />
      <path d="M-54 17L-47 28L-54 39L-61 28Z" fill={red} stroke="none" />
      <path d="M-89 20L-81 30M-22 19L-31 30" stroke={mint} strokeWidth="5" />
      <ellipse cx="-54" cy="-1" rx="56" ry="10" fill={white} />
      <ellipse cx="-54" cy="0" rx="42" ry="4" fill={gold} stroke="none" />
    </g>
  );
}

function Tap() {
  return (
    <>
      <path d="M133 363V269C133 174 204 171 204 237" fill="none" stroke={ink} strokeWidth="26" />
      <path d="M133 363V269C133 174 204 171 204 237" fill="none" stroke={brass} strokeWidth="15" />
      <path d="M129 312V263Q132 216 152 212M172 196Q193 194 197 212" fill="none" stroke={white} strokeWidth="4" />
      <path
        d="M108 349V325H119V267H146V327H157V349ZM187 222H220V240H187Z"
        fill={gold}
        stroke={ink}
        strokeWidth="6"
      />
      <path d="M106 313V262M83 270H124" stroke={ink} strokeWidth="9" />
      <path d="M81 269H121" stroke={red} strokeWidth="6" />
      <circle cx="104" cy="269" r="8" fill={red} stroke={ink} strokeWidth="4" />
      <g transform="translate(203 241)">
        <g className="vit-pour" opacity="0">
          <path d="M-9 0L-12 121H12L10 0Z" fill={mint} />
          <path d="M-4 4V103" fill="none" stroke={white} strokeWidth="5" strokeDasharray="13 15" />
        </g>
      </g>
    </>
  );
}

function Bubble() {
  return (
    <g>
      <circle r="15" fill={mint} fillOpacity=".32" stroke={white} strokeWidth="3" />
      <path d="M-9 2Q-8-9 1-9" stroke={white} strokeWidth="4" fill="none" />
    </g>
  );
}

function Wash() {
  return (
    <>
      <KitchenWindow />
      <path d="M69 378L535 362L555 428L55 440Z" fill={gold} />
      <path d="M52 393L526 382M65 416L529 401" stroke={brass} strokeWidth="6" />
      <path d="M72 434H538V550H72Z" fill={ink} />
      <path d="M84 444H511M100 455H505" stroke={brass} strokeWidth="5" />
      {count(5).map((i) => (
        <g key={i} transform={`translate(${160 + 70 * i} 492)`}>
          <path d="M-33-26H33V44H-33Z" fill={tide} />
          <path d="M0-21L28 11L0 40L-28 11Z" fill={blue} stroke={ink} strokeWidth="3" />
          <path d="M0-12L14 9L0 26L-14 9Z" fill={gold} />
          <path d="M0 0L6 8L0 17L-5 8Z" fill={red} />
        </g>
      ))}
      <Tap />
      <ellipse cx="221" cy="358" rx="123" ry="27" fill={mint} stroke={ink} strokeWidth="7" />
      <g className="vit-scullery vit-guest">
        <Witness id={9} beat={0} x={399} y={430} size={1.16} turn nod={-5} wing={10} />
      </g>
      <g transform="translate(279 261)">
        <g className="vit-wash">
          <Bowl />
          <g className="vit-polish">
            <Star x={-13} y={6} size={19} />
            <Star x={-100} y={27} size={11} delay={522} />
            <Star x={-77} y={-8} size={13} delay={845} />
          </g>
        </g>
      </g>
      <g transform="translate(221 357)" stroke={ink} strokeWidth="6">
        <path d="M-123-5Q-110 53-75 68Q-9 88 74 68Q106 61 123-5Z" fill={brass} />
        <path d="M-123-5Q0 35 123-5L117 13Q0 55-117 13Z" fill={gold} />
        <path d="M-95 28Q0 66 94 28M-80 52Q0 82 84 52" fill="none" stroke={wine} />
        <path
          d="M-104 3Q-113-15-98-20Q-97-40-66-32Q-52-44-35-26Q-12-40-2-14Q15-27 30-10Q50-31 70-25Q86-48 99-24Q115-23 118 1Q109-2 106 6Q53 19-6 16Q-70 18-84 7Z"
          fill={mint}
          strokeWidth="4"
        />
        <path
          d="M-94-8Q-97-27-77-21Q-59-33-47-14Q-26-24-20-9M36 1Q55-20 70-9Q80-30 95-16"
          fill="none"
          stroke={white}
          strokeWidth="8"
        />
        <path d="M-6 29L-24 68L-11 61L-6 76L5 32L14 72L21 51L39 60L7 21Z" fill={red} strokeWidth="4" />
        <path d="M-25 13L0 21L24 6L21 36L1 30L-26 41Z" fill={wine} strokeWidth="4" />
        <path d="M-10 20L5 15L13 28L-5 35Z" fill={red} strokeWidth="3" />
      </g>
      <g transform="translate(214 307)">
        <g className="vit-drip" opacity="0">
          <path
            d="M-2 0Q14 17 1 19Q-12 19-2 0ZM-26-26Q-14-14-24-11Q-32-12-26-26ZM34-16Q44-3 34-2Q25-5 34-16Z"
            fill={mint}
            stroke={white}
            strokeWidth="3"
          />
        </g>
      </g>
      <g transform="translate(495 379) scale(.8)">
        <Bowl />
        <g transform="translate(-1 -22)">
          <Bowl />
        </g>
        <g transform="translate(4 -42) rotate(5)">
          <Bowl />
        </g>
      </g>
      {[
        [143, 310, 1.2],
        [107, 281, 0.6],
        [306, 286, 0.9],
        [326, 255, 0.45],
        [257, 191, 0.72],
        [281, 336, 0.4],
      ].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <g className={i % 2 ? 'vit-suds' : 'vit-foam'}>
            <Bubble />
          </g>
        </g>
      ))}
    </>
  );
}

function DiningRoom() {
  return (
    <>
      <Sky id={0} />
      <g opacity=".75">
        <Skyline y={344} />
        <Snow />
        <path
          d="M43 377V20H558V377H470V262C470 176 383 111 300 108Q125 134 128 263V377Z"
          fill={wine}
          stroke={ink}
          strokeWidth="10"
        />
        <path
          d="M213 295V209Q231 171 300 146Q359 162 387 209V295M300 89V346M142 195L285 333L442 181"
          fill="none"
          stroke={shade}
          strokeWidth="6"
        />
      </g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(300 0) scale(${side} 1)`}>
          <path d="M61 96Q155 102 202 200L184 160L93 44Z" fill={shade} />
          <path
            d="M32 79Q89 163 172 152Q133 207 69 204Q116 219 174 207L212 154"
            fill={wine}
            stroke={ink}
            strokeWidth="5"
          />
          <path d="M53 112Q122 179 186 142Q150 205 85 202" fill="none" stroke={gold} strokeWidth="4" />
          <path
            d="M171 143L177 137L186 152L180 159L164 222L152 205L143 228Q128 190 171 143Z"
            fill={red}
            stroke={ink}
            strokeWidth="5"
          />
          <path d="M170 152Q148 180 151 200" fill="none" stroke={gold} strokeWidth="4" />
          <path d="M19 124Q66 229 156 146" fill="none" stroke={ink} strokeWidth="4" />
          {[
            [72, 175],
            [95, 176],
            [117, 168],
          ].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <circle r="17" fill={gold} opacity=".42" />
              <circle r="7" fill={white} stroke={ink} strokeWidth="3" />
            </g>
          ))}
        </g>
      ))}
      <g transform="translate(300 129)">
        <Rays n={20} from={71} to={93} />
        <Rose x={0} y={0} size={0.76} />
      </g>
      <path d="M55 333Q300 297 552 333V419H56Z" fill={shade} />
      <path d="M60 350Q300 310 540 352" stroke={brass} strokeWidth="5" fill="none" />
    </>
  );
}

function Crust() {
  return (
    <g fill={brass} stroke={ink} strokeWidth="5">
      <path d="M0 0L-5 15L1 27L-6 39L0 54H-69Q-100 33-67 10Q-48-3 0 0Z" />
      <path d="M-79 26Q-49-2-17 6Q-4 12-12 20Q-30 31-79 26Z" fill={gold} stroke="none" />
      <path d="M-5 6L-17 17L-8 23L-18 42L-5 48M-74 40L-34 47" fill="none" stroke={gold} strokeWidth="4" />
      <path d="M-59 12L-51 26M-37 5L-30 20" stroke={brass} strokeWidth="8" />
      <path d="M-57 10L-52 20M-37 5L-32 15" stroke={white} strokeWidth="4" />
    </g>
  );
}

function Table() {
  return (
    <>
      <path d="M45 387Q61 350 225 352Q417 344 559 384V550H45Z" fill={shade} stroke={ink} strokeWidth="7" />
      <path d="M53 379Q127 348 299 356T540 386L518 416H75Z" fill={brass} />
      <path d="M65 398L533 404M109 427H491M108 444H502" stroke={gold} strokeWidth="6" />
      <path d="M152 412L223 353H382L458 414L442 549H176Z" fill={wine} stroke={ink} strokeWidth="6" />
      <path
        d="M152 411H456L432 516L411 524L396 426L374 530L313 557L292 426L263 550L221 539L215 425L196 516Z"
        fill={shade}
        opacity=".69"
      />
      <path d="M173 411H430M207 452L222 519M407 452L393 519" stroke={brass} strokeWidth="6" />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(300 0) scale(${side} 1)`}>
          <ellipse cx="82" cy="382" rx="79" ry="14" fill={white} stroke={ink} strokeWidth="5" />
          <path d="M27 385Q89 397 143 381" stroke={tide} strokeWidth="4" fill="none" />
          <path d="M6 465Q78 403 125 459Q91 498 53 518L45 492L11 502Z" fill={wine} stroke={ink} strokeWidth="4" />
          <path d="M17 480Q67 425 115 451Q70 439 21 489Z" fill={gold} />
          <path d="M28 479L94 454L81 470L58 485L46 481L34 494L18 495Z" fill={brass} stroke={ink} strokeWidth="4" />
          <path d="M56 461L80 452L73 462L66 468Z" fill={white} />
          <path
            className="vit-lace"
            d="M157 420Q96 475 51 452Q17 440 11 467Q-1 495 30 483"
            pathLength="100"
            fill="none"
            stroke={red}
            strokeWidth="7"
          />
        </g>
      ))}
      <g transform="translate(300 472)">
        <g className="vit-seal">
          <path d="M0-42L32-1L0 46L-33-1Z" fill={gold} stroke={ink} strokeWidth="5" />
          <path d="M0-30L23-1L0 31L-24-1Z" fill={red} stroke={wine} strokeWidth="4" />
          <Star x={0} y={-1} size={15} />
        </g>
      </g>
    </>
  );
}

function Supper() {
  return (
    <>
      <DiningRoom />
      <g className="vit-dine vit-host">
        <Witness id={8} beat={0} x={166} y={407} size={1.04} nod={-4} lean={1} wing={4} />
      </g>
      <g className="vit-dine vit-guest">
        <Witness id={9} beat={0} x={434} y={409} size={1.04} turn nod={0} lean={0} wing={2} />
      </g>
      <Table />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(300 ${side === 1 ? 311 : 313}) scale(${side} 1)`}>
          <g transform="translate(-39 8)">
            <g className="vit-serve">
              <Crust />
            </g>
          </g>
          <g transform="translate(0 -311)">
            <g className="vit-scatter">
              <path
                d="M0 365L8 369L1 371ZM22 373L28 377L20 381ZM42 381L51 385L43 388ZM18 389L26 386L24 392Z"
                fill={gold}
                stroke={ink}
                strokeWidth="2"
              />
            </g>
          </g>
        </g>
      ))}
    </>
  );
}

// Key the projection so returning for a different choice starts it afresh.
// No timeouts or delayed state changes survive a skip or a replay.
export function Coda({ answer, still }: { answer: number; still: boolean }) {
  return (
    <g
      key={answer}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={still ? 'vit-coda' : 'vit-coda vit-live'}
    >
      {answer === 0 ? <Street /> : answer === 1 ? <Wash /> : <Supper />}
    </g>
  );
}
