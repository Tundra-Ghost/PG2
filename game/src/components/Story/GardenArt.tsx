import type { MapNodeType } from '@pigeon-chess/game-core';

/**
 * Glasshouse drawings for the Tower 3 (Old Palm House) map: bud and flower
 * node badges, the plant pot the vine grows from and the hanging ferns.
 * All decoration (aria-hidden).
 */

export const GARDEN = {
  glass: '#0f2a24',
  ink: '#f1f6e8',
  lime: '#b6e07a',
  leaf: '#5fa84a',
  leafDark: '#2f6a34',
  moss: '#3c5a3a',
  petal: '#f7d9e4',
  petalEdge: '#d98aa8',
  pollen: '#f2c84a',
  core: '#11221c',
  pot: '#c0643a',
  potRim: '#d98250',
} as const;

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function TypeMark({ type, color }: { type: MapNodeType; color: string }) {
  const s = { ...line, stroke: color, strokeWidth: 2.4 };
  switch (type) {
    case 'match':
    case 'tough':
      return (
        <>
          {/* a pawn */}
          <circle cx="24" cy="18.5" r="4" fill={color} />
          <path fill={color} d="M21.6 22.6h4.8l-.4 1.6c1 2.4 2.4 4.4 4 5.8v2.6H18v-2.6c1.6-1.4 3-3.4 4-5.8z" />
          {type === 'tough' && <path {...s} strokeWidth={2} d="M17.5 13l1.4-4.6 2.8 2.4 2.3-3.6 2.3 3.6 2.8-2.4 1.4 4.6" />}
        </>
      );
    case 'event':
      return (
        <>
          {/* a mushroom */}
          <path fill={color} d="M14.5 24.5c0-5.6 4.3-9.5 9.5-9.5s9.5 3.9 9.5 9.5z" />
          <path {...s} d="M21.5 25v6.5h5V25" />
          <circle cx="20" cy="20.5" r="1.4" fill={GARDEN.core} />
          <circle cx="27.5" cy="19" r="1.2" fill={GARDEN.core} />
        </>
      );
    case 'roost':
      return (
        <>
          {/* the Potting Shed: a flowerpot with a sprout */}
          <path fill={color} d="M16.5 24h15l-2 9h-11z" />
          <path {...s} d="M24 24v-6M24 19.5c-1.2-2.6-3.6-3.4-5.4-2.8M24 18c1.2-2.6 3.6-3.4 5.4-2.8" />
        </>
      );
    case 'perch':
      return (
        <>
          {/* the bench by the pond */}
          <path {...s} d="M15 22h18M15 26.5h18M17 26.5v6M31 26.5v6M17 22v-4M31 22v-4M16 18h16" />
        </>
      );
    case 'boss':
      return (
        <>
          {/* her trowel */}
          <path fill={color} d="M24 12.5c3.4 2.4 4.6 6.4 3.4 10.4L24 26.5l-3.4-3.6c-1.2-4 0-8 3.4-10.4z" />
          <path {...s} strokeWidth={3} d="M24 26.5v7" />
        </>
      );
  }
}

/** The leaves round a closed bud, or the petals of an open flower. */
function Ring({ open, dim }: { open: boolean; dim: boolean }) {
  const n = open ? 6 : 5;
  const items = Array.from({ length: n }, (_, i) => (i * 360) / n + (open ? 0 : -90));
  if (open) {
    return (
      <>
        {items.map(a => (
          <ellipse key={a} cx="24" cy="8.5" rx="6.2" ry="8" transform={`rotate(${a} 24 24)`} fill={GARDEN.petal} stroke={GARDEN.petalEdge} strokeWidth="1.2" />
        ))}
      </>
    );
  }
  return (
    <>
      {items.map(a => (
        <path
          key={a}
          d="M24 1c5.4 3 6.6 8.4 0 14-6.6-5.6-5.4-11 0-14z"
          transform={`rotate(${a} 24 24)`}
          fill={dim ? '#71857a' : GARDEN.leaf}
          stroke={dim ? '#34403a' : GARDEN.leafDark}
          strokeWidth="1.2"
        />
      ))}
    </>
  );
}

