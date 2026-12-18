import { Coda } from './Coda';
import { memo, useId } from 'react';
import { Glass } from './Glass';
import { wheels, upright, aligned, type Wheels, type Plate } from './gears';
import { title, exits, pictures } from './reel';
import s from './Matinee.module.css';

type Props = {
  id: number;
  rotation: Wheels;
  beat: Plate;
  playing: boolean;
  still: boolean;
  hint?: Plate;
  answer?: number;
};
const ticks = Array.from({ length: 64 }, (_, i) => i);
const hues = ['#82f5e2', '#ffd580', '#ff97b3'];
const pins = ['M-10 -7H10V7H-10Z', 'M0 -10L12 0L0 10L-12 0Z', 'M0 -10L11 8H-11Z'];
const marks = ['I', 'II', 'III'];

const Art = memo(Glass);

export function Screen({ id, rotation, beat, playing, still, hint, answer }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tint = (suffix: string) => 'url(#' + uid + suffix + ')';
  const spin = (wheel: Plate) => ({ transform: 'rotate(' + rotation[wheel] * 45 + 'deg)' });
  const ready = aligned(rotation);
  return (
    <svg
      className={s.screen}
      viewBox="0 0 600 600"
      aria-label={
        title(id) + (playing ? '. ' + (answer === undefined ? pictures[id][beat] : exits[answer]) : '')
      }
      role="img"
      data-restored={ready || undefined}
    >
      <defs>
        <radialGradient id={uid + 'sun'} cx=".48" cy=".43" r=".56">
          <stop stopColor="#ffedb0" />
          <stop offset=".67" stopColor="#ffcf80" />
          <stop offset="1" stopColor="#ee9355" />
        </radialGradient>
        <radialGradient id={uid + 'shadow'}>
          <stop offset=".85" stopColor="#35111b" stopOpacity="0" />
          <stop offset="1" stopColor="#210e21" stopOpacity=".43" />
        </radialGradient>
        <linearGradient id={uid + 'brass'} x2=".9" y2="1">
          {['#ffe5ac', '#b06a3c', '#ffdd9f', '#855033', '#51281c', '#ebaa60', '#ffebcc', '#8f4730'].map(
            (color, i) => (
              <stop key={i} offset={i / 7} stopColor={color} />
            ),
          )}
        </linearGradient>
        <clipPath id={uid + 'lens'}>
          <circle cx="300" cy="300" r="246" />
        </clipPath>
      </defs>
      <circle cx="300" cy="300" r="292" fill="#281928" stroke={tint('brass')} strokeWidth="6" />
      <circle cx="300" cy="300" r="248" fill={tint('sun')} stroke={tint('brass')} strokeWidth="5" />
      <g clipPath={tint('lens')}>
        {answer !== undefined ? (
          <Coda still={still} answer={answer} />
        ) : (
          wheels.map((layer) => (
            <g key={layer} style={spin(layer)} className={s.spin}>
              <Art id={id} beat={beat} layer={layer} playing={playing} still={still} />
            </g>
          ))
        )}
      </g>
      <circle cx="300" cy="300" r="246" fill={tint('shadow')} />
      {[262, 278].map((r) => (
        <circle key={r} r={r} cx="300" cy="300" fill="none" stroke={tint('brass')} strokeWidth="1.8" />
      ))}
      {ticks.map((i) => (
        <g key={i} transform={'rotate(' + i * 5.625 + ' 300 300)'}>
          {i % 8 === 0 ? (
            <path d="M300 11L305 21L300 31L295 21Z M300 32L305 42L300 50L295 42Z" fill={tint('brass')} />
          ) : (
            <path d={i % 2 ? 'M300 9V15' : 'M300 9V22'} stroke="#d4945d" strokeWidth={i % 2 ? 1 : 2} />
          )}
        </g>
      ))}
      {!playing && (
        <path d="M278 3H322L311 54L300 65L289 54Z" stroke="#fff1c7" strokeWidth="2" fill="#ffcd8140" />
      )}
      {wheels.map((i) => (
        <g key={i} style={spin(i)} className={s.spin}>
          <g transform={'translate(300 ' + (15 + i * 15) + ')'}>
            <path
              d={pins[i]}
              stroke={upright(rotation[i]) ? '#fff8d8' : '#120b16'}
              strokeWidth="2"
              fill={hues[i]}
            />
            {!playing && (
              <text y="4" fontSize="11" fontWeight="900" fill="#170f20" textAnchor="middle">
                {marks[i]}
              </text>
            )}
            {hint === i && <circle r="15" stroke="#fff" strokeWidth="3" fill="none" />}
          </g>
        </g>
      ))}
      {playing &&
        [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path
            key={i}
            transform={'rotate(' + (22.5 + 45 * i) + ' 300 300)'}
            d="M300 12l6 17 17 5-17 4-6 12-6-12-17-4 17-5Z"
            fill={tint('brass')}
          />
        ))}
    </svg>
  );
}
