import { dark, ink, light, range, stud, sparkle, type Drawing, type Brush } from './metal';
import s from '../Keepsake.module.css';

function wheel(p: Brush, x: number, y: number, r: number, drive = false) {
  const bezel = p(drive ? 'edge' : 'nickel'),
    lip = p(drive ? 'brass' : 'chrome');
  const teeth = 'M-3-26L-2-31H2L3-26';
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + r / 31 + ')'}>
      <circle r="25" fill="#142032" />
      <g className={drive ? s.spring : ''}>
        {range(16).map(i => (
          <path
            key={i}
            transform={'rotate(' + i * 22.5 + ')'}
            d={teeth}
            fill={lip}
            stroke={ink}
            strokeWidth="1"
          />
        ))}
        <circle r="23" stroke={bezel} strokeWidth="7" fill="none" />
        <circle r="19" stroke={ink} strokeWidth="2" fill="none" />
        <path d="M-22-8Q-18-22-3-23" stroke="#fffddd" strokeWidth="2.6" fill="none" />
        {range(5).map(i => (
          <path key={i} transform={'rotate(' + i * 72 + ')'} d="M-3-6L-2-15L-7-20H7L2-15L3-6Z" fill={bezel} />
        ))}
        <circle r="10" fill={lip} stroke={ink} strokeWidth="1.4" />
        {stud(p, 0, 0, 7, drive ? 'ruby' : 'opal')}
      </g>
    </g>
  );
}

export const cabinet: Drawing = p => {
  const plume =
    'M4-135C-16-114-49-80-53-32L-33-43L-54-22L-57 2L-41-6L-54 10L-52 39L-31 59L12 47L44 21L53-6L34 2L57-17L61-54L44-38L59-66L52-86L46-74L47-95Z';
  return (
    <g transform="translate(120 120) rotate(40)">
      <path d={plume} fill={p('edge')} stroke={ink} strokeWidth="5" />
      <path d={plume} fill={p('grain')} />
      <path
        d="M4-135L47-95M52-86L59-66L45-39M61-54L57-17L36 1M53-6L44 21L36 29"
        stroke="#e8b266"
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M4-135C-16-114-49-80-53-32M-54-22L-57 2M-54 10L-52 39"
        fill="none"
        stroke={light}
        strokeWidth="2.4"
      />
      <g stroke="#241225" strokeWidth="2.8">
        <path d="M5-129L-8-51L-43-37C-39-64-22-94 5-129Z" fill={p('turquoise')} />
        <path d="M7-124L32-89L44-93L34-46L-8-62Z" fill="#0e6271" />
        <path d="M-43-34L-4-74L0-66L-45-18L-44-27L-55-25L-30-42Z" fill={p('nickel')} />
        <path d="M2-98L26-64L32-85L38-69L29-53L56-67L45-37L1-1Z" fill={p('turquoise')} />
        <path d="M-50-21L-11-60L-15-24L-51-3Z" fill={p('turquoise')} />
        <path d="M-44 5L-11-33L-7 1L-50 28L-50 11Z" fill="#156476" />
        <path d="M50-54L36-18L-7 16L-9-28L23-59L17-37Z" fill={p('nickel')} />
        <path d="M56-43L49-17L23 5L44 0L34 19L12 38L-12 34L-5-2Z" fill={p('turquoise')} />
        <path d="M23-69L8-106L12-111L33-92L32-78Z" fill={p('edge')} />
      </g>
      <path
        d="M-9-86L-37-52M-5-70L-31-41M-15-40L-40-18M-14-19L-41 6M2-75L17-53M26-50L43-57M2-17L34-36M7 4L46-26M21 12L31 6"
        stroke="#c9fffa"
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M-46-3L-17-25L-43 3L-52 24L-8-5L-15 12L-36 30L-49 28ZM8-19L40-37L19-15L2-9ZM49-21L18 18L28 0L40-14"
        fill={p('score')}
      />
      <path
        d="M6-133Q-20-18-8 60L-11 114L-3 135L8 110L3 52Q-9-29 6-133Z"
        fill={p('brass')}
        stroke={ink}
        strokeWidth="2.7"
      />
      <path d="M-5-43Q-10 0-6 38" fill="none" stroke={light} strokeWidth="2" />
      <path d="M-2 111V131" stroke={ink} strokeWidth="2" />
      <path d="M-14 77H9V99H-14Z" fill={p('chrome')} stroke={ink} strokeWidth="2" />
      <path d="M-15 80H10M-16 96H11M-15 90H10" stroke={p('edge')} strokeWidth="4" />
      <path
        d="M-49 20L-40 42L-19 70L-8 83L4 82L37 35L33 6L10 8L0 24L-24 8Z"
        fill={p('edge')}
        stroke={ink}
        strokeWidth="3"
      />
      <path d="M-41 19L-31 47L-2 79L30 37L25 11Z" fill={p('steel')} stroke={dark} strokeWidth="3" />
      {wheel(p, -26, 25, 24)}
      {wheel(p, 17, 21, 16)}
      {wheel(p, 0, 49, 29, true)}
      {stud(p, -2, 107, 4, 'opal')}
      {sparkle(-22, -95, 12)}
      {sparkle(-23, 32, 10)}
    </g>
  );
};

