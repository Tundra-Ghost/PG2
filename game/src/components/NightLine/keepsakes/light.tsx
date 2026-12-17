import { dark, ink, light, range, stud, sparkle, type Drawing, type Brush } from './metal';
import s from '../Keepsake.module.css';

// Both lamps are descendants of the park table light. They share the hanging
// ring and chimney, but the last train uses wire guards and an electric arc.
function cap(p: Brush, cold = false) {
  const rim = p(cold ? 'nickel' : 'edge');
  return (
    <g fill={p(cold ? 'chrome' : 'brass')} stroke={ink} strokeWidth="2.5">
      <circle cy="22" r="13" fill="none" strokeWidth="11" />
      <circle cy="22" r="13" fill="none" stroke={rim} strokeWidth="7" />
      <path d="M-25 49L-22 32L-14 28H14L22 32L25 49Z" />
      <path d="M-24 35Q0 30 24 35" fill="none" stroke={rim} strokeWidth="4" />
      {range(7).map(i => (
        <path key={i} transform={'translate(' + (i - 3) * 6 + ' 38)'} d="M0 1V6" strokeWidth="3" />
      ))}
      <path d="M-28 48H28L31 55H-31Z" fill={p(cold ? 'slat' : 'lip')} />
    </g>
  );
}

export const east: Drawing = p => {
  const panes = 'M-54 88H54L41 177H-41Z';
  const frame = 'M-55 88L-42 177M-28 88L-23 177M28 88L23 177M55 88L42 177';
  const roof = 'M-70 83L-27 52H27L70 83Z';
  return (
    <g transform="translate(120)">
      <circle cy="127" r="112" fill={p('aura')} />
      <path d="M-58 89L-68 155L-46 177M58 89L68 155L46 177" stroke={dark} strokeWidth="10" fill="none" />
      <path d="M-58 89L-68 155L-46 177M58 89L68 155L46 177" stroke={p('brass')} strokeWidth="5" fill="none" />
      <path d={panes} fill="#fc5222" stroke={ink} strokeWidth="4" />
      <g className={s.pilot}>
        <path d={panes} fill={p('amber')} />
        <path d="M-27 89L-22 178H22L27 89Z" fill="#ffed84" />
        <path
          d="M0 164C-25 157-10 133-11 127C-12 140-6 133-5 129Q4 114 2 103C8 111 8 129 13 135C26 156 9 161 0 164Z"
          fill="white"
        />
        <path d="M-17 149L-21 113L-14 100L-12 109Z" fill="white" opacity=".7" />
        <path d="M-52 107L-36 89H1L-47 144ZM26 134L48 113V128L26 150Z" fill="#fff9da" opacity=".49" />
      </g>
      <path d="M-53 89L-42 124L-28 94Q0 70 28 94L42 124L53 89Z" fill="#95332b" opacity=".8" />
      <path d="M-13 175L-8 160H8L13 175Z" fill={p('bronze')} />
      <path d={frame} stroke={dark} strokeWidth="9" />
      <path d={frame} stroke={p('brass')} strokeWidth="5" />
      <path d="M-55 88L-42 177M-29 88L-24 177M-65 149L-61 118" stroke={light} strokeWidth="2" />
      <path
        d="M-41 152L-50 133L-42 114L-32 133ZM41 152L50 133L42 114L32 133Z"
        fill="none"
        stroke={dark}
        strokeWidth="2.5"
      />
      <path d={roof} stroke={ink} strokeWidth="4" fill={p('bronze')} />
      <path d={roof} fill={p('grain')} />
      <path d="M-63 81L-30 55H-17L-38 81ZM52 81L26 55H15L38 81Z" fill={p('edge')} />
      <path d="M-37 81L-13 55H13L37 81Z" fill={p('brass')} stroke={dark} strokeWidth="2" />
      {[-1, 0, 1].map(i => (
        <path
          key={i}
          fill={dark}
          d="M-6 7V0L0-7L6 0V7Z"
          transform={'translate(' + i * 15 + ' 72) scale(1 ' + (i ? 0.63 : 1.32) + ')'}
        />
      ))}
      {cap(p)}
      <path d="M-75 81H75L70 91H-70Z" fill={p('lip')} stroke={ink} strokeWidth="3" />
      <path d="M-67 94H67M-67 80H62" stroke="#ffc971" strokeWidth="2" />
      <path d="M-39 183L-58 211H58L39 183Z" fill={p('bronze')} stroke={ink} strokeWidth="4" />
      <path d="M-43 184L-56 208H57L43 184Z" fill={p('grain')} />
      <path
        d="M-50 174H50V184H-50ZM-54 202H54V208H-54ZM-60 209H60L70 219V226H-70V219Z"
        fill={p('lip')}
        stroke={ink}
        strokeWidth="2.5"
      />
      <path d="M-61 218H63" stroke="#fddb8c" strokeWidth="2" />
      <path d="M-36 193H36" stroke={dark} strokeWidth="6" strokeDasharray="1 8" />
      {stud(p, 0, 191, 12, 'ruby')}
      {sparkle(-56, 81, 15)}
    </g>
  );
};

