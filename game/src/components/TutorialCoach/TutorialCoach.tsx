import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { TUTORIAL_STEPS, tourCount, type TutorialStep } from '../../tutorial';
import { playClick } from '../../sound';
import styles from './TutorialCoach.module.css';

interface TutorialCoachProps {
  step: number;
  onAction: (step: TutorialStep) => void;
  onSkip: () => void;
}

/** True on touch screens, where "hold" replaces "hover". */
function useTouch(): boolean {
  const [touch, setTouch] = useState(() => window.matchMedia?.('(hover: none)').matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.('(hover: none)');
    if (!query) return;
    const update = () => setTouch(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return touch;
}

/**
 * Popups the tour steps aside for, so it never covers the buttons the player
 * is told to press: anything marked aria-modal (the draft's card sheet, the
 * promotion picker, the survey...) at every size.
 */
const MODAL = '[aria-modal="true"]';

/**
 * Phones only: the match result card comes first, as the speech box does
 * (#484). The tour comes back if the card is closed with See board. On
 * desktop the card sits over the board and the tour beside it.
 */
const RESULT_CARD = '[data-result-card], [data-result-splash], [data-mate-hold]';
const PHONE_QUERY = '(max-width: 720px), (orientation: landscape) and (max-height: 520px)';

/** True while one of those popups is open. */
function useOtherModalOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const phone = () => window.matchMedia?.(PHONE_QUERY).matches ?? false;
    const check = () => setOpen(document.querySelector(MODAL) !== null || (phone() && document.querySelector(RESULT_CARD) !== null));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', check);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', check);
    };
  }, []);
  return open;
}

/** The tour's popup: one step at a time, with a way to tuck it away. */
export default function TutorialCoach({ step, onAction, onSkip }: TutorialCoachProps) {
  const touch = useTouch();
  const modalOpen = useOtherModalOpen();
  const [hidden, setHidden] = useState(false);
  const current = TUTORIAL_STEPS[step];

  // A new step always shows itself.
  useEffect(() => setHidden(false), [step]);

  if (!current || modalOpen) return null;
  const body = touch && current.touchBody ? current.touchBody : current.body;
  const { n, of } = tourCount(step);
  const count = `${n} / ${of}`;

  return createPortal(
    <div
      className={`${styles.stage} ${
        current.screen === 'game' ? styles.onGame : current.screen === 'draft' ? styles.onDraft : styles.onMenu
      } ${hidden ? '' : styles.open}`}
      data-tutorial-stage=""
      data-tour-step={current.id}
    >
      {hidden ? (
        <button
          type="button"
          className={styles.pill}
          aria-label={`Show the tutorial, step ${n} of ${of}`}
          title="Show the tutorial"
          onClick={() => {
            playClick();
            setHidden(false);
          }}
        >
          <span aria-hidden="true">?</span>
          <span className={styles.pillCount} aria-hidden="true">{n}/{of}</span>
        </button>
      ) : (
        <section className={styles.card} role="dialog" aria-labelledby="tutorial-title">
          <div className={styles.top}>
            <span className={styles.count}>Tutorial · {count}</span>
            <button
              type="button"
              className={styles.hide}
              aria-label="Hide the tutorial"
              onClick={() => {
                playClick();
                setHidden(true);
              }}
            >
              Hide
            </button>
          </div>
          <h2 id="tutorial-title" className={styles.title}>{current.title}</h2>
          <p className={styles.body}>{body}</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.skip}
              onClick={() => {
                playClick();
                onSkip();
              }}
            >
              Skip tutorial
            </button>
            {current.action !== 'wait' && (
              <button
                type="button"
                className={styles.next}
                onClick={() => {
                  playClick();
                  onAction(current);
                }}
              >
                {current.button ?? 'Next'}
              </button>
            )}
          </div>
        </section>
      )}
    </div>,
    document.body,
  );
}
