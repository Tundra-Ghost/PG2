import {
  brass,
  count,
  gold,
  Helmet,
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
  type Frame,
} from './GlassTools';
import { Arrow } from './Scenery';

export function Bakery({ beat }: Frame) {
  return (
    <>
      <g transform="translate(411 427)">
        <path d="M-80 0V-160Q-80-213-24-214H25Q80-218 80-160V0Z" fill={shade} stroke={ink} strokeWidth="9" />
        <path d="M-61-36V-152Q-58-202 0-201Q60-204 60-152V-36Z" fill={tide} stroke={ink} strokeWidth="7" />
        <Move opacity={beat ? 1 : 0}>
          <path d="M-61-36V-152Q-58-202 0-201Q60-204 60-152V-36Z" fill={white} />
          <path d="M-57-40L24-193Q42-181 45-168L-6-41Z" fill={gold} />
          <path d="M-68-95L-116 0H111L76-124Z" fill={gold} opacity=".27" />
        </Move>
        <g stroke={ink} strokeWidth="9">
          <path d="M-3-201V-38M-58-135H58M-75-32H75" />
          <path d="M-68-49H69V-30H-68Z" fill={brass} />
        </g>
        <g transform="translate(9 -99) rotate(-12)">
          <path
            d="M-46 22Q-49-13-18-18C17-32 41-17 43 20C26 34-18 42-46 22Z"
            fill={brass}
            stroke={ink}
            strokeWidth="6"
          />
          <path d="M-31-3L-20 12M-10-9L0 7M11-11L21 4" stroke={white} strokeWidth="8" />
        </g>
        <path d="M-70-165L-86-130H87L69-165Z" fill={wine} stroke={ink} strokeWidth="5" />
        {count(6).map((i) => (
          <g key={i} transform={`translate(${i * 29 - 86} -131)`}>
            <path d="M0 1V14Q14 31 29 14V1Z" fill={i % 2 ? red : white} stroke={ink} strokeWidth="4" />
            {i % 2 === 0 && <path d={`M2-2L${15 - i * 4}-30H${40 - i * 4}L27-2Z`} fill={white} />}
          </g>
        ))}
        <Move opacity={beat ? 1 : 0}>
          <Star x={-63} y={-71} size={16} />
          <Star x={43} y={-99} size={10} delay={980} />
          <Star x={14} y={-31} size={11} delay={350} />
        </Move>
      </g>
      <g transform="translate(405 192)">
        <path d="M-37 51V0H39V51" fill="none" stroke={ink} strokeWidth="8" />
        <path d="M-71-27L63-26L76 4L59 30L-71 30Z" fill={ink} stroke={brass} strokeWidth="4" />
        <Move opacity={beat ? 1 : 0} x={beat ? 0 : -48} sx={beat ? 1 : 0.03} delay={210}>
          <Arrow x={3} y={0} angle={-3} size={0.83} />
        </Move>
        <path d="M-58 4Q-61-9-48-10Q-32-9-47 5Q-53 8-58 4Z" fill={red} />
      </g>
      <Move x={[314, 325, 288][beat]} y={[276, 260, 230][beat]} angle={[22, 35, 11][beat]}>
        <g stroke={ink} strokeWidth="4">
          <path d="M-4-46L0 37L5-46Z" fill={brass} />
          <path d="M-6-38L-9-66L7-66L6-38Z" fill={gold} />
          <path d="M-8-63Q-18-77-1-95Q0-87 7-84Q18-76 7-63Z" fill={red} />
        </g>
      </Move>
    </>
  );
}

function Note() {
  return (
    <g>
      <circle cy="-4" r="19" fill={ink} stroke={brass} strokeWidth="3" />
      <path d="M2 2V-15Q16-14 13-1L5-8L6 5C4 14-12 14-11 6Q-9-1 2 2Z" fill={gold} />
    </g>
  );
}

