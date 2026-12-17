import { ink, dark, light, range, stud, sparkle, type Drawing, type Brush } from './metal';
import s from '../Keepsake.module.css';

// Cut the masthead from type instead of relying on the host's serif font.
// The P in the second line came off the same block as the first.
const masthead = {
  P: 'M0 0H7Q12 0 12 5Q12 10 7 10H5V14L7 16H0L1 14V2ZM5 2V8H6Q8 8 8 5Q8 2 6 2Z',
  I: 'M0 0H6L5 2V14L6 16H0L1 14V2Z',
  G: 'M12 6L9 2Q4 0 4 8Q4 15 8 14V11L6 9H13L12 11V15Q0 20 0 8Q0-2 12 .5Z',
  E: 'M0 0H11V5L8 2H5V7H7L9 5V11L7 9H5V14H8L11 11V16H0L1 14V2Z',
  O: 'M0 8C0-3 13-3 13 8C13 19 0 19 0 8ZM4 8C4 16 9 16 9 8C9 0 4 0 4 8Z',
  N: 'M0 0H5L10 9V2L8 0H13L12 2V16H9L3 6V14L5 16H0L1 14V2Z',
  S: 'M10 0V6Q7 0 4 2Q2 4 8 7Q14 10 10 14Q7 17 0 16V10Q3 16 7 14Q9 12 3 9Q-2 6 1 2Q3-1 10 0Z',
  T: 'M0 0H12V6L9 2H8V14L10 16H2L4 14V2H3L0 6Z',
};
const leaf = 'M-87-95H79L86-88V85L78 92H-76L-87 82V54L-83 49L-87 42Z';
export const extra: Drawing = p => {
  const relief = (
    <g>
      <path d="M-65 0H19V66H-65Z" fill="#211526" />
      <circle cx="-31" cy="29" r="24" fill="#f5da91" />
      <path
        d="M-62 47V34H-56V39H-50V32H-45V29H-42V44H-26V38H-20V42H-8V27H-4V20H0V25H5V36H16V60H-61Z"
        fill="#694334"
      />
      <path
        d="M-64 59L-61 50L-49 49L-44 43Q-50 22-59 11L-38 17Q-32 20-29 31L-21 18Q-16 9-8 17L-2 21Q-14 23-14 26Q-10 37-28 46L-31 50L-24 53L-29 55L-39 50L-46 56Z"
        fill={ink}
        stroke="#f5da91"
        strokeWidth="1.5"
      />
      <path
        d="M-52 17L-34 31L-43 28L-37 38M-15 18L-14 18M-58 54L-51 52M-37 41L-31 42L-21 36"
        stroke={light}
        strokeWidth="2"
        fill="none"
      />
      <path d="M-34 48L-10 45L-9 53L-34 56Z" fill="#e8ca8e" stroke={ink} strokeWidth="1.8" />
      <path d="M-25 46L-24 55" stroke="#aa282a" strokeWidth="4" />
      <path d="M-58 60H-6M-55 63H-14M10 9H0M12 14H7" stroke="#dec28e" strokeWidth="1.1" />
    </g>
  );
  const rows =
    'M26 0H69M26 4H63M26 8H69M32 12H68M26 16H69M26 20H69M26 24H63M26 28H65M26 32H66M26 36H68M26 40H44';
  return (
    <g transform="translate(120 122) rotate(-9)">
      <path
        d="M-90-83L73-88L91-80V85L86 89L82 97H-75L-88 91Z"
        fill={p('paper')}
        stroke="#49283b"
        strokeWidth="2.5"
      />
      <path d="M-79 93H71M-84-75L81-82L87-78V71M-78 89L-65 94" stroke="#633327" fill="none" />
      <path d={leaf} fill={p('paper')} stroke="#46233a" strokeWidth="2" />
      <path d="M-84 82L-87-93H44L-26-43Z" fill={light} opacity=".42" />
      <path d="M-84-7Q-9 10 85-4V13Q30 23-85 9Z" fill={dark} opacity=".12" />
      <path d="M-76-84H76M-75-51H74M-75-47H74M-75-28H74M-74 61H69M-74 65H69" stroke={ink} strokeWidth="2" />
      <g transform="translate(-74 -77) scale(1.13 1.34)" fill={ink} fillRule="evenodd">
        <path d={masthead.P} />
        <path d={masthead.I} transform="translate(13)" />
        <path d={masthead.G} transform="translate(20)" />
        <path d={masthead.E} transform="translate(34)" />
        <path d={masthead.O} transform="translate(46)" />
        <path d={masthead.N} transform="translate(60)" />
        <path d={masthead.P} transform="translate(79)" />
        <path d={masthead.O} transform="translate(92)" />
        <path d={masthead.S} transform="translate(106)" />
        <path d={masthead.T} transform="translate(119)" />
      </g>
      <path
        d="M-71-37H-41M41-37H71M-33-37H-7M8-37H33"
        stroke="#4e2e29"
        strokeWidth="4"
        strokeDasharray="1 3 3 2 1 1"
      />
      <path d="M-6-37L0-43L6-37L0-31Z" fill="#973331" />
      <path d="M-75-23H20V53H-75Z" fill="none" stroke={ink} strokeWidth="2" />
      <g transform="translate(-5 -18)">{relief}</g>
      <path
        d={rows}
        transform="translate(0 -14)"
        fill="none"
        stroke="#382236"
        strokeWidth="2.1"
        strokeDasharray="3 2 7 1 12 3"
      />
      <path d="M26-21H69" stroke={ink} strokeWidth="5" />
      <path
        d="M-33 71H50M-32 75H61M-35 79H48"
        stroke="#2a1921"
        strokeDasharray="23 2 8 3 4 2"
        strokeWidth="2"
      />
      <path d={leaf} fill={p('grain')} opacity=".62" />
      <path
        d="M-86-10Q0-2 85-5M-68-92H24M21-80L28 50"
        stroke="#fff8dc"
        strokeWidth="1.5"
        opacity=".6"
        fill="none"
      />
      <g transform="translate(32 48) rotate(-12)" fill="none" stroke="#9b2134">
        <path d="M-50-15H50V15H-50Z" fill="#fff2bc" fillOpacity=".77" strokeWidth="3.6" />
        <path d="M-47-12H47V12H-47Z" strokeDasharray="19 3 14 2" />
        <path
          d="M-43 0H-35M-33-8H-43V8H-33M-27-8L-18 8M-18-8L-27 8M-11-8H1M-5-8V8M8 8V-8H14Q23-8 18-1L9 0L14 0L20 8M27 8L33-8H35L41 8M29 3H39"
          strokeWidth="3.6"
        />
      </g>
      <path d="M84 51L53 89L79 84Z" fill={dark} opacity=".4" />
      <path d="M86 51L58 91L84 84Z" fill={p('paper')} stroke="#6a4129" />
      <path d="M60 88L83 55" stroke={light} strokeWidth="2" />
      <g fill="#2a1624">
        <path
          d="M-60 34L-62 28L-59 28L-61 21L-65 28L-68 25L-65 31ZM-47 40L-43 32L-48 35L-51 29L-50 36L-55 36Z"
          transform="translate(-3 37)"
        />
      </g>
      {sparkle(70, 73, 9, '#fffde1')}
    </g>
  );
};

