import {
  brass,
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
  type Frame,
} from './GlassTools';

function Blade() {
  return (
    <g stroke={ink} strokeWidth="4">
      <path d="M0 0Q-36-19-34-60Q7-30 0 0Z" fill={sea} />
      <path d="M-32-56L-9-19L-4-10Q1-39-32-56Z" fill={mint} stroke="none" />
    </g>
  );
}

function Ear() {
  return (
    <g fill={gold} stroke={ink} strokeWidth="4">
      <path d="M0 0V-94M-14-14L-34-45M16-12L35-46M-17-42L-30-73M13-42L29-74" strokeWidth="3" />
      {count(3).map((i) => (
        <g key={i} transform={`translate(0 ${-i * 21})`}>
          <path d="M0 0Q-28-9-23-30Q0-26 0 0Z" />
          <path d="M0-1Q28-11 23-33Q0-27 0-1Z" />
        </g>
      ))}
      <path d="M0-60Q-17-82 0-94Q15-75 0-60Z" />
      <path d="M-20-68L-6-54M5-29L18-43M-20-24L-7-11" stroke={white} strokeWidth="3" />
    </g>
  );
}

export function Rye({ beat }: Frame) {
  return (
    <>
      <g transform="translate(406 419)" stroke={ink} strokeWidth="6">
        <path d="M-68-73L-47 0H48L69-73Z" fill={wine} />
        <path d="M-64-57H62L56-34H-56Z" fill={brass} />
        <path d="M-60-51L-42-37L-24-51L-7-37L12-51L29-37L43-51L54-37" stroke={gold} fill="none" strokeWidth="4" />
        <path d="M-76-97H76V-70H-76Z" fill={red} />
        <path d="M-66-79H65" stroke={brass} strokeWidth="5" />
        <ellipse cy="-98" rx="76" ry="15" fill={shade} />
        <path d="M-58-96H-49M-27-101H-20M19-96H29M43-99H54" stroke={brass} strokeWidth="4" />
        <Move y={-108} angle={beat ? 28 : -21} size={beat ? 0.42 : 1}>
          <path d="M-22 0Q-9-26 23-4Q7 18-22 0Z" fill={gold} />
          <path d="M-13 2L10-6" stroke={white} strokeWidth="3" />
        </Move>
      </g>
      <g transform="translate(406 312)">
        <Move size={beat === 2 ? 1 : 0.02} y={-116} opacity={beat === 2 ? 1 : 0} delay={390}>
          <circle r="63" fill={white} opacity=".58" />
          <Rays from={64} to={92} />
        </Move>
        <Move sy={[0.03, 0.57, 1][beat]} opacity={beat ? 1 : 0}>
          <path d="M0 10Q20-27-12-53Q-40-82 6-118" stroke={ink} strokeWidth="16" fill="none" />
          <path d="M0 10Q20-27-12-53Q-40-82 6-118" stroke={mint} strokeWidth="8" fill="none" />
          <Move x={-16} y={-60} angle={beat === 2 ? 11 : 42} size={0.88} delay={200}>
            <Blade />
          </Move>
          <Move x={-9} y={-55} angle={beat === 2 ? 79 : 19} sx={-1} delay={240}>
            <Blade />
          </Move>
          <Move x={2} y={-27} angle={-31} opacity={beat === 2 ? 1 : 0} delay={280}>
            <Blade />
          </Move>
          <Move x={-5} y={-38} size={beat === 2 ? 1 : 0.01} delay={170}>
            <path d="M10 3C69-2 89-57 56-69Q34-75 32-54Q30-41 47-46" stroke={ink} strokeWidth="12" fill="none" />
            <path d="M10 3C69-2 89-57 56-69Q34-75 32-54Q30-41 47-46" stroke={mint} strokeWidth="6" fill="none" />
          </Move>
          <Move x={2} y={-114} angle={beat === 2 ? -15 : 7} size={beat === 2 ? 1 : 0.01} delay={330}>
            <Ear />
          </Move>
        </Move>
        <Move opacity={beat ? 1 : 0} angle={beat === 2 ? -13 : 8} delay={410}>
          <Star x={-32} y={-26} size={12} />
          <Star x={22} y={-80} size={9} delay={520} />
          <Star x={46} y={-40} size={10} delay={318} />
        </Move>
      </g>
      <Move opacity={beat === 0 ? 1 : 0} size={beat ? 0 : 1} x={406} y={309}>
        <Rays n={14} from={29} to={52} />
      </Move>
    </>
  );
}

