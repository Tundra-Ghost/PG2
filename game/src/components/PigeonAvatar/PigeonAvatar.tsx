import type { ReactNode } from 'react';
import { AVATAR_ORDER, DEFAULT_AVATAR_BODY, type AvatarSlotId } from '../../gameCoreLite';

/**
 * The pigeon avatar (docs/progression.md section 5). Placeholder vector art on a
 * 100x100 grid: one bust facing right, a part per slot drawn back to front.
 * The graphic artist can swap any part one-for-one by id.
 */

interface Palette {
  body: string;
  wing: string;
  belly: string;
  neckA: string;
  neckB: string;
  /** Pied: lighter patches. */
  patch?: string;
}

const PALETTES: Record<string, Palette> = {
  'avatar:rock_dove': { body: '#8a8298', wing: '#6e6680', belly: '#a59cb2', neckA: '#4f8a5a', neckB: '#7a4f8e' },
  'avatar:slate': { body: '#5b6472', wing: '#48505c', belly: '#6d7684', neckA: '#3f6b55', neckB: '#5d4874' },
  'avatar:pied_feathers': { body: '#ece8e1', wing: '#ece8e1', belly: '#f6f3ee', neckA: '#4f8a5a', neckB: '#7a4f8e', patch: '#6e6680' },
  'avatar:golden_feathers': { body: '#d9a93a', wing: '#b98a22', belly: '#ebc463', neckA: '#f3dc8c', neckB: '#c08a1a' },
};

const INK = '#1b1a22';

function Body({ id }: { id: string }) {
  const p = PALETTES[id] ?? PALETTES[DEFAULT_AVATAR_BODY];
  return (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      <ellipse cx="46" cy="82" rx="32" ry="24" fill={p.body} />
      <ellipse cx="50" cy="88" rx="18" ry="12" fill={p.belly} stroke="none" />
      <path d="M22 78c6-14 22-18 34-12-4 12-18 20-34 12z" fill={p.wing} />
      {p.patch && <path d="M28 74c6-5 14-6 20-3-4 6-12 8-20 3z" fill={p.patch} stroke="none" />}
      <path d="M44 58c4 6 16 8 24 2l-2 12c-8 4-18 2-24-4z" fill={p.neckA} />
      <path d="M46 62c6 4 14 4 20 0" stroke={p.neckB} strokeWidth="3" fill="none" />
      <circle cx="58" cy="40" r="17" fill={p.body} />
      <path d="M73 38l11 4-11 4z" fill="#3a3330" />
      <path d="M72 37c2-2 4-2 5 0" stroke="#efe6dc" strokeWidth="2" fill="none" />
    </g>
  );
}

const DEFAULT_EYES = (
  <g>
    <circle cx="64" cy="36" r="3.4" fill="#e8762c" stroke={INK} strokeWidth="1" />
    <circle cx="64.6" cy="36" r="1.6" fill={INK} />
  </g>
);

const PARTS: Record<string, ReactNode> = {
  // Eyes
  'avatar:suspicious_eyes': (
    <g>
      <circle cx="64" cy="36" r="3.4" fill="#e8762c" stroke={INK} strokeWidth="1" />
      <circle cx="65" cy="36.6" r="1.6" fill={INK} />
      <path d="M59.5 33.5h9" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    </g>
  ),
  'avatar:viktors_monocle': (
    <g fill="none" stroke="#b8902a" strokeWidth="1.6">
      {DEFAULT_EYES}
      <circle cx="64" cy="36" r="5.6" />
      <path d="M69 40c2 6 0 12-4 16" strokeDasharray="1.5 1.5" />
    </g>
  ),
  // Neck
  'avatar:gold_chain': (
    <path d="M44 63c6 9 18 11 26 3" fill="none" stroke="#d4a72c" strokeWidth="2.6" strokeDasharray="2.6 1.4" strokeLinecap="round" />
  ),
  // Head
  'avatar:beanie': (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M42 33c0-12 9-18 17-18s16 6 16 17z" fill="#2f6db3" />
      <path d="M41 31h35v6H41z" fill="#1f5590" />
    </g>
  ),
  'avatar:winter_beanie': (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M42 33c0-12 9-18 17-18s16 6 16 17z" fill="#c8402f" />
      <path d="M41 31h35v6H41z" fill="#f3efe6" />
      <circle cx="59" cy="13" r="4.5" fill="#f3efe6" />
    </g>
  ),
  'avatar:graduation_cap': (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M46 28h26v6H46z" fill="#22252e" />
      <path d="M38 24l21-8 21 8-21 8z" fill="#2e3240" />
      <path d="M78 24v12" stroke="#e2b23c" strokeWidth="1.8" />
      <circle cx="78" cy="37" r="1.8" fill="#e2b23c" stroke="none" />
    </g>
  ),
  'avatar:odd_socks': (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M44 28c2-8 10-12 18-10l-1 8c6 0 10 3 10 7l-27 1z" fill="#e85d8a" />
      <path d="M48 22l12-2M47 26l13-1" stroke="#ffffff" strokeWidth="1.4" />
    </g>
  ),
  'avatar:crumb_crown': (
    <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
      <path d="M44 28l2-12 6 7 7-10 7 10 6-7 2 12z" fill="#e2b23c" />
      <circle cx="52" cy="25" r="1.6" fill="#f6e6b4" />
      <circle cx="59" cy="22" r="1.8" fill="#f6e6b4" />
      <circle cx="66" cy="25" r="1.6" fill="#f6e6b4" />
    </g>
  ),
  // Held
  'avatar:baguette': (
    <g stroke={INK} strokeWidth="1.6">
      <rect x="62" y="74" width="34" height="9" rx="4.5" transform="rotate(-24 79 78)" fill="#d9a560" />
      <path d="M70 80l3-4M78 77l3-4M86 73l3-4" stroke="#8a5a26" strokeWidth="1.4" />
    </g>
  ),
  'avatar:golden_baguette': (
    <g stroke={INK} strokeWidth="1.6">
      <rect x="62" y="74" width="34" height="9" rx="4.5" transform="rotate(-24 79 78)" fill="#e9c13c" />
      <path d="M70 80l3-4M78 77l3-4M86 73l3-4" stroke="#a0781a" strokeWidth="1.4" />
    </g>
  ),
  'avatar:bottle_cap': (
    <g stroke={INK} strokeWidth="1.4">
      <circle cx="80" cy="80" r="8" fill="#c8402f" />
      <circle cx="80" cy="80" r="4.5" fill="#f3efe6" />
    </g>
  ),
};

interface PigeonAvatarProps {
  parts: Partial<Record<AvatarSlotId, string>>;
  size?: number;
  /** Shown to screen readers; leave out when a name is next to it. */
  label?: string;
  className?: string;
}

export default function PigeonAvatar({ parts, size = 96, label, className }: PigeonAvatarProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {AVATAR_ORDER.map(slot => {
        if (slot === 'body') return <Body key={slot} id={parts.body ?? DEFAULT_AVATAR_BODY} />;
        if (slot === 'eyes') return <g key={slot}>{(parts.eyes && PARTS[parts.eyes]) || DEFAULT_EYES}</g>;
        const id = parts[slot];
        return id && PARTS[id] ? <g key={slot}>{PARTS[id]}</g> : null;
      })}
    </svg>
  );
}

/** Ids this file can draw, so a test can check every avatar item has art. */
export const DRAWN_PARTS: readonly string[] = [...Object.keys(PALETTES), ...Object.keys(PARTS)];
