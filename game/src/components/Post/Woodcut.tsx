import { useId } from 'react';
import type { Story } from './reporter';
import s from './Woodcut.module.css';

const ink = '#221f27',
  paper = '#ffdfa1',
  orange = '#c76732';
const sequence = (length: number) => Array.from({ length }, (_, i) => i);

function Crown() {
  return (
    <g fill={paper} stroke={ink} strokeWidth="3" strokeLinejoin="round">
      <path d="M-30-28L-24-1H24L30-28L14-15 0-38-14-15Z" />
      <path d="M-24-7H24M-22-2H22" />
      <path d="M-5-18L0-26 5-18 0-12Z" fill={orange} strokeWidth="1.5" />
      {[-30, 0, 30].map((x) => (
        <circle key={x} cx={x} cy={x ? -29 : -38} r="3" />
      ))}
    </g>
  );
}

function Piece({ kind = 'pawn' }: { kind?: 'king' | 'pawn' | 'rook' | 'horse' | 'bishop' }) {
  return (
    <g fill={ink} stroke={paper} strokeWidth="2" strokeLinejoin="round">
      <path d="M-31 0V-7L-23-13H23L31-7V0Z" />
      <path d="M-24-14Q-7-26-11-55H11Q7-26 24-14Z" />
      <path d="M-7-45Q-6-27-14-19H-9Q-3-29-7-45" fill={paper} stroke="none" />
      <path d="M-29-6H28M-18-47H18L13-52H-13Z" />
      {kind === 'pawn' && (
        <>
          <circle cy="-66" r="16" />
          <path d="M-12-62Q-15-76-1-78Q-10-72-12-62" fill={paper} />
        </>
      )}
      {kind === 'rook' && (
        <>
          <path d="M-21-80H-13V-71H-5V-80H5V-71H13V-80H21V-61L14-50H-14L-21-61Z" />
          <path d="M-20-62H20 M-16-56H14" />
        </>
      )}
      {kind === 'king' && (
        <>
          <path d="M-17-50L-24-75Q-30-84-19-84L0-79 19-84Q30-84 24-75L17-50Z" />
          <path d="M0-78V-106M-10-96H10" strokeWidth="8" />
          <path d="M0-78V-106M-10-96H10" stroke={ink} strokeWidth="4" />
          <path d="M-21-65H21M-20-60H20" />
        </>
      )}
      {kind === 'bishop' && (
        <>
          <path d="M-10-52Q-30-68 0-94Q30-68 10-52Z" />
          <circle cy="-95" r="4" />
          <path d="M-14-81L1-66M-12-58H12" strokeWidth="3" />
        </>
      )}
      {kind === 'horse' && (
        <>
          <path d="M-22-15C-25-29-4-40-4-61L-24-44-33-54-16-81-19-95-9-88 0-94 2-85Q28-78 23-16Z" />
          <path d="M0-77Q18-71 16-29M-28-48L-31-50" strokeWidth="3" />
          <circle cx="-13" cy="-71" r="2" fill={paper} />
          <path d="M-27-57L-20-49M-15-80L-9-75" />
        </>
      )}
    </g>
  );
}

function Pigeon({ flying = false }: { flying?: boolean }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.3" fill={ink} stroke={paper}>
      <path d="M-28-31Q-49-13-24 8Q-8 25 21 15L66 24 49 9 31 3 1-23-5-37Q-8-52-25-49Q-36-47-33-36Z" />
      <path d="M-32-43L-45-36-32-36 M-19 13L-19 24H-26 M-7 17L-7 24H-11" />
      <circle cx="-23" cy="-41" r="3.1" fill={orange} />
      <path d="M-31-31Q-22-22 0-28L4-22Q-18-10-33-23Z" fill={orange} strokeWidth="1.4" />
      <path d="M-33-19Q-17-7 0-18M-32-14Q-17-2-3-11" fill="none" strokeWidth="1.4" />
      <g className={flying ? s.wing : ''}>
        {flying ? (
          <>
            <path d="M-3-9L26-51Q32-60 49-62L109-83 91-66 111-72 85-51 98-53 81-38 86-38 54-21Q47-3 16 3Z" />
            {sequence(5).map((i) => (
              <path
                key={i}
                d={'M' + (23 - i * 3) + ' ' + (-8 - i * 4) + ' Q48 -28 ' + (68 + 6 * i) + ' ' + (-32 - i * 8)}
                fill="none"
                strokeWidth="1.5"
              />
            ))}
          </>
        ) : (
          <>
            <path d="M-13-3Q4-19 25-2L52 14 13 9Q-12 12-13-3Z" />
            {sequence(4).map((i) => (
              <path key={i} d={'M' + (2 + i * 6) + ' ' + (-8 + i * 2) + 'l-5 12'} strokeWidth="1.5" />
            ))}
          </>
        )}
      </g>
    </g>
  );
}

