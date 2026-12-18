import { useId } from 'react';
import { Performance, Portrait } from '../Cast';
import type { Shot } from './passengers';
import { Porter } from './Porter';
import s from './Quay.module.css';

// A framed miniature of the station. The aperture stays stationary while
// the tide, ferry, gas lamps and the foreground actor have independent cues.
export function Quay({
  shot,
  gl,
  calm,
  still = false,
}: {
  shot: Shot;
  gl: boolean;
  calm: boolean;
  still?: boolean;
}) {
  const tag = useId().replace(/[^a-z0-9]/gi, '');
  const url = (key: string) => 'url(#' + tag + key + ')';
  const morning = shot.focus === 'dawn';
  const actor = shot.actor;
  return (
    <div className={s.scene} data-zone={shot.focus} data-moving={!calm} aria-hidden>
      <svg className={s.street} viewBox="0 0 800 560" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={tag + 'sky'} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={morning ? '#234a70' : '#090e24'} />
            <stop offset=".57" stopColor={morning ? '#fa9c76' : '#2a4265'} />
            <stop offset="1" stopColor={morning ? '#fff095' : '#659ea2'} />
          </linearGradient>
          <linearGradient id={tag + 'river'} x1="0" x2=".1" y1="0" y2="1">
            <stop stopColor={morning ? '#e4b588' : '#307d97'} />
            <stop offset=".56" stopColor="#223751" />
            <stop offset="1" stopColor="#0b172b" />
          </linearGradient>
          <linearGradient id={tag + 'gold'} x1="0" x2="1">
            <stop stopColor="#905b46" />
            <stop offset=".35" stopColor="#f7c281" />
            <stop offset="1" stopColor="#442940" />
          </linearGradient>
          <radialGradient id={tag + 'halo'}>
            <stop stopColor="#ffef8d" stopOpacity=".91" />
            <stop offset=".32" stopColor="#ff923f" stopOpacity=".35" />
            <stop offset="1" stopColor="#fa6735" stopOpacity="0" />
          </radialGradient>
          <pattern id={tag + 'panes'} width="26" height="32" patternUnits="userSpaceOnUse">
            <path fill="#efa961" d="M4 3h5v7H4Z" />
            <path fill="#ffdb97" d="M15 15h4v8h-4Z" />
          </pattern>
        </defs>
        <rect width="800" height="346" fill={url('sky')} />
        <g className={s.sky}>
          <circle cx="526" cy="148" r="132" fill={url('halo')} opacity=".55" />
          <circle cx="526" cy="148" r="58" fill={morning ? '#fff4b3' : '#e2edd5'} />
          <path d="M456 161Q510 155 518 148T635 158L758 165 525 164Z" fill="#aea9b6" opacity=".65" />
          {Array.from({ length: 31 }, (_, i) => {
            const height = 34 + ((i * i * 17 + 710 * i + 5) % 122);
            return (
              <g key={i} transform={'translate(' + (i * 28 - 25) + ' ' + (330 - height) + ')'}>
                <rect width={44} height={height} fill={i % 2 ? '#273955' : '#192942'} />
                <rect width={44} height={height} fill={url('panes')} opacity={i % 3 === 0 ? 0.8 : 0.34} />
                {i % 6 === 0 && <path d="M6 0v-21h8v-10h3v-42h2v42h6v10h9V0Z" fill="#1c2b43" />}
              </g>
            );
          })}
          <path d="M0 226L139 265Q366 289 693 249L800 218V339H0Z" fill="#142439" />
          {[40, 194, 360, 529, 698].map((x, i) => (
            <path key={x} d={'M' + x + ' 336v-19q66-' + (76 - (i % 2) * 16) + ' 132 0v19z'} fill="#426076" />
          ))}
          <path
            d="M0 222Q380 318 800 206"
            stroke="#f2bc7a"
            strokeWidth="4"
            strokeDasharray="4 14"
            fill="none"
          />
        </g>
        <rect y="330" width="800" height="230" fill={url('river')} />
        <g className={s.breakers}>
          {Array.from({ length: 78 }, (_, i) => (
            <rect
              key={i}
              x={(i * 113 - 87) % 860}
              y={336 + ((i * 37) % 175)}
              width={8 + ((i * 17) % 68)}
              height={1 + (i % 3)}
              rx="2"
              fill={i % 3 ? '#68cfc9' : '#ffcf8a'}
              opacity={0.18 + (i % 5) * 0.085}
            />
          ))}
        </g>
        <g className={s.boat}>
          <path d="M456 360h224l-25 26H480Z" fill="#100f23" />
          <path d="M460 363H679" stroke="#ffd179" strokeWidth="3" />
          <path d="M491 360v-42h120l25 42z" fill="#252239" />
          <path d="M520 315v-31h19v31M574 316v-29h10v29M480 318h140" stroke="#15182e" strokeWidth="6" />
          <path d="M500 333H616" stroke="#ffd98f" strokeWidth="14" strokeDasharray="17 9" />
          <circle cx="540" cy="335" r="59" fill={url('halo')} />
        </g>
        <path d="M0 0H800V560H699V231Q662 84 400 12Q142 83 101 231V560H0Z" fill="#121224" />
        <path
          d="M93 560V230Q120 86 400 4Q681 86 707 230V560"
          fill="none"
          stroke={url('gold')}
          strokeWidth="8"
        />
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(800 0) scale(-1 1)' : undefined}>
            <path d="M35 0V409H9V535H120V412H87V230L93 187H117V169H48V0Z" fill="#2d2942" />
            <path d="M47 231H82V408H47Z" fill="#100e1d" stroke="#584361" strokeWidth="3" />
            <path d="M163 1V147" stroke="#211d2a" strokeWidth="4" strokeDasharray="13 3" />
            <g className={s.lamp}>
              <circle cx="163" cy="193" r="113" fill={url('halo')} />
              <path
                d="M135 175L163 143 191 175 180 219 163 239 143 219Z"
                fill="#28182a"
                stroke="#bb7753"
                strokeWidth="3"
              />
              <path d="M142 179H184L175 215H150Z" fill="#fecc65" />
              <path d="M158 178H169V212H158Z" fill="#fffad0" />
            </g>
          </g>
        ))}
        <path d="M60 490H740L800 560H0Z" fill="#161427" />
        <path d="M0 512H800M0 531H800" stroke="#59415a" strokeWidth="3" />
      </svg>
      {shot.focus === 'ledger' && (
        <div className={s.page}>
          <b>Municipal roll</b>
          <i />
          <i />
          <i />
          <i />
          <i />
          <em>A. Vale</em>
        </div>
      )}
      <div className={s.actor} data-folded={actor === 'ada'}>
        {actor === 'ada' ? (
          <Porter gl={gl} line={still ? undefined : shot.line} />
        ) : gl ? (
          <Performance id={actor} speaking={!still} />
        ) : (
          <Portrait id={actor} />
        )}
      </div>
      <div className={s.rim} />
    </div>
  );
}
