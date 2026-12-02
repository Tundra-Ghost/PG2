import { PRETEND_RULES, getProdigyView, type GameState } from '@pigeon-chess/game-core';
import styles from './BossStrip.module.css';

/**
 * Wren's fight (tower-1.md section 8): the phase and the Pretend Rule that is
 * announced or running, with its marked squares. Text, never colour alone.
 * The rule text wraps in full; it is never cut short (#337).
 */
export default function BossStrip({ state }: { state: GameState }) {
  const view = getProdigyView(state);
  if (!view) return null;
  const shown = view.active ?? view.plan;
  const def = shown ? PRETEND_RULES[shown.rule] : null;
  let when = '';
  if (view.active) when = 'Now';
  else if (view.plan) when = view.plan.roundsLeft > 1 ? `In ${view.plan.roundsLeft} rounds` : 'Next round';
  return (
    <section className={styles.strip} aria-label="Boss fight">
      <p className={styles.phase}>
        Phase {view.phase} · {view.phaseName} · Round {view.round}
        {view.margaretSquare ? ` · Margaret ${view.margaretSquare}` : ' · Margaret on the beams'}
      </p>
      <p className={styles.rule} aria-live="polite">
        {def ? (
          <>
            <strong>{when}: {def.name}</strong> {def.effect}
            {shown!.squares.length > 0 && <strong className={styles.marked}> Marked: {shown!.squares.join(', ')}.</strong>}
          </>
        ) : (
          'No Pretend Rule yet. Wren is thinking.'
        )}
      </p>
    </section>
  );
}
