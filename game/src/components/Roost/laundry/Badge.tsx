import type { Kind } from './channel';
import { useId } from 'react';

// Small engraved silhouettes for crew selection, instructions, and
// the playable low-power board. All geometry lives inside each 64px die.
export function Badge({ kind, ink = 0 }: { kind: Kind | 'pawn' | 'rag'; ink?: number }) {
  const id = 'metal' + useId().replace(/[^a-z0-9]/gi, '');
  const ghost = kind === 'pawn';
  const shine = ink === 2 ? '#ffc163' : ink === 1 ? '#fbacc4' : '#d6b9ff';
  const accent = ghost ? shine : '#a06120';
  const top =
    kind === 'pawn' ? (
      <>
        <path d="M25 26c2 6-2 11-6 16l13 4 13-4c-5-6-8-11-6-16Z" />
        <path d="M19 26Q32 22 45 26L43 31H21Z" fill={accent} />
        <circle cx={32} cy={16.4} r={10.5} />
        <path d="M26 14Q28 10 31 10" stroke={accent} strokeWidth={2.8} fill="none" />
        <path d="M31 36l3 3-3 3-3-3Z" fill={accent} stroke="none" />
      </>
    ) : kind === 'rook' ? (
      <>
        <path d="M20 21L19 37 15 43H49L45 37 44 21Z" />
        <path d="M14 7H21V13H28V7H36V13H43V7H50V19L45 24H19L14 19Z" />
        <path d="M16 19H48M19 39H45" stroke={accent} />
        <path d="M29 39V31Q32 25 35 31V39Z" fill="#57494a" />
      </>
    ) : kind === 'bishop' ? (
      <>
        <path d="M26 26Q26 38 18 42L32 45 46 42Q38 38 38 26Z" />
        <path d="M32 6C16 18 19 25 26 31H38C46 24 47 18 32 6Z" />
        <circle cx={32} cy={7} r={3.5} />
        <path d="M32 22L41 13" stroke="#42322c" strokeWidth={4} />
        <path d="M21 31H43L41 35H23Z" fill="#ffc76c" />
      </>
    ) : (
      <>
        <path d="M14 44Q10 23 28 13L30 5 37 11 40 7 43 17 53 27 51 34 46 37 34 31Q33 37 43 44Z" />
        <path d="M18 41Q16 28 28 20M23 39Q22 31 29 25" stroke={accent} fill="none" />
        <circle cx={39} cy={21} r={1.5} fill="#392819" />
        <path d="M50 32L45 29" stroke={accent} />
      </>
    );
  return (
    <svg width="100%" height="100%" viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id={id}>
          <stop stopColor={ghost ? '#120e2e' : '#daa550'} />
          <stop offset=".32" stopColor={ghost ? '#725188' : '#fffefb'} />
          <stop offset=".64" stopColor={ghost ? '#180e25' : '#fff5d9'} />
          <stop offset=".9" stopColor={ghost ? '#251d3c' : '#d8b065'} />
          <stop offset="1" stopColor={ghost ? shine : '#fff1d5'} />
        </linearGradient>
      </defs>
      <ellipse cx={32} cy={55} rx={25} ry={6.5} fill="#080e1d" opacity={0.59} />
      {kind === 'rag' ? (
        <g stroke="#592e31" strokeWidth="2" strokeLinejoin="round">
          <path d="M8 24L29 12 55 22 56 46 31 51 8 43Z" fill="#c79a81" />
          <path d="M8 26L31 33 55 25 46 45 26 36 8 42Z" fill="#724251" />
          <path d="M19 18L39 25 31 30 48 44 32 51 24 43 8 42 8 25 23 29Z" fill="#e4c5a1" />
          <path d="M9 34L29 39 56 33" fill="none" stroke="#a02e3d" strokeWidth={4} />
        </g>
      ) : (
        <g
          fill={'url(#' + id + ')'}
          stroke={ghost ? shine : '#24192a'}
          strokeWidth={2.25}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {top}
          <path d="M16 44H48L52 52Q57 57 50 58H14Q7 57 12 52Z" />
          <path d="M14 43H50L48 47H16Z" fill={ghost ? accent : '#e9af55'} />
          <path d="M12 53H52" stroke={accent} />
        </g>
      )}
    </svg>
  );
}
