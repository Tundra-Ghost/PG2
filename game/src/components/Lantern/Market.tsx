import {
  blue,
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

function Bowl() {
  return (
    <g>
      <path d="M-37-4H37Q31 24 10 24L15 30H-14L-9 24Q-32 21-37-4Z" fill={gold} />
      <path d="M-22 1Q-11 17-3 19Q-23 15-27 1Z" fill={white} />
      <path
        d="M-16-12C-5-18-29-25-15-34M0-12C12-22-11-24 3-41M17-12Q22-17 15-24L18-33"
        fill="none"
        stroke={white}
        strokeWidth="5"
      />
    </g>
  );
}

export function Soup({ beat }: Frame) {
  return (
    <>
      <g transform="translate(403 201)">
        <path d="M-8 45H9V130H-8Z" fill={ink} />
        <path d="M-1 53V107" stroke={brass} strokeWidth="3" />
        <path d="M-58 58L-30 55L-6 77" fill="none" stroke={ink} strokeWidth="8" />
        <Move x={-57} y={57} angle={beat ? 80 : 0}>
          <path d="M0 0L-24 4" stroke={ink} strokeWidth="9" />
          <circle cx="-23" cy="4" r="9" fill={red} stroke={ink} strokeWidth="4" />
        </Move>
        <Move sx={[1, 0.21, -1][beat]}>
          <circle r="75" fill={ink} stroke={brass} strokeWidth={4} />
          <circle r="65" fill={beat === 2 ? tide : shade} stroke={gold} strokeWidth={3} />
          {beat === 2 ? (
            <g>
              <Rays n={22} from={66} to={92} />
              <g transform="translate(-28 9) scale(.73)">
                <Bowl />
              </g>
              <g transform="translate(28 9) scale(.73)">
                <Bowl />
              </g>
              <Star x={0} y={-34} size={17} />
              <path d="M-40 37Q0 52 40 37L33 47Q0 63-33 47Z" fill={gold} />
            </g>
          ) : (
            <g>
              <Bowl />
              <path d="M-44-44L44 44" stroke={ink} strokeWidth="21" />
              <path d="M-44-44L44 44" stroke={red} strokeWidth="13" />
              <circle r="58" stroke={red} strokeWidth="8" fill="none" />
            </g>
          )}
        </Move>
        <Move opacity={beat === 1 ? 1 : 0}>
          <circle r="10" fill={brass} stroke={ink} strokeWidth="4" />
          <path d="M-27-51Q-68-36-56-1M25 51Q68 36 56 1" fill="none" stroke={gold} strokeWidth="6" />
          <path d="M-75-15L-53 8L-39-21ZM39 21L53-8L75 15Z" fill={gold} stroke={ink} strokeWidth={3} />
        </Move>
      </g>
      <g transform="translate(394 427)" fill={ink} stroke={ink} strokeWidth="6">
        <Move sy={beat ? 1 : 0.15} opacity={beat ? 1 : 0}>
          {[-43, 0, 43].map((x, i) => (
            <g key={i} transform={`translate(${x} -92)`}>
              <path
                className="vit-steam"
                style={{ animationDelay: -i * 0.4 + 's' }}
                d="M-8 5C26-23-32-35 7-71C-10-38 39-24 4 6Z"
                stroke="none"
                fill={white}
              />
            </g>
          ))}
        </Move>
        <path d="M-66-48C-108-50-114-92-66-75M68-48Q109-53 94-73Q84-81 67-76" fill="none" strokeWidth="9" />
        <path d="M-73-92H73Q72-15 32-10L44-2H-41L-32-10Q-72-19-73-92Z" fill={tide} />
        <path d="M-66-68L64-69L54-51L-52-49Z" fill={sea} strokeWidth="3" />
        <path d="M-70-83H72M-43-19L38-20" stroke={gold} strokeWidth="5" />
        <circle cy="-48" r="23" fill={ink} stroke={brass} strokeWidth="4" />
        <path d="M-10-44L3-63L13-45Q-1-31-10-44Z" fill={beat ? gold : shade} stroke="none" />
        <ellipse cy="-93" rx="75" ry="11" fill={beat ? gold : shade} />
        <Move angle={beat ? 22 : 0} y={beat ? -18 : 0} x={beat ? 62 : 0} size={beat ? 0.43 : 1}>
          <path d="M-8-117V-131H9V-117M-81-98Q0-143 81-98Z" fill={shade} />
          <path d="M-58-101L-19-111M29-110L55-103" stroke={brass} strokeWidth="5" />
        </Move>
      </g>
    </>
  );
}

function Rat({ beat }: Frame) {
  return (
    <g transform="translate(402 425)" stroke={ink} strokeWidth="5" fill={shade}>
      <g transform="translate(31 -18)">
        <Move angle={beat === 2 ? -12 : 6}>
          <path d="M0 0C54 15 76-23 52-40Q42-44 44-31" fill="none" strokeWidth="9" />
          <path d="M0 0C54 15 76-23 52-40Q42-44 44-31" fill="none" stroke={brass} strokeWidth="4" />
        </Move>
      </g>
      <path d="M17-8L-6-2L20 0L42-6Q53-19 32-50Q15-78-6-66Q-25-58-21-28L-32-2L-9-3L-4-12Z" />
      <path d="M-7-9C-23-31-22-49-6-54C13-56 27-31 8-23Q14-12 0-8Z" fill={brass} stroke="none" />
      <path d="M11-11Q20-48 39-22Q39-35 30-36Q3-45 11-11Z" fill={ink} stroke="none" />
      <Move angle={[24, -19, 6][beat]} y={-58}>
        <circle cx="-27" cy="-38" r="15" />
        <path d="M-61-15Q-36-49-9-43C27-38 20 16-16 9Q-52 7-61-15Z" />
        <circle cx="-2" cy="-33" r="20" />
        <circle cx="-2" cy="-33" r="12" fill={wine} stroke="none" />
        <circle cx="-31" cy="-23" r="6" fill={white} strokeWidth="4" />
        <circle cx="-61" cy="-15" r="5" fill={red} strokeWidth="3" />
        <path d="M-45-8L-71 2M-44-4L-67 13" fill="none" strokeWidth="3" />
      </Move>
      <path d="M-25-57Q0-49 18-69L27-54L3-48L39-38L26-35L35-26L-3-42L-24-45Z" fill={red} strokeWidth="4" />
      <Move x={beat === 2 ? -36 : -77} y={beat === 2 ? -33 : -57} opacity={beat === 2 ? 1 : 0} delay={240}>
        <path d="M-26 7Q-32-14-2-19Q24-20 29 6Q10 22-26 7Z" fill={gold} />
        <path d="M-14-10L-9-3M-1-14L4-6M12-12L18-5" stroke={brass} strokeWidth="5" />
        <Star x={-23} y={-15} size={11} />
      </Move>
      <path d="M4-43Q-5-25-22-35L-28-26Q1-15 8-32Z" strokeWidth="4" />
    </g>
  );
}

export function Umbrella({ beat }: Frame) {
  return (
    <>
      <Rat beat={beat} />
      <Move x={[377, 383, 383][beat]} y={[178, 135, 136][beat]} angle={[-5, 12, 10][beat]}>
        <path d="M0-58V137Q0 164-23 162Q-43 161-41 137" stroke={ink} fill="none" strokeWidth="10" />
        <path d="M0 64V137Q0 164-23 162Q-43 161-41 137" stroke={brass} fill="none" strokeWidth="4" />
        <Move sx={[0.35, 0.95, 1.17][beat]} sy={[1.14, 1, 0.96][beat]}>
          <path
            d="M-132 54Q-106-34 0-43Q109-30 132 54Q98 28 69 55Q30 26 0 55Q-39 26-68 55Q-100 29-132 54Z"
            fill={wine}
            stroke={ink}
            strokeWidth="7"
          />
          <path
            d="M0-43Q-61-15-68 55Q-39 26 0 55ZM0-43Q95-15 132 54Q98 28 69 55Q61-15 0-43Z"
            fill={red}
            stroke={ink}
            strokeWidth="4"
          />
          <path
            d="M-118 38Q-91 18-70 40Q-37 18 0 40Q34 18 71 40Q92 22 116 40"
            stroke={gold}
            fill="none"
            strokeWidth="4"
          />
          <path d="M-89-3Q-59-21-26-29Q-51-14-89-3M-36 4L-15-23L-23-3Z" fill="#ff845b" />
          {[-132, -68, 0, 69, 132].map((x) => (
            <circle key={x} cx={x} cy="55" r="6" fill={gold} stroke={ink} strokeWidth="4" />
          ))}
        </Move>
        <circle cy="-51" r="7" fill={brass} stroke={ink} strokeWidth="4" />
      </Move>
    </>
  );
}

function Coin({ beat }: Frame) {
  return (
    <Move
      y={beat === 2 ? -100 : -24}
      x={beat === 2 ? 186 : 0}
      angle={beat === 2 ? 8 : 0}
      delay={beat === 2 ? 310 : 0}
    >
      <Move size={beat === 2 ? 1 : 0.02} opacity={beat === 2 ? 1 : 0}>
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M13 7Q56-3 64-41L49-34L57-54L13-30Z" fill={white} stroke={ink} strokeWidth="4" />
            <path d="M22-12L51-37M24-4L51-22" stroke={brass} strokeWidth="3" />
          </g>
        ))}
        <Star x={17} y={-44} />
      </Move>
      <circle r="28" fill={gold} stroke={ink} strokeWidth="5" />
      <circle r="19" fill={brass} stroke={white} strokeWidth="3" />
      <path d="M0-15L10 0L0 15L-10 0Z" fill={wine} />
    </Move>
  );
}

