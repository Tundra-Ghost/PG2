import { useState } from 'react';
import { ALL_MODIFIERS, type ModifierCard } from '../../gameCoreLite';
import type { DraftLesson as DraftLessonData } from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import { ModCardFace, catStyle, modCardClass } from '../ModCard/ModCard';
import { CoachLine, CoachPortrait, useCoo, useTouch } from './CoachVoice';
import { coachText } from '@pigeon-chess/game-core';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import styles from './Coach.module.css';
import layout from './DraftLesson.module.css';
import { BackButton } from '../ParkUI/ParkUI';

/**
 * M2, the draft (design section 4.2): a few real cards with their costs and a
 * small budget. Pick the right number within the budget. Nothing is played.
 */
export default function DraftLesson({
  lesson,
  onBack,
  onSkip,
  onDone,
  onNext,
  returnTo = null,
}: {
  lesson: DraftLessonData;
  onBack: () => void;
  onSkip: () => void;
  onDone: () => void;
  onNext: (() => void) | null;
  /** Opened by a nudge: a way back to the draft or match it came from, shown in place of Next lesson. */
  returnTo?: { label: string; onPick: () => void } | null;
}) {
  const touch = useTouch();
  const cards = lesson.cards.map(id => ALL_MODIFIERS.find(card => card.id === id)).filter((card): card is ModifierCard => Boolean(card));
  const [line, setLine] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [full, setFull] = useState(false);
  const [tries, setTries] = useState(0);
  const talking = line < lesson.lines.length;
  const spent = picked.reduce((sum, id) => sum + (cards.find(card => card.id === id)?.cost ?? 0), 0);
  const left = lesson.budget - spent;
  const over = left < 0;

  let say: string;
  if (done) say = lesson.id === 'M2'
    ? 'You stayed within budget. In Modifier draft you get up to five picks.'
    : lesson.done;
  else if (talking) say = coachText(lesson.lines[line], touch);
  else if (full) say = 'All slots are full. Choose a picked card again to put it back.';
  else if (over) say = tries >= 2 ? lesson.hint : 'Over budget. Choose a picked card again to put it back.';
  else if (picked.length < lesson.pick) say = `Pick ${lesson.pick - picked.length} more.`;
  else say = 'That fits. Press Done.';
  useCoo(say);

  function toggle(id: string) {
    if (talking || done) return;
    playClick();
    setFull(false);
    if (picked.includes(id)) return setPicked(picked.filter(other => other !== id));
    if (picked.length >= lesson.pick) return setFull(true);
    const next = [...picked, id];
    const cost = next.reduce((sum, card) => sum + (cards.find(c => c.id === card)?.cost ?? 0), 0);
    if (cost > lesson.budget) setTries(t => t + 1);
    setPicked(next);
  }

  return (
    <div className={`${styles.lesson} ${layout.lesson}`}>
      <header className={styles.topBar}>
        <BackButton label="Lessons" onClick={() => { playClick(); onBack(); }} />
        <h1 className={styles.lessonTitle}>
          <span className={styles.lessonId}>{lesson.id}</span> {lesson.title}
        </h1>
        {done ? <span className={styles.barSpacer} /> : (
          <button type="button" className={styles.barButton} onClick={() => { playClick(); onSkip(); }}>Skip</button>
        )}
        <SettingsGear inline />
      </header>
      <p className={styles.goal} aria-live="polite">
        <strong>Goal</strong> · {lesson.goalText}
      </p>
      <main className={`${styles.lessonLayout} ${layout.lessonLayout}`}>
        <section className={`${styles.draftBoard} ${layout.draftBoard}`} aria-label="Cards to draft">
          <p className={`${styles.budget} ${over ? styles.over : ''}`} aria-live="polite">
            <strong>{spent} of {lesson.budget} points</strong>
            {over && ` · ${-left} over`} · {picked.length} of {lesson.pick} picked
          </p>
          <div className={`${styles.draftCards} ${layout.draftCards}`}>
            {cards.map(card => {
              const mine = picked.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  className={`${modCardClass.card} ${modCardClass.row} ${mine ? modCardClass.mine : ''}`}
                  style={catStyle(card.category)}
                  aria-pressed={mine}
                  disabled={talking || done}
                  onClick={() => toggle(card.id)}
                >
                  <ModCardFace card={card} tag={mine ? 'Your pick' : null} tagStrong={mine} iconSize={40} />
                </button>
              );
            })}
          </div>
        </section>
        <aside className={`${styles.sheet} ${layout.sheet}`} aria-label="Coach">
          <div className={`${styles.sheetTalk} ${layout.sheetTalk}`} aria-live="polite">
            <CoachPortrait hop={done} />
            <div className={styles.sheetText}>
              <span className={styles.speaker}>Pigeon</span>
              <CoachLine text={say} />
              {done && <span className={styles.tick} aria-label="Lesson done">✓</span>}
            </div>
          </div>
          <div className={`${styles.sheetActions} ${layout.sheetActions}`}>
            {talking && (
              <button type="button" className={styles.primary} onClick={() => { playClick(); setLine(line + 1); }}>
                {line + 1 >= lesson.lines.length ? 'Start' : 'Next'}
              </button>
            )}
            {!talking && !done && (
              <button
                type="button"
                className={styles.primary}
                disabled={over || picked.length !== lesson.pick}
                onClick={() => {
                  playClick();
                  setDone(true);
                  onDone();
                }}
              >
                Done
              </button>
            )}
            {done && (
              <>
                <button type="button" className={styles.secondary} onClick={() => { playClick(); onBack(); }}>Back to lessons</button>
                {returnTo
                  ? <button type="button" className={styles.primary} onClick={() => { playClick(); returnTo.onPick(); }}>{returnTo.label}</button>
                  : onNext && <button type="button" className={styles.primary} onClick={() => { playClick(); onNext(); }}>Next lesson</button>}
              </>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
