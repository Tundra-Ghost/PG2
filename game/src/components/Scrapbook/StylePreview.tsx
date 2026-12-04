import { useId } from 'react';
import { MODIFIER_IDS } from '../../gameCoreLite';
import { CLOAK_LOOKS, LAVA_LOOKS, MINES_LOOKS, PIGEON_LOOKS, YEET_LOOKS } from '../../skins/cardLooks';

/**
 * A small picture of a card Style (or the base look) for the Scrapbook's
 * Style picker. It uses the same colours as the board (skins/cardLooks.ts),
 * so the preview always matches what shows in a match.
 */
const STYLE_LOOK: Record<string, string> = {
  'style:lava_magma': 'lava:magma',
  'style:lava_cold': 'lava:cold',
  'style:mines_classic': 'mines:classic',
  'style:mines_flowers': 'mines:flowers',
  'style:yeet_windup': 'yeet:windup',
  'style:yeet_barge': 'yeet:barge',
  'style:cloak_shimmer': 'cloak:shimmer',
  'style:cloak_smoke': 'cloak:smoke',
  'style:hatoful_rock': 'pigeons:rock',
  'style:hatoful_wood': 'pigeons:wood',
};

/** The base look of each card with Styles. */
const BASE_LOOK: Record<string, string> = {
  [MODIFIER_IDS.floorIsLava]: 'lava:magma',
  [MODIFIER_IDS.minesweeper]: 'mines:classic',
  [MODIFIER_IDS.yeet]: 'yeet:base',
  [MODIFIER_IDS.invisibilityCloak]: 'cloak:base',
  [MODIFIER_IDS.hatofulGambit]: 'pigeons:base',
};

/** The look a preview draws: a Style id, or the card's base look when `styleId` is empty. */
export function previewLook(cardId: string, styleId: string | null): string | undefined {
  return styleId ? STYLE_LOOK[styleId] : BASE_LOOK[cardId];
}

const SQUARE = '#e3eaf3';
const EDGE = '#0d233c';

function Lava({ look }: { look: 'magma' | 'cold' }) {
  const c = LAVA_LOOKS[look];
  const id = `pv-lava-${useId().replace(/:/g, '')}`;
  return (
    <>
      <defs>
        <radialGradient id={id} cx="35%" cy="35%" r="70%">
          <stop offset="0%" stopColor={c.hot} />
          <stop offset="55%" stopColor={c.mid} />
          <stop offset="100%" stopColor={c.bed} />
        </radialGradient>
      </defs>
      <rect x="5" y="5" width="22" height="22" fill={`url(#${id})`} stroke={c.rim} strokeWidth="2" />
      {c.frost && (
        <g stroke={c.frost} strokeWidth="1.5" strokeLinecap="round">
          <path d="M5 5l4 4M27 5l-4 4M27 27l-4-4M5 27l4-4" />
        </g>
      )}
      <path d="M22 25l3-5 3 5z" fill={c.glyph} />
    </>
  );
}

function Mines({ look }: { look: 'classic' | 'flowers' }) {
  const c = MINES_LOOKS[look];
  const petals = look === 'flowers' ? [0, 1, 2, 3, 4].map(i => {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / 5;
    return <circle key={i} cx={16 + Math.cos(a) * 8.5} cy={16 + Math.sin(a) * 8.5} r="4.5" fill={c.petal} />;
  }) : null;
  return (
    <>
      {petals}
      <circle cx="16" cy="16" r="9" fill={c.disc} />
      <text x="16" y="20.5" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="DM Mono, monospace" fill="#8ec5ff">1</text>
    </>
  );
}