function rod(p: Brush) {
  return (
    <g transform="rotate(-47)">
      <path d="M-3 4L-5-50L-3-56V-109H3V-56L5-50L3 4Z" fill={p('brass')} stroke={ink} strokeWidth="2" />
      <path d="M-6-46H6V-20H-6Z" fill={p('bronze')} stroke={ink} strokeWidth="2" />
      <path d="M-4-40V-29M-2-99V-68" stroke={light} strokeWidth="1.8" />
      <path d="M-5-94H5M-6-52H6M-6-27H6" stroke="#c18448" strokeWidth="4" />
      <path d="M-5-92H5M-6-49H6M-6-25H6" stroke="#ffe994" strokeWidth="2" />
      {stud(p, 0, -110, 10, 'ruby')}
    </g>
  );
}

export const aerial: Drawing = p => {
  const dial = 'M-69 183L-80 150Q0 100 80 150L69 183Q0 145-69 183Z';
  const broadcast = 'M-20 63Q-38 46-20 29M-34 74Q-64 46-34 18M-47 84Q-88 46-47 8';
  return (
    <g transform="translate(120)">
      <circle cy="61" r="60" fill={p('aura')} />
      <g className={s.call} stroke={light} fill="none" strokeWidth="3.5">
        <path d={broadcast} />
        <path d={broadcast} transform="scale(-1 1)" />
      </g>
      <g transform="translate(0 126)">
        {rod(p)}
        <g transform="scale(-1 1)">{rod(p)}</g>
      </g>
      <path
        d="M-7 47H7L11 86L25 122L18 146H-18L-25 122L-11 86Z"
        fill={p('brass')}
        stroke={ink}
        strokeWidth="3"
      />
      <path d="M-15 69H15V99H-15Z" fill={p('steel')} stroke={ink} strokeWidth="3" />
      {range(5).map(i => (
        <path
          key={i}
          transform={'translate(0 ' + (65 + i * 8) + ')'}
          d="M-15 0L13-4Q20-5 20 3L-18 8Q-22 1-15 0Z"
          fill={p('bronze')}
          stroke={dark}
          strokeWidth="2"
        />
      ))}
      <path d="M-17 105H17L29 118V137H-29V118Z" fill={p('brass')} stroke={ink} strokeWidth="3" />
      <path d="M-28 118L-17 105H17L28 118M-25 113H25" stroke={light} fill="none" strokeWidth="2" />
      {stud(p, 0, 46, 16, 'ruby')}
      <path
        d="M-107 146Q0 67 107 146L93 162V190H79V209H-79V190H-93V162Z"
        fill={p('edge')}
        stroke={ink}
        strokeWidth="4"
      />
      <path
        d="M-102 147Q0 73 102 147M-90 167L-83 186M88 168L81 186"
        fill="none"
        stroke={light}
        strokeWidth="2"
      />
      <path
        d="M-91 148Q0 84 91 148L77 193L52 200H-52L-77 193Z"
        fill={p('steel')}
        stroke={ink}
        strokeWidth="2"
      />
      <path d={dial} fill={p('paper')} stroke={dark} strokeWidth="3" />
      <path d={dial} fill={p('grain')} />
      <path d="M-71 154Q0 110 71 154" stroke="#b36a40" strokeWidth="1.2" fill="none" />
      <g transform="translate(0 272)" stroke="#35152b">
        {range(17).map(i => (
          <path
            key={i}
            d={i % 4 ? 'M0-139V-131' : 'M0-139V-122'}
            transform={'rotate(' + (i - 8) * 3.9 + ')'}
            strokeWidth={i % 4 ? 2 : 3.6}
          />
        ))}
      </g>
      <path d="M-64 172Q0 136 64 172" fill="none" stroke="#994651" strokeWidth="1.8" strokeDasharray="1 3" />
      <path d="M0 201L26 131L12 201Z" fill="#ca1127" stroke={ink} strokeWidth="2" />
      <path d="M-84 194H84L77 221H-77Z" fill={p('bronze')} stroke={ink} strokeWidth="3" />
      <path d="M-87 190H87V197H-87ZM-83 219H83V227H-83Z" fill={p('lip')} stroke={ink} strokeWidth="2" />
      <path d="M-53 180L-38 168H38L53 180L44 215H-44Z" fill={p('edge')} stroke={ink} strokeWidth="3" />
      <path d="M-45 182L-35 174H35L45 182L38 210H-38Z" fill="#13132c" stroke={dark} strokeWidth="2" />
      <g transform="translate(-31 182)" stroke="#ffdd8f" fill="none" strokeWidth="4">
        <path d="M0 5L5 0V20M19 0Q25 0 25 10Q25 20 19 20Q13 20 13 10Q13 0 19 0ZM32 5L37 0V20M45 20H46M52 0H65L55 20" />
      </g>
      {stud(p, -63, 202, 14, 'edge')}
      {stud(p, 63, 202, 14, 'edge')}
      {sparkle(-6, 38, 13)}
      {sparkle(-84, 46, 9)}
    </g>
  );
};