// Five birds strung on the same line, tied by the crease of each wing.
function bird(p: Brush, paint: 'paper' | 'turquoise' | 'copper' | 'moon' | 'silk') {
  const foil = p(paint);
  const body = 'M-52 23L-39 5L-58-19L-17-4L-31-48L6-18L32-38L23-3L37-19L49-16L56-6L37-7L27 15L-3 32L-31 21Z';
  return (
    <g stroke={ink} strokeWidth="2">
      <path d={body} fill={foil} stroke={light} strokeWidth="4.6" />
      <path d={body} fill="none" />
      <path d="M-39 5L-3 32L-31 21L-52 23Z" fill={p('edge')} />
      <path d="M-39 5L-17-4L-58-19Z" fill={foil} />
      <path d="M-19-3L-3 32L-39 5Z" fill={ink} opacity=".49" />
      <path d="M-17-4L-31-48L12 1L-3 32Z" fill={foil} />
      <path d="M-31-48L6-18L23-3L12 1Z" fill={light} opacity=".83" />
      <path d="M6-18L32-38L23-3Z" fill={p('edge')} />
      <path d="M12 1L23-3L27 15L-3 32Z" fill={foil} />
      <path d="M23-3L37-19L37-7L27 15Z" fill={light} opacity=".72" />
      <path d="M-26-37L-15-8L-4 19M-36 2L-21-2M29-29L11-16" stroke="#fbf7b9" opacity=".6" fill="none" />
      <path d="M37-7L41-14L53-7Z" fill={ink} />
      <path d={body} fill={p('grain')} opacity=".53" />
    </g>
  );
}
export const nightline: Drawing = p => (
  <g className={s.flight}>
    <path
      d="M26 58Q97-3 120 21Q165 22 209 54M61 46Q35 126 64 189M178 42Q210 123 173 199M120 21V97"
      stroke={p('edge')}
      fill="none"
      strokeWidth="3"
    />
    <path
      d="M43 61Q75 22 120 24Q165 22 195 54M65 46Q40 126 68 189M174 42Q201 123 169 189M123 21V97"
      stroke="#ffd88d"
      fill="none"
      strokeWidth="2"
      strokeDasharray="2 5"
    />
    {stud(p, 120, 23, 11, 'ruby')}
    {stud(p, 120, 53, 6)}
    {stud(p, 49, 111, 6, 'opal')}
    {stud(p, 191, 111, 6, 'ruby')}
    <g transform="translate(60 63) rotate(-10) scale(.8)">{bird(p, 'copper')}</g>
    <g transform="translate(177 68) rotate(10) scale(-.8 .8)">{bird(p, 'turquoise')}</g>
    <g transform="translate(62 188) rotate(-18) scale(.8)">{bird(p, 'moon')}</g>
    <g transform="translate(177 193) rotate(15) scale(-.78 .78)">{bird(p, 'silk')}</g>
    <g transform="translate(120 124) rotate(-6) scale(1.2)">{bird(p, 'paper')}</g>
    {sparkle(117, 18, 11)}
    {sparkle(78, 70, 10)}
  </g>
);

