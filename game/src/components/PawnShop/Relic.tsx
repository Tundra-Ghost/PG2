import { useId } from 'react';
import { type Curio, stock } from './stock';
import s from './Relic.module.css';

function Effigy({ metal, eye }: { metal: string; eye: boolean }) {
  return (
    <g strokeLinejoin="round" strokeWidth="1.4">
      <path
        d="M-14-5 Q-23 8-9 13 L17 15 9 9 Q15 2 4-4 L0-12 Q-2-21-10-18 Q-16-17-14-5Z"
        fill="#374362"
        stroke={metal}
      />
      <path d="M-14-7Q-3-3 1-10L5-3Q-2 5-17 0Z" fill="#4eb5a5" />
      <path d="M-16 0Q-5 5 3-4L5-2Q-1 8-16 4Z" fill="#a25794" />
      <path d="M-13-14L-20-10-13-10Z M-8 13L-9 17H-14 M-2 13L-2 17H-6" fill={metal} stroke={metal} />
      <path d="M-7 6Q-1-9 9 1L19 11 5 11Z" fill="#23273d" stroke={metal} />
      <path d="M1 8L9 2 M6 10L12 5" stroke="#7a8192" />
      {eye ? (
        <circle cx="-9" cy="-13" r="1.6" fill="#ffde6e" />
      ) : (
        <path d="M-12-13q3 2 5 0" stroke="#ffde6e" fill="none" />
      )}
    </g>
  );
}

export function Watchbird({ awake }: { awake: boolean }) {
  return (
    <svg viewBox="-22 -24 44 45" aria-hidden>
      <Effigy metal="#f2bb6f" eye={awake} />
      <path d="M-14-17l-3-5 5 2 2-4 3 4 5-2-2 5Z" fill="#ffde9e" stroke="#785033" strokeWidth=".7" />
    </svg>
  );
}

/** The prize bird flies straight at the viewer, away from the brass guard. */
export function SilverFlight() {
  const key = 'wings' + useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 128 112" aria-hidden>
      <defs>
        <linearGradient id={key} x1="0%" x2="20%" y1="0%" y2="100%">
          <stop stopColor="#fff9dd" />
          <stop offset=".38" stopColor="#8d98b2" />
          <stop offset=".58" stopColor="#edfbff" />
          <stop offset="1" stopColor="#717791" />
        </linearGradient>
      </defs>
      <g fill={'url(#' + key + ')'} stroke="#1b223a" strokeLinejoin="round" strokeWidth="1.8">
        <path d="M54 62L34 92Q64 107 94 92L73 62Z" />
        <path d="M58 67L48 96 M64 67V99 M70 67L80 96" />
        {[false, true].map((flip) => (
          <g key={String(flip)} transform={flip ? 'translate(128) scale(-1 1)' : undefined}>
            <path d="M57 53Q46 28 34 28Q18 17 8 5Q8 17 17 26L2 15Q3 27 12 35L1 29Q1 39 11 46L3 43Q14 65 40 63L48 73Z" />
            <path d="M47 52Q31 34 17 26 M42 57Q27 42 12 35 M34 59Q16 50 11 46" fill="none" />
            <path d="M50 69Q23 58 22 31Q49 38 54 51Z" />
          </g>
        ))}
        <path d="M53 39C51 25 73 22 75 37L73 48Q93 73 64 89Q35 73 55 48Z" />
        <path d="M53 43Q64 53 74 43L75 53Q64 65 53 53Z" fill="#63acb9" />
        <path d="M53 52Q64 65 75 52L79 59Q64 73 49 59Z" fill="#963c85" />
        <circle cx="59" cy="36" r="1.6" />
        <circle cx="69" cy="36" r="1.6" />
        <g fill="#fbd88e">
          <path d="M59 41L64 37 69 41 64 49Z" />
          <path d="M62 68H66V90H73V95H66V99H71V104H62Z" />
          <circle cx="64" cy="69" r="9" />
          <circle cx="64" cy="69" r="4" fill="#15213a" />
        </g>
      </g>
    </svg>
  );
}
/** Hand-cut silhouettes, reused on the tiny hallmarks, the receipt and the beam.
 * Each piece is a self-contained SVG so a second copy cannot steal its gradients. */
