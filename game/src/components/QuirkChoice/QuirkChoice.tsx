import { trapTab } from '../../a11y/useModalSheet';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ParkPanel, ParkScreen, Plank } from '../ParkUI/ParkUI';
import type { QuirkChoiceRow } from './quirkChoiceView';
import { RadioGroup } from '../../a11y/radioGroup';
import { playClick } from '../../sound';
import PieceArt from '../Piece/PieceArt';
import styles from './QuirkChoice.module.css';

/**
 * A Quirk's start choice (Tailor's Choice), made at the end of the draft before
 * the board is shown (docs/design/modifier-upgrades.md 11). Bot, Story and online
 * games share it. `rows` empty with `waiting` set shows the opponent's wait.
 */
export default function QuirkChoice({
  title,
  prompt,
  label,
  rows,
  onChoose,
  onBack,
  backLabel = 'Leave',
  waiting,
  busy,
  overlay,
  notice,
}: {
  title: string;
  prompt: string;
  label: string;
  rows: readonly QuirkChoiceRow[];
  onChoose?: (value: string) => void;
  onBack?: () => void;
  backLabel?: string;
  /** Covers the screen under it (the draft or the Story run), which stays as it was. */
  overlay?: boolean;
  /** Online: the opponent still chooses. Shown instead of the picker. */
  waiting?: string;
  /** Online: the choice was sent and the server has not answered yet. */
  busy?: boolean;
  /** Online, while waiting: a notice under the wait text (Leave unrated). */
  notice?: ReactNode;
}) {
  const [value, setValue] = useState('');
  // One tap only: a second would start the match twice, or send the choice twice online.
  const [sent, setSent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // Screen readers start here, not at the top of the page.
  useEffect(() => heading.current?.focus(), [waiting]);
  // Over another screen, Tab stays inside the picker (#893). Escape does not close it: the
  // choice must be made, and Leave is a button of its own.
  useEffect(() => {
    if (!overlay) return;
    const onKey = (event: KeyboardEvent) => {
      const box = heading.current?.closest<HTMLElement>('[role="dialog"]');
      if (box) trapTab(event, box);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlay]);
  return (
    <ParkScreen
      className={overlay ? `${styles.root} ${styles.overlay}` : styles.root}
      {...(overlay ? { role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'quirk-choice-title' } : {})}
    >
      <ParkPanel className={styles.panel} aria-labelledby="quirk-choice-title">
        <span className={styles.kicker}>Before the first move</span>
        <h1 className="park-sign" id="quirk-choice-title" ref={heading} tabIndex={-1}>
          {waiting ? 'Almost ready' : title}
        </h1>
        {waiting ? (
          <>
            <p className={styles.text} role="status">
              {waiting}
            </p>
            {notice}
          </>
        ) : (
          <>
            <p className={styles.text}>{prompt}</p>
            <RadioGroup className={styles.choices} aria-label={label}>
              {rows.map((row) => (
                <button
                  key={row.value}
                  role="radio"
                  aria-checked={row.value === value}
                  className={styles.choice}
                  disabled={sent || busy}
                  onClick={() => {
                    playClick();
                    setValue(row.value);
                  }}
                >
                  {row.piece && <PieceArt {...row.piece} className={styles.piece} />}
                  {row.label}
                </button>
              ))}
            </RadioGroup>
            <Plank
              primary
              className={styles.start}
              disabled={!value || busy || sent}
              onClick={() => {
                if (!value || sent) return;
                setSent(true);
                onChoose?.(value);
              }}
            >
              {busy || sent ? 'Starting…' : 'Start match'}
            </Plank>
          </>
        )}
        {onBack && (
          <Plank className={styles.back} onClick={onBack}>
            {backLabel}
          </Plank>
        )}
      </ParkPanel>
    </ParkScreen>
  );
}
