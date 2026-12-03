import type { MapNodeType } from '@pigeon-chess/game-core';
import { MaskMark } from './MirrorArt';
import type { NodeState } from './TowerMap';

/**
 * Pigeon drawings for the Tower 5 map: a round slate pigeon for each node
 * with its type on its chest, the twelve perches for the boss, the Sanctum's
 * spire and the small birds of the murmuration. Slate grey on the game's
 * blue and white, with green and purple neck sheen as accents only.
 * All decoration (aria-hidden).
 *
 * Every pigeon is drawn twice over: wings up (`fly`) and wing folded with
 * legs down (`rest`). The map's CSS shows one or the other, so with Reduce
 * Motion every pigeon is already settled without any script.
 */

export const MM = {
  ink: '#112032',
  dim: '#33465e',
  slate: '#5d6878',
  slateDark: '#3b4452',
  slateLight: '#8f99a8',
  slateFaint: '#b9c1cc',
  chest: '#f6f8fb',
  green: '#2f8a5f',
  purple: '#7b4fb0',
  brass: '#c0923f',
  brassDark: '#7a5a22',
  brassFace: '#e8c97e',
  eye: '#e07b39',
  leg: '#c26a6a',
} as const;

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The node type, drawn in a 48 box centred on 24,24, as on the other maps. */
function TypeMark({ type, color }: { type: MapNodeType; color: string }) {
  const s = { ...line, stroke: color, strokeWidth: 2.6 };
  switch (type) {
    case 'match':
    case 'tough':
      return (
        <>
          <circle cx="24" cy="18" r="4.4" fill={color} />
          <path fill={color} d="M21.4 22.6h5.2l-.4 1.8c1 2.6 2.6 4.6 4.4 6.2V34H17.4v-3.4c1.8-1.6 3.4-3.6 4.4-6.2z" />
          {type === 'tough' && <path {...s} strokeWidth={2.2} d="M16.5 12.5l1.5-5 3 2.6 3-4 3 4 3-2.6 1.5 5" />}
        </>
      );
    case 'event':
      return (
        <>
          {/* a notice for pigeons */}
          <rect x="14" y="15" width="20" height="18" rx="1.5" fill={color} />
          <path {...s} stroke={MM.slateDark} strokeWidth={1.8} d="M18 20.5h12M18 24.5h12M18 28.5h7" />
        </>
      );
    case 'roost':
      return (
        <>
          {/* the Bread Stall: a roll */}
          <path fill={color} d="M12 28c0-7 5.4-11 12-11s12 4 12 11c0 2.4-1.6 4-4 4H16c-2.4 0-4-1.6-4-4z" />
          <path {...s} stroke={MM.slateDark} strokeWidth={1.8} d="M19 20.5l2 4.5M24 19.5v5M29 20.5l-2 4.5" />
        </>
      );
    case 'perch':
      return (
        <>
          {/* a pew rail */}
          <path {...s} d="M13 18h22M13 31h22M16 18v13M21 18v13M27 18v13M32 18v13" />
        </>
      );
    default:
      return <circle cx="24" cy="24" r="5" fill={color} />;
  }
}

/**
 * A round pigeon. `fly` and `rest` are the class names of the wings-up and
 * folded groups; the map's CSS decides which shows.
 */
export function PigeonNode({
  type,
  state,
  masked,
  fly,
  rest,
}: {
  type: MapNodeType;
  state: NodeState;
  masked?: boolean;
  fly: string;
  rest: string;
}) {
  const locked = state === 'locked';
  const body = locked ? MM.slateLight : MM.slate;
  const dark = locked ? '#7a8494' : MM.slateDark;
  const mark = MM.chest;
  return (
    <svg viewBox="0 0 56 54" width="100%" height="100%" aria-hidden="true" focusable="false">
      {/* wings up, behind the body */}
      <g className={fly}>
        <path fill={dark} d="M13 25C8 18 4 10 4 2c5 5 12 9 19 17z" />
        <path fill={dark} d="M22 20c0-8 4-15 11-19 0 7-1 13-2 19z" />
        <path {...line} stroke={body} strokeWidth={1.4} d="M8 9l4 6M14 8l3 7M28 6l-1 8" />
      </g>
      {/* tail */}
      <path fill={dark} d="M3 27l9-5 1 13z" />
      {/* legs, landed only */}
      <g className={rest}>
        <path {...line} stroke={MM.leg} strokeWidth={2} d="M22 44l-1 6M31 44l1 6" />
      </g>
      <ellipse cx="27" cy="31" rx="18" ry="15" fill={body} />
      {/* folded wing with its two dark bars, landed only */}
      <g className={rest}>
        <path fill={dark} d="M9.5 27c3-5 7-7 11-6.5-2 5-5.5 9-10 12z" />
      </g>
      {/* neck sheen: green and purple, small */}
      <ellipse cx="38" cy="21" rx="6.5" ry="6" fill={locked ? '#7d9a8c' : MM.green} />
      <ellipse cx="36.6" cy="24" rx="5" ry="3.4" fill={locked ? '#9488a6' : MM.purple} />
      <circle cx="42" cy="13.5" r="7.5" fill={body} />
      <path fill={MM.slateDark} d="M49 12.6l5.5 1.8-5.5 1.6z" />
      <circle cx="44.2" cy="12" r="1.9" fill={MM.eye} />
      <circle cx="44.5" cy="12" r="0.8" fill={MM.ink} />
      {/* the node's type on its chest */}
      <g transform="translate(27 32) scale(0.58) translate(-24 -24)">
        {masked ? <MaskMark color={mark} /> : <TypeMark type={type} color={mark} />}
      </g>
    </svg>
  );
}

