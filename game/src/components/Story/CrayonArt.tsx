import type { MapNodeType } from '@pigeon-chess/game-core';

/**
 * Wren's crayon drawings for the Tower 1 map: node icons and margin doodles.
 * All of it is decoration (aria-hidden). Lines go through the crayon filter
 * that CrayonDefs puts on the page, which roughens the edges and adds grain.
 */

export const CRAYON = {
  blue: '#2963a6',
  navy: '#1d3a5f',
  red: '#c0392b',
  orange: '#e08a1e',
  yellow: '#f2c230',
  brown: '#8a5a2b',
  green: '#3f8f4f',
  grey: '#8b98a8',
} as const;

/** The SVG filters every crayon stroke uses. Render once per map. */
export function CrayonDefs({ id }: { id: string }) {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id={id} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="wobble" />
          <feDisplacementMap in="SourceGraphic" in2="wobble" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="1.7" numOctaves="1" seed="11" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 2.35" result="holes" />
          <feComposite in="rough" in2="holes" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}

interface ArtProps {
  filter: string;
}

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** A crayon pawn, used twice and crossed for a match. */
function Pawn({ x, y, rot, color }: { x: number; y: number; rot: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path {...line} stroke={color} strokeWidth="2.6" d="M-1 -11c3.2-.3 4.6 3.4 2.2 5.4-2.5 1.9-5.6-.4-4.7-3 .4-1.2 1.4-2.2 2.5-2.4zM-3.4 -5c-.8 3.6-2.2 6.2-4.2 8.6M3.2 -5.2c.6 3.4 2.1 6.1 4.3 8.4M-8.6 4c5.4-.8 11.4-.9 17.6.3M-9 4.2l.3 3.2c6-.6 12-.5 17.8.2l.2-3.4" />
    </g>
  );
}

function MatchIcon({ tough }: { tough: boolean }) {
  return (
    <>
      <Pawn x={18} y={30} rot={-24} color={CRAYON.blue} />
      <Pawn x={30} y={30} rot={22} color={CRAYON.red} />
      {tough && (
        <path
          {...line}
          stroke={CRAYON.orange}
          strokeWidth="2.6"
          fill={CRAYON.yellow}
          d="M14.5 15.5l1.4-9.2 5.1 5.3 3.4-7.1 3.2 7.4 5.4-5.6 1 9.5c-6.6-1.1-12.8-1.2-19.5-.3z"
        />
      )}
    </>
  );
}

function FeatherIcon() {
  return (
    <>
      <path {...line} stroke={CRAYON.blue} strokeWidth="2.6" d="M12.5 38.5c4.8-11.6 11.3-21.6 23.4-29.2 1.8 9.4-3.9 21.4-15.3 26.1-2.7 1.1-5.3 1.5-8.1 3.1z" />
      <path {...line} stroke={CRAYON.navy} strokeWidth="2.2" d="M9.5 42.5c7-10.4 13.4-17.8 21.6-25.2M20 31.5l-4.8-1.4M24.4 26.4l-4.6-2M28.4 21.6l-3.8-2.6" />
    </>
  );
}

function BreadIcon() {
  return (
    <>
      <path
        {...line}
        stroke={CRAYON.brown}
        strokeWidth="2.6"
        fill="#f2d39a"
        d="M8.5 31c-1.6-8.2 6.4-14.6 15.8-14.9 9.5-.4 17.2 5.4 16 13.4-.3 2.6-2.6 4.3-5.4 4.6-7.1.7-14.4.8-21.5.2-2.6-.3-4.5-1.3-4.9-3.3z"
      />
      <path {...line} stroke={CRAYON.brown} strokeWidth="2.2" d="M16.8 21.2c1.8 2.4 2.4 5 2.2 7.8M24.4 19.8c1.5 2.6 1.9 5.4 1.4 8.4M31.6 21.4c1.2 2.2 1.4 4.6.8 7" />
    </>
  );
}

