import { pieces } from '../Roost/pieceCuts';
import type { Man, Square, Tile } from './studies';
import type { Frame } from './projection';
import s from './Studio.module.css';

const files = 'abcdefgh',
  ranks = '87654321';
const slots = Array.from({ length: 64 }, (_, i) => (files[i % 8] + ranks[i >> 3]) as Square);
const pos = (square: Square) => slots.indexOf(square);
const stone = ['#c6ac8e', '#655065'];

export function Stamp({ type }: { type: Man['type'] }) {
  return (
    <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden>
      <path fill="currentColor" d={pieces[type]} />
    </svg>
  );
}
function Sign({ kind }: { kind: Tile['kind'] }) {
  if (kind === 'vent')
    return (
      <g fill="#1d2130" stroke="#f7cf70" strokeWidth="2">
        <rect x="6" y="6" width="32" height="32" rx="5" />
        <path d="M12 13H32M12 19H32M12 25H32M12 31H32" />
      </g>
    );
  if (kind === 'blue' || kind === 'orange')
    return (
      <g
        stroke={kind === 'blue' ? '#6decff' : '#ffc96f'}
        fill={kind === 'blue' ? '#1268a7' : '#a54117'}
        strokeWidth="2.5"
      >
        <ellipse cx="22" cy="22" rx="16" ry="18" />
        <path
          d={kind === 'blue' ? 'M13 21L22 12 31 21M22 12V32' : 'M13 23L22 32 31 23M22 32V12'}
          fill="none"
        />
      </g>
    );
  return (
    <g fill={kind === 'statue' ? '#dcab58' : '#9da9c3'} strokeWidth="2" stroke="#221b2c">
      <path d="M3 10L24 19C22 -1 35 1 35 10L42 14 35 15Q38 37 16 32L4 35 10 27Z" />
      <circle fill="#ffdf74" cx="31" cy="10" r="1.4" strokeWidth="1" />
      <path d="M7 15Q18 35 28 22M21 32V37H26" fill="none" />
      {kind === 'statue' && <path d="M8 36H36L39 42H5Z" />}
    </g>
  );
}

type Props = {
  frame: Frame;
  small?: boolean;
  flipped?: boolean;
  choices?: Square[];
  focus?: Square;
  pick?: (at: Square) => void;
  caption?: string;
};
export function Plate({ frame, flipped = false, small, choices = [], focus, pick, caption }: Props) {
  const index = (square: Square) => (flipped ? 63 - pos(square) : pos(square));
  const xy = (square: Square) => [(index(square) % 8) * 44 + 18, Math.floor(index(square) / 8) * 44 + 18];
  const position = (at: Square) => {
    const [x, y] = xy(at);
    return { transform: 'translate(' + x + 'px,' + y + 'px)' };
  };
  const describe =
    caption ||
    [
      ...frame.pieces.map((p) => p.color + ' ' + p.type + ' ' + p.square),
      ...frame.tiles.map((t) => t.kind + ' ' + t.square),
    ].join(', ');
  return (
    <svg className={s.plate} viewBox="0 0 388 388" role="img" aria-label={describe}>
      <rect x="1" y="1" width="386" height="386" rx="9" stroke="#c69454" strokeWidth="2" fill="#14101e" />
      {slots.map((sq, i) => (
        <rect
          key={sq}
          x={18 + (i % 8) * 44}
          y={18 + (i >> 3) * 44}
          width={44.1}
          height={44.1}
          fill={stone[(i + (i >> 3)) % 2]}
        />
      ))}
      {!small &&
        Array.from({ length: 8 }, (_, i) => (
          <g key={i} fill="#ffdb96" fontSize="15" textAnchor="middle" fontWeight="700">
            <text x={40 + i * 44} y="384">
              {files[flipped ? 7 - i : i]}
            </text>
            <text x={40 + i * 44} y="14">
              {files[flipped ? 7 - i : i]}
            </text>
            <text x="9" y={45 + i * 44}>
              {ranks[flipped ? 7 - i : i]}
            </text>
            <text x="379" y={45 + i * 44}>
              {ranks[flipped ? 7 - i : i]}
            </text>
          </g>
        ))}
      {frame.tiles.map((t, i) => (
        <g key={'t' + i} className={s.slide} style={position(t.square)}>
          <Sign kind={t.kind} />
        </g>
      ))}
      {frame.pieces.map((p) => (
        <g className={s.slide} key={'m' + p.id} style={position(p.square)}>
          <ellipse cx="22" cy="37" rx="16" ry="4.3" fill="#1e0f27" opacity=".42" />
          <path
            transform="translate(4,3) scale(1.5)"
            fill={p.color === 'white' ? '#fff6dc' : '#201b32'}
            stroke={p.color === 'white' ? '#21182b' : '#f8ce91'}
            d={pieces[p.type]}
            strokeLinejoin="round"
            strokeWidth="1.4"
          />
        </g>
      ))}
      {frame.marks.map(({ tone, square }) => (
        <g key={square} style={position(square)}>
          <rect
            x="1.5"
            y="1.5"
            width="41"
            height="41"
            fill="none"
            strokeWidth="4"
            stroke={tone === 'check' ? '#aaff86' : '#f63d45'}
          />
          {tone === 'blocked' && <path d="M9 9L35 35M35 9L9 35" stroke="#fff" strokeWidth="3" />}
        </g>
      ))}
      {choices.map((sq) => (
        <g
          key={'x' + sq}
          style={position(sq)}
          onClick={() => pick?.(sq)}
          cursor={pick ? 'pointer' : 'default'}
        >
          <rect
            x="1.5"
            y="1.5"
            width="41"
            height="41"
            rx="5"
            fill={focus === sq ? '#fff2a34f' : 'transparent'}
            stroke={focus === sq ? '#fff8cf' : '#67ffe3'}
            strokeWidth="3"
            strokeDasharray={focus === sq ? '' : '6 2'}
          />
        </g>
      ))}
    </svg>
  );
}
