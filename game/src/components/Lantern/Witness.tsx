import { blue, brass, gold, ink, mint, Move, red, sea, shade, tide, white, wine, type Beat } from './GlassTools';

// Side-on marionette. The feet are the origin. Wings pivot at the breast,
// tails at the rump, heads at the throat. Hats and tools ride those joints.
type Pose = {
  id: number;
  beat: Beat;
  x: number;
  y: number;
  size?: number;
  turn?: boolean;
  nod?: number;
  wing?: number;
  lean?: number;
  tail?: number;
};

function Cap({ id }: { id: number }) {
  switch (id) {
    case 0: // Nell's knotted kitchen linen
      return (
        <g>
          <path d="M-35-8Q-81-29-59-53Q-44-66-23-29Q-13-60 4-54Q17-46-11-26Z" fill={white} />
          <path d="M-46 6C-52-47-3-68 35-25Q-6-26-37 13Z" fill={white} />
          <path d="M-43 0Q-22-31 29-28L39-18Q-9-18-35 17Z" fill={red} />
          <path d="M-27-2L-23 2M-12-14L-8-8M6-21L10-15" stroke={white} strokeWidth={5} />
        </g>
      );
    case 1: // Platform cap with wheel pin
      return (
        <g transform="translate(0 -9)">
          <path d="M-43-3L-55-30L-5-51L46-46L36-20L61-11Q51 0 30-4Q-11-13-43-3Z" fill={blue} />
          <path d="M-42-14Q-7-28 37-20L55-13L38-11L-41-6Z" fill={ink} />
          <path d="M-42-14Q-7-28 37-20" stroke={gold} strokeWidth="4" />
          <circle cx="7" cy="-30" r="12" fill={brass} />
          <path d="M-1-29H15M7-37V-22M7-37L15-29L7-22L-1-29Z" fill={gold} strokeWidth="2" />
        </g>
      );
    case 2: // Kit's eyepiece
      return (
        <g fill="none">
          <path d="M-41-11Q-16-23-6-4" />
          <path d="M-42-11Q-16-23-6-4" stroke={brass} strokeWidth={3} />
          <path d="M-1 14Q-12 46-31 42L-29 20" stroke={gold} strokeDasharray="2 6" strokeWidth={3} />
          <circle cx="5" cy="1" r="22" strokeWidth={8} />
          <circle cx="5" cy="1" r="22" stroke={gold} strokeWidth={4} fill="#73d6c7" fillOpacity={0.18} />
          <path d="M7-15Q17-13 20-3" stroke={white} strokeWidth={3} />
        </g>
      );
    case 3: // Lux, painter
      return (
        <g>
          <path d="M-42 4C-90-26-46-55-8-53L-10-61L1-62L5-53Q37-52 37-26L30-21L-42 8Z" fill={wine} />
          <path d="M-54-24Q-37-52 19-42Q-8-43-54-24Z" fill={red} stroke="none" />
          <path d="M-41-4Q-17-28 30-28L36-18Q-4-17-38 9Z" fill={ink} />
          <path d="M-40-25Q-27-30-31-16Q-34-3-38-16M-18-31L-17-32" stroke={gold} strokeWidth="6" />
        </g>
      );
    case 4: // Alba's golden ear guard
      return (
        <g>
          <path d="M-44 4Q-66-46-4-39Q-49-39-30-4Z" fill={gold} strokeWidth={3} />
          <circle cx="-33" cy="6" r="19" fill={blue} />
          <path d="M-33-7L-23 6L-33 19L-43 6Z" fill={gold} strokeWidth={2} />
          <circle cx="-33" cy="6" r="4" fill={red} stroke="none" />
        </g>
      );
    case 6: // Woven straw hat
      return (
        <g>
          <path d="M-46-7L-44-44L-10-56L19-49L29-22Z" fill={brass} />
          <path d="M-43-23L23-36L27-24L-44-9Z" fill={sea} />
          <path d="M-73 11Q-40-30 61-28L69-15Q-7-20-72 17Z" fill={gold} />
          <path d="M-44-15C-65-15-75-48-49-44L-31-21Q-54-53-31-62Q-13-58-25-22Z" fill={sea} strokeWidth={3} />
          <path d="M-48-27L-28-8" stroke={mint} strokeWidth={3} />
        </g>
      );
    case 7: // Navy watch cap
      return (
        <g>
          <path d="M-48 3Q-57-22-27-47Q-11-59-5-48Q35-51 37-19Z" fill={tide} />
          <path d="M-36-10L-25-40M-12-24L-8-41M10-42L16-26" stroke={sea} strokeWidth={5} />
          <path d="M-49 17L-55-4Q-17-33 36-31L42-17Q-13-15-49 17Z" fill={sea} />
          <path d="M-27-10L-17-13L-13 1L-24 5Z" fill={white} strokeWidth="2" />
        </g>
      );
    default:
      return null;
  }
}