function SmallPigeon({ x, y, flip, apart }: { x: number; y: number; flip?: boolean; apart?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
      <ellipse cx="0" cy="0" rx="5.2" ry="4.4" fill={apart ? MM.slateDark : MM.slate} />
      <circle cx="3.6" cy="-4.2" r="2.7" fill={apart ? MM.slateDark : MM.slate} />
      <path d="M2.2-2.4c1 .6 2.2.6 3 0" stroke={MM.green} strokeWidth="1.4" fill="none" />
      <path d="M6-4.6l2 .6-2 .6z" fill={MM.ink} />
      {!apart && <circle cx="-1" cy="0.6" r="1.5" fill={MM.brassFace} />}
    </g>
  );
}

/** The boss: twelve perches in a grid, eleven voters with badges, and Gerald a little apart. */
export function TwelvePerches({ state }: { state: NodeState }) {
  const lit = state !== 'locked';
  const cols = [14, 31, 48, 65];
  const rows = [22, 41, 60];
  let n = 0;
  return (
    <svg viewBox="0 0 88 80" width="100%" height="100%" aria-hidden="true" focusable="false">
      <rect x="2" y="4" width="84" height="72" rx="8" fill={lit ? MM.brass : '#a89a80'} />
      <rect x="6" y="8" width="76" height="64" rx="5" fill={lit ? '#e9eef4' : '#d5dae1'} />
      {rows.map(y =>
        cols.map(x => {
          const i = n++;
          return (
            <g key={`${x}.${y}`}>
              <rect x={x - 7} y={y + 4} width="14" height="2.6" rx="1.3" fill={lit ? MM.brassDark : '#8a7f6c'} />
              {i !== 11 && <SmallPigeon x={x} y={y} flip={i % 3 === 1} />}
            </g>
          );
        }),
      )}
      {/* Gerald, apart, not voting */}
      <rect x="72" y="64" width="10" height="2.6" rx="1.3" fill={lit ? MM.brassDark : '#8a7f6c'} />
      <SmallPigeon x={77} y={60} apart />
    </svg>
  );
}

/** A small bird of the murmuration, wings up. */
export function FlockBird() {
  return (
    <svg viewBox="0 0 16 10" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path fill={MM.slate} d="M0 4.5C2.5.5 5 1 8 5c3-4 5.5-4.5 8-.5-2.6-1-5 0-8 4.5C5 4.5 2.6 3.5 0 4.5z" />
    </svg>
  );
}

/** A small pigeon sitting on the tower wall. */
export function SittingBird() {
  return (
    <svg viewBox="0 0 18 14" width="100%" height="100%" aria-hidden="true" focusable="false">
      <ellipse cx="8" cy="8.5" rx="6.5" ry="4.8" fill={MM.slate} />
      <circle cx="13" cy="4" r="3" fill={MM.slate} />
      <path d="M11.4 6.2c1 .7 2.4.7 3.2 0" stroke={MM.green} strokeWidth="1.4" fill="none" />
      <path d="M15.8 3.4l2 .7-2 .6z" fill={MM.ink} />
      <path d="M1.5 7l-1.5 2 3 .5z" fill={MM.slateDark} />
    </svg>
  );
}

/** The Sanctum's spire over the title, with the weathervane pigeon. */
export function Spire() {
  return (
    <svg viewBox="0 0 120 60" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M60 14 44 52h32z" fill={MM.slateLight} />
      <path d="M60 14v38" stroke={MM.slateFaint} strokeWidth="1.2" />
      <rect x="40" y="50" width="40" height="8" rx="1" fill={MM.slate} />
      <path d="M60 3v11" stroke={MM.brassDark} strokeWidth="1.6" />
      <g transform="translate(60 6)">
        <ellipse cx="0" cy="0" rx="5" ry="3.6" fill={MM.brass} />
        <circle cx="4" cy="-3" r="2.2" fill={MM.brass} />
        <path d="M6-3.4l2 .5-2 .6zM-4.6-.6l-3-2 .6 3.4z" fill={MM.brassDark} />
      </g>
    </svg>
  );
}
