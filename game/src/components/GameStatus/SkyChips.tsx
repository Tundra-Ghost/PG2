import { getMasks, getSky, type GameState } from '@pigeon-chess/game-core';
import styles from './GameStatus.module.css';

/**
 * Night Shift's sky (MOD-D010) and Masquerade's mask counter (MOD-D020) as
 * chips, with the same look as the game status bar. Used by the 2v1 screen,
 * which has no status bar of its own. Renders nothing without those cards.
 */
export function SkyChips({ state, className }: { state: GameState; className?: string }) {
  if (state.status !== 'active') return null;
  const sky = getSky(state);
  const masks = getMasks(state);
  if (!sky && !masks) return null;
  return (
    <div className={className} data-testid="sky-chips">
      {sky && (
        <span className={`${styles.sky} ${sky.night ? styles.skyNight : styles.skyDay}`} aria-label={sky.text}>
          <span aria-hidden="true">{sky.night ? '☾' : '☀'}</span> {sky.text}
        </span>
      )}
      {masks && (
        <span className={`${styles.sky} ${styles.skyNight}`} aria-label={masks}>
          {masks}
        </span>
      )}
    </div>
  );
}
