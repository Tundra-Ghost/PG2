import { AVATAR_ORDER, DEFAULT_AVATAR_BODY, getItem, type AvatarSlotId } from '../../gameCoreLite';
import styles from './PigeonAvatar.module.css';

/**
 * The pigeon avatar (docs/progression.md section 5): one 64x64 pixel-art bust
 * facing right, a layer per slot drawn back to front. Every layer is on the
 * same grid, so any part sits on any body. The art is made by
 * `game/scripts/draw-avatar-parts.py` (the base bust is PixelLab, see
 * docs/art/sprite-list.md). Layers are inlined as data URLs, so the avatar
 * also works as an SVG image (pigeonAvatarSrc).
 */

const files = import.meta.glob('../../assets/avatar/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
/** Frames (game/scripts/draw-avatar-frames.py): the back layer, a round badge. */
const frameFiles = import.meta.glob('../../assets/avatar-frames/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;

const byName = (kind: string, found: Record<string, string>) =>
  Object.entries(found).map(([path, src]) => [`${kind}:${path.slice(path.lastIndexOf('/') + 1, -4)}`, src] as const);

/** Layer art by part id (`avatar:beanie` -> the beanie layer, `frame:bronze` -> the bronze frame). */
const LAYERS: Record<string, string> = Object.fromEntries([...byName('avatar', files), ...byName('frame', frameFiles)]);

/** The layer images to draw, back to front. A missing or unknown body is the default pigeon. */
export function pigeonLayers(parts: Partial<Record<string, string>>): { slot: AvatarSlotId; src: string }[] {
  const layers: { slot: AvatarSlotId; src: string }[] = [];
  for (const slot of AVATAR_ORDER) {
    const id = slot === 'body' ? (parts.body && LAYERS[parts.body] ? parts.body : DEFAULT_AVATAR_BODY) : parts[slot];
    const src = id ? LAYERS[id] : undefined;
    if (src) layers.push({ slot, src });
  }
  return layers;
}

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
      {pigeonLayers(parts).map(({ slot, src }) => (
        <image
          key={slot}
          href={src}
          x="0"
          y="0"
          width="64"
          height="64"
          style={{ imageRendering: rendering }}
          className={size >= 64 ? motionClass(slot, parts[slot]) : undefined}
        />
      ))}
    </svg>
  );
}

/**
 * The Mythic's animated touch (docs/progression.md section 4), only on big avatars
 * (64 px and up), so a busy chat stays cheap. Reduce Motion stops it. Mythic
 * frames and the Halo glow; Prism Feathers shift colour.
 */
const SHIMMER: Record<string, string> = { 'avatar:halo': styles.shimmer, 'avatar:prism_feathers': styles.prism };
function motionClass(slot: AvatarSlotId, id: string | undefined): string | undefined {
  if (!id) return undefined;
  if (SHIMMER[id]) return SHIMMER[id];
  return slot === 'frame' && getItem(id)?.rarity === 'mythic' ? styles.shimmer : undefined;
}

/** Ids this file can draw, so a test can check every avatar item has art. */
export const DRAWN_PARTS: readonly string[] = Object.keys(LAYERS);
