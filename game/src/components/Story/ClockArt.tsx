import type { MapNodeType } from '@pigeon-chess/game-core';

/**
 * Brass and walnut drawings for the Tower 2 (Clocktower) map: node badges,
 * the pendulum and the gears behind the case. All decoration (aria-hidden).
 */

export const BRASS = {
  light: '#f3cf6e',
  main: '#d9a441',
  dark: '#8c6420',
  cream: '#f6ead2',
  enamel: '#1c120c',
  pewter: '#8a7c6c',
  wood: '#3a2618',
} as const;

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** A gear outline path centred on (cx, cy). */
export function gearPath(cx: number, cy: number, r: number, teeth: number, depth: number): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const corners = [
      [a - step * 0.22, r],
      [a - step * 0.14, r + depth],
      [a + step * 0.14, r + depth],
      [a + step * 0.22, r],
      [a + step * 0.5, r],
    ];
    for (const [ang, rad] of corners) pts.push(`${(cx + rad * Math.cos(ang)).toFixed(2)} ${(cy + rad * Math.sin(ang)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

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
          {/* a hand bell */}
          <path {...s} d="M17 28.5c1.4-1.2 1.6-3 1.6-6 0-3.4 2.4-6.2 5.4-6.2s5.4 2.8 5.4 6.2c0 3 .2 4.8 1.6 6zM24 16.3v-2.4" />
          <circle cx="24" cy="31" r="1.6" fill={color} />
        </>
      );
    case 'roost':
      return (
        <>
          {/* the Clock Shop: a little clock face */}
          <circle cx="24" cy="24" r="8" {...s} />
          <path {...s} d="M24 24v-4.6M24 24l3.2 2" />
        </>
      );
    case 'perch':
      return (
        <>
          {/* an hourglass: a rest */}
          <path {...s} d="M18.5 15h11M18.5 33h11M20 15c0 5 8 5 8 9s-8 4-8 9M28 15c0 5-8 5-8 9s8 4 8 9" />
        </>
      );
    case 'boss':
      return (
        <>
          {/* the open ledger */}
          <path {...s} d="M24 18.5c-2.6-1.6-5.4-2-8-1.6v13c2.6-.4 5.4 0 8 1.6 2.6-1.6 5.4-2 8-1.6v-13c-2.6-.4-5.4 0-8 1.6zM24 18.5v13" />
        </>
      );
  }
}

/** A node badge: a brass gear with the node's mark on dark enamel. */
export function ClockNodeIcon({ type, dim }: { type: MapNodeType; dim: boolean }) {
  const metal = dim ? BRASS.pewter : BRASS.main;
  const mark = dim ? '#cbbfae' : BRASS.light;
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d={gearPath(24, 24, 19, 12, 3.4)} fill={metal} stroke={BRASS.enamel} strokeWidth="1.4" />
      <circle cx="24" cy="24" r="15" fill={BRASS.enamel} stroke={dim ? '#5e5246' : BRASS.dark} strokeWidth="1.6" />
      <TypeMark type={type} color={mark} />
    </svg>
  );
}

/** The pendulum that swings at the bottom of the case. */
export function Pendulum() {
  return (
    <svg viewBox="0 0 60 120" width="100%" height="100%" aria-hidden="true" focusable="false">
      <rect x="28.5" y="0" width="3" height="88" fill={BRASS.dark} />
      <rect x="29.3" y="0" width="1" height="88" fill={BRASS.light} opacity="0.7" />
      <circle cx="30" cy="98" r="17" fill={BRASS.main} stroke={BRASS.enamel} strokeWidth="2" />
      <circle cx="30" cy="98" r="11" fill="none" stroke={BRASS.dark} strokeWidth="2" />
      <circle cx="25" cy="93" r="3.4" fill={BRASS.light} opacity="0.85" />
    </svg>
  );
}

/** A plain gear for the case margins. */
export function Gear({ teeth = 10 }: { teeth?: number }) {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d={gearPath(32, 32, 26, teeth, 4.5)} fill="currentColor" />
      <circle cx="32" cy="32" r="16" fill="none" stroke={BRASS.enamel} strokeWidth="3" opacity="0.55" />
      <circle cx="32" cy="32" r="5" fill={BRASS.enamel} opacity="0.7" />
    </svg>
  );
}

/** The great clock face behind the boss floor: twelve hour marks, hands near twelve. */
export function GreatClock() {
  const marks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const r1 = i % 3 === 0 ? 30 : 33;
    return (
      <line
        key={i}
        x1={(40 + r1 * Math.sin(a)).toFixed(2)}
        y1={(40 - r1 * Math.cos(a)).toFixed(2)}
        x2={(40 + 36 * Math.sin(a)).toFixed(2)}
        y2={(40 - 36 * Math.cos(a)).toFixed(2)}
        stroke={BRASS.main}
        strokeWidth={i % 3 === 0 ? 3 : 1.6}
      />
    );
  });
  return (
    <svg viewBox="0 0 80 80" width="100%" height="100%" aria-hidden="true" focusable="false">
      <circle cx="40" cy="40" r="38" fill="#2a1a10" stroke={BRASS.main} strokeWidth="2.4" />
      {marks}
      <path d="M40 40L40 14M40 40L37 21" stroke={BRASS.light} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="40" cy="40" r="3" fill={BRASS.light} />
    </svg>
  );
}
