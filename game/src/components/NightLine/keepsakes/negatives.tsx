import type { ReactNode } from 'react';
import { ink, range, sparkle, type Drawing, type Brush } from './metal';
import s from '../Keepsake.module.css';

// The tarnished emulsion and sweep of the lens run underneath the film edge.
// Punch the sprockets all the way through, so the felt underneath shows through.
function negative(p: Brush, n: 0 | 1 | 2, plate: ReactNode) {
  const [glint, base, black] = [
    ['#baf7ff', '#74c9ed', '#122448'],
    ['#ffdfa2', '#ed6046', '#40102a'],
    ['#fff6a4', '#dda543', '#342139'],
  ][n];
  const holes = range(11)
    .map(i => 'M' + (i * 18 - 94) + '-86h8v10h-8Zm0 162h8v10h-8Z')
    .join('');
  const rim = 'M-99-93H104V84L98 92H-104V-88Z' + holes + 'M-92-70H92V70H-92Z';
  return (
    <g transform={'translate(120 120) rotate(' + [-9, 8, -6][n] + ')'}>
      <g transform={n ? 'rotate(90)' : ''}>
        <path d="M-92-70H92V70H-92Z" fill={black} />
        <path d="M-92-70H92V70H-92Z" fill={p('grain')} />
      </g>
      <g className={s.veil} transform={n ? 'translate(-70 -92)' : 'translate(-92 -70)'}>
        {plate}
      </g>
      <g transform={n ? 'rotate(90)' : ''}>
        <path d={rim} fill={black} fillRule="evenodd" stroke={base} strokeWidth="1.15" />
        <path d={rim} fill={p('grain')} fillRule="evenodd" opacity=".6" />
        <path
          d="M-104 84V-88L-99-93H104M-101-46V-73M-92 67V-70H-5M-65 70H92V51"
          fill="none"
          stroke={glint}
          strokeWidth="1.7"
        />
        <path d="M-98-24v90M98-68v35M98 45v26" stroke={base} strokeDasharray="1 4" strokeWidth="4" />
        <path d="M-101-30L-98-35-95-30ZM97 37L101 32H94Z" fill={glint} />
        <path d="M-96-74H84M-75 74H98" stroke={base} strokeDasharray="7 2 9 17 70 5 5 1" />
        <g stroke={glint} strokeWidth="1.6">
          {range(n + 1).map(i => (
            <path key={i} d="M94 0h7" transform={'translate(0 ' + (10 - i * 6) + ')'} />
          ))}
        </g>
        <path d="M-90 69V40L58-68H90V-49L-73 69ZM-92 7L9-68H32L-92 21Z" fill="#fffde4" opacity=".11" />
        <path
          d="M-83-62H-21M-74-59H-61M-87 57L-85-32M64-67L50-16M76-63L35 35M-61 66H21"
          stroke={glint}
          fill="none"
          opacity=".65"
          strokeWidth=".65"
        />
        {sparkle(-92, -68, 10, glint)}
      </g>
    </g>
  );
}

const skyline =
  'M0 62L0 40H15V48H25V38H31V49H42V20H46V15H49V6L52 16H56V25H59V46H70V38H82V44H86V59H100V40H113V47H118V24H122V20H127L131 32V51H135V39H153V45H158V30H167V22H172V34H184V99H0Z';