function Chick() {
  return (
    <g fill={gold} stroke={ink} strokeWidth="4">
      <path d="M-12-9L-17 0H-8M0-9L3-1H11" strokeWidth="4" fill="none" />
      <path d="M-16-8C-37-25-17-32-29-51Q-15-57-4-49C13-50 20-36 14-27L30-27L17-10Q-1-2-16-8Z" />
      <path d="M-22-29L-39-37L-24-41Z" fill={brass} />
      <circle cx="-12" cy="-37" r="5" fill={ink} stroke="none" />
      <path d="M-10-24Q0-37 15-21Q0-9-10-24Z" fill={white} strokeWidth="3" />
    </g>
  );
}

export function Scales({ beat }: Frame) {
  const angle = [-17, 4, 19][beat];
  return (
    <g transform="translate(200 194)">
      <path
        d="M-48 223Q-38 210-19 208L-9 192L-5-4L-18-22L0-57L18-22L5-4L10 192L26 210L49 223Z"
        fill={ink}
        stroke={ink}
        strokeWidth="5"
      />
      <path d="M0 24V154M-27 216H27" stroke={gold} strokeWidth="4" />
      <path d="M0-47L11-21L0-8L-11-21Z" fill={red} />
      <Move angle={angle} delay={beat === 1 ? 230 : 0}>
        <path
          d="M-83 0Q-63-31 0-8Q61-30 83 0L79 8Q55-7 0 8Q-56-6-79 8Z"
          fill={brass}
          stroke={ink}
          strokeWidth="6"
        />
        <circle r="17" stroke={ink} strokeWidth="5" fill={gold} />
        <circle r="8" fill={wine} />
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(${side * 74} 0)`}>
            <Move angle={-angle} delay={beat === 1 ? 230 : 0}>
              <circle r="8" fill={red} stroke={ink} strokeWidth="4" />
              <g transform="translate(0 122)">
                <path d="M-41 0L0-115L41 0" stroke={ink} strokeWidth="5" fill="none" />
                {side === -1 ? (
                  <Coin beat={beat} />
                ) : (
                  <Move
                    y={beat === 0 ? 122 : 0}
                    x={beat === 0 ? 0 : 0}
                    angle={beat === 2 ? -7 : 0}
                    timing="cubic-bezier(.4,1.7,.4,1)"
                  >
                    <Chick />
                  </Move>
                )}
                <path d="M-46 0Q-2 62 46 0Z" fill={tide} stroke={ink} strokeWidth="5" />
                <path d="M-34 6H34L24 15H-24Z" fill={gold} />
              </g>
            </Move>
          </g>
        ))}
      </Move>
    </g>
  );
}
