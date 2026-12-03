import { AVATAR_ORDER, DEFAULT_AVATAR_BODY, type AvatarSlotId } from '../../gameCoreLite';

/**
 * The pigeon avatar (docs/progression.md section 5): one 64x64 pixel-art bust
 * facing right, a layer per slot drawn back to front. Every layer is on the
 * same grid, so any part sits on any body. The art is made by
 * `game/scripts/draw-avatar-parts.py` (the base bust is PixelLab, see
 * docs/art/sprite-list.md). Layers are inlined as data URLs, so the avatar
 * also works as an SVG image (pigeonAvatarSrc).
 */

const files = import.meta.glob('../../assets/avatar/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;

/** Layer art by part id (`avatar:beanie` -> the beanie layer). */
const LAYERS: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, src]) => [`avatar:${path.slice(path.lastIndexOf('/') + 1, -4)}`, src]),
);

interface PigeonAvatarProps {
  parts: Partial<Record<AvatarSlotId, string>>;
  size?: number;
  /** Shown to screen readers; leave out when a name is next to it. */
  label?: string;
  className?: string;
}

export default function PigeonAvatar({ parts, size = 96, label, className }: PigeonAvatarProps) {
  // Crisp pixels from 64px up; smooth below, where whole pixels would drop out.
  const rendering = size >= 64 ? 'pixelated' : 'auto';
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {AVATAR_ORDER.map(slot => {
        const id = slot === 'body' ? (parts.body && LAYERS[parts.body] ? parts.body : DEFAULT_AVATAR_BODY) : parts[slot];
        const src = id ? LAYERS[id] : undefined;
        return src ? <image key={slot} href={src} x="0" y="0" width="64" height="64" style={{ imageRendering: rendering }} /> : null;
      })}
    </svg>
  );
}

/** Ids this file can draw, so a test can check every avatar item has art. */
export const DRAWN_PARTS: readonly string[] = Object.keys(LAYERS);