export const silver: Drawing = p => {
  const birds = (
    <g>
      <path
        d="M0 112V47Q25 22 45 41Q51 46 50 51L65 60L46 62Q33 66 45 79Q62 103 38 121L40 133H25L18 115L0 124"
        fill="#122447"
        stroke="#c3ffff"
        strokeWidth="2.5"
      />
      <path
        d="M60 59L44 58L48 51ZM15 42Q29 37 42 43Q29 38 22 51L20 68L13 57ZM24 83Q48 117 12 108C30 101 19 83 5 81Z"
        fill="#93e7fb"
      />
      <circle cx="38" cy="49" r="4" fill="#eeffea" />
      <circle cx="39" cy="49" r="2.4" fill={ink} />
      <path
        d="M8 66Q24 84 39 70M11 72Q21 85 40 76M9 84Q25 95 9 104"
        stroke="#77ceee"
        fill="none"
        strokeWidth="2"
      />
      <path d="M67 83V57H63V47H61L67 39L73 47H71V57H68V83Z" fill="#142643" stroke="#caffff" />
      <path d="M64 49H70L69 56H65Z" fill="#ebffff" />
      {sparkle(67, 52, 12, '#d6ffff')}
    </g>
  );
  return negative(
    p,
    0,
    <>
      <path d="M0 0H184V140H0Z" fill={p('moon')} />
      <circle cx="90" cy="28" r="22" fill="#ecfff9" />
      <path d={skyline} fill="#235388" />
      <path
        d="M28 60H65M54 50H49V30M124 34V52M138 47H152M77 54V67M106 50V70"
        stroke="#a7f5ff"
        strokeWidth="3"
        strokeDasharray="1 4"
        fill="none"
      />
      <path d="M0 81Q33 62 72 72L92 68L110 73Q159 57 184 77V140H0Z" fill="#0b1640" />
      <path d="M20 123L61 80H123L165 123Z" fill="#defcff" stroke="#ade6f9" strokeWidth="2" />
      {range(4).map(i => {
        const row = [80, 87, 96, 108, 123],
          y = row[i],
          yy = row[i + 1];
        const points = (x: number, t: number) => 92 + ((x - 3) * (31 + (t - 80) * 0.94)) / 3 + ' ' + t;
        return (
          <path
            key={i}
            d={range(3)
              .map(j => {
                const x = j * 2 + (i % 2);
                return (
                  'M' +
                  points(x, y) +
                  'L' +
                  points(x + 1, y) +
                  ' ' +
                  points(x + 1, yy) +
                  ' ' +
                  points(x, yy) +
                  'Z'
                );
              })
              .join('')}
            fill="#18446b"
          />
        );
      })}
      <path
        d="M72 92L77 87V83L81 80Q91 72 92 62L85 65L78 74L72 69L82 53L81 46L88 50Q121 47 105 82L110 88V93Z"
        fill="#e6ffff"
        stroke="#081536"
        strokeWidth="3"
      />
      <path d="M93 54Q113 59 101 79H92Q102 65 93 54Z" fill="#276da3" />
      <circle cx="85" cy="58" r="2.2" fill={ink} />
      <path d="M79 87H106" stroke="#4474a7" strokeWidth="3" />
      {birds}
      <g transform="translate(184) scale(-1 1)">{birds}</g>
      <path d="M0 133H184M16 129H165" stroke="#84dbff" strokeWidth="2" />
    </>,
  );
};

const portrait =
  'M0 178Q2 149 27 129Q43 110 34 79C30 42 87 35 102 66L109 81L135 98L99 99Q84 104 92 115C102 123 147 140 140 168V184H0Z';
