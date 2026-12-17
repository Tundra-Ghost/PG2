import { ink, dark, light, range, stud, sparkle, type Drawing } from './metal';
import s from '../Keepsake.module.css';

// The enamel zeros and right-hand rip line echo the transfer on the park table.
export const ticket: Drawing = p => {
  const die =
    'M23 64H217L223 70V105C203 105 203 135 223 135V170L217 176H23L17 170V135C37 135 37 105 17 105V70Z';
  return (
    <g transform="rotate(-22 120 120)">
      <path d={die} transform="translate(0 6)" fill={p('bronze')} stroke={ink} strokeWidth="4" />
      <path d={die} fill={p('edge')} stroke="#ffdfa1" strokeWidth="1.4" />
      <path d={die} fill={p('grain')} />
      <path
        d="M26 70H215V101Q190 120 215 139V170H26V139Q51 120 26 101Z"
        fill={p('paper')}
        stroke={dark}
        strokeWidth="2.2"
      />
      <path d="M37 74H173V166H37V139Q55 120 37 101Z" fill="#351426" stroke="#7d431e" strokeWidth="2" />
      <path d="M42 80H167V160H42V139Q58 120 42 101Z" fill={p('steel')} stroke={p('edge')} strokeWidth="2" />
      <path d="M42 80H167V160H42V139Q58 120 42 101Z" fill={p('score')} />
      {[0, 1].map(n => (
        <g key={n} transform={n ? 'translate(0 240) scale(1 -1)' : ''}>
          <path
            d="M47 84L57 92H90L106 86 122 92H151L161 84M51 84H96L76 88H60ZM116 84H159L150 88H130Z"
            stroke={p('lip')}
            fill="#a26536"
            strokeWidth="1.35"
          />
          <path
            d="M54 99L74 121 55 116 58 107 65 114Z M157 99L137 121 156 116 153 107 146 114Z"
            fill={p('edge')}
            stroke={ink}
          />
          <path d="M104 105L107 90 111 105 107 116Z" fill="#ecc08b" />
        </g>
      ))}
      {[85, 129].map(x => (
        <g key={x} transform={'translate(' + x + ' 120)'}>
          <ellipse rx="22" ry="31" fill={p('edge')} stroke={ink} strokeWidth="3" />
          <ellipse rx="18" ry="27" fill={p('opal')} stroke={dark} strokeWidth="2" />
          <ellipse rx="10" ry="19" fill="#120f29" stroke="#93fff6" strokeWidth="1.6" />
          <path d="M-15-7Q-10-31 4-23" stroke="#cdfff9" strokeWidth="3" fill="none" />
          <path d="M4 25Q15 22 16 7" stroke="#64dbd7" strokeWidth="2" fill="none" />
        </g>
      ))}
      <path d="M179 69V171" stroke="#562225" strokeWidth="3" strokeDasharray="5 6" />
      <g fill="#7b3925">
        <path
          d="M192 91L187 104V134L192 148 197 134V104ZM193 111L199 120 193 129 187 120Z"
          fillRule="evenodd"
        />
        <path d="M185 81H207M185 158H207" stroke="#822723" strokeWidth="2" />
        <path d="M205 90V103M205 139V151" stroke={ink} strokeWidth="3" strokeDasharray="1 4" />
      </g>
      {[
        [28, 77],
        [28, 164],
        [207, 77],
        [207, 164],
        [106, 83],
        [106, 157],
      ].map(([x, y], i) => (
        <g key={i}>{stud(p, x, y, 4.5, i > 3 ? 'opal' : 'brass')}</g>
      ))}
      <path d="M21 69L26 65H167M18 103V75" fill="none" stroke={light} strokeWidth="2" />
      {sparkle(66, 102, 11)}
    </g>
  );
};

