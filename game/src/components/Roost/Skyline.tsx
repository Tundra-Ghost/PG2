import { useId } from 'react';
import { districts } from './lore';
import s from './Skyline.module.css';

// 120 units per street. The city stays continuous as the two forks resolve.
// Landmark bodies, window inlays, and roof lines share a local origin.
const streets = [
  // Gaslights on the wrought-iron park pavilion
  [
    'M1 133V94Q-7 79 13 75Q21 53 29 77L39 85V75H32L51 63L57 50V43H61V50L68 63L89 75H81V89Q91 73 93 77Q96 51 110 64Q128 75 118 97L119 132Z',
    'M43 81Q50 71 57 81V112H43ZM62 81Q69 71 76 81V112H62ZM13 92L17 85L21 92L19 98H15ZM96 90L100 83L104 90L102 96H98Z',
    'M35 75H85M41 72L58 56L76 72M10 112H109M17 99V116M100 96V115M31 115H90M23 119H95',
  ],
  // Station and elevated tracks
  [
    'M0 132V84H14V75H32Q44 49 74 62Q84 65 89 75H107V84H120V132Z',
    'M12 103H25V112H12ZM30 103H43V112H30ZM48 103H61V112H48ZM66 103H79V112H66ZM84 103H97V112H84ZM40 78Q60 51 80 78ZM24 82H96V87H24Z',
    'M12 75H108M0 96H120M0 99H120M0 117H120M60 64V80M48 68L52 78M71 68L68 78',
  ],
  // Art Deco exchange
  [
    'M0 132V90H11V52H26V71H34V48H44V30H51V20H56L59 2L62 20H67V30H74V48H84V76H94V58H104V68H114V89H120V132Z',
    'M53 30H56V75H53ZM62 30H65V75H62ZM44 49H47V75H44ZM71 49H74V75H71ZM41 114V98L59 83L77 98V114H70V100L59 90L48 100V114ZM57 98H61V114H57ZM16 62H20V71H16ZM100 79H104V88H100Z',
    'M40 77H78M39 97L59 79L79 97M24 112H35V58M83 48V112H94M31 117H86',
  ],
  // Neon terraces
  [
    'M0 132V83H8V56H20V46H34V56H41V76H52V65H66V48H77V39H93V60H110V87H120V132Z',
    'M15 65H28V94H15ZM41 83H60V88H41ZM71 56H83V77H71ZM72 90H104V96H72ZM45 100H60V114H45ZM98 66H102V80H98Z',
    'M9 60H38M12 97H37M37 60V114M95 77H113M68 87L88 82L109 86M71 100H105M60 90L80 80',
  ],
  // Twin gothic spires
  [
    'M0 132V98H12V65H18L25 23L33 65H39V79L59 45L80 79V65H86L94 23L101 65H107V98H120V132Z',
    'M18 85V73L22 68L26 73V85ZM29 85V73L33 68L37 73V85ZM83 85V73L87 68L91 73V85ZM94 85V73L98 68L102 73V85ZM48 114V99L59 89L70 99V114ZM51 77A8 8 0 1 1 67 77A8 8 0 1 1 51 77',
    'M8 65H42M77 65H111M39 81L59 54L80 81M59 42V30M54 35H64M19 91H38M81 91H101M38 117H81',
  ],
  // Water tower and rooftop lofts
  [
    'M0 132V67H32V83H46L43 71V43L37 42L60 29L84 42H78V72L75 86H88V62H109V73H120V132Z',
    'M49 51H55V67H49ZM58 51H64V67H58ZM67 51H73V67H67ZM7 78H15V91H7ZM22 78H28V91H22ZM91 79H99V91H91ZM105 82H112V91H105ZM32 102H52V114H32ZM62 102H83V114H62Z',
    'M34 43H85M43 73H78M38 86H90M46 73L74 87M75 73L46 87M0 95H116M47 40L60 32L73 40',
  ],
  // Glasshouse
  [
    'M0 132V88Q13 71 27 80Q30 48 53 42L60 29L67 42Q91 50 93 80Q105 72 120 88V132Z',
    'M32 80Q38 49 56 48Q46 62 46 80ZM50 80Q52 58 60 47Q68 58 70 80ZM74 80Q74 62 64 48Q82 49 88 80ZM12 87H22V109H12ZM98 87H108V109H98ZM34 88H46V111H34ZM74 88H86V111H74ZM53 94L60 86L67 94V112H53Z',
    'M25 82H95M20 115H100M28 84V112M92 84V112M4 85V112M116 85V112M42 62H79',
  ],
  // Ferry with steam stack
  [
    'M5 99H18V83H32V69H47V50H61V68H75V58H80V68H94V83H106V98H118L104 122H21Z',
    'M36 73H49V81H36ZM53 73H66V81H53ZM70 73H83V81H70ZM23 88H36V96H23ZM41 88H54V96H41ZM59 88H72V96H59ZM77 88H90V96H77ZM29 109H94V112H29Z',
    'M12 98H112M20 104H108M29 67H98M48 57H60M76 57V37M76 38L94 45H77',
  ],
];