function courier(p: Brush, crown = false) {
  const [white, wash, base, deep] = crown
    ? ['#fff4b4', '#ebae55', '#9c5f3e', '#183447']
    : ['#ffdfaa', '#ff8354', '#ac3238', '#45112d'];
  return (
    <>
      <path d="M0 0H140V184H0Z" fill={p(crown ? 'dawn' : 'ember')} />
      <circle cx="75" cy="82" r="57" stroke={white} strokeWidth="2" fill="none" />
      <circle cx="75" cy="82" r="50" stroke={white} strokeWidth="5" strokeDasharray="1 6" fill="none" />
      <path d="M0 83V113H9V97H23V143H103V120H113V110H116V101H122V115H129V103H140V184H0Z" fill={base} />
      <path d={portrait} fill={deep} stroke={white} strokeWidth="3" />
      <path
        d="M42 86C45 40 90 52 102 77Q75 63 66 84Q47 88 59 106L46 101L52 124L44 116L37 134L35 125Q47 105 42 86"
        fill={wash}
      />
      <path d="M50 71Q67 42 95 71Q63 55 49 100Z" fill={white} />
      <path d="M60 95Q72 103 91 91Q73 116 60 95Z" fill={base} />
      <circle cx="84" cy="82" r="11" fill={white} />
      <circle cx="84" cy="82" r="7" fill={deep} />
      <circle cx="81" cy="79" r="2.7" fill={white} />
      <path d="M103 89L97 83Q95 77 101 76L111 84L134 97L101 94Z" fill={white} />
      <path
        d="M71 128Q107 158 127 151L112 161L125 164Q85 178 71 128ZM6 172Q39 128 77 159Q45 143 38 166Q28 154 6 172Z"
        fill={base}
      />
      <path
        d="M29 135L20 155L43 135M51 126L51 147L61 132M63 118L66 136L74 122M73 111L78 128L84 113M40 171Q57 152 75 166M86 170L94 180L111 173"
        fill="none"
        stroke={wash}
        strokeWidth="2.6"
      />
      <path
        d="M4 178Q34 148 66 176M49 92L54 82M54 110L58 120M62 106L66 112M70 110L75 116"
        stroke={white}
        strokeWidth="2"
        fill="none"
      />
      <path d={portrait} fill={p('grain')} opacity=".64" />
    </>
  );
}
export const ember: Drawing = p =>
  negative(
    p,
    1,
    <>
      {courier(p)}
      {[
        [34, 31, -24, 1],
        [115, 24, 24, 0.65],
        [13, 91, -10, 0.67],
        [100, 49, 27, 0.34],
      ].map(([x, y, r, v], i) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + v + ')'}>
          <path
            d="M0 16L-18 5L-14 3L-17-5L-7 0L-8-12L-4-8L0-20L4-8L8-12L6 0L16-5L13 3L17 6L4 13L8 18Z"
            fill="#ffcc86"
            stroke="#572138"
            strokeWidth="2"
          />
          <path d="M0-7Q-2 15 6 24M-10 2L0 10L10 5" stroke="#a23334" fill="none" strokeWidth="2.6" />
        </g>
      ))}
      <g transform="translate(120 97) rotate(12) scale(.93)">
        <path d="M-33 0H20V36H-33Z" fill="#ffe7b2" stroke="#491024" strokeWidth="3" />
        <path d="M-33 36L-6 14L19 36M-33 0L-6 23L19 0" fill="#ffdfae" stroke="#7e2330" strokeWidth="2" />
        <circle cx="-6" cy="21" r="6" fill="#bc2928" stroke="#490e23" />
        <circle cx="-7" cy="20" r="3" fill="none" stroke="#ffd788" />
      </g>
    </>,
  );
export const gilt: Drawing = p =>
  negative(
    p,
    2,
    <g transform="translate(140) scale(-1 1)">
      {courier(p, true)}
      <g transform="translate(68 53) rotate(-7)">
        <path
          d="M-36 5L-47-33L-31-19V-30L-21-24L-15-17V-33H-8V-39L-2-49L4-39V-32H10V-17L18-25L23-19L27-28H32L42-38L32 5Z"
          fill="#203149"
          stroke="#fff7b2"
          strokeWidth="2"
        />
        <path d="M-30-5L-40-26L-20-8L-5-36L9-8L34-26L28-6L1-3L-4 1L-8-4Z" fill="#ffde6a" />
        <path d="M-34 5Q0 0 33 7V16Q0 11-34 15Z" fill="#ffda72" stroke={ink} strokeWidth="2" />
        <path d="M-29 9H27" stroke="#5e3741" strokeWidth="3" strokeDasharray="1 5" />
        <path d="M-11 7L-3-4L6 7L-3 19Z" fill="#213a45" stroke="#fff5a7" strokeWidth="2" />
        <path d="M-3 0L1 8L-4 12Z" fill="#ffe196" />
        {sparkle(31, -25, 16)}
      </g>
      <path
        d="M64 126Q77 147 99 139Q101 151 122 156"
        stroke="#ffe078"
        fill="none"
        strokeWidth="5"
        strokeDasharray="1 5"
      />
      <path d="M95 127L110 146L95 164L81 146Z" fill="#203149" stroke="#fff7b2" strokeWidth="3" />
      <path d="M94 136L103 146L92 155Z" fill="#ffe263" />
    </g>,
  );
