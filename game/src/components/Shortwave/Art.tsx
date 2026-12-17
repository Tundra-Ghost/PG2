import { memo, useId } from 'react';
import type { Part } from './equipment';
import s from './Shortwave.module.css';

// Engraved skyline on the receiver glass. Silhouettes repeat at the edges,
// with a single pigeon sitting on the mast's service platform.
export const Skyline = memo(function Skyline({ red = false }: { red?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={s.skyline} viewBox="0 0 640 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'sky'} x2="0" y2="1">
          <stop stopColor="#101421" />
          <stop offset=".47" stopColor={red ? '#753340' : '#1b5666'} />
          <stop offset=".77" stopColor={red ? '#fe7052' : '#eca96e'} />
          <stop offset="1" stopColor="#e34d32" />
        </linearGradient>
        <radialGradient id={id + 'moon'}>
          <stop stopColor="#ffedc2" />
          <stop offset=".6" stopColor="#ffd27e" />
          <stop offset=".62" stopColor="#ffebb0" stopOpacity=".38" />
          <stop offset="1" stopColor="#ffb159" stopOpacity="0" />
        </radialGradient>
        <pattern id={id + 'windows'} width="11" height="9" patternUnits="userSpaceOnUse">
          <path stroke="#ffc074" strokeWidth="2" d="M1 1v3m4 0v3" />
        </pattern>
      </defs>
      <rect width="640" height="220" fill={'url(#' + id + 'sky)'} />
      <circle cx="413" cy="81" r="85" fill={'url(#' + id + 'moon)'} />
      {Array.from({ length: 42 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 47) % 640}
          cy={(i * i * 53) % 117}
          r={i % 3 === 0 ? 1 : 0.5}
          fill="#ffe6ac"
        />
      ))}
      <path
        stroke="#f0bc93"
        strokeOpacity=".42"
        strokeWidth="2"
        d="M282 96h90m-80 8h55m124-32h83m-128 7h146M116 62h84M76 70h107"
      />
      {['#644151', '#282b41', '#0c1726'].map((ink, j) => (
        <g key={j} fill={ink}>
          {Array.from({ length: 39 }, (_, i) => {
            const x = ((i * 47 + j * 15) % 675) - 30,
              y = 98 + j * 25 + (((i * 13 + j) * 17) % 46);
            return (
              <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
                <rect width={24 + (i % 7)} height="126" />
                <rect y="-5" x="5" width="12" height="7" />
                {i % 3 !== 1 && <path d="M8 -4v-16" stroke={ink} strokeWidth="2" />}
                <rect
                  width={11 + (i % 3) * 4}
                  x="3"
                  y="4"
                  height={10 + (i % 6) * 7}
                  fill={'url(#' + id + 'windows)'}
                  opacity={j === 2 ? 0.83 : 0.48}
                />
              </g>
            );
          })}
        </g>
      ))}
      <g stroke="#0b1423" fill="#101420" strokeLinejoin="round">
        <path d="M168 220V132h9V99l9-9 6-43 5 43 11 9v33h8v88M481 220v-79h12V106h11l7-55 6 55h11v35h7v79" />
        <path d="M188 105v19m9-19v19m310-4v11m10-11v11" stroke="#efa45c" strokeWidth="3" />
        <path
          d="M0 112Q168 238 360 76Q520 219 640 120M0 88Q154 188 360 76Q520 171 640 87"
          fill="none"
          strokeWidth="2"
        />
        <path d="M313 220 348 77 360 21 372 77 406 220H391L360 52 327 220Z" />
        <path
          d="M328 180l58-29-45-33 32-22-23-18 17-13-12-12M392 180l-58-29 45-33-32-22 23-18-17-13 12-12M360 18v189"
          strokeWidth="3"
          fill="none"
        />
        <path d="M334 75h54v5h-54zM319 145h82v7h-82zM329 109h62v5h-62z" />
        <path d="M373 70q12-16 17-23c5-8 14-4 14 1l6 3-6 1q1 15-12 17v6h-3v-5l-8-1-13 6Z" />
        <path stroke="#da8953" fill="none" d="M382 65q7-9 13-10m6-7v1" />
      </g>
      <g fill="none" stroke={red ? '#ff9988' : '#ffda88'} strokeWidth="2">
        {[13, 24, 36, 49].map((r, i) => (
          <path
            key={r}
            className={s.waves}
            style={{ animationDelay: i * 0.32 + 's' }}
            d={
              'M' +
              (360 - r) +
              ' 7q-' +
              r * 0.65 +
              ' ' +
              r * 0.58 +
              ' 0 ' +
              r * 1.14 +
              'M' +
              (360 + r) +
              ' 7q' +
              r * 0.65 +
              ' ' +
              r * 0.58 +
              ' 0 ' +
              r * 1.14
            }
          />
        ))}
      </g>
      <circle cx="360" cy="20" r="5" fill="#ff6847" stroke="#fff3bd" strokeWidth="1.5" className={s.beacon} />
    </svg>
  );
});