function Collar({ id }: { id: number }) {
  switch (id) {
    case 8: // Repeat the chair's scarlet knot at full scale
      return (
        <g>
          <g transform="translate(-7 -111)">
            <g className="vit-ribbon">
              <path d="M0 0C-35-8-52-44-93-24S-125-9-143-20L-133-4L-156 4Q-134 23-92 6T-10 24Z" fill={wine} />
              <path d="M-9 8Q-72-68-119-40L-97-36L-116-15Q-75-38-19 17Z" fill={red} />
              <path
                d="M-78-33Q-44-27-24-5Q-50-21-78-33M-121-5L-90-14L-71-13L-100-2Z"
                fill="#ff6647"
                stroke="none"
              />
            </g>
          </g>
          <path d="M-16-120Q40-91 78-120L84-99Q47-65-18-98Z" fill={red} />
          <path d="M-13-112Q33-82 78-107" fill="none" stroke={wine} strokeWidth="4" />
          <path d="M-28-107L-20-126L0-124L9-106L-8-92Z" fill={red} />
        </g>
      );
    case 0:
      return (
        <g>
          <path d="M-18-110Q23-76 79-100Q86-23 32-30L-60-38Z" fill={white} />
          <path d="M20-94L30-61L59-88L81-76L69-57L50-65L33-40L3-66Z" fill={red} />
          <path
            d="M61-91L58-46M34-88L40-44M47-90L52-45M22-70L76-77M26-57L71-62"
            stroke={white}
            strokeWidth={5}
            opacity={0.7}
          />
        </g>
      );
    case 2:
      return (
        <g>
          <path d="M-10-105Q58-76 76-103L59-42L28-65Z" fill={white} />
          <path d="M19-111L47-98L76-116L81-92L53-90L28-75Z" fill={wine} />
          <circle cx="52" cy="-95" r="8" fill={red} />
        </g>
      );
    case 9:
    case 5:
      return (
        <g>
          <path d="M-68-91Q-6-116 17-129L57-98L89-118Q83-71 60-39L12-48Z" fill={id === 9 ? wine : blue} />
          <path d="M-51-93L17-120L54-83L80-97L60-51L24-61Z" fill={ink} stroke={brass} strokeWidth={3} />
          <path d="M50-89L62-77L53-54L41-75Z" fill={red} stroke={gold} strokeWidth={3} />
        </g>
      );
    case 7:
      return (
        <g>
          <path d="M-23-113L58-90L84-115L64-54L45-41Z" fill={blue} />
          <path d="M3-99L51-61L75-94" stroke={white} fill="none" strokeWidth="4" />
          <path d="M55-84L67-35L40-44Z" fill={red} />
        </g>
      );
    default:
      return (
        <g>
          <path d="M-22-113Q39-61 81-111L79-98Q50-56-16-95Z" fill={id === 4 ? wine : id === 1 ? blue : sea} />
          <path d="M6-93Q59-70 77-103" stroke={gold} fill="none" strokeWidth="3" strokeDasharray="3 5" />
          {id === 4 ? (
            <path d="M54-87Q58-87 61-72L74-62L41-59L49-73Z" fill={gold} />
          ) : (
            <circle cx="53" cy="-78" r="10" fill={id === 1 ? gold : red} />
          )}
        </g>
      );
  }
}

