import { PRETEND_RULES, getProdigyView, type GameState } from '@pigeon-chess/game-core';
import styles from './BossStrip.module.css';

/**
 * Wren's fight (tower-1.md section 8): the phase and the Pretend Rule that is
 * announced or running, with its marked squares. Text, never colour alone.
 */
export default function BossStrip({ state }: { state: GameState }) {
  const view = getProdigyView(state);
  if (!view) return null;
  const plan = view.plan;
  const active = view.active;
  let rule: string;
  if (active) {
    const def = PRETEND_RULES[active.rule];
    rule = `Now: ${def.name} ${def.effect}${active.squares.length ? ` Marked: ${active.squares.join(', ')}.` : ''}`;
  } else if (plan) {
    const def = PRETEND_RULES[plan.rule];
    rule = `Next round${plan.roundsLeft > 1 ? `s (${plan.roundsLeft})` : ''}: ${def.name} ${def.effect}${plan.squares.length ? ` Marked: ${plan.squares.join(', ')}.` : ''}`;
  } else {
    rule = 'No Pretend Rule yet. Wren is thinking.';
  }
  return (
    <section className={styles.strip} aria-label="Boss fight">
      <p className={styles.phase}>
        Phase {view.phase}: {view.phaseName} · Round {view.round}
        {view.margaretSquare ? ` · Margaret on ${view.margaretSquare}` : ' · Margaret is on the beams'}
      </p>
      <p className={styles.rule} aria-live="polite">
        {rule}
      </p>
    </section>
  );
}