function Scroll() {
  return (
    <g stroke={ink} strokeWidth="2.2" fill={paper}>
      <path d="M-29-10H29Q38-1 29 9H-29Z" />
      <ellipse cx="-28" rx="5" ry="10" />
      <path d="M-28-4V4 M-18-5H17 M-18-1H9" strokeWidth="1.3" />
      <rect x="-4" y="-10" width="8" height="19" fill={orange} />
    </g>
  );
}

function Figure({ kind }: { kind: Story | 'edition' }) {
  switch (kind) {
    case 'bird':
      return (
        <g transform="translate(0 -34) scale(1.32)">
          <g className={s.dip}>
            <Pigeon />
          </g>
        </g>
      );
    case 'orange':
      return (
        <g className={s.dip}>
          <path
            fill={paper}
            stroke={ink}
            strokeWidth="5"
            d="M-63-92L-49-97Q-37-12 57-48L69-57 72-44Q-10 43-59-58Z"
          />
          <path
            d="M-53-69Q-19 4 58-40M-55-55Q-22 5 42-25M-57-95L-53-78"
            stroke={ink}
            fill="none"
            strokeWidth="2"
          />
        </g>
      );
    case 'spike':
      return (
        <>
          <g stroke={ink} strokeWidth="4">
            <path d="M-124-8H124" />
            {sequence(11).map((i) => (
              <path key={i} fill={ink} d={'M' + (i * 22 - 110) + ' 0v-33l-3 6 3-13 3 13-3-6'} />
            ))}
          </g>
          <g transform="translate(-8 -61) scale(.85)">
            <g className={s.dip}>
              <Pigeon />
            </g>
          </g>
        </>
      );
    case 'cloud':
      return (
        <>
          <g transform="translate(0 -29) scale(.7)">
            <g className={s.dip}>
              <Piece kind="king" />
            </g>
          </g>
          <path
            fill={paper}
            stroke={ink}
            strokeWidth="3"
            d="M-66-14Q-79-33-57-38Q-43-62-21-39Q-7-51 9-42Q27-62 39-39Q62-47 66-25Q81-13 63-4H-56Z"
          />
          <path
            d="M-59-25Q-51-38-36-28M5-23Q11-35 25-25M-47-11H27"
            stroke={ink}
            fill="none"
            strokeWidth="2"
          />
        </>
      );
    case 'quartet':
      return (
        <>
          {[-93, -32, 32, 93].map((x, i) => (
            <g key={x} transform={'translate(' + x + ' 0) scale(' + (x > 0 ? 1 : -1) + ' 1)'}>
              <g className={s.piece} style={{ animationDelay: i * 0.09 + 's' }}>
                <Piece kind="horse" />
              </g>
            </g>
          ))}
        </>
      );
    case 'violin':
      return (
        <g transform="translate(4 -55) rotate(36)">
          <g className={s.dip} stroke={ink} strokeWidth="3" fill={orange}>
            <path d="M-5-21C-27-26-23-9-17-7Q-6 5-20 11C-42 29-22 46 0 43C26 46 37 31 20 11Q7 6 17-7C26-18 19-25 5-21Z" />
            <path d="M-3-62H3L5 13H-5ZM-6 39L-10 18H10L6 39Z" fill={ink} />
            <path d="M-12-56H12M-12-48H12 M-15-1V10 M14-1V10" />
            <circle cy="-58" r="7" />
            <path d="M-1-50V26 M2-50V26" stroke={paper} strokeWidth="1" />
            <path d="M-93 22L80-9" strokeWidth="5" />
            <path d="M-93 22L80-9" stroke={paper} strokeWidth="1" />
          </g>
        </g>
      );
    case 'passing':
      return (
        <>
          <g transform="translate(-49 -9)">
            <Piece />
          </g>
          <path d="M14-89L85-17 M85-89L14-17" stroke={ink} strokeWidth="6" strokeDasharray="9 5" />
          <path d="M4-18Q45-18 90-78" stroke={orange} strokeWidth="4" fill="none" />
          <g className={s.dash}>
            <Piece />
          </g>
        </>
      );
    case 'long':
      return (
        <>
          <g transform="translate(42)">
            <g className={s.dash}>
              <Piece kind="rook" />
            </g>
          </g>
          <g transform="translate(-41)">
            <g className={s.piece}>
              <Piece kind="king" />
            </g>
          </g>
        </>
      );
    case 'opposite':
      return (
        <>
          {[-1, 1].map((direction) => (
            <g key={direction} transform={'scale(' + direction + ' 1) translate(59)'}>
              <g className={s.divide}>
                <Piece kind="rook" />
                <path d="M0-82V-118L44-104 0-93Z" stroke={ink} fill={orange} strokeWidth="3" />
              </g>
            </g>
          ))}
        </>
      );
    case 'apprentice':
      return (
        <>
          <g className={s.piece}>
            <Piece />
          </g>
          <g transform="translate(38 -83) rotate(34)">
            <g className={s.dip}>
              <Crown />
            </g>
          </g>
        </>
      );
    case 'scrum':
      return (
        <>
          <g transform="translate(-61) rotate(16)">
            <Piece kind="horse" />
          </g>
          <g transform="translate(62) rotate(-17)">
            <Piece kind="bishop" />
          </g>
          <g className={s.piece}>
            <Piece />
          </g>
          <path d="M0-82L-14-114-3-107 5-127 11-109 24-114Z" stroke={ink} fill={orange} strokeWidth="2" />
        </>
      );
    case 'choice':
      return (
        <>
          {(['rook', 'horse', 'bishop'] as const).map((type, i) => (
            <g key={type} transform={'translate(' + (i - 1) * 73 + ')'}>
              <g className={s.piece} style={{ animationDelay: i * 0.12 + 's' }}>
                <Piece kind={type} />
              </g>
            </g>
          ))}
          <text
            className={s.dip}
            y="-105"
            x="0"
            textAnchor="middle"
            fontFamily="Georgia"
            fontWeight="bold"
            fontSize="35"
            fill={ink}
          >
            ?
          </text>
        </>
      );
    case 'fool':
      return (
        <g transform="translate(0 -8)">
          <g className={s.fall}>
            <Piece kind="king" />
          </g>
          <path
            d="M-55-25Q-71-37-60-75L-53-47Q-61-75-25-87L-35-56Q-21-72-5-60L-29-34Z"
            fill={orange}
            stroke={ink}
            strokeWidth="3"
          />
          {[
            [-60, -75],
            [-25, -87],
            [-5, -60],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="6" fill={paper} stroke={ink} strokeWidth="2" />
          ))}
        </g>
      );
    case 'scholar':
      return (
        <>
          <Piece kind="bishop" />
          <path
            d="M-27-95L0-112 32-95V-64M-36-94L0-110 36-94 0-75Z"
            stroke={paper}
            fill={ink}
            strokeWidth="2"
          />
          <g transform="translate(36 -20) rotate(-25)">
            <g className={s.dip}>
              <Scroll />
            </g>
          </g>
        </>
      );
    case 'strike':
      return (
        <>
          <Piece />
          <path d="M12-69L70-87V-32L12-53Z" fill={orange} stroke={ink} strokeWidth="3" />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              className={s.report}
              style={{ animationDelay: i * 0.08 + 's' }}
              d={'M' + (78 + 11 * i) + ' -80q13 20 0 40'}
              stroke={ink}
              strokeWidth="3"
              fill="none"
            />
          ))}
        </>
      );
    case 'echo':
      return (
        <>
          {[-61, 0, 61].map((x, i) => (
            <g key={x} transform={'translate(' + x + ' 0)'} opacity={(i + 2) / 4}>
              <g className={s.piece} style={{ animationDelay: i * 0.16 + 's' }}>
                <Piece />
              </g>
            </g>
          ))}
        </>
      );
    case 'impasse':
      return (
        <>
          <g transform="translate(0 -6) scale(.79)">
            <Piece kind="king" />
          </g>
          <g className={s.piece} stroke={ink} strokeWidth="5" fill="none">
            <path d="M-57 1V-78Q0-128 57-78V1 M-55-12H55" />
            {[-42, -20, 20, 42].map((x) => (
              <path key={x} d={'M' + x + ' 1V' + (Math.abs(x) === 42 ? '-86' : '-97')} />
            ))}
          </g>
          <g className={s.piece} style={{ animationDelay: '.27s' }}>
            <rect x="-12" y="-32" width="24" height="22" stroke={ink} strokeWidth="2" fill={paper} />
            <circle cy="-23" r="4" fill={ink} />
          </g>
        </>
      );
    case 'promotionMate':
      return (
        <>
          <Piece />
          <g transform="translate(0 -79)">
            <g className={s.dip}>
              <Crown />
            </g>
          </g>
        </>
      );
    case 'edition':
      return (
        <g transform="translate(-16 -21) scale(1.27)">
          <g className={s.flight}>
            <Pigeon flying />
            <g transform="translate(-69 -30) rotate(-12)">
              <Scroll />
            </g>
          </g>
        </g>
      );
  }
}