function Landmark({
  id,
  col,
  active,
  spark,
  glow,
  glass,
}: {
  id: number;
  col: number;
  active: boolean;
  spark: boolean;
  glow: string;
  glass: string;
}) {
  const street = streets[id];
  return (
    <g transform={'translate(' + 120 * col + ',0)'} data-lit={active} className={s.street}>
      {street ? (
        <>
          <path d={street[0]} fill="#10142a" stroke="#45506c" />
          {active && <circle cx="60" cy="87" r="68" fill={glow} className={s.halo} />}
          <path d={street[1]} fill={active ? glass : '#41435c'} className={active ? s.panes : undefined} />
          <path d={street[2]} fill="none" stroke={active ? '#fcae56' : '#666986'} strokeWidth="1.6" />
          {spark && <path d="M60 51l2 8 8 2-8 2-2 8-2-8-8-2 8-2Z" fill="#fff7ba" className={s.star} />}
        </>
      ) : (
        <path fill="#15182b" d="M0 132V92H18V76H27V56H42V70H53V84H62V71H74V77H82V51H102V90H120V132Z" />
      )}
      <path d="M2 122H118" stroke={active ? '#ffd67d' : '#414662'} strokeWidth="2" />
      <path
        d="M13 128H71M62 132H85M28 138H65M70 143H73M78 128H105"
        stroke={active ? '#c78c62' : '#34364e'}
        strokeWidth="2"
      />
    </g>
  );
}
export function Skyline({ route, lit, spark }: { route: number[]; lit: number[]; spark?: number }) {
  const uid = useId().replace(/:/g, '');
  const ink = (name: string) => 'url(#' + uid + name + ')';
  const width = route.length * 120;
  return (
    <svg
      viewBox={'0 0 ' + width + ' 150'}
      className={s.sky}
      role="img"
      aria-label={
        lit.length
          ? 'Lit districts · ' + lit.map((id) => districts[id]?.[0]).join(', ')
          : 'The city before the first light'
      }
    >
      <defs>
        <linearGradient id={uid + 'sky'} x2="0" y2="1">
          <stop stopColor="#0b1126" />
          <stop offset=".48" stopColor="#332c51" />
          <stop offset=".78" stopColor="#b16a5b" />
          <stop offset=".82" stopColor="#1e213a" />
          <stop offset="1" stopColor="#0b1425" />
        </linearGradient>
        <radialGradient id={uid + 'glow'}>
          <stop stopColor="#ffd249" stopOpacity=".84" />
          <stop offset=".42" stopColor="#ff831f" stopOpacity=".35" />
          <stop offset="1" stopColor="#fd5335" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={uid + 'glass'} x2="0" y2="1">
          <stop stopColor="#ffb633" />
          <stop offset=".55" stopColor="#fffdd2" />
          <stop offset="1" stopColor="#ffa538" />
        </linearGradient>
      </defs>
      <rect width={width} height="150" fill={ink('sky')} />
      <circle cx={width * 0.7} cy="52" r="61" fill={ink('glow')} opacity=".55" />
      <circle cx={width * 0.7} cy="52" r="28" fill="#ffe7b5" />
      <path
        d="M114 49q7-6 12 0q5-9 13-8q-8 2-11 11ZM148 34q6-4 9 1q4-8 9-6l-9 10ZM98 31q5-6 9-2q2-6 7-6l-7 10Z"
        fill="#0f1324"
      />
      <g fill="#e6e0d9" opacity=".74" className={s.frost}>
        {Array.from({ length: route.length * 7 }, (_, i) => (
          <circle
            key={i}
            cx={(31 * i * i + 24 * i + 3) % width}
            cy={(23 * i + 1) % 76}
            r={i % 5 === 0 ? 1.8 : 1}
          />
        ))}
      </g>
      <g fill="#212139">
        {Array.from({ length: route.length * 7 }, (_, i) => (
          <rect key={i} x={i * 18} width={17 + (i % 6)} y={49 + ((17 * i * i + 13 * i) % 54)} height="70" />
        ))}
      </g>
      <rect width={width} height="30" y="121" fill="#0c1326" />
      {route.map((id, col) => (
        <Landmark
          key={col}
          id={id}
          col={col}
          active={lit.includes(id)}
          spark={id === spark}
          glow={ink('glow')}
          glass={ink('glass')}
        />
      ))}
    </svg>
  );
}
