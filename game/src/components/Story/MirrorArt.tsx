import type { MapNodeType } from '@pigeon-chess/game-core';
import type { NodeState } from './TowerMap';

/**
 * Mirror Palace drawings for the Tower 4 map: oval gilt mirror badges for
 * the nodes, a domino mask for Masked nodes, the treaty seal for the boss and
 * the chandelier at the top. Silver, violet and gold only: cyan and teal stay
 * for fog (art direction 2.5). All decoration (aria-hidden).
 */

export const MIRROR = {
  night: '#17182a',
  ink: '#f3f1fa',
  dim: '#cdc8e0',
  silver: '#d9dce8',
  glass: '#b9bdd6',
  glassDim: '#4a4c68',
  gold: '#e3b955',
  goldDark: '#9a7426',
  violet: '#7a5aa8',
  violetDark: '#3c2c5e',
  core: '#1b1c30',
} as const;

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function TypeMark({ type, color }: { type: MapNodeType; color: string }) {
  const s = { ...line, stroke: color, strokeWidth: 2.4 };
  switch (type) {
    case 'match':
    case 'tough':
      return (
        <>
          <circle cx="24" cy="19" r="4" fill={color} />
          <path fill={color} d="M21.6 23h4.8l-.4 1.6c1 2.4 2.4 4.4 4 5.8V33H18v-2.6c1.6-1.4 3-3.4 4-5.8z" />
          {type === 'tough' && <path {...s} strokeWidth={2} d="M17.5 13.5l1.4-4.6 2.8 2.4 2.3-3.6 2.3 3.6 2.8-2.4 1.4 4.6" />}
        </>
      );
    case 'event':
      return (
        <>
          {/* a sealed invitation */}
          <rect x="14" y="16" width="20" height="14" rx="1.5" fill={color} />
          <path {...s} stroke={MIRROR.core} strokeWidth={1.8} d="M14.6 16.8 24 24l9.4-7.2" />
          <circle cx="24" cy="24.5" r="2.6" fill="#b8323a" />
        </>
      );
    case 'roost':
      return (
        <>
          {/* the Cloakroom: a coat hanger */}
          <path {...s} d="M24 17.5c0-2.6 3.6-2.6 3.6-5M24 17.5 13.5 27h21z" />
          <path {...s} strokeWidth={1.6} d="M17 30h14" />
        </>
      );
    case 'perch':
      return (
        <>
          {/* the balcony railing */}
          <path {...s} d="M13 18h22M13 31h22M16 18v13M21 18v13M27 18v13M32 18v13" />
        </>
      );
    default:
      return <circle cx="24" cy="24" r="5" fill={color} />;
  }
}

/** A domino mask: the mark for a Masked node. */
export function MaskMark({ color = MIRROR.ink }: { color?: string }) {
  return (
    <>
      <path
        fill={color}
        d="M12 19.5c3.6-1.6 8-1.2 12 1 4-2.2 8.4-2.6 12-1 .4 4.4-1.2 8.6-5 9.6-2.6.7-5-.6-7-2.8-2 2.2-4.4 3.5-7 2.8-3.8-1-5.4-5.2-5-9.6z"
      />
      <ellipse cx="18.6" cy="23.2" rx="2.6" ry="1.8" fill={MIRROR.core} />
      <ellipse cx="29.4" cy="23.2" rx="2.6" ry="1.8" fill={MIRROR.core} />
      <path {...line} stroke={color} strokeWidth={1.6} d="M36 20.5c2 .2 3.4 1.4 4 3.4M12 20.5c-2 .2-3.4 1.4-4 3.4" />
    </>
  );
}

/** An oval mirror in a gilt frame. The glass brightens when Viktor can go there. */
function Frame({ state, children }: { state: NodeState; children: React.ReactNode }) {
  const lit = state === 'open' || state === 'here';
  const glass = state === 'locked' ? MIRROR.glassDim : lit ? MIRROR.glass : '#8c8faa';
  const frame = state === 'locked' ? '#7a6a48' : MIRROR.gold;
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false">
      <ellipse cx="24" cy="24" rx="20.5" ry="22" fill={frame} />
      <ellipse cx="24" cy="24" rx="17.5" ry="19" fill={glass} />
      {/* a glint across the glass, top left */}
      <path d="M12.5 17c2-4.6 5.4-7.4 9.6-8.4" stroke="#ffffff" strokeOpacity={lit ? 0.75 : 0.3} strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="3" r="2" fill={frame} />
      {children}
    </svg>
  );
}

export function MirrorNodeIcon({ type, state, masked }: { type: MapNodeType; state: NodeState; masked?: boolean }) {
  const mark = state === 'locked' ? '#c4c2d4' : MIRROR.core;
  return <Frame state={state}>{masked ? <MaskMark color={state === 'locked' ? '#c4c2d4' : MIRROR.violetDark} /> : <TypeMark type={type} color={mark} />}</Frame>;
}

/** The boss: the treaty table seen from above, a silver half-mask on the green baize. */
export function TreatySeal({ state }: { state: NodeState }) {
  const lit = state !== 'locked';
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false">
      <rect x="3" y="9" width="58" height="46" rx="8" fill={lit ? MIRROR.gold : '#7a6a48'} />
      <rect x="7" y="13" width="50" height="38" rx="5" fill={lit ? '#2f5a3e' : '#2c3a32'} />
      <path
        fill={lit ? MIRROR.silver : '#9a9cb0'}
        d="M14 27c5-2.4 11.6-2 18 1.4 6.4-3.4 13-3.8 18-1.4.6 6.4-1.8 12.4-7.4 13.8-3.8 1-7.4-.8-10.6-4-3.2 3.2-6.8 5-10.6 4-5.6-1.4-8-7.4-7.4-13.8z"
      />
      <ellipse cx="23.5" cy="32" rx="3.6" ry="2.4" fill={MIRROR.core} />
      <ellipse cx="40.5" cy="32" rx="3.6" ry="2.4" fill={MIRROR.core} />
      {/* two inkwells and a pen for each side */}
      <circle cx="13" cy="46" r="3" fill={MIRROR.core} />
      <circle cx="51" cy="46" r="3" fill={MIRROR.core} />
      <path d="M17 19l9-3M47 19l-9-3" stroke={lit ? MIRROR.ink : '#c4c2d4'} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** The chandelier that hangs over the title. */
export function Chandelier() {
  return (
    <svg viewBox="0 0 120 56" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M60 0v12" stroke={MIRROR.gold} strokeWidth="2" />
      <path d="M22 26c10 12 66 12 76 0" stroke={MIRROR.gold} strokeWidth="2.5" fill="none" />
      <path d="M36 22c8 8 40 8 48 0" stroke={MIRROR.gold} strokeWidth="2" fill="none" />
      <circle cx="60" cy="16" r="5" fill={MIRROR.gold} />
      {[22, 41, 60, 79, 98].map(x => (
        <g key={x}>
          <rect x={x - 1.5} y="20" width="3" height="8" fill={MIRROR.silver} />
          <path d={`M${x} 12c3 3 3 6 0 8-3-2-3-5 0-8z`} fill="#f6d77a" />
          <path d={`M${x} 30l-3 7h6z`} fill={MIRROR.glass} opacity="0.9" />
        </g>
      ))}
    </svg>
  );
}
