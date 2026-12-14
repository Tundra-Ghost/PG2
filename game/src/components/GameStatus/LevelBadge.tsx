import { useEffect, useRef, useState } from 'react';
import { motionScale } from '../../settings';
import { useLevelUp } from '../../levelMoment';
import { REVEAL_MS, useRevealState } from './reveal';
import styles from './GameStatus.module.css';

/** When the badge drops in, at Normal speed: as the last Card Mastery bar finishes filling. */
export const LEVEL_BADGE_AT_MS = 1100;
/** The drop, then one soft sparkle over it. */
export const LEVEL_BADGE_MS = 320;
export const LEVEL_SPARKLE_MS = 420;

/**
 * "Level 5!" on the result card when this match raised the player's level (levelMoment.ts): a wood
 * badge drops in after the Card Mastery bars, with one soft sparkle. It plays with the card's
 * entrance: a tap during the entrance shows it at once, Animation Speed scales it, and with Reduce
 * Motion (no entrance) it is simply there. Its own timing runs past the entrance's end, so the
 * entrance ending on time never cuts it short.
 */
export default function LevelBadge({ matchKey }: { matchKey: string | null | undefined }) {
  const level = useLevelUp(matchKey);
  const reveal = useRevealState();
  // Decided once: does this badge play its drop? Only while the card's entrance plays.
  const [animate, setAnimate] = useState(() => reveal.on && !reveal.skipped);
  const born = useRef(performance.now());
  useEffect(() => {
    if (!animate || !reveal.skipped) return;
    // The entrance ended: a tap before its natural end skips the badge too; the natural end does not.
    if (performance.now() - born.current < REVEAL_MS * motionScale() - 30) setAnimate(false);
  }, [animate, reveal.skipped]);
  if (level === null) return null;
  return (
    <div className={`${styles.levelBadgeRow} ${animate ? styles.levelBadgeDrop : ''}`} data-level-badge="">
      <span className={styles.levelBadge}>
        <span className={styles.levelBadgeLabel} aria-hidden="true">Level up</span>
        <span className={styles.levelBadgeLevel}>
          Level {level}!<span className={styles.srOnly}> You levelled up.</span>
        </span>
        <span className={styles.levelSparkle} aria-hidden="true" />
      </span>
    </div>
  );
}