function stick(p: Brush, blue = false) {
  const shape = 'M-18 0L-10-3L-2 3L8-5L18 1V102Q0 115-18 102Z';
  return (
    <g stroke={ink} strokeWidth="2.2">
      <path d={shape} fill={blue ? p('chrome') : p('chalk')} />
      <path
        d="M-17 4L-10 8L-3 3L7 13L17 5V99L4 102L-2 99L-16 105Z"
        fill={blue ? '#37d9ff' : '#e2fbff'}
        opacity=".36"
        stroke="none"
      />
      <path
        d="M-18 0L-10-4L-2-2L7-8L18 1L12 7L3 8L-9 11L-16 7Z"
        fill={blue ? '#bdf4ff' : '#fffff6'}
        strokeWidth="1.7"
      />
      <path d={shape} fill={p('grain')} stroke="none" />
      <path d="M-12 18L-12 40M-15 63L-14 96M-9 93L-9 86M8 18L8 32" stroke="#fbffff" strokeWidth="2" />
      <path d="M-19 36Q0 44 19 36V77Q0 87-19 77Z" fill={p(blue ? 'silk' : 'steel')} />
      <path
        d="M-19 36Q0 44 19 36V43Q0 51-19 43ZM-19 70Q0 78 19 70V77Q0 87-19 77Z"
        fill={p('brass')}
        strokeWidth="1.3"
      />
      <path d="M0 47L3 56L12 59L3 62L0 72L-3 62L-12 59L-3 56Z" fill={light} strokeWidth="1.3" />
      <ellipse cy="103" rx="18" ry="6" fill={blue ? '#537aac' : '#a7c4ce'} strokeWidth="1.6" />
      <path d="M-17 102Q0 94 16 102" fill="none" stroke="#fff" opacity=".8" />
    </g>
  );
}
const treble =
  'M-4 24C-22 18-18-5-1-9C28-16 31 33 3 37C-19 42-44 20-27-5C-11-26 29-43 7-69C-26-56 8 13 10 47Q11 71-10 62L-12 54';
