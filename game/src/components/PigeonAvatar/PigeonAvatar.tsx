import { AVATAR_ORDER, DEFAULT_AVATAR_BODY, getItem, type AvatarSlotId } from '../../gameCoreLite';
import styles from './PigeonAvatar.module.css';
import portrait from '../../assets/plumage/profile.webp';
import compact from '../../assets/plumage/avatar.png?inline';
import { feathers, ids, insignia } from './insignia';

type Layer = { slot: AvatarSlotId; src: string; filter: string; offset: number; width: number };
export function pigeonLayers(parts: Partial<Record<string, string>>, large = false) {
  const layers: Layer[] = [];
  for (const slot of AVATAR_ORDER) {
    const body = slot === 'body';
    const id = body
      ? parts.body && Object.prototype.hasOwnProperty.call(feathers, parts.body.slice(7))
        ? parts.body
        : DEFAULT_AVATAR_BODY
      : parts[slot];
    if (!id || !ids.includes(id)) continue;
    const src = body ? (large ? portrait : compact) : insignia(id);
    if (src)
      layers.push({
        slot,
        src,
        filter: body ? feathers[id.slice(7)] : '',
        offset: body ? 7 : 0,
        width: body ? 80 : 100,
      });
  }
  return layers;
}

interface PigeonAvatarProps {
  parts: Partial<Record<AvatarSlotId, string>>;
  size?: number;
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
      {pigeonLayers(parts, size >= 120).map(({ slot, src, filter, offset, width }) => (
        <g key={slot} className={size >= 64 ? motionClass(slot, parts[slot]) : undefined}>
          <image
            href={src}
            x={offset}
            y={slot === 'body' ? 16 : 0}
            width={width}
            height={width}
            style={{ filter }}
          />
        </g>
      ))}
    </svg>
  );
}
const SHIMMER: Record<string, string> = { 'avatar:halo': styles.shimmer, 'avatar:prism_feathers': styles.prism };
function motionClass(slot: AvatarSlotId, id: string | undefined): string | undefined {
  if (!id) return undefined;
  return SHIMMER[id] ?? (slot === 'frame' && getItem(id)?.rarity === 'mythic' ? styles.shimmer : undefined);
}
export const DRAWN_PARTS: readonly string[] = ids;