export function Relic({
  id,
  active = false,
  turn = 0,
  small = false,
}: {
  id: Curio;
  active?: boolean;
  turn?: number;
  small?: boolean;
}) {
  const key = 'lot' + useId().replace(/:/g, '');
  const metal = 'url(#' + key + 'brass)';
  const stone = 'url(#' + key + 'stone)';
  const ink = '#251525';
  const accent = stock[id].tint;
  const wear = '#633e34';
  const spare = id === 'die' && turn > 0 && turn % 7 === 0;
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      className={s.relic}
      data-moving={(active && !small) || undefined}
      data-lot={id}
    >
      <defs>
        <linearGradient id={key + 'brass'} x1="0%" x2="85%" y1="0%" y2="100%">
          <stop stopColor="#9d5127" />
          <stop offset=".22" stopColor="#ffe1a2" />
          <stop offset=".45" stopColor="#c88947" />
          <stop offset=".68" stopColor="#ffe8ac" />
          <stop offset="1" stopColor="#a25c26" />
        </linearGradient>
        <linearGradient id={key + 'stone'} x1="0%" y1="0%" x2="74%" y2="100%">
          <stop stopColor="#ecfff9" />
          <stop offset=".35" stopColor={accent} />
          <stop offset=".9" stopColor="#392639" />
        </linearGradient>
      </defs>
      <g key={turn} className={s.body} fill={metal} stroke={ink} strokeWidth="1.35" strokeLinejoin="round">
        {id === 'mirror' && (
          <>
            <path d="M45 54H55L54 79 58 88 50 97 42 88 46 79Z" />
            <ellipse cx="50" cy="38" rx="32" ry="33" />
            <ellipse cx="50" cy="38" rx="27" ry="28" stroke={wear} strokeWidth="3" fill={stone} />
            {!small && (
              <g transform="translate(50 39)">
                <ellipse rx="24" ry="25" fill="#192230" stroke="#e5b46a" />
                {active ? (
                  <>
                    <g className={s.answer}>
                      <g transform="translate(11 1) scale(.59)">
                        <Effigy eye metal={metal} />
                      </g>
                    </g>
                    <g transform="translate(-11 1) scale(-.59 .59)">
                      <Effigy eye metal={metal} />
                    </g>
                  </>
                ) : (
                  <Effigy eye metal={metal} />
                )}
              </g>
            )}
            <path d="M50 1l6 7-6 7-6-7Z M50 60l6 7-6 7-6-7Z" fill={stone} />
            <path d="M27 19L42 14 M22 26L35 21" stroke="#fff7dd" opacity=".8" />
          </>
        )}
        {id === 'sand' && (
          <>
            <path d="M17 14H83L80 21H20Z M20 79H80L83 86H17Z" />
            <path
              d="M24 21H76Q76 39 54 50Q76 60 76 79H24Q24 60 46 50Q24 40 24 21Z"
              fill="#191c35"
              stroke={metal}
              strokeWidth="3"
            />
            <g fill={stone} stroke="none" className={s.answer}>
              {active ? (
                <path d="M29 24H71Q63 35 50 36Q37 35 29 24Z M49 38H51V64H49Z M32 76Q50 57 68 76Z" />
              ) : (
                <path d="M33 34H67L50 47Z M49 48H51V66H49Z M28 76Q50 55 72 76Z" />
              )}
            </g>
            <path d="M20 24V76 M80 24V76" stroke={metal} strokeWidth="3" />
            <path d="M38 14L50 5 62 14 M38 86L50 95 62 86" />
            <circle cx="50" cy="11" r="3" fill={accent} />
            <circle cx="50" cy="89" r="3" fill={accent} />
          </>
        )}
        {id === 'thread' && (
          <>
            {!active && (
              <g>
                <path d="M24 15H76L73 23H66V76H73L76 85H24L27 76H34V23H27Z" />
                <rect x="27" y="25" width="46" height="49" rx="8" fill={stone} />
                {Array.from({ length: 8 }, (_, n) => (
                  <path key={n} d={'M30 ' + (33 + n * 5) + 'l40 -5'} stroke={ink} opacity=".52" />
                ))}
                <path d="M70 60Q91 49 87 81L95 85" stroke={accent} strokeWidth="3" fill="none" />
              </g>
            )}
            {active && (
              <g className={s.answer}>
                <path
                  d="M22 82Q8 41 41 25L40 38 52 18Q69 8 88 9L81 37 68 41 80 43Q66 70 42 71L48 61Z"
                  fill={stone}
                  stroke={metal}
                  strokeWidth="2"
                />
                <path d="M15 94Q36 59 78 18" stroke={metal} strokeWidth="4" fill="none" />
                <path d="M46 52L68 48 M59 38L60 22 M33 66L52 60 M33 66L30 48" stroke={ink} strokeWidth="1" />
              </g>
            )}
          </>
        )}
        {id === 'cup' && (
          <>
            <path
              d="M31 39Q8 25 14 48Q18 62 39 62 M69 39Q92 25 86 48Q82 62 61 62"
              stroke={metal}
              strokeWidth="5"
              fill="none"
            />
            {active && (
              <g className={s.answer}>
                <g transform="translate(50 22) scale(.96)">
                  <Effigy eye metal={metal} />
                </g>
              </g>
            )}
            <path d="M27 31H73Q72 58 56 66L55 75 70 80 73 86H27L30 80 45 75 44 66Q28 58 27 31Z" />
            <path d="M24 28H76V35H24Z M30 86H70L76 93H24Z" />
            <circle cx="50" cy="49" r="11" fill={stone} />
            <path d="M45 44H48V54H45Z M52 44H55V54H52Z" fill={ink} />
            <path d="M43 70H57" stroke={accent} strokeWidth="3" />
          </>
        )}
        {id === 'post' && (
          <>
            <path d="M12 33H88V85H12Z" />
            {active && (
              <g className={s.answer}>
                <path d="M12 33L50 8 88 33Z" />
                <path d="M20 18L75 9 80 56 25 70Z" fill="#ffe5aa" />
                <path d="M29 28L63 22 M33 36L66 30 M35 44L56 41" stroke={wear} strokeWidth="2" />
              </g>
            )}
            <path d="M12 33L52 62 88 33V85H12Z" fill={stone} />
            <path d="M12 85L50 54 88 85Z" />
            {!active && (
              <>
                <path d="M12 33L50 64 88 33Z" />
                <circle cx="50" cy="59" r="10" fill="#af3129" />
                <path d="M50 52l5 7-5 7-5-7Z" />
              </>
            )}
          </>
        )}
        {id === 'die' && (
          <>
            <path d="M14 21L65 11 86 26 87 78 32 89 14 74Z" />
            <path d="M14 21L32 36 86 26V78L32 89V36Z" fill={stone} />
            <g fill={ink} stroke="none">
              <ellipse cx="49" cy="23" rx="6" ry="4" />
              <ellipse cx="23" cy="41" rx="3" ry="5" />
              <ellipse cx="23" cy="67" rx="3" ry="5" />
              {spare ? (
                <text x="59" y="68" fontSize="27" fill={ink} textAnchor="middle" fontWeight="bold">
                  42
                </text>
              ) : (
                (active
                  ? [
                      [44, 44],
                      [44, 60],
                      [44, 76],
                      [59, 57],
                      [74, 39],
                      [74, 55],
                      [74, 71],
                    ]
                  : [
                      [44, 44],
                      [74, 39],
                      [59, 57],
                      [44, 76],
                      [74, 71],
                    ]
                ).map(([x, y]) => <circle key={x + ':' + y} cx={x} cy={y} r="4.4" />)
              )}
            </g>
          </>
        )}
      </g>
    </svg>
  );
}