export const fare: Drawing = p => {
  const disc = 'M0-101A101 101 0 1 0 .01-101Z';
  const ports = range(5).map(i => 'rotate(' + i * 72 + ')');
  const holes = range(5)
    .filter(i => i !== 1)
    .map(i => {
      const x = Math.sin(i * Math.PI * 0.4) * 81;
      const y = -Math.cos(i * Math.PI * 0.4) * 81;
      return 'M' + (x - 10) + ' ' + y + 'a10 10 0 1 0 20 0a10 10 0 1 0-20 0Z';
    })
    .join('');
  const figures =
    'M-44-21L-22-35H-15V20L-6 27V32H-44V27L-33 20V-17L-44-13ZM3-23Q14-39 33-32C49-28 47-7 32-3C55 1 49 32 25 33Q10 35 1 24L8 14Q16 26 24 22C36 15 28 1 13 5V-7C30-8 29-22 21-23Q13-23 8-16Z';
  return (
    <g transform="translate(120 119) rotate(-10)">
      <path
        d={disc + holes}
        fill={p('bronze')}
        fillRule="evenodd"
        transform="translate(0 7)"
        stroke={ink}
        strokeWidth="3"
      />
      <path d={disc + holes} fill={p('edge')} fillRule="evenodd" stroke="#ffcd74" strokeWidth="2" />
      <path d={disc + holes} fill={p('grain')} fillRule="evenodd" />
      <circle r="98" stroke={ink} strokeWidth="1.2" fill="none" />
      <circle r="96" stroke="#7f451d" strokeWidth="3" strokeDasharray="1 4" fill="none" />
      {ports.map((rot, i) => (
        <g key={i} transform={rot}>
          <g transform="rotate(36)">
            <path
              d="M0-93L9-82 31-86 17-77 26-76 6-72 0-67-6-72-26-76-17-77-31-86-9-82Z"
              fill={p('bronze')}
              stroke="#683724"
              strokeWidth="1.2"
            />
            <path
              d="M-19-82L-6-78 0-89 6-78 19-82M-8-75L0-72 8-75"
              fill="none"
              stroke="#fff0ad"
              strokeWidth="1.5"
            />
            {stud(p, 0, -80, 4, 'ruby')}
          </g>
          <circle cy="-81" r="13" stroke={ink} strokeWidth="1.5" fill="none" />
          <circle cy="-81" r="11" stroke="#ffe99a" strokeWidth="2" fill="none" />
          <path d="M-9-81A9 9 0 0 1 9-81" fill="none" stroke={dark} strokeWidth="3" />
          {i === 1 && (
            <g>
              {stud(p, 0, -81, 11, 'ruby')}
              <path d="M-2-85V-77M2-85V-77" stroke={light} strokeWidth="1.8" />
            </g>
          )}
        </g>
      ))}
      <circle r="66" fill={p('edge')} stroke={ink} strokeWidth="2" />
      <circle r="60" fill={p('silk')} stroke={light} strokeWidth="1.5" />
      <circle r="58" fill={p('score')} />
      <circle r="54" stroke="#fa9a61" strokeWidth="3" strokeDasharray="1 5" fill="none" />
      <path d={figures} fill={dark} stroke={ink} transform="translate(1 3)" strokeWidth="3" />
      <path d={figures} fill={p('edge')} stroke="#ffe69b" strokeWidth="1.5" />
      <path d="M-18-42H18M-18 42H18" stroke="#ffba6a" strokeWidth="2" />
      {sparkle(-64, -75, 14)}
    </g>
  );
};

export const signal: Drawing = p => {
  const shaft = 'M-10-36H10V107L0 122-10 107Z';
  const bit = 'M5 48H55V65H44V76H55V103H43V91H34V103H20V89H5Z';
  return (
    <g transform="translate(120 120) rotate(43)">
      <path d={shaft + bit} fill={dark} transform="translate(4 2)" stroke={ink} strokeWidth="4" />
      <path d={bit} fill={p('edge')} stroke={ink} strokeWidth="3" />
      <path d="M16 55H50M16 65H39V79H48M23 94V80H34" stroke="#74391d" strokeWidth="3" fill="none" />
      <path d="M14 51H52V59M17 62H42M25 100H31" stroke="#fff2a5" strokeWidth="2" fill="none" />
      <path d={shaft} fill={p('brass')} stroke={ink} strokeWidth="3" />
      <path d="M-5 16V105" stroke={light} strokeWidth="1.7" />
      <path d="M4 4V109" stroke={dark} strokeWidth="1.4" />
      {[-21, -8, 1, 32, 40, 98, 106].map((y, i) => (
        <rect
          key={y}
          x={i === 1 ? -18 : -14}
          y={y}
          width={i === 1 ? 36 : 28}
          height={i === 1 ? 10 : 6}
          rx="3"
          fill={p('lip')}
          stroke={ink}
          strokeWidth="1.8"
        />
      ))}
      <g transform="translate(0 -73)">
        <path d="M0-62L15-46 8-32H-8L-15-46Z" fill={p('brass')} stroke={ink} strokeWidth="2.5" />
        <circle r="52" fill="none" stroke={ink} strokeWidth="13" />
        <circle r="52" fill="none" stroke={p('edge')} strokeWidth="8" />
        <circle r="50" fill="none" stroke="#f4bd76" strokeWidth="2" strokeDasharray="2 6" />
        {range(4).map(i => (
          <g transform={'rotate(' + 90 * i + ')'} key={i}>
            <path
              d="M-23-11C-58-30-16-60 0-38C15-59 58-30 23-11L0 6Z"
              stroke={ink}
              strokeWidth="3"
              fill={p('edge')}
            />
            <path
              d="M-6-14Q-38-9-28-29Q-19-42-6-24Z M6-14Q38-9 28-29Q19-42 6-24Z"
              fill="#25162a"
              stroke={light}
              strokeWidth="1.5"
            />
            <path d="M-13-31L0-46 13-31 0-13Z" fill={p('bronze')} stroke={ink} strokeWidth="2" />
            {stud(p, 0, -31, 6.2, 'opal')}
          </g>
        ))}
        <circle r="24" fill={p('brass')} stroke={ink} strokeWidth="2" />
        <circle r="19" fill={p('opal')} stroke="#672e1f" strokeWidth="4" />
        <path
          d="M-12-8L-4-16H6L15-5 9 10-2 16-15 6Z M-10-8L-2 1 14-6 M-2 1V16"
          stroke="#ccfcb1"
          fill="none"
          opacity=".58"
        />
        {sparkle(-10, -12, 15)}
      </g>
    </g>
  );
};

