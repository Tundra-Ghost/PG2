import { useEffect, useId, useRef, type ReactNode } from 'react';
import { prefersCalm } from '../../settings';
import { playClick } from '../../sound';
import { CoachLine, CoachPortrait, useCoo } from './CoachVoice';
import styles from './Coach.module.css';
import { useOnParkScreen } from '../Achievements/onParkScreen';

export interface CoachChoice {
  label: string;
  onPick: () => void;
  /** The main choice: the filled button. */
  primary?: boolean;
}

/**
 * The coach asking something: the first-launch question, the hand-off to
 * Story, a nudge. A small dialog with the Pigeon, one or more lines, and
 * buttons. Never blocks: there is always a way out (the last choice, or Escape).
 */
export default function CoachPrompt({
  lines,
  choices,
  onDismiss,
  label,
  footer,
}: {
  lines: string[];
  choices: CoachChoice[];
  /** Escape or the backdrop. */
  onDismiss: () => void;
  /** The dialog's name for screen readers. */
  label: string;
  footer?: ReactNode;
}) {
  // On the Park and menu screens the prompt wears the park frame; over a match it keeps the blue card.
  // Its buttons are the shared main and quiet buttons in both places.
  const { park } = useOnParkScreen(label);
  const first = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLElement>(null);
  const linesId = useId();
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  useCoo(lines[0] ?? null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss.current();
      // Keep Tab inside the dialog.
      if (e.key !== 'Tab' || !box.current) return;
      const items = box.current.querySelectorAll<HTMLElement>('button');
      if (items.length === 0) return;
      const firstItem = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstItem) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, []);
  return (
    <div className={styles.promptBackdrop} onClick={e => e.target === e.currentTarget && onDismiss()}>
      <section ref={box} className={`${styles.prompt} ${park ? `park-sheet ${styles.promptPark}` : ''} ${prefersCalm() ? '' : styles.hopIn}`} role="dialog" aria-modal="true" aria-label={label} aria-describedby={linesId} data-coach-prompt="">
        <div className={styles.promptHead}>
          <CoachPortrait size={56} />
          <div className={styles.promptLines} id={linesId}>
            <span className={styles.speaker}>Pigeon</span>
            {lines.map(line => (
              <CoachLine key={line} text={line} />
            ))}
          </div>
        </div>
        <div className={styles.choices}>
          {choices.map((choice, i) => (
            <button
              key={choice.label}
              ref={i === 0 ? first : undefined}
              type="button"
              className={choice.primary ? styles.primary : styles.secondary}
              onClick={() => {
                playClick();
                choice.onPick();
              }}
            >
              {choice.label}
            </button>
          ))}
        </div>
        {footer}
      </section>
    </div>
  );
}
