import PortraitArt from '../CharacterAvatar/PortraitArt';
import type { ReactNode } from 'react';
import type { PortraitMotion } from '../Story/diplomatMotion';
import styles from './PlayerBanner.module.css';
import { RollMark } from '../../streak/RollMark';
import { STREAK_NAME, STREAK_RULE } from '../../streak/streakText';

interface PlayerBannerProps {
  role: string;
  name: string;
  subtitle: string;
  badge?: string;
  /** The badge pulses gently: a long wait is still going (Story opponents thinking hard). Reduce Motion keeps it still. */
  badgeBusy?: boolean;
  portraitLabel?: string;
  portraitSrc?: string | null;
  /** Marks legacy story characters, whose art is resolved by PortraitArt. */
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
  /** A control on the strip that is not part of its own tap target (the opponent's cards chip). */
  extra?: ReactNode;
}

export default function PlayerBanner({
  role,
  name,
  subtitle,
  badge,
  badgeBusy = false,
  portraitLabel,
  portraitSrc,
  portraitPixelArt = false,
  metaLine,
  align = 'left',
  onClick,
  clock,
  portraitMotion = null,
  streak = null,
  extra,
}: PlayerBannerProps) {
  const Tag = onClick ? 'button' : 'section';
  const card = (
    <Tag
      className={`on-dark ${styles.card} ${align === 'right' ? styles.cardRight : ''} ${onClick ? styles.cardButton : ''} ${clock ? styles.hasClock : ''}`}
      aria-label={`${role} banner`}
      onClick={onClick}
      {...(onClick ? { type: 'button' as const } : {})}
    >
      <div className={styles.portraitFrame} aria-hidden="true">
        {portraitSrc ? (
          <PortraitArt
            key={portraitMotion?.key ?? portraitSrc}
            src={portraitSrc}
            className={`${styles.portraitImage} ${portraitPixelArt ? styles.portraitPixelArt : ''} ${portraitMotion ? styles[portraitMotion.kind] : ''}`}
          />
        ) : (
          <div className={styles.portrait}>{portraitLabel ?? role.slice(0, 1)}</div>
        )}
      </div>

      <div className={styles.content}>
        <div className={styles.topRow}>
          <span className={styles.role}>{role}</span>
          {badge ? <span className={`${styles.badge} ${badgeBusy ? styles.badgeBusy : ''}`}>{badge}</span> : null}
          {streak !== null && streak >= 5 ? (
            <span className={styles.streak} title={STREAK_RULE} aria-label={`${STREAK_NAME} ${streak}`}>
              <RollMark size={16} /> {streak}
            </span>
          ) : null}
        </div>
        <div className={styles.nameRow}>
          <div className={styles.name} data-player-name="" title={name}>{name}</div>
          {clock ? <div className={styles.clockSlot}>{clock}</div> : null}
        </div>
        {metaLine ? <div className={styles.metaLine}>{metaLine}</div> : null}
        <div className={styles.subtitle} title={subtitle}>
          <span className={styles.subtitleText}>{subtitle}</span>
        </div>
      </div>
    </Tag>
  );
  if (!extra) return card;
  // A button may not hold another button, so the extra control sits beside the strip, laid over its corner.
  return (
    <div className={`${styles.withExtra} ${align === 'right' ? styles.withExtraRight : ''}`}>
      {card}
      <div className={styles.extra}>{extra}</div>
    </div>
  );
}
