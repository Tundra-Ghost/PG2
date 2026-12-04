import type { ReactNode } from 'react';
import type { PortraitMotion } from '../Story/diplomatMotion';
import styles from './PlayerBanner.module.css';
import { STREAK_NAME, STREAK_RULE } from '../../streak/streakText';

interface PlayerBannerProps {
  role: string;
  name: string;
  subtitle: string;
  badge?: string;
  portraitLabel?: string;
  portraitSrc?: string | null;
  /** Keeps pixel art crisp when it is scaled up. */
  portraitPixelArt?: boolean;
  metaLine?: string;
  align?: 'left' | 'right';
  onClick?: () => void;
  /** A chess clock. On phones it takes the badge's place, so the strip stays one line. */
  clock?: ReactNode;
  /** A one-shot motion on the portrait (the Diplomat's bow, the mask coming off). Never blocks anything. */
  portraitMotion?: PortraitMotion | null;
  /** The capture streak, shown from 5 up. */
  streak?: number | null;
}

export default function PlayerBanner({
  role,
  name,
  subtitle,
  badge,
  portraitLabel,
  portraitSrc,
  portraitPixelArt = false,
  metaLine,
  align = 'left',
  onClick,
  clock,
  portraitMotion = null,
  streak = null,
}: PlayerBannerProps) {
  const Tag = onClick ? 'button' : 'section';

  return (
    <Tag
      className={`on-dark ${styles.card} ${align === 'right' ? styles.cardRight : ''} ${onClick ? styles.cardButton : ''} ${clock ? styles.hasClock : ''}`}
      aria-label={`${role} banner`}
      onClick={onClick}
      {...(onClick ? { type: 'button' as const } : {})}
    >
      <div className={styles.portraitFrame} aria-hidden="true">
        {portraitSrc ? (
          <img
            key={portraitMotion?.key ?? portraitSrc}
            src={portraitSrc}
            alt=""
            className={`${styles.portraitImage} ${portraitPixelArt ? styles.portraitPixelArt : ''} ${portraitMotion ? styles[portraitMotion.kind] : ''}`}
          />
        ) : (
          <div className={styles.portrait}>{portraitLabel ?? role.slice(0, 1)}</div>
        )}
      </div>

      <div className={styles.content}>
        <div className={styles.topRow}>
          <span className={styles.role}>{role}</span>
          {badge ? <span className={styles.badge}>{badge}</span> : null}
          {streak !== null && streak >= 5 ? (
            <span className={styles.streak} title={STREAK_RULE} aria-label={`${STREAK_NAME} ${streak}`}>
              <span aria-hidden="true">🔥</span> {streak}
            </span>
          ) : null}
        </div>
        <div className={styles.nameRow}>
          <div className={styles.name}>{name}</div>
          {clock ? <div className={styles.clockSlot}>{clock}</div> : null}
        </div>
        {metaLine ? <div className={styles.metaLine}>{metaLine}</div> : null}
        <div className={styles.subtitle} title={subtitle}>
          <span className={styles.subtitleText}>{subtitle}</span>
        </div>
      </div>
    </Tag>
  );
}
