import { trapTab } from '../../a11y/useModalSheet';
import { useEffect, useRef } from 'react';
import dialog from '../LeaveMatchDialog/LeaveMatchDialog.module.css';
import styles from './OnlineMatch.module.css';

/**
 * Asked once, when a signed-in player leaves an online game that is still going:
 * would they like a notice when it is their turn? "Not now" is the safe answer:
 * it has Escape and a tap outside. Either answer leaves the game.
 */
export default function TurnAlertsAsk({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  const noRef = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const answer = useRef(onAnswer);
  answer.current = onAnswer;
  useEffect(() => {
    noRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') answer.current(false);
      // Tab stays inside the question (#893).
      else if (card.current) trapTab(event, card.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className={dialog.backdrop} onClick={() => onAnswer(false)}>
      <div
        ref={card}
        className={dialog.card}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="turn-alerts-title"
        aria-describedby="turn-alerts-text"
        onClick={event => event.stopPropagation()}
      >
        <h2 id="turn-alerts-title" className={dialog.heading}>Get a notice on your turn?</h2>
        <p id="turn-alerts-text" className={dialog.text}>
          The game waits for you. This device can tell you when your opponent moves. Change it any time in Settings, Gameplay.
        </p>
        <div className={dialog.actions}>
          <button type="button" className={dialog.stay} onClick={() => onAnswer(true)}>Turn on</button>
          <button type="button" ref={noRef} className={styles.alertsNo} onClick={() => onAnswer(false)}>Not now</button>
        </div>
      </div>
    </div>
  );
}