function PaperBird({ beat, index }: { index: number } & Frame) {
  const [x, y, tilt, scale] = [
    [140, 203, -8, 0.78],
    [265, 128, -13, 0.86],
    [274, 221, 13, 0.75],
  ][index];
  return (
    <Move
      x={beat === 2 ? x : 199}
      y={beat === 2 ? y : 291}
      size={beat === 2 ? scale : 0.25}
      angle={beat === 2 ? tilt : 25}
      opacity={beat === 2 ? 1 : 0}
      delay={index * 260}
    >
      <g stroke={ink} strokeWidth="5" fill={white}>
        <path d="M-4 3L-22-42L20-12L44-36L61-25L47-24L21 12L-13 21L-61 2Z" fill={gold} />
        <path d="M-13 21L-1 2L-61 2ZM-1 2L20-12L44-36L48-23L23 11Z" />
        <g className="vit-paper" style={{ animationDelay: -index * 390 + 'ms' }}>
          <path d="M-1 2L-59-56L4-36L19-8Z" />
          <path d="M1-4L-26-36L-2-29L14-8Z" stroke="none" fill={gold} />
        </g>
        <path d="M-2 5L9 1L14 11L3 13Z" fill={red} stroke="none" />
      </g>
      <Star x={-45} y={23} size={10} delay={index * 341} />
    </Move>
  );
}

export function Letters({ beat }: Frame) {
  return (
    <>
      <g transform="translate(199 419)">
        <path
          d="M-38-112Q-91-38-50-4Q-19 8 37-2Q85-1 66-60Q51-102 30-120Z"
          stroke={ink}
          strokeWidth="7"
          fill={brass}
        />
        <path d="M-26-108Q-66-51-45-17L-27-13L-35-34L-9-78ZM-25-9L48-12L51-20Z" fill={gold} />
        <path
          d="M-42-31Q-6-47 56-32M39-60L50-51M-25-79L-10-89"
          fill="none"
          stroke={ink}
          strokeDasharray="4 6"
          strokeWidth="4"
        />
        <g transform="translate(8 -61) rotate(-12)" stroke={ink} strokeWidth="4">
          <path d="M-33-21H32V21H-33Z" fill={white} />
          <path d="M-33 20L0-4L33 20M-33-21L0 4L32-21" fill={gold} />
          <circle r="8" fill={red} strokeWidth="2" />
        </g>
        <g transform="translate(0 -121)">
          <Move sx={beat ? 1.12 : 0.66} sy={beat ? 0.68 : 1.08}>
            <path
              d="M-23 10Q-46 0-61-41L-26-37L-7-50L18-35L59-49Q47-13 25 10Z"
              fill={gold}
              stroke={ink}
              strokeWidth="7"
            />
            <Move opacity={beat ? 1 : 0}>
              <ellipse cy="-31" rx="48" ry="14" fill={ink} />
              <path d="M-41-31L-44-53L-14-60L-8-45L9-73L35-65L34-36Z" fill={white} stroke={ink} strokeWidth="5" />
              <path d="M-19-41L0-55L24-31Z" fill={gold} stroke={ink} strokeWidth="4" />
              <path d="M-28-30L2-55L14-37" fill="none" stroke={ink} strokeWidth="3" />
            </Move>
            <path d="M-30-6L35-3L24 18H-20Z" fill={brass} stroke={ink} strokeWidth="5" />
            <path d="M-24-11L-37-29M11-5L25-30M-7-15L-15-36" stroke={ink} strokeWidth="4" />
          </Move>
          <Move x={beat ? 29 : 2} y={beat ? 27 : 0} angle={beat ? 63 : -9}>
            <path
              d="M-32-5H19Q54-28 60-10Q60 3 38 4L57 23L47 19L45 36L15 7H-27Z"
              fill={red}
              stroke={ink}
              strokeWidth="5"
            />
            <circle cx="23" cy="2" r="9" fill={wine} stroke={ink} strokeWidth="3" />
          </Move>
        </g>
      </g>
      {count(3).map((i) => (
        <PaperBird beat={beat} key={i} index={i} />
      ))}
    </>
  );
}