export const bell: Drawing = p => {
  const body =
    'M-88 153C-55 132-63 97-52 66Q-45 37-22 28V20H22V28Q45 37 52 66C63 97 55 132 88 153Q97 166 85 172Q0 148-85 172Q-97 166-88 153Z';
  return (
    <g transform="translate(110 24) rotate(-7)">
      <g className={s.swing}>
        <path d="M-26 30L26 30 23 13H-23Z" fill={p('bronze')} stroke={ink} strokeWidth="2" />
        <circle r="15" stroke={ink} strokeWidth="13" fill="none" />
        <circle r="15" stroke={p('edge')} strokeWidth="9" fill="none" />
        <path d={body} fill={p('bronze')} stroke={ink} strokeWidth="4" />
        <path d={body} fill={p('grain')} opacity=".62" />
        <path d="M-53 140Q-35 106-37 86Q-31 45-12 35C-22 82-11 119-22 146Z" fill="#ffe9a0" opacity=".31" />
        <path
          d="M14 37C46 65 26 115 58 160L77 153Q57 135 54 95C48 54 38 40 14 37"
          fill={p('score')}
          opacity=".87"
        />
        <path d="M-28 19Q0 11 28 19V28Q0 19-28 28Z" fill={p('lip')} stroke={dark} strokeWidth="2" />
        <path
          d="M-48 55Q0 35 48 55M-53 68Q0 47 53 68M-54 73Q0 52 54 73M-66 128Q0 108 66 128"
          fill="none"
          stroke="#4f201c"
          strokeWidth="2.4"
        />
        <path
          d="M-46 54Q0 34 46 54M-52 65Q0 44 52 65M-66 126Q0 106 66 126"
          fill="none"
          stroke="#ffde8a"
          strokeWidth="1.7"
        />
        {range(9).map(i => (
          <g
            key={i}
            transform={
              'translate(' + (i - 4) * 12 + ' ' + (52 + (i - 4) ** 2 * 0.58) + ') rotate(' + (i - 4) * 5 + ')'
            }
          >
            <path d="M-5 0L0-5 5 0 0 5Z" fill={dark} />
            <circle r="2" fill="#ffcd68" />
          </g>
        ))}
        <g transform="translate(0 107)">
          <g stroke={ink} strokeWidth="2.6" fill="#ffd88b">
            <path d="M-39-33H-19V-30L-23-29-7-5-2-3V0H-21V-3L-17-5-33-29-39-30ZM-16-33H-3V-30L-8-28-28-4-24-3V0H-39V-3L-34-5-13-29-16-30Z" />
            {[5, 20, 35].map(x => (
              <path
                key={x}
                d="M-6-33H6V-31L3-29V-4L6-2V0H-6V-2L-3-4V-29L-6-31Z"
                transform={'translate(' + x + ')'}
              />
            ))}
          </g>
        </g>
        <path d="M-78 144Q0 118 78 144M-85 151Q0 130 85 151" stroke={ink} strokeWidth="4" fill="none" />
        <path
          d="M-78 142Q0 116 78 142M-85 149Q0 128 85 149"
          stroke={p('brass')}
          strokeWidth="4"
          fill="none"
        />
        <ellipse cy="167" rx="92" ry="24" fill={p('brass')} stroke={ink} strokeWidth="2" />
        <ellipse cy="169" rx="82" ry="15" fill="#1d1019" stroke="#793823" strokeWidth="3" />
        <path d="M-10 156L-6 185H6L10 156Z" fill={p('bronze')} />
        <circle cy="187" r="17" fill={p('bronze')} stroke={ink} strokeWidth="2" />
        <path d="M-13 187Q-10 176-3 176" fill="none" stroke="#ffeaa2" strokeWidth="3" />
        <path d="M-73 171Q0 194 73 171" fill="none" stroke="#f9b860" strokeWidth="2" />
        <path d="M-83 150C-51 122-67 59-32 40" stroke={light} strokeWidth="2" fill="none" />
        {sparkle(-53, 66, 12)}
      </g>
    </g>
  );
};
