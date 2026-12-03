import { COLLECTION, shownAvatar, type AvatarSlotId, type ProgressionSave } from '../../gameCoreLite';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';
import { playClick } from '../../sound';
import styles from './Scrapbook.module.css';

const SLOTS: { slot: AvatarSlotId; label: string }[] = [
  { slot: 'body', label: 'Feathers' },
  { slot: 'head', label: 'Hat' },
  { slot: 'held', label: 'Item' },
  { slot: 'neck', label: 'Neck' },
  { slot: 'eyes', label: 'Eyes' },
];

/** Select value for a saved part the player can't use, so choosing another (or None) still fires a change. */
const LOCKED = '__locked';

/** Owned, drawn parts for one slot. */
export function partsFor(slot: AvatarSlotId, owned: Record<string, string>) {
  return COLLECTION.filter(item => item.kind === 'avatar' && item.slot === slot && !item.planned && item.id in owned);
}

/** The save with one slot changed (null takes the part off). Dated, so the newest edit wins between devices. */
export function withPart(save: ProgressionSave, slot: AvatarSlotId, id: string | null, now = new Date().toISOString()): ProgressionSave {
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
  const names = (Object.values(shown) as string[]).map(id => COLLECTION.find(item => item.id === id)?.name).filter(Boolean);
  return (
    <section className={styles.builder} aria-labelledby="avatar-title">
      <h2 id="avatar-title" className={styles.h2}>Your pigeon</h2>
      <div className={styles.avatarRow}>
        <PigeonAvatar parts={shown} size={128} label={`Your pigeon: ${names.join(', ')}`} className={styles.avatarPreview} />
        <div className={styles.builderRows}>
          {SLOTS.map(({ slot, label }) => {
            const options = partsFor(slot, owned);
            return (
              <label key={slot} className={styles.builderRow}>
                <span className={styles.builderLabel}>{label}</span>
                <select
                  className={styles.select}
                  value={save.avatar.parts[slot] && !shown[slot] ? LOCKED : shown[slot] ?? ''}
                  onChange={event => {
                    playClick();
                    const value = event.target.value || null;
                    onChange(current => withPart(current, slot, value));
                  }}
                >
                  {slot !== 'body' && <option value="">None</option>}
                  {save.avatar.parts[slot] && !shown[slot] && (
                    <option value={LOCKED} disabled>
                      Locked part
                    </option>
                  )}
                  {options.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      </div>
    </section>
  );
}