function BranchIcon() {
  return (
    <>
      <path {...line} stroke={CRAYON.brown} strokeWidth="3" d="M5.5 33.5c9.6-2.4 20.4-4.1 37-3.6M22.6 31.4c2.6-3.3 5.6-6 9.2-8.2" />
      <path {...line} stroke={CRAYON.green} strokeWidth="2.4" fill="#bfe0b4" d="M31.6 23.4c1.6-4.4 5.4-6.8 10.4-6.4-1.2 4.6-5 7.2-10.4 6.4zM13.2 32.4c-2.6-3.2-6.4-4-10.2-2.4 2.3 3 5.8 3.9 10.2 2.4z" />
      <path {...line} stroke={CRAYON.navy} strokeWidth="2.4" d="M27 25.6c-1-3.4.9-6.5 4.1-6.4 2.3.1 3.6 2 3.1 4M33.2 21.4l2.8-.4" />
    </>
  );
}

/** Wren's self-portrait: big smile, blazer, a crayon behind one ear. */
function WrenIcon() {
  return (
    <>
      <path {...line} stroke={CRAYON.blue} strokeWidth="2.6" fill="#a9c6ea" d="M9.5 46c.5-6.8 6-10.6 14.6-10.7 8.4-.1 14.3 3.8 14.6 10.7" />
      <path {...line} stroke={CRAYON.navy} strokeWidth="2.6" fill="#fbe3cf" d="M24 8.6c7 0 11.6 5 11.4 11.6-.2 6.8-5.2 11.6-11.6 11.5-6.4-.1-11.2-5-11.1-11.6.1-6.6 4.6-11.5 11.3-11.5z" />
      <path {...line} stroke={CRAYON.brown} strokeWidth="3" d="M12.6 17c2.4-6.6 8.6-9.4 15-8 3.8.8 6.4 3.2 7.6 6.6M15 11.8c-.6 2.4.2 4.2 1.8 5.4M19.6 9.6c0 2.4 1.2 4 3 4.8" />
      <path {...line} stroke={CRAYON.navy} strokeWidth="2.6" d="M19.6 19.6v1.6M28.4 19.4v1.6M18.8 25c3.3 3.2 7.2 3.2 10.6 0" />
      <path {...line} stroke={CRAYON.orange} strokeWidth="3.2" d="M35.6 7.2l-3.4 11" />
      <circle cx="16.6" cy="41" r="1.8" fill={CRAYON.red} />
      <circle cx="31.2" cy="40.4" r="1.8" fill={CRAYON.yellow} />
      <circle cx="24" cy="43.6" r="1.6" fill={CRAYON.green} />
    </>
  );
}

/** The node's icon inside its crayon circle. */
export function CrayonNodeIcon({ type, filter, ring }: ArtProps & { type: MapNodeType; ring: string }) {
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false">
      <g filter={`url(#${filter})`}>
        <path {...line} stroke={ring} strokeWidth="2.6" d="M24 2.8c11.6-.4 21.4 8.4 21.2 20.8-.2 11.8-9.6 21.4-21.6 21.2C11.8 44.6 2.6 35 2.9 23.2 3.2 11.8 12.6 3.2 24.6 3.4" />
        {type === 'match' && <MatchIcon tough={false} />}
        {type === 'tough' && <MatchIcon tough />}
        {type === 'event' && <FeatherIcon />}
        {type === 'roost' && <BreadIcon />}
        {type === 'perch' && <BranchIcon />}
        {type === 'boss' && <WrenIcon />}
      </g>
    </svg>
  );
}

/** A red crayon scribble around the node Viktor stands on. */
export function HereScribble({ filter }: ArtProps) {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path
        {...line}
        filter={`url(#${filter})`}
        stroke={CRAYON.red}
        strokeWidth="3.2"
        d="M33 3.5C49 3 61.4 15 60.6 31.4 59.8 48.4 46.4 61 30.4 60.4 14.6 59.8 3 47.2 3.6 31.2 4.2 15.4 16.8 4.6 31.6 4.4c11-.2 20.4 5.4 24.4 13.8"
      />
    </svg>
  );
}

