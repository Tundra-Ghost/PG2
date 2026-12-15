import { useEffect, useRef, useState } from 'react';
import { motionScale } from '../../settings';
import { useLevelUp, useLevelUpNote } from '../../levelMoment';
import { REVEAL_MS, useRevealState } from './reveal';
import styles from './GameStatus.module.css';
import { useHoldResultMoment } from './resultHold';

/** When the badge drops in, at Normal speed: as the last Card Mastery bar finishes filling. */
export const LEVEL_BADGE_AT_MS = 1100;
/** The drop, then one soft sparkle over it. */
export const LEVEL_BADGE_MS = 320;
export const LEVEL_SPARKLE_MS = 420;
/** The sparkle starts after the drop (GameStatus.module.css); the badge's show ends with it. */
export const LEVEL_SPARKLE_AT_MS = 1300;
export const LEVEL_BADGE_END_MS = LEVEL_SPARKLE_AT_MS + LEVEL_SPARKLE_MS;
/** The line under "Level N!" (what the level gave, or what is next) rises in once the badge has landed, under the sparkle. */
export const LEVEL_NOTE_AT_MS = 1400;
export const LEVEL_NOTE_MS = 200;

/**
 * "Level 5!" on the result card when this match raised the player's level (levelMoment.ts): a navy
 * badge drops in after the Card Mastery bars, with one soft sparkle. It plays with the card's
 * entrance: a tap during the entrance shows it at once, Animation Speed scales it, and with Reduce
 * Motion (no entrance) it is simply there. Its own timing runs past the entrance's end, so the
 * entrance ending on time never cuts it short.
 */
export default function LevelBadge({ matchKey }: { matchKey: string | null | undefined }) {
  const level = useLevelUp(matchKey);
  const note = useLevelUpNote(matchKey);
  const reveal = useRevealState();
  // Decided once: does this badge play its drop? Only while the card's entrance plays.
  const [animate, setAnimate] = useState(() => reveal.on && !reveal.skipped);
  const born = useRef(performance.now());
  useEffect(() => {
    if (!animate || !reveal.skipped) return;
    // The entrance ended: a tap before its natural end skips the badge too; the natural end does not.
    if (performance.now() - born.current < REVEAL_MS * motionScale() - 30) setAnimate(false);
  }, [animate, reveal.skipped]);
  // Popups from the game's end wait for the badge's drop and sparkle too (resultHold.ts), so they
  // come after it; a tap that skips the entrance skips the badge and frees them.
  const [playing, setPlaying] = useState(animate);
  useEffect(() => {
    if (!animate) {
      setPlaying(false);
      return;
    }
    const left = LEVEL_BADGE_END_MS * motionScale() - (performance.now() - born.current);
    const timer = window.setTimeout(() => setPlaying(false), Math.max(0, left));
    return () => window.clearTimeout(timer);
  }, [animate]);
  useHoldResultMoment(level !== null && playing);
  if (level === null) return null;
  return (
    <div className={`${styles.levelBadgeRow} ${animate ? styles.levelBadgeDrop : ''}`} data-level-badge="">
      <span className={styles.levelBadge}>
        <span className={styles.levelBadgeLabel} aria-hidden="true">Level up</span>
        <span className={styles.levelBadgeLevel}>
          Level {level}!<span className={styles.srOnly}> You levelled up.</span>
        </span>
        {note && (
          <span className={styles.levelBadgeNote}>
            <span aria-hidden="true">{note}</span>
            <span className={styles.srOnly}> {note.replace(' / ', ' of ')}.</span>
          </span>
        )}
        <span className={styles.levelSparkle} aria-hidden="true" />
      </span>
    </div>
  );
}