/**
 * A node badge. A closed bud (green leaves) is a floor ahead, grey when
 * locked. Once passed it is an open flower. The mark sits on a dark core.
 */
export function GardenNodeIcon({ type, state }: { type: MapNodeType; state: 'here' | 'done' | 'open' | 'locked' }) {
  const bloomed = state === 'done' || state === 'here';
  const dim = state === 'locked';
  const mark = dim ? '#c9d4c6' : bloomed ? GARDEN.pollen : GARDEN.lime;
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false">
      <Ring open={bloomed} dim={dim} />
      <circle cx="24" cy="24" r="13" fill={GARDEN.core} stroke={bloomed ? GARDEN.pollen : dim ? '#4a564c' : GARDEN.leafDark} strokeWidth="1.8" />
      <TypeMark type={type} color={mark} />
    </svg>
  );
}

/** The boss node: a big closed bud on a stalk, still wrapped in its leaves. */
export function BossBud({ state }: { state: 'here' | 'done' | 'open' | 'locked' }) {
  const bloomed = state === 'done' || state === 'here';
  const dim = state === 'locked';
  const bud = bloomed ? GARDEN.petal : dim ? '#7a6a80' : '#a25a8a';
  const mark = dim ? '#c9d4c6' : bloomed ? GARDEN.pollen : GARDEN.lime;
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M32 2c10 7 16 16 16 26 0 11-7 19-16 19S16 39 16 28C16 18 22 9 32 2z" fill={bud} stroke={GARDEN.core} strokeWidth="2" />
      <path d="M16 30c3 12 9 17 16 17-2-9-8-16-16-17zM48 30c-3 12-9 17-16 17 2-9 8-16 16-17z" fill={dim ? '#5a6a5c' : GARDEN.leaf} stroke={GARDEN.leafDark} strokeWidth="1.6" />
      <circle cx="32" cy="27" r="12" fill={GARDEN.core} />
      <g transform="translate(8 3)">
        <TypeMark type="boss" color={mark} />
      </g>
      <path d="M32 47v15" stroke={dim ? '#5a6a5c' : GARDEN.leaf} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

/** The terracotta pot at the bottom that the vine grows out of. */
export function VinePot() {
  return (
    <svg viewBox="0 0 64 48" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M32 18c-2-6-8-10-15-9 2 6 8 9 15 9zM32 16c2-7 8-11 16-10-2 7-9 10-16 10z" fill={GARDEN.leaf} stroke={GARDEN.leafDark} strokeWidth="1.4" />
      <path d="M32 22V8" stroke={GARDEN.leaf} strokeWidth="3" strokeLinecap="round" />
      <path d="M14 22h36l-4 24H18z" fill={GARDEN.pot} stroke={GARDEN.core} strokeWidth="2" />
      <rect x="11" y="19" width="42" height="7" rx="2" fill={GARDEN.potRim} stroke={GARDEN.core} strokeWidth="2" />
    </svg>
  );
}

/** A fern frond hanging from the glass roof. */
export function HangingFern() {
  const leaves = Array.from({ length: 7 }, (_, i) => i);
  return (
    <svg viewBox="0 0 60 120" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M30 0c0 40-4 80-12 116" stroke={GARDEN.leafDark} strokeWidth="2.4" fill="none" />
      {leaves.map(i => {
        const y = 14 + i * 14;
        const x = 30 - (y / 116) ** 2 * 12;
        const len = 18 - i * 1.6;
        return (
          <g key={i}>
            <ellipse cx={x - len / 2} cy={y + 3} rx={len / 2} ry="3" transform={`rotate(24 ${x} ${y})`} fill={GARDEN.moss} />
            <ellipse cx={x + len / 2} cy={y + 3} rx={len / 2} ry="3" transform={`rotate(-24 ${x} ${y})`} fill={GARDEN.moss} />
          </g>
        );
      })}
    </svg>
  );
}