/** A crayon tick for a cleared node. */
export function DoneTick({ filter }: ArtProps) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="11" fill={CRAYON.yellow} filter={`url(#${filter})`} />
      <path {...line} filter={`url(#${filter})`} stroke={CRAYON.navy} strokeWidth="3" d="M6.2 12.4l4 4.2 7.8-9.4" />
    </svg>
  );
}

export function Star({ filter, color = CRAYON.orange }: ArtProps & { color?: string }) {
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path
        {...line}
        filter={`url(#${filter})`}
        stroke={color}
        strokeWidth="2.6"
        fill={CRAYON.yellow}
        fillOpacity="0.55"
        d="M16 3.4l3.6 8.3 8.9.6-6.9 5.8 2.3 8.8L16.3 22l-7.8 4.9 2.2-8.9-6.9-5.6 9.1-.8z"
      />
    </svg>
  );
}

export function Pigeon({ filter, flip = false }: ArtProps & { flip?: boolean }) {
  return (
    <svg viewBox="0 0 56 40" width="100%" height="100%" aria-hidden="true" focusable="false">
      <g filter={`url(#${filter})`} transform={flip ? 'translate(56 0) scale(-1 1)' : undefined}>
        <path {...line} stroke={CRAYON.navy} strokeWidth="2.4" fill="#c9d3e0" d="M10 24c0-8.4 7-13.6 16.6-13.4 3-5.2 9.6-6.8 13.4-3.2 2.4 2.2 2.8 5.6 1.6 8.4 5.4 2.6 8.8 7.4 7.4 12-1.8 5.6-9.8 8.4-20 8-10.6-.4-19-4-19-11.8z" />
        <path {...line} stroke={CRAYON.green} strokeWidth="2.4" d="M33 15.6c2.6 1.4 5 1.6 7.6.8" />
        <path {...line} stroke={CRAYON.orange} strokeWidth="2.6" d="M45 9.2l5.2 1.6-4.8 2" />
        <circle cx="39.4" cy="9.6" r="1.4" fill={CRAYON.navy} />
        <path {...line} stroke={CRAYON.navy} strokeWidth="2.2" d="M10.4 22.6L3 20.4M20 22c4.8 2.4 9.6 2.8 14.4 1M22 35.6l-1.4 3.6M30 35.8l.6 3.4" />
      </g>
    </svg>
  );
}

export function BellTower({ filter }: ArtProps) {
  return (
    <svg viewBox="0 0 60 92" width="100%" height="100%" aria-hidden="true" focusable="false">
      <g filter={`url(#${filter})`}>
        <path {...line} stroke={CRAYON.red} strokeWidth="2.6" fill="#f4b8ad" d="M8.4 30.4L30.6 5.2l21.6 25.6z" />
        <path {...line} stroke={CRAYON.navy} strokeWidth="2.6" fill="#e7eef7" d="M12.6 30.6l-.6 58.4M48.2 30.6l.4 58.2M10.4 89.4c13.6-.6 26.6-.6 40 .2M12.4 30.8c12-.6 24-.4 35.8 0" />
        <path {...line} stroke={CRAYON.navy} strokeWidth="2.4" d="M21.6 52c-.6-8.4 2.6-13.6 8.8-13.8 6.2-.2 9.4 5 8.6 13.6zM20.6 52.4c6.8-.8 13-.8 19.4 0" />
        <path {...line} stroke={CRAYON.orange} strokeWidth="2.6" fill={CRAYON.yellow} d="M25 48.4c.4-4.4 2.4-6.8 5.4-6.8 3 0 5 2.6 5 6.8z" />
        <circle cx="30.4" cy="50.6" r="1.6" fill={CRAYON.brown} />
        <path {...line} stroke={CRAYON.blue} strokeWidth="2.4" d="M23.4 64.4h13.4v10.4H23.2zM30.2 64.6v10M23.4 69.6h13.4M26 89.2v-7c0-4.2 8.6-4.2 8.4 0v7" />
      </g>
    </svg>
  );
}
