import { useEffect, useMemo, useRef, useState } from 'react';
import { judgeTap, shownItem, startTour, tourBoardMarks, tourHint, tourPoints, type SceneItem, type ScreenLesson as ScreenLessonData, type TourRun } from '../../gameCoreLite';
import { buildTourBoard, coachText } from '@pigeon-chess/game-core';
import { prefersCalm, type AppSettings } from '../../settings';
import Board from '../Board/Board';
import { playClick } from '../../sound';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import { CoachLine, CoachPortrait, useCoo, useTouch } from './CoachVoice';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import styles from './Coach.module.css';

type Phase = { kind: 'talk'; line: number } | { kind: 'task' } | { kind: 'praise' } | { kind: 'done' };

/** How long Show me holds its pointer on the right item. */
const SHOW_MS = 1200;

/**
 * A later lesson (design section 4.3): a scripted copy of a screen. The coach
 * points at parts of it, then the player taps the right thing. Nothing goes
 * over the network. Wrong taps get a line; after two, the right item is
 * ringed; after three, Show me points at it.
 */
export default function ScreenLesson({
  lesson,
  onBack,
  onSkip,
  onDone,
  onNext,
  returnTo = null,
  settings,
}: {
  lesson: ScreenLessonData;
  /** For the board's coordinates, on steps that show one. */
  settings?: AppSettings;
  onBack: () => void;
  onSkip: () => void;
  onDone: () => void;
  onNext: (() => void) | null;
  returnTo?: { label: string; onPick: () => void } | null;
}) {
  const touch = useTouch();
  const say = (line: string) => coachText(line, touch);
  const [stepIndex, setStepIndex] = useState(0);
  const step = lesson.steps[stepIndex];
  const [run, setRun] = useState<TourRun>(startTour);
  const [phase, setPhase] = useState<Phase>({ kind: 'talk', line: 0 });
  const [remark, setRemark] = useState<string | null>(null);
  const [showing, setShowing] = useState<string | null>(null);
  /** The item tapped last, right or wrong: its squares light on the board. */
  const [lastTap, setLastTap] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const line =
    phase.kind === 'talk' ? say(step.lines[phase.line])
      : phase.kind === 'praise' ? say(step.praise ?? 'Good.')
        : phase.kind === 'done' ? say(lesson.done)
          : remark ?? say(step.lines[step.lines.length - 1]);
  useCoo(phase.kind === 'task' && remark === null ? null : line);

  function tap(id: string) {
    if (phase.kind !== 'task') return;
    const verdict = judgeTap(step, run, id);
    if (verdict.kind === 'ignore') return;
    playClick();
    setShowing(null);
    setLastTap(id);
    setRun(verdict.run);
    if (verdict.kind === 'wrong') return setRemark(say(verdict.line));
    setRemark(verdict.line ? say(verdict.line) : null);
    if (verdict.done) setPhase({ kind: 'praise' });
  }

  function advance() {
    playClick();
    if (phase.kind === 'talk') {
      if (phase.line + 1 < step.lines.length) setPhase({ kind: 'talk', line: phase.line + 1 });
      else setPhase({ kind: 'task' });
    } else if (phase.kind === 'praise') {
      setRemark(null);
      if (stepIndex + 1 < lesson.steps.length) {
        setStepIndex(stepIndex + 1);
        setRun(startTour());
        setLastTap(null);
        setPhase({ kind: 'talk', line: 0 });
      } else {
        setPhase({ kind: 'done' });
        onDone();
      }
    }
  }

  function showMe() {
    const id = tourHint(step, run);
    if (!id) return;
    playClick();
    setShowing(id);
    setRemark(say('This one. Now you.'));
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShowing(null), SHOW_MS);
  }

  const calm = prefersCalm();
  const pointed = new Set(phase.kind === 'talk' ? tourPoints(step, phase.line) : []);
  const hint = phase.kind === 'task' && run.wrongTries >= 2 ? tourHint(step, run) : null;
  const canShow = phase.kind === 'task' && run.wrongTries >= 3;
  const live = phase.kind === 'task';
  const stepLabel = lesson.steps.length > 1 ? `Step ${stepIndex + 1} of ${lesson.steps.length}: ` : '';
  const sceneRef = useRef<HTMLElement>(null);
  // The item the coach points at, rings or shows may sit below the fold on a phone: bring it into view.
  const focusId = showing ?? hint ?? (pointed.size > 0 ? [...pointed][0] : null);
  useEffect(() => {
    if (!focusId) return;
    sceneRef.current?.querySelector(`[data-scene-item="${focusId}"]`)?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [focusId, calm, stepIndex]);
  // When Start goes away, keyboard focus moves to the practice screen, not the page.
  useEffect(() => {
    if (phase.kind === 'task') sceneRef.current?.querySelector<HTMLElement>('[data-scene-item]')?.focus({ preventScroll: true });
  }, [phase.kind, stepIndex]);
  /** The step's real board (2v1), and the squares lit for what the coach is talking about. */
  const boardState = useMemo(() => (step.board ? buildTourBoard(step.board) : null), [step]);
  const lit = boardState ? tourBoardMarks(step, phase.kind === 'talk' ? [...pointed] : [showing ?? hint ?? lastTap]) : [];
  const hintItem = hint ? step.scene.groups.flatMap(group => group.items).find(item => item.id === hint) : null;

  function itemClass(item: SceneItem): string {
    const marks = [
      styles.sceneItem,
      styles[`look_${item.look ?? 'row'}`] ?? '',
      item.side ? styles[`side_${item.side}`] ?? '' : '',
      run.tapped.includes(item.id) ? styles.sceneTapped : '',
      pointed.has(item.id) ? `${styles.scenePoint} ${calm ? '' : styles.scenePulse}` : '',
      hint === item.id || showing === item.id ? `${styles.sceneHint} ${calm ? '' : styles.scenePulse}` : '',
    ];
    return marks.filter(Boolean).join(' ');
  }

  return (
    <div className={styles.lesson}>
      <header className={styles.topBar}>
        <button type="button" className={styles.barButton} onClick={() => { playClick(); onBack(); }}>
          <span aria-hidden="true">‹</span> Lessons
        </button>
        <h1 className={styles.lessonTitle}>
          <span className={styles.lessonId}>{lesson.id}</span> {lesson.title}
        </h1>
        {phase.kind === 'done' ? <span className={styles.barSpacer} /> : (
          <button type="button" className={styles.barButton} onClick={() => { playClick(); onSkip(); }}>Skip</button>
        )}
        <SettingsGear inline />
      </header>
      <p className={styles.goal} aria-live="polite">
        <strong>Goal:</strong> {stepLabel}{say(step.goalText)}
      </p>

      <main className={styles.lessonLayout}>
        <section ref={sceneRef} className={styles.scene} aria-label={`Practice screen: ${step.scene.title}`}>
          <p className={styles.sceneTitle}>
            <span>{step.scene.title}</span>
            <span className={styles.sceneTag}>Practice</span>
          </p>
          {boardState && (
            <div className={styles.sceneBoard} data-tour-board="" role="img" aria-label={step.board?.label ?? 'Example 2v1 board'}>
              {lit.length > 0 && (
                <style key={lit.join()}>
                  {lit.map(square => `[data-tour-board] [data-square="${square}"]::before{content:"";position:absolute;inset:0;box-shadow:inset 0 0 0 3px #f2b705,inset 0 0 0 5px #112032;pointer-events:none;z-index:1${calm ? '' : ';animation:coach-glow 250ms ease-out'}}`).join('')}
                  {'@keyframes coach-glow{from{opacity:0}}'}
                </style>
              )}
              <Board
                state={boardState}
                mySeat="A"
                controlColor="white"
                orientation="white"
                readOnly
                silent
                showLegalMoves={false}
                showCoordinates={settings?.showCoordinates ?? true}
                board3d={settings?.board3d ?? false}
              />
            </div>
          )}
          {step.scene.groups.map((group, g) => (
            <div key={g} className={styles.sceneGroup}>
              {group.label && <p className={styles.sceneLabel}>{group.label}</p>}
              <div className={styles[`layout_${group.layout ?? 'list'}`]}>
                {group.items.map(raw => shownItem(raw, run)).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={itemClass(item)}
                    aria-disabled={!live}
                    data-scene-item={item.id}
                    onClick={() => tap(item.id)}
                  >
                    {item.card && <span className={styles.sceneIcon}><ModifierIcon id={item.card} size={28} /></span>}
                    <span className={styles.sceneText}>
                      <span className={styles.sceneName}>{run.tapped.includes(item.id) ? '✓ ' : ''}{item.label}</span>
                      {item.detail && <span className={styles.sceneDetail}>{item.detail}</span>}
                      {pointed.has(item.id) && <span className={styles.srOnly}> (the Pigeon points here)</span>}
                      {hint === item.id && <span className={styles.srOnly}> (hint)</span>}
                      {item.bar !== undefined && (
                        <span className={styles.sceneBar} aria-hidden="true">
                          <span style={{ width: `${Math.round(Math.max(0, Math.min(1, item.bar)) * 100)}%` }} />
                        </span>
                      )}
                    </span>
                    {item.tag && <span className={styles.sceneItemTag}>{item.tag}</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <aside className={styles.sheet} aria-label="Coach">
          <div className={styles.sheetTalk} aria-live="polite">
            <CoachPortrait hop={phase.kind === 'praise' || phase.kind === 'done'} />
            <div className={styles.sheetText}>
              <span className={styles.speaker}>Pigeon</span>
              <CoachLine text={line} />
              {phase.kind === 'done' && <span className={styles.tick} aria-label="Lesson done">✓</span>}
            </div>
          </div>
          <div className={styles.sheetActions}>
            {(phase.kind === 'talk' || phase.kind === 'praise') && (
              <button type="button" className={styles.primary} onClick={advance}>
                {phase.kind === 'talk' && phase.line + 1 >= step.lines.length ? 'Start' : 'Next'}
              </button>
            )}
            {hintItem && <span className={styles.hintNote}>Hint: try {hintItem.label}.</span>}
            {canShow && <button type="button" className={styles.secondary} onClick={showMe}>Show me</button>}
            {phase.kind === 'done' && (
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
