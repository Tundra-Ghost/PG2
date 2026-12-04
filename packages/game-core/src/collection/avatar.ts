import { ALL_AVATAR_SLOTS, getItem, type CollectionItem } from './catalog';

/**
 * The pigeon avatar (docs/progression.md section 5, docs/pigeon-avatars-plan.md):
 * one pose, a part per slot, cosmetic only. Saved as slot -> item id, with the
 * time of the last edit so the newest edit wins between devices.
 */
export type AvatarSlotId = (typeof ALL_AVATAR_SLOTS)[number];

export interface AvatarConfig {
  parts: Partial<Record<AvatarSlotId, string>>;
  /** ISO time of the last edit. Empty for a config never edited. */
  at: string;
}

/** Drawing order, back to front (the plan's stacking order). */
export const AVATAR_ORDER: readonly AvatarSlotId[] = ['frame', 'body', 'neck', 'eyes', 'head', 'held'];

export const DEFAULT_AVATAR_BODY = 'avatar:rock_dove';

/** Whether an item can go in a slot: an avatar part made for it, or any frame in the frame slot. */
export function fitsAvatarSlot(item: CollectionItem | undefined, slot: AvatarSlotId): boolean {
  if (!item) return false;
  if (slot === 'frame') return item.kind === 'frame' || (item.kind === 'avatar' && item.slot === 'frame');
  return item.kind === 'avatar' && item.slot === slot;
}

export function emptyAvatar(): AvatarConfig {
  return { parts: {}, at: '' };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads a saved config: known avatar parts in their own slot only. The edit time
 * is stored as ISO; from a browser (`trusted: false`) it can't be later than now,
 * so a wrong clock or a forged date can't win every merge.
 */
export function normalizeAvatar(raw: unknown, { trusted = true }: { trusted?: boolean } = {}, now = new Date().toISOString()): AvatarConfig {
  const source = isRecord(raw) ? raw : {};
  const avatar = emptyAvatar();
  if (isRecord(source.parts)) {
    for (const slot of ALL_AVATAR_SLOTS) {
      const id = source.parts[slot];
      const item = typeof id === 'string' ? getItem(id) : undefined;
      if (item && fitsAvatarSlot(item, slot)) avatar.parts[slot] = item.id;
    }
  }
  const time = typeof source.at === 'string' && source.at.length <= 40 ? Date.parse(source.at) : NaN;
  if (Number.isFinite(time)) avatar.at = new Date(trusted ? time : Math.min(time, Date.parse(now))).toISOString();
  return avatar;
}

/** The newer edit wins. */
export function mergeAvatar(base: AvatarConfig, incoming: AvatarConfig): AvatarConfig {
  return incoming.at > base.at ? incoming : base;
}

/** What actually shows: parts the player owns, with the starter body when none is set. */
export function shownAvatar(avatar: AvatarConfig, owned: Record<string, string>): Partial<Record<AvatarSlotId, string>> {
  const parts: Partial<Record<AvatarSlotId, string>> = {};
  for (const [slot, id] of Object.entries(avatar.parts) as [AvatarSlotId, string][]) {
    if (id in owned && !getItem(id)?.planned) parts[slot] = id;
  }
  if (!parts.body) parts.body = DEFAULT_AVATAR_BODY;
  return parts;
}

/** Feather, hat and item all chosen (Dressed To Peck). */
export function avatarSlotsFilled(avatar: AvatarConfig, owned: Record<string, string>): number {
  const parts = shownAvatar(avatar, owned);
  return (['body', 'head', 'held'] as const).filter(slot => avatar.parts[slot] && parts[slot]).length;
}
