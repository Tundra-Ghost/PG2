import PortraitArt from './PortraitArt';
import { avatarFor } from '../../characters';
import styles from './CharacterAvatar.module.css';

interface CharacterAvatarProps {
  /** Character id, with or without the `npc:` prefix. */
  id?: string | null;
  /** A sprite URL to draw instead of looking up an id. */
  src?: string | null;
  /** Size in px. */
  size?: number;
  className?: string;
}

/** One character's portrait in a round frame. Decorative: the name is always shown next to it. */
export default function CharacterAvatar({ id, src, size = 40, className = '' }: CharacterAvatarProps) {
  const url = src ?? avatarFor(id);
  if (!url) return null;
  return (
    <span className={`${styles.frame} ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <PortraitArt src={url} className={styles.img} />
    </span>
  );
}
