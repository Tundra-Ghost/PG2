import { Shuffle, RotateCcw, Feather, Crown, Gem, Link, Glasses, Frame, type LucideIcon } from 'lucide-react';
import {
  ACHIEVEMENTS,
  COLLECTION,
  fitsAvatarSlot,
  shownAvatar,
  type AvatarSlotId,
  type ProgressionSave,
} from '../../gameCoreLite';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';
import { playClick } from '../../sound';
import { Picker } from '../ParkUI/Picker';
import { openNextPicker } from './SetBuilder';
import styles from '../Skins/SkinsScreen.module.css';

const SLOTS: { slot: AvatarSlotId; label: string; Icon: LucideIcon }[] = [
  { slot: 'body', label: 'Feathers', Icon: Feather },
  { slot: 'head', label: 'Hat', Icon: Crown },
  { slot: 'held', label: 'Item', Icon: Gem },
  { slot: 'neck', label: 'Neck', Icon: Link },
  { slot: 'eyes', label: 'Eyes', Icon: Glasses },
  { slot: 'frame', label: 'Frame', Icon: Frame },
];

/** Select value for a saved part the player can't use, so choosing another (or None) still fires a change. */
const LOCKED = '__locked';

/** Owned, drawn parts for one slot. Frames are their own item kind and go in the frame slot. */
export function partsFor(slot: AvatarSlotId, owned: Record<string, string>) {
  return COLLECTION.filter((item) => fitsAvatarSlot(item, slot) && !item.planned && item.id in owned);
}

/** How to get an item, with the achievement's goal spelled out when it is one ("Ladder Climber: Reach 1400 ELO."). */
export function howToGet(item: (typeof COLLECTION)[number]): string {
  if (item.secret) return 'How to get it: ???';
  const ach = item.source.type === 'achievement' ? ACHIEVEMENTS.find((a) => a.id === item.source.ref) : undefined;
  if (ach && !ach.secret) return `How to get it: earn the achievement ${ach.name}. ${ach.description}`;
  return `How to get it: ${item.source.hint}`;
}

/**
 * Frames you don't have yet, with how to get each, so the Frame menu never looks empty
 * (round 10, #636). Secret frames keep their secret, as in the Scrapbook. `skip` is a
 * saved frame already shown as "Locked part".
 */
export function lockedFrames(owned: Record<string, string>, skip?: string) {
  return COLLECTION.filter(
    (item) => fitsAvatarSlot(item, 'frame') && !item.planned && !(item.id in owned) && item.id !== skip,
  ).map((item) => ({
    value: `${LOCKED}:${item.id}`,
    label: item.secret ? 'Secret frame' : item.name,
    disabled: true,
    locked: true,
    disabledReason: howToGet(item),
  }));
}

/** The save with one slot changed (null takes the part off). Dated, so the newest edit wins between devices. */
export function withPart(
  save: ProgressionSave,
  slot: AvatarSlotId,
  id: string | null,
  now = new Date().toISOString(),
): ProgressionSave {
  const parts = { ...save.avatar.parts };
  if (id) parts[slot] = id;
  else delete parts[slot];
  return { ...save, avatar: { parts, at: now } };
}

/** Dress your pigeon (docs/progression.md section 5). Cosmetic only. */
export default function AvatarEditor({
  save,
  owned,
  onChange,
}: {
  save: ProgressionSave;
  owned: Record<string, string>;
  onChange: (change: (save: ProgressionSave) => ProgressionSave) => void;
}) {
  const shown = shownAvatar(save.avatar, owned);
  const names = (Object.values(shown) as string[])
    .map((id) => COLLECTION.find((item) => item.id === id)?.name)
    .filter(Boolean);
  return (
    <section className={styles.builder} aria-labelledby="avatar-title">
      <h2 id="avatar-title" className={styles.h2}>
        Your pigeon
      </h2>
      <div className={styles.avatarRow}>
        <div className={styles.showcase}>
          <PigeonAvatar
            parts={shown}
            size={320}
            label={`Your pigeon: ${names.join(', ')}`}
            className={styles.avatarPreview}
          />
          <div className={styles.caption} aria-live="polite">
            {names.join(' · ')}
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              onClick={() => {
                playClick();
                const pool = SLOTS.map(({ slot }) => {
                  const choices = partsFor(slot, owned).map((i) => i.id);
                  if (slot !== 'body') choices.push('');
                  return { slot, choices };
                });
                // Guarantee one change, then allow every other slot to vary independently.
                const variable = pool.filter(({ choices }) => choices.length > 1);
                const forced = variable[Math.floor(Math.random() * variable.length)];
                const picks = pool.map(({ slot, choices }) => {
                  const candidates =
                    slot === forced?.slot ? choices.filter((id) => id !== (shown[slot] ?? '')) : choices;
                  return { slot, id: candidates[Math.floor(Math.random() * candidates.length)] };
                });
                onChange((current) =>
                  picks.reduce((draft, { slot, id }) => withPart(draft, slot, id || null), current),
                );
              }}
            >
              <Shuffle size={17} aria-hidden />
              Shuffle
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                onChange((current) => ({ ...current, avatar: { parts: {}, at: new Date().toISOString() } }));
              }}
            >
              <RotateCcw size={17} aria-hidden />
              Reset
            </button>
          </div>
        </div>
        <div className={styles.builderRows}>
          {SLOTS.map(({ slot, label, Icon }) => {
            const options = partsFor(slot, owned);
            return (
              <div key={slot} className={styles.builderRow}>
                <span className={styles.builderLabel} aria-hidden="true" onClick={openNextPicker}>
                  <Icon size={18} />
                  {label}
                </span>
                <Picker
                  className={styles.picker}
                  hideLabel
                  label={label}
                  value={save.avatar.parts[slot] && !shown[slot] ? LOCKED : (shown[slot] ?? '')}
                  onChange={(value) => {
                    playClick();
                    onChange((current) => withPart(current, slot, value === LOCKED ? null : value || null));
                  }}
                  options={[
                    ...(slot !== 'body' ? [{ value: '', label: 'None' }] : []),
                    ...(save.avatar.parts[slot] && !shown[slot]
                      ? [{ value: LOCKED, label: 'Locked part', disabled: true }]
                      : []),
                    ...options.map((item) => ({
                      value: item.id,
                      label: item.name,
                      icon: <PigeonAvatar size={38} parts={{ body: shown.body, [slot]: item.id }} />,
                    })),
                    ...COLLECTION.filter(
                      (item) =>
                        fitsAvatarSlot(item, slot) &&
                        !item.planned &&
                        !(item.id in owned) &&
                        item.id !== save.avatar.parts[slot],
                    ).map((item) => ({
                      value: LOCKED + ':' + item.id,
                      disabled: true,
                      locked: true,
                      label: item.secret ? 'Secret ' + label.toLowerCase() : item.name,
                      disabledReason: howToGet(item),
                      icon: item.secret ? undefined : (
                        <PigeonAvatar size={38} parts={{ body: shown.body, [slot]: item.id }} />
                      ),
                    })),
                  ]}
                />
              </div>
            );
          })}
        </div>
      </div>
      {lockedFrames(owned).length > 0 && (
        <p className={styles.frameHint}>
          Open a slot to see how to unlock new gear. Find your frames in the Scrapbook under Titles and frames.
        </p>
      )}
    </section>
  );
}