export function Peal({ beat }: Frame) {
  return (
    <>
      <g fill={ink}>
        <path d="M341 137V98H469V146H455V117H352V137Z" />
        <path d="M314 119H461L474 132H314Z" stroke={brass} strokeWidth="3" />
        <path d="M388 140L392 110H410L416 140Z" />
      </g>
      <g transform="translate(404 137)">
        <Move angle={[-9, 16, -17][beat]} timing="cubic-bezier(.25,.9,.46,1.42)">
          <path
            d="M-71 109Q-48 93-45 41Q-42 1 1 8Q38 5 45 46Q49 85 71 109Z"
            fill={brass}
            stroke={ink}
            strokeWidth="7"
          />
          <path d="M-54 98Q-35 76-35 38Q-27 19-9 19L-21 47L-29 94Z" fill={gold} />
          <path d="M29 25Q27 65 46 96L23 94Z" fill={wine} />
          <path d="M-38 39Q-10 28 39 39M-42 58Q0 41 43 58" fill="none" stroke={ink} strokeWidth="5" />
          <path d="M0 12L12 24L0 39L-12 24Z" fill={red} stroke={ink} strokeWidth="3" />
          <path d="M-75 112Q-54 91 0 94Q62 91 76 112Z" fill={gold} stroke={ink} strokeWidth="5" />
          <ellipse cy="113" rx="75" ry="12" fill={ink} stroke={brass} strokeWidth="4" />
          <g transform="translate(0 98)">
            <Move angle={[6, -40, 51][beat]} delay={180}>
              <path d="M0 2V36" stroke={ink} strokeWidth="11" />
              <circle cy="37" r="15" fill={red} stroke={ink} strokeWidth="5" />
            </Move>
          </g>
          <circle r="14" fill={ink} stroke={brass} strokeWidth="4" />
        </Move>
      </g>
      {/* The rope passes over a pulley. Its end descends with Alba's beak. */}
      <path d="M328 199L326 141Q326 120 348 124L397 128" stroke={ink} strokeWidth="11" fill="none" />
      <path d="M328 199L326 141Q326 120 348 124L397 128" stroke={gold} strokeWidth="5" fill="none" />
      <circle cx="329" cy="129" r="12" fill={wine} stroke={ink} strokeWidth="4" />
      <g transform="translate(328 196)">
        <Move angle={[-4, -12, 7][beat]} sy={[0.42, 1, 0.6][beat]}>
          <path d="M0 0V80" stroke={ink} strokeWidth="10" />
          <path d="M0 0V80" stroke={gold} strokeWidth="4" />
        </Move>
        <Move x={[-2, 16, -6][beat]} y={[31, 78, 46][beat]}>
          <path d="M-5-9H7L13 22L-15 27Z" fill={red} stroke={ink} strokeWidth="4" />
          <circle r="9" fill={gold} stroke={ink} strokeWidth="4" />
        </Move>
      </g>
      {count(6).map((i) => (
        <Move
          key={i}
          x={287 + i * 40}
          y={beat === 2 ? 368 - i * 15 : 345}
          opacity={beat === 2 ? 1 : 0}
          delay={i * 180}
          size={beat === 2 ? 1 : 0.1}
        >
          <Note />
          <Star x={8} y={-25} size={9} delay={i * 235} />
        </Move>
      ))}
    </>
  );
}

function Nestling({ bright }: { bright?: boolean }) {
  return (
    <g fill={bright ? white : gold} stroke={ink} strokeWidth="5">
      <path d="M-21 3Q-23-16-18-23Q-26-42-12-53L-11-47Q10-53 19-39C26-30 17-24 13-18L22 4Z" />
      <path d="M10-35L33-45L21-29L30-20L8-24Z" fill={red} strokeWidth="3" />
      <circle cx="3" cy="-37" r="4" fill={ink} stroke="none" />
      <path d="M-17-15L-1-3L-20-4Z" fill={brass} strokeWidth="2" />
    </g>
  );
}

export function Nest({ beat }: Frame) {
  return (
    <>
      <g transform="translate(220 391)">
        <ellipse cy="12" rx="91" ry="14" fill={ink} stroke={brass} strokeWidth="3" />
        <ellipse cy="9" rx="71" ry="8" fill={white} />
        <Move opacity={beat === 0 ? 1 : 0} size={beat === 0 ? 1 : 0.35}>
          <path d="M-53-40H47L36 6H-45Z" fill={brass} stroke={ink} strokeWidth="6" />
          <path d="M-45-20H38L35-8H-44Z" fill={wine} />
          <path
            d="M-57-43Q-50-61-30-58Q-17-75-2-63Q18-71 28-53Q46-56 53-41L43-27L25-35L12-29L-11-34L-35-26Z"
            fill={white}
            stroke={ink}
            strokeWidth="4"
          />
          <path d="M-4-77Q-3-99 8-99" stroke={ink} strokeWidth="5" fill="none" />
          <circle cx="-6" cy="-73" r="12" fill={red} stroke={ink} strokeWidth="4" />
        </Move>
      </g>
      <g className={beat === 1 ? 'vit-flip' : undefined}>
        <Move
          x={beat ? 215 : 379}
          y={beat ? 335 : 221}
          angle={beat ? 187 : 14}
          size={beat ? 1.22 : 1.04}
          delay={beat ? 160 : 0}
        >
          <g transform="scale(-1 1)">
            <Helmet />
          </g>
        </Move>
      </g>
      <Move x={219} y={332} sy={beat === 2 ? 1 : 0.1} opacity={beat === 2 ? 1 : 0}>
        <path
          d="M-50-10L-77-57L-37-21L-11-55L-2-23L19-49L26-20L64-43L49 3Z"
          fill={brass}
          stroke={ink}
          strokeWidth="5"
        />
        <g transform="translate(-25 -16) rotate(-11)">
          <Nestling />
        </g>
        <g transform="translate(19 -23) rotate(8)">
          <Nestling bright />
        </g>
        <path d="M-59-28L-24-22L0-29L38-16L68-31L40 1L17-7L1 8L-43-1Z" fill={brass} stroke={ink} strokeWidth="5" />
        <path d="M-48-18L25-5M-17-5L41-15M-8-20L15-11" stroke={gold} strokeWidth="4" />
        <Star x={-61} y={-65} size={13} />
        <Star x={23} y={-83} size={11} delay={365} />
      </Move>
    </>
  );
}
