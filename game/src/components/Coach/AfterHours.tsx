import { useState } from 'react';
import { MoonStar } from 'lucide-react';
import { playSynth } from '../../sfx';
import { CoachLine, CoachPortrait } from './CoachVoice';
import { slips } from '../NightSchool/score';
import styles from './Coach.module.css';
import ink from './AfterHours.module.css';

/** The moon pin is the only hint until the player asks for a word. */
export default function AfterHours({ tab }: { tab: (typeof slips)[number]['tab'] }) {
  const [open, setOpen] = useState(false);
  const slip = slips.find((item) => item.tab === tab)!;
  return (
    <div className={styles.intro}>
      <button
        type="button"
        aria-label="Ask Coach about the moon pin"
        title="Ask Coach about the moon pin"
        aria-expanded={open}
        className={ink.pin}
        onClick={() => {
          playSynth(open ? 'reveal' : 'coo');
          setOpen(!open);
        }}
      >
        <CoachPortrait size={64} hop={open} />
        <span>
          <MoonStar size={16} aria-hidden />
        </span>
      </button>
      <div aria-live="polite">
        <span className={`${styles.speaker} ${styles.listSpeaker}`}>
          {open ? 'Night School · ' + slip.number : 'Pigeon, Street Theory Grandmaster'}
        </span>
        <CoachLine text={open ? slip.aside : 'Short lessons. Skip any of them. Nothing is locked.'} />
        {open && (
          <div className={ink.ticket}>
            <strong>{slip.code}</strong>
            <span>Add as a code in Puzzles. Each tab has one.</span>
          </div>
        )}
      </div>
    </div>
  );
}