const schematics: Record<Part, string> = {
  coil: 'M26 38H9v-6H5m13 6v-9q3-8 6 0v16q3 8 6 0V29q3-8 6 0v16q3 8 6 0V29q3-8 6 0v16q3 8 6 0v-7h9m-26-32-7 11h8l-2 6 9-11h-8z',
  rail: 'M20 55 49 20M11 50 42 13M23 59 56 22M17 41l14 13M22 35l14 13M29 28l14 13M35 21l14 13M40 15l14 13M26 17H12V7L2 20l10 10V21h10',
  spring: 'M15 50v-8l38-11v-6L15 14v5l38 11v7L15 48v-6l38-11M16 50h36v7H16ZM16 14h36V7H16ZM6 29v6m54-6v6',
  mast: 'M11 52 19 15 27 52H11l13-12-9-7 6-6M41 52 49 15 57 52H41l13-12-9-7 6-6M9 52h50M26 15q8 7 16 0M28 7q6 6 12 0M19 7v9m30-9v9',
  loaf: 'M11 37C2 26 20 15 27 21c3-6 20-8 23 2 10-2 14 10 4 16v10L12 55ZM17 40l31-5M23 23l3 7m6-10 4 8m7-9 3 8M14 16l-4-6m41 6 5-5m-23 2V6',
  cage: 'M34 6 56 14v17Q56 48 34 59 12 48 12 31V14zM19 20l15-6 15 6v12q-1 9-15 18-13-8-15-18zM34 16v31M22 24l23 14M45 24 23 38',
  cell: 'M25 11V6h18v5M17 13h34v42H17ZM20 17h28M20 51h28M39 21 23 36h10l-4 11 16-16h-9ZM6 25v15m-3-7h6m49 0h6',
  valve:
    'M22 50V29Q10 5 34 5t12 24v21M20 43h28v8H20zM27 55h14M30 42V27l-6-7m14 22V27l6-7M25 17l8 8 9-8M10 16l5 4m44-4-5 4',
  spare:
    'M9 42h22l-3-5V23l4-4V9h-6v5h-4V9h-5v5h-4V9H7v10l5 4v14zM12 23h16M37 55h22l-3-5V36l4-4V22h-6v5h-4v-5h-5v5h-4v-5h-6v10l5 4v14zM40 36h16M43 13h12m-6-6v12',
  echo: 'M17 35H7V24h10l16-11v34ZM12 36v8h8l-4-8M39 23q10 8 0 16m5-22q16 14 0 28m5-34q23 20 0 40',
  fuse: 'M12 40 43 9l14 14-31 31zM9 42l14 14m21-49 15 14M18 36l12 12m9-33 12 12M24 35l8-1-3-5 9 1-1-7 7 1M13 50l-6 6m48-44 6-6',
  delay:
    'M6 16h56v36H6ZM11 23h46v17H11ZM25 52v-6h18v6M23 31a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM55 31a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM27 31h14M10 10h48',
};

export function Print({ part }: { part: Part }) {
  return (
    <svg className={s.print} viewBox="0 0 110 88" aria-hidden="true">
      <g fill="none" stroke="currentColor">
        <circle cx="55" cy="44" r="39" opacity=".48" strokeDasharray="12 4 1 2" />
        <circle cx="55" cy="44" r="35" opacity=".56" />
        <path strokeWidth="2" d="M4 44h12m78 0h12M55 1v5m0 76v5" />
        <path
          transform="translate(21 12)"
          d={schematics[part]}
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