export function Witness({ id, beat, x, y, size = 1, turn, nod = 0, wing = 0, lean = 0, tail = 0 }: Pose) {
  const ivory = id === 4,
    dark = id === 9,
    neck = ivory ? white : dark ? ink : [shade, blue, tide, blue, white, shade, sea, tide, tide][id];
  const accent = ivory ? brass : dark ? shade : [red, brass, sea, wine, brass, brass, tide, sea, sea][id];
  const feather = ivory ? gold : dark ? shade : [shade, tide, blue, shade, white, shade, tide, blue, blue][id];
  return (
    <g
      transform={`translate(${x} ${y}) scale(${turn ? -size : size} ${size})`}
      stroke={ink}
      strokeWidth={4}
      fill={ink}
    >
      {/* Toes and knees */}
      {[-22, 14].map((dx, i) => (
        <g key={dx} transform={`translate(${dx} ${i ? -4 : 0})`}>
          <Move
            joint={i ? 'toe' : 'heel'}
            x={i && beat === 1 ? 11 : 0}
            y={i && beat === 1 ? -6 : 0}
            angle={i && beat === 1 ? 20 : 0}
            delay={45}
          >
            <path d="M-5-39L-9-24L0-7L-13-2L1-3L14 2L11-3L26-2L9-9L1-24L5-36Z" fill={brass} strokeWidth="3" />
            <path d="M-3-20L4-8L12-6" fill="none" stroke={gold} strokeWidth="2" />
          </Move>
        </g>
      ))}
      <Move joint="body" angle={lean}>
        <g className="vit-breathe">
          <g transform="translate(-51 -62)">
            <Move joint="tail" angle={tail}>
              <path d="M15 26L-92 57L-87 47L-109 49L-90 41L-112 41L-109 19L-18-14Z" fill={ivory ? gold : ink} />
              <path d="M-101 24L-3 0L-76 34L-102 35Z" fill={feather} stroke="none" />
              <path d="M-87 20L-81 37L-72 30L-75 16Z" fill={accent} strokeWidth={2} />
              <path
                d="M-105 39L-18 15L-75 36ZM-76 43L-44 37L-80 48Z"
                fill={ivory ? brass : dark ? brass : mint}
                opacity=".65"
                stroke="none"
              />
            </Move>
          </g>
          <path
            d="M-104-48C-83-89-30-92-7-115Q3-124 8-163Q37-194 69-152Q69-125 81-103C96-67 71-35 42-28L28-17L10-21L-17-15L-27-21L-40-18Z"
            fill={ivory ? gold : ink}
          />
          <path d="M83-91Q87-56 63-43L36-28L70-44Q93-63 83-91Z" fill={ivory ? brass : gold} stroke="none" />
          <path
            d="M8-140L65-148Q66-131 77-106L73-92L64-94L60-84L46-91L38-84L18-96L-6-98Z"
            fill={neck}
            stroke="none"
          />
          <path
            d="M-1-125L2-151L16-142L43-123L34-106L12-118L9-108Z"
            fill={ivory ? white : dark ? blue : sea}
            stroke="none"
          />
          <path
            d="M26-127L46-120L55-133L67-115L54-106L38-102Z"
            fill={ivory ? brass : dark ? wine : '#9a4173'}
            stroke="none"
          />
          <path
            d="M7-132L19-121L15-120ZM22-125L34-117L31-113ZM58-133L63-129L58-125Z"
            fill={ivory ? gold : mint}
            stroke="none"
          />
          <path d="M73-92Q85-61 59-46L34-31L11-45Q63-55 73-92Z" fill={ivory ? white : feather} stroke="none" />
          <g transform="translate(34 -130)">
            <Move joint="head" angle={nod}>
              <g transform="translate(6 -35)">
                <path
                  d="M-39 39C-44 15-42-17-21-30C3-46 34-34 40-5L37 12L30 35Q8 49-16 33Z"
                  fill={neck}
                  stroke="none"
                />
                <path d="M-39 36Q-40 15-38 2C-32-58 36-42 40-3L35 10L30 35" fill="none" strokeWidth={5} />
                <path
                  d="M-34 6Q-28-33 3-31L-14-21L-11-14Z"
                  fill={ivory ? gold : dark ? shade : accent}
                  stroke="none"
                />
                <path
                  d="M-26-14Q-13-33 15-26"
                  stroke={ivory ? brass : dark ? brass : mint}
                  strokeWidth={2}
                  fill="none"
                />
                <g transform="translate(31 8)">
                  <path className="vit-beak" d="M-1 2L34 13Q20 21-1 11Z" fill={brass} />
                  <path d="M-9 4Q0-8 11-5Q32 0 36 15Q22 11-5 10Z" fill={dark ? brass : ink} />
                  <path d="M19 1L28 9L15 6" fill={gold} stroke="none" />
                  <path d="M-6 4Q-2-13 11-6L14-1Q12 7-6 4Z" fill={white} strokeWidth={3} />
                </g>
                <path d="M22-21L31-15L36-4L32-5Z" fill={ivory ? brass : gold} stroke="none" />
                <path d="M-13 2Q1-20 22 0Q9 23-13 2Z" fill={ink} strokeWidth={4} />
                <g transform="translate(5 1)">
                  <g className="vit-blink">
                    <circle r="12" fill={white} strokeWidth={2} />
                    <circle r="9" fill={dark ? red : '#f78b25'} stroke="none" />
                    <circle cx="2" r="6" fill={ink} stroke="none" />
                    <circle cx="5" cy="-4" r="2.6" fill={white} stroke="none" />
                  </g>
                </g>
                <Cap id={id} />
              </g>
            </Move>
          </g>
          <Collar id={id} />
          <g transform="translate(20 -85)">
            <Move joint="wing" angle={wing}>
              <path
                d="M11-10Q-13-29-62-10C-91-1-107 21-150 40L-131 41L-148 53L-120 49L-124 56L-51 48Q10 56 19 17Q20-2 11-10Z"
                fill={ivory ? white : ink}
              />
              <path
                d="M11-6Q-10-23-54-7Q-78 2-102 21L-62 19L-54 33L-40 25C-32 49 6 30 11-6Z"
                fill={feather}
                stroke="none"
              />
              <path
                d="M-110 30L-67 13L-52 16L-129 37ZM-118 45L-60 25L-38 35Z"
                fill={ivory ? brass : dark ? blue : accent}
                stroke="none"
              />
              <path d="M-85 5L-70 3L-55 40L-67 43ZM-97 17L-91 12L-78 44L-87 44Z" fill={ink} stroke="none" />
              <path
                d="M-57 5Q-22-13 7-7Q-7 20-31 18L-35 13L-46 16L-51 10Z"
                fill={ivory ? white : dark ? ink : accent}
                strokeWidth={3}
              />
              <path
                d="M-55 4Q-36-13-2-9L-19-5L-47 4ZM-31 26L-8 18L-17 25L-34 31Z"
                fill={ivory ? brass : dark || id === 5 ? gold : mint}
                stroke="none"
              />
              <path
                d="M-120 22Q-46-31 4-12Q-34-19-67 2L-85 6L-113 24ZM-105 45L-84 37L-90 43Z"
                fill={ivory ? brass : gold}
                opacity=".76"
                stroke="none"
              />
              <path d="M-26 4L-18 0L-19 6L-24 10L-34 6ZM-46 7L-39 4L-41 11Z" fill={gold} stroke="none" />
            </Move>
          </g>
        </g>
      </Move>
    </g>
  );
}