export const west: Drawing = p => {
  const panes = 'M-45 83H45C44 113 81 151 34 181H-34C-81 151-44 113-45 83Z';
  const wire = 'M-48 91L44 165M48 91L-44 165M-60 142Q0 155 60 142';
  const brace = 'M-43 65C-81 77-67 125-72 142Q-75 164-46 186M43 65C81 77 67 125 72 142Q75 164 46 186';
  return (
    <g transform="translate(120)">
      <circle cy="120" r="117" fill={p('pool')} />
      <path d={brace} stroke={ink} strokeWidth="17" fill="none" />
      <path d={brace} stroke={p('chrome')} strokeWidth="12" fill="none" />
      <path d="M-72 108Q-70 79-57 76M66 144Q65 168 50 175" stroke="#c0effe" strokeWidth="2.5" fill="none" />
      <path d={panes} fill="#1450ce" stroke={ink} strokeWidth="4" />
      <g className={s.pilot}>
        <path d={panes} fill={p('blue')} />
        <path
          d="M-40 99C-40 125-65 153-28 172Q-44 150-34 122L-33 99ZM34 164Q58 146 38 106Q47 142 34 164Z"
          fill="#d4f8ff"
          opacity=".78"
        />
        <path d="M-47 121L-9 87H17L-51 149ZM-44 158L26 88H38L-37 163Z" fill="#fcfffc" opacity=".26" />
        <ellipse cy="127" rx="30" ry="40" fill="#b3fdff" opacity=".6" />
      </g>
      <path
        d="M-20 183L-10 164L-7 132H7L10 164L20 183Z"
        fill={p('chrome')}
        stroke="#204084"
        strokeWidth="2"
      />
      <path d="M-42 84Q0 102 42 84M-42 176Q0 190 42 176" stroke={ink} strokeWidth="5" fill="none" />
      <path d={wire} stroke="#16234b" strokeWidth="5.5" fill="none" />
      <path d={wire} stroke={p('nickel')} strokeWidth="2.6" fill="none" />
      <path
        d="M0 88Q3 125 31 127Q3 129 0 165Q-3 129-31 127Q-3 125 0 88Z"
        fill="white"
        stroke="#77e6fa"
        strokeWidth="2"
      />
      <path d="M-56 71L-32 52H32L56 71Z" fill={p('chrome')} stroke={ink} strokeWidth="3" />
      <path d="M-51 69L-30 55H30L51 69Z" fill={p('score')} />
      {cap(p, true)}
      <path d="M-59 66H59L65 76H-65ZM-50 76H50V86H-50Z" fill={p('slat')} stroke={ink} strokeWidth="2.5" />
      <path d="M-44 75H44" stroke="#fff8e4" strokeWidth="2" />
      <path
        d="M-49 184L-62 211L-56 223H56L62 211L49 184Z"
        fill={p('chrome')}
        stroke={ink}
        strokeWidth="3.5"
      />
      <path d="M-48 182H48L58 209H-58Z" fill={p('grain')} opacity=".64" />
      <path d="M-53 176H53V186H-53ZM-62 210H62V218H-62Z" fill={p('slat')} stroke={ink} strokeWidth="2.5" />
      <path d="M-42 198H38" stroke="#0e1534" strokeWidth="9" strokeDasharray="1 12" />
      <path d="M-21 200L0 180L21 200L0 219Z" fill={p('edge')} stroke={ink} strokeWidth="3" />
      <path d="M-13 198L0 187L13 198L0 210Z" fill={p('blue')} stroke={ink} strokeWidth="2" />
      {stud(p, -54, 76, 5, 'blue')}
      {stud(p, 54, 76, 5, 'blue')}
      {sparkle(0, 127, 21, '#f4ffff')}
      {sparkle(-55, 76, 12, '#e8ffff')}
    </g>
  );
};