export const encore: Drawing = p => (
  <g>
    <circle cx="108" cy="104" r="103" fill={p('pool')} opacity=".46" />
    {range(5).map(i => (
      <path
        key={i}
        d="M19 57C76 26 142 99 217 48"
        transform={'translate(0 ' + i * 15 + ')'}
        fill="none"
        stroke="#afdcef"
        strokeWidth="2"
        strokeDasharray="14 1 11 1 6 2 18"
        opacity={0.42 + i * 0.1}
      />
    ))}
    <g transform="translate(63 83) rotate(-9)" stroke="#e0f8ff" fill="none" strokeWidth="7">
      <path d={treble} />
      <path d={treble} strokeWidth="1.2" transform="translate(5 2)" strokeDasharray="11 2 14 2 4 3" />
      <circle cx="-9" cy="55" r="5" fill="#c8e8ff" />
    </g>
    <g className={s.flight}>
      <path d="M112 67V32L143 21V61M179 98V54L207 42V86" fill="none" stroke="#e2fafe" strokeWidth="5.8" />
      <path d="M112 39L143 28M179 61L207 49" fill="none" stroke="#e2fafe" strokeWidth="5.6" />
      <path d="M135 131V95Q136 107 153 107" stroke={light} fill="none" strokeWidth="5.5" />
      {[
        [105, 68],
        [136, 61],
        [128, 128],
        [172, 98],
        [200, 86],
      ].map(([x, y], i) => (
        <ellipse
          key={i}
          cx={x}
          cy={y}
          transform={'rotate(-24 ' + x + ' ' + y + ')'}
          rx="11"
          ry="7.5"
          fill={i === 2 ? light : '#eefbff'}
        />
      ))}
    </g>
    <g transform="translate(199 167) rotate(66) scale(.84)">{stick(p, true)}</g>
    <g transform="translate(130 158) rotate(71)">{stick(p)}</g>
    <path
      d="M149 139L157 141L156 153L145 149ZM167 149L169 144L179 145L171 151ZM202 133L216 125L212 143L205 142ZM79 207L98 204L96 219L84 217Z"
      fill={p('chalk')}
      stroke="#45628c"
      strokeWidth="2"
    />
    <path
      d="M97 36L100 29L176 17M35 133L26 129M106 150L116 146L142 142L176 139L183 127L218 121L224 155L211 189L183 204L99 227L33 216L19 175L36 154L95 151L140 134L216 137"
      stroke="#e7f8ff"
      strokeWidth="3.2"
      strokeDasharray=".4 11 .8 9 1 7 .7 23"
      fill="none"
      opacity=".65"
    />
    <path
      d="M74 24L39 19L25 37L36 89L16 140L101 130L146 16L194 24L156 160L114 150L223 116L208 186L145 213L104 208L86 230L47 219L38 168L94 143L104 155L222 126"
      stroke="#b6edff"
      strokeWidth="2"
      strokeDasharray="1 5 .8 4 2 6 .8 10 2 11"
      fill="none"
      opacity=".7"
    />
    {sparkle(164, 27, 13)}
    {sparkle(148, 142, 13, '#d7fcff')}
  </g>
);
