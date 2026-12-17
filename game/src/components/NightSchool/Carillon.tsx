import { useId } from 'react';
import { prefersCalm } from '../../settings';
import styles from './Carillon.module.css';

// The shaded windows and hinged wing are separate pieces. At rest the same
// theatre still reads with motion disabled and with every sound muted.
export function Carillon({ playing, echo, keyIndex }: { playing: boolean; echo: boolean; keyIndex: number }) {
  const prefix = useId();
  const paint = (name: string) => 'url(#' + prefix + name + ')';
  return (
    <svg
      className={styles.theatre}
      data-turning={(playing && !prefersCalm()) || undefined}
      viewBox="0 0 360 126"
      aria-hidden
    >
      <defs>
        <linearGradient id={prefix + 'brass'} x2="0" y2="1">
          <stop stopColor="#fff7c5" />
          <stop offset=".38" stopColor="#f4b965" />
          <stop offset=".72" stopColor="#a66335" />
          <stop offset="1" stopColor="#edaf60" />
        </linearGradient>
        <radialGradient id={prefix + 'dusk'} cx=".5" cy=".8" r=".65">
          <stop stopColor={echo ? '#78b9a1' : '#d4705a'} />
          <stop offset=".65" stopColor={echo ? '#245768' : '#623558'} />
          <stop offset="1" stopColor="#141425" />
        </radialGradient>
        <linearGradient id={prefix + 'patina'} x2=".7" y2=".9">
          <stop stopColor="#c4eedc" />
          <stop offset=".42" stopColor="#4caaa3" />
          <stop offset=".86" stopColor="#18424e" />
          <stop offset="1" stopColor="#262037" />
        </linearGradient>
      </defs>
      <path fill={paint('dusk')} d="M0 0H360V126H0Z" />
      <g fill="#ffebbf" className={styles.stars}>
        {[48, 63, 85, 121, 137, 221, 249, 263, 288, 308].map((x, i) => (
          <path
            key={x}
            d="M0-4L1-1L4 0L1 1L0 4L-1 1L-4 0L-1-1Z"
            transform={`translate(${x} ${16 + ((i * 23) % 38)}) scale(${i % 2 ? 0.6 : 1})`}
          />
        ))}
      </g>
      <circle cx="180" cy="62" r="51" fill="none" stroke="#f7d688" strokeDasharray="1 3" strokeWidth="5" />
      <circle cx="180" cy="62" r="46" fill={paint('brass')} />
      <path
        fill="#161429"
        d="M0 55H29V69H38V45H55V93H64V65H82V46H87V33L93 25L99 33V46H104V81H113V57H126V90H142V104H210V88H224V63H244V96H258V38H265L269 21L273 38H282V72H289V56H305V82H319V42H340V68H360V126H0Z"
      />
      <g fill="#f4ca85">
        {[43, 50, 70, 89, 96, 117, 231, 239, 264, 274, 297, 326, 333].map((x, i) => (
          <path
            key={x}
            opacity={i % 5 === keyIndex ? 1 : 0.44}
            transform={`translate(${x} ${64 + ((i * 7) % 16)})`}
            d="M0 0H3V6H0ZM0 12H3V18H0Z"
          />
        ))}
      </g>
      <path d="M0 112Q180 88 360 112V126H0Z" fill="#221930" stroke={paint('brass')} strokeWidth="3" />
      <g fill="none" stroke={paint('brass')}>
        {[21, 339].map((x) => (
          <g key={x} transform={`translate(${x} 110)`}>
            <g className={styles.gear}>
              <circle r="21" strokeWidth="10" strokeDasharray="5 4.425" />
              <circle r="16" strokeWidth="5" />
              <path strokeWidth="3" d="M0-16V16M-16 0H16M-11-11L11 11M-11 11L11-11" />
            </g>
            <circle r="5" fill="#742e39" />
          </g>
        ))}
      </g>
      <g className={styles.bird} stroke="#201934" strokeWidth="2" strokeLinejoin="round">
        <path d="M171 82L166 98L156 101H170M185 85L183 97L175 101H189" strokeWidth="3" fill="none" />
        <path
          fill={paint('patina')}
          d="M152 35Q150 22 163 20Q178 19 181 36C184 61 214 62 234 83L222 88L207 82C186 93 166 96 152 80Q137 65 150 49Z"
        />
        <circle cx="160" cy="31" r="4" fill="#f7ab43" />
        <circle cx="160" cy="31" r="2" fill="#100f26" stroke="none" />
        <path fill={paint('brass')} d="M152 34L140 40L153 40Z" />
        <path fill="none" stroke="#f9d395" strokeWidth="3" d="M148 52Q162 56 182 43" />
        <g className={styles.wing}>
          <path d="M165 72Q167 45 193 59L221 78C193 80 173 89 165 72Z" fill={paint('brass')} />
          <path fill="none" stroke="#773e32" d="M187 64L207 74M186 70L198 76" />
          <circle cx="176" cy="68" r="4" fill="#329285" />
        </g>
      </g>
      <path fill={paint('brass')} stroke="#161326" d="M131 100H229L241 111H119ZM119 114H241L249 123H111Z" />
      {[144, 162, 180, 198, 216].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy="106"
          r="3.6"
          fill={i === keyIndex ? '#e1fff5' : '#661c39'}
          stroke="#442039"
        />
      ))}
    </svg>
  );
}