function Yeet({ look }: { look: 'base' | 'windup' | 'barge' }) {
  const frame = <rect x="15" y="4" width="14" height="14" fill="none" stroke="#c8973a" strokeWidth="2" />;
  if (look === 'base') return <>{frame}<circle cx="9" cy="23" r="3" fill="#c8973a" /></>;
  const c = YEET_LOOKS[look];
  if (look === 'windup') {
    return (
      <>
        {frame}
        {[[6, 26, 1.6], [6, 19, 2], [9, 14, 2.4], [14, 11, 2.8]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill={c.trail} stroke={c.edge} strokeWidth="1" />
        ))}
        <path d="M22 5a6 6 0 1 1-6 6" fill="none" stroke={c.edge} strokeWidth="4" strokeLinecap="round" />
        <path d="M22 5a6 6 0 1 1-6 6" fill="none" stroke={c.trail} strokeWidth="2" strokeLinecap="round" />
      </>
    );
  }
  return (
    <>
      {frame}
      <g strokeLinecap="round">
        <path d="M3 22L15 14M6 27L18 19M3 16L11 11" stroke={c.edge} strokeWidth="4" />
        <path d="M3 22L15 14M6 27L18 19M3 16L11 11" stroke={c.trail} strokeWidth="2" />
        <path d="M23 6l6 2-2 6" fill="none" stroke={c.edge} strokeWidth="4" />
        <path d="M23 6l6 2-2 6" fill="none" stroke={c.trail} strokeWidth="2" />
      </g>
    </>
  );
}

function Cloak({ look }: { look: 'base' | 'shimmer' | 'smoke' }) {
  const badge = (
    <>
      <rect x="20" y="3" width="9" height="9" fill="#f5e8c0" stroke="#18120a" strokeOpacity="0.5" />
      <circle cx="24.5" cy="7.5" r="2.5" fill="none" stroke="#18120a" strokeWidth="1.2" />
    </>
  );
  if (look === 'base') return badge;
  const c = CLOAK_LOOKS[look];
  if (look === 'shimmer') {
    const star = (x: number, y: number, r: number) => `M${x} ${y - r}L${x + r * 0.3} ${y}L${x} ${y + r}L${x - r * 0.3} ${y}ZM${x - r} ${y}L${x} ${y - r * 0.3}L${x + r} ${y}L${x} ${y + r * 0.3}Z`;
    return (
      <>
        {[[8, 9, 6], [20, 22, 5], [8, 25, 4]].map(([x, y, r], i) => (
          <path key={i} d={star(x, y, r)} fill={c.mark} stroke={c.edge} strokeWidth="0.6" strokeLinejoin="round" />
        ))}
        {badge}
      </>
    );
  }
  return (
    <>
      {[[9, 4], [16, 5], [23, 3.6]].map(([x, r], i) => (
        <circle key={i} cx={x} cy="25" r={r} fill={c.mark} stroke={c.edge} strokeWidth="1" />
      ))}
      {badge}
    </>
  );
}

function Pigeons({ look }: { look: 'base' | 'rock' | 'wood' }) {
  const ring = look === 'base' ? '#3ab0a0' : PIGEON_LOOKS[look].ring;
  const edge = look === 'base' ? undefined : PIGEON_LOOKS[look].edge;
  return (
    <>
      {edge && <circle cx="16" cy="14" r="9" fill="none" stroke={edge} strokeWidth="4" strokeDasharray="4.7 4.7" />}
      <circle cx="16" cy="14" r="9" fill="none" stroke={ring} strokeWidth="2" strokeDasharray="4.7 4.7" />
      <circle cx="16" cy="14" r="2" fill={ring} />
      {edge && (
        <>
          <ellipse cx="16" cy="27.5" rx="10" ry="3" fill={edge} fillOpacity="0.55" />
          <ellipse cx="16" cy="27" rx="8.5" ry="2" fill={ring} />
        </>
      )}
    </>
  );
}

export function StylePreview({ cardId, styleId, size = 28 }: { cardId: string; styleId: string | null; size?: number }) {
  const look = previewLook(cardId, styleId);
  if (!look) return null;
  const [kind, name] = look.split(':');
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" data-style-preview={look}>
      <rect x="0.5" y="0.5" width="31" height="31" rx="3" fill={SQUARE} stroke={EDGE} strokeOpacity="0.35" />
      {kind === 'lava' && <Lava look={name as 'magma' | 'cold'} />}
      {kind === 'mines' && <Mines look={name as 'classic' | 'flowers'} />}
      {kind === 'yeet' && <Yeet look={name as 'base' | 'windup' | 'barge'} />}
      {kind === 'cloak' && <Cloak look={name as 'base' | 'shimmer' | 'smoke'} />}
      {kind === 'pigeons' && <Pigeons look={name as 'base' | 'rock' | 'wood'} />}
    </svg>
  );
}