export function Woodcut({ kind }: { kind: Story | 'edition' }) {
  const key = 'ink' + useId().replace(/:/g, '');
  const special = kind === 'edition';
  return (
    <svg viewBox="0 0 434 169" aria-hidden="true" className={s.art} key={kind}>
      <defs>
        <linearGradient id={key + 'sun'} x1="0%" x2="10%" y1="0%" y2="100%">
          <stop stopColor={special ? '#4b4260' : '#96705a'} />
          <stop offset=".68" stopColor={special ? '#e99259' : '#e4b478'} />
          <stop offset="1" stopColor={paper} />
        </linearGradient>
        <pattern width="5" height="5" id={key + 'lines'} patternUnits="userSpaceOnUse">
          <path d="M-1 6L6-1" stroke={ink} strokeWidth=".85" opacity=".32" />
        </pattern>
      </defs>
      <rect width="434" height="169" fill={'url(#' + key + 'sun)'} />
      <circle cx="217" cy="98" r="91" fill={paper} />
      {sequence(32).map((i) => (
        <path
          key={i}
          transform={'rotate(' + (i * 7 - 108) + ' 217 98)'}
          d="M217 38L213 -118H221Z"
          opacity=".22"
          fill={paper}
        />
      ))}
      <rect width="434" height="169" fill={'url(#' + key + 'lines)'} />
      {sequence(19).map((i) => (
        <path
          key={i}
          d={'M' + (10 + ((i * 97) % 410)) + ' ' + (11 + ((i * 31) % 89)) + 'l2 -5 1 5 4 2-4 1-1 5-2-5-4-1Z'}
          fill={paper}
          opacity=".81"
        />
      ))}
      {[-1, 1].map((side) => (
        <g key={side} transform={'translate(' + (side === 1 ? 0 : 434) + ') scale(' + side + ' 1)'}>
          {[108, 98, 64, 85, 46, 56, 33, 38].map((h, i) => (
            <g key={i} transform={'translate(' + i * 16 + ' ' + (142 - h) + ')'}>
              <path fill={ink} d={'M0 ' + h + 'V0H5V-7H10V-1H17V' + h + 'Z'} opacity=".8" />
              <path
                d={'M4 6v' + (h - 10) + ' M11 4v' + (h - 10)}
                stroke={paper}
                strokeWidth="3"
                strokeDasharray="4 6"
                opacity=".7"
              />
            </g>
          ))}
          <path d="M10 145L11 68 19 57 22 18 26 56 38 67 40 145Z" fill={ink} />
          <path d="M19 142V77H26V142M20 66H25" fill="none" stroke={paper} strokeDasharray="5 3" />
          <path d="M0 163V105Q24 99 52 117L122 147 140 164Z" fill={ink} />
          <path
            d="M0 109Q28 104 52 120L130 152M0 114Q28 109 52 125L132 158"
            fill="none"
            stroke={paper}
            strokeWidth="1.4"
          />
        </g>
      ))}
      <rect y="142" width="434" height="27" fill={ink} />
      <path d="M0 145H434M0 157H434" stroke={paper} strokeWidth="1.3" />
      <path d="M0 151H434" stroke={paper} strokeWidth="3.5" strokeDasharray="1 6" />
      <g transform="translate(217 142)">
        <Figure kind={kind} />
      </g>
      <rect x="4" y="4" width="426" height="161" fill="none" stroke={paper} strokeWidth="1.6" />
    </svg>
  );
}
