import { useState } from 'react';
import { ParkPanel, ParkScreen, Picker, Plank, WoodSign } from '../ParkUI/ParkUI';
import type { QuirkChoiceRow } from './quirkChoiceView';
import styles from './QuirkChoice.module.css';

/**
 * A Quirk's start choice (Tailor's Choice), made at the end of the draft before
 * the board is shown (docs/design/modifier-upgrades.md 11). Bot, Story and online
 * games share it. `rows` empty with `waiting` set shows the opponent's wait.
 */
export default function QuirkChoice({ title, prompt, label, rows, onChoose, onBack, waiting, busy }: {
  title: string;
  prompt: string;
  label: string;
  rows: readonly QuirkChoiceRow[];
  onChoose?: (value: string) => void;
  onBack?: () => void;
  /** Online: the opponent still chooses. Shown instead of the picker. */
  waiting?: string;
  /** Online: the choice was sent and the server has not answered yet. */
  busy?: boolean;
}) {
  const [value, setValue] = useState('');
  return (
    <ParkScreen className={styles.root}>
      <ParkPanel className={styles.panel} role="dialog" aria-labelledby="quirk-choice-title">
        <WoodSign as="h1" id="quirk-choice-title">{waiting ? 'Almost ready' : title}</WoodSign>
        {waiting ? (
          <p className={styles.text} role="status">{waiting}</p>
        ) : (
          <>
            <p className={styles.text}>{prompt}</p>
            <Picker label={label} value={value} onChange={setValue} placeholder="Choose a piece" options={rows.map(row => ({ value: row.value, label: row.label }))} />
            <Plank primary className={styles.start} disabled={!value || busy} onClick={() => value && onChoose?.(value)}>
              {busy ? 'Starting…' : 'Start match'}
            </Plank>
          </>
        )}
        {onBack && <Plank className={styles.back} onClick={onBack}>Leave</Plank>}
      </ParkPanel>
    </ParkScreen>
  );
}