export const windowGlass: Drawing = p => {
  const horse =
    'M63 184L70 159L98 124L105 98L87 104L65 131L41 124L31 106L64 56L59 18L83 35L101 9L111 30L138 25L175 51L164 54L195 82L183 86L208 122L196 122L206 160L190 153L193 183Z';
  return (
    <g stroke="#100f29" strokeWidth="3">
      <path d={horse} fill={p('beam')} stroke="#fff4bd" strokeWidth="7" />
      <path d={horse} fill="none" />
      <path
        d="M111 30L138 25L175 51L164 54L195 82L183 86L208 122L196 122L206 160L190 153L170 119L151 66Z"
        fill={p('edge')}
      />
      <path
        d="M117 34L153 54L183 86L152 69L170 104L183 86L196 122L182 119L198 149L174 127L164 90L148 68Z"
        fill="#ffdf77"
      />
      <path d="M116 33L138 27L164 50L139 44Z" fill="#ffb224" />
      <path d="M64 56L59 18L83 35L101 9L111 30L82 53L97 67L64 78L31 106L45 83Z" fill={p('turquoise')} />
      <path d="M83 35L64 56L67 34ZM86 41L100 19L95 41Z" fill="#faffda" />
      <path d="M63 55L80 53L68 69L60 65Z" fill="#ffd95c" />
      <path d="M31 106L58 95L69 110L65 131L41 124Z" fill={p('moon')} />
      <path d="M41 124L53 112L69 110M58 95L64 78L78 88L87 104L69 110L63 118L49 118" fill="none" />
      <path d="M43 106L52 102L48 108Z" fill={ink} />
      <path d="M97 67L79 53L111 30L148 68L118 61L105 98L86 104L78 88Z" fill={p('turquoise')} />
      <path d="M79 53L111 30L118 61L95 48Z" fill="#87f6ff" />
      <path d="M78 88L111 72L94 93Z" fill="#1f7db9" />
      <path d="M148 68L164 90L174 127L193 159L179 183L151 145L120 124L105 98L118 61Z" fill={p('beam')} />
      <path d="M131 80L147 69L165 110L156 120L128 114Z" fill="#67e8de" />
      <path
        d="M120 124L98 124L70 159L63 184L95 173L111 182L128 161L165 183L177 168L151 145Z"
        fill={p('turquoise')}
      />
      <path d="M86 183L102 154L119 150L131 171L110 183Z" fill="#3064b2" />
      <path d="M69 160Q112 144 105 98L118 62L129 86Q132 139 66 176Z" fill={p('edge')} />
      <path d="M116 72L119 103L116 116L87 149L111 109Z" fill="#ffe272" stroke="none" />
      <path d="M116 111L124 118M130 98L113 82" fill="none" />
      <path d="M97 41L113 55L100 53L81 66L90 52Z" fill="#ecfffd" stroke="none" opacity=".58" />
      <path d={horse} fill={p('grain')} opacity=".7" />
      {/* The tiny king from the original window is still riding in the glass. */}
      <g transform="translate(141 144)">
        <path d="M-27-14L0-30L27-14V13L0 29L-27 13Z" fill={p('edge')} />
        <path d="M-21-10L0-24L21-10V11L0 23L-21 11Z" fill="#192450" strokeWidth="2" />
        <path d="M-14-5L-7-8C-6-15 3-13 3-6L1-2L13 4L17 12L9 9Q-7 18-8 2L-6-3Z" stroke="none" fill={light} />
        <path d="M-9-16L-5-14L-3-19L0-14L4-16L2-12H-7Z" fill="#ffce51" stroke="none" />
        <circle cx="-4" cy="-7" r="1.4" fill={ink} stroke="none" />
        <path d="M-2 1Q4 0 10 6Q0 9-2 1Z" stroke="none" fill="#d3913c" />
      </g>
      <path
        d="M65 179H191L208 205L200 221H48L41 205Z"
        fill={p('turquoise')}
        stroke="#ffec9c"
        strokeWidth="6"
      />
      <path d="M65 179H191L208 205L200 221H48L41 205Z" fill="none" />
      <path d="M65 179H191L197 188H57ZM42 207H206L200 221H48Z" fill={p('edge')} />
      {range(6).map(i => (
        <path
          key={i}
          d="M0 198L13 188L26 198L13 207Z"
          transform={'translate(' + (47 + i * 26) + ')'}
          fill={p(i % 2 ? 'blue' : 'moon')}
        />
      ))}
      <path d="M55 211H129M71 182H167M65 57L36 103M62 31L64 43" stroke="#fffde2" strokeWidth="2" />
      <g stroke="none">
        {sparkle(61, 27, 16)}
        {sparkle(56, 210, 10)}
      </g>
    </g>
  );
};
