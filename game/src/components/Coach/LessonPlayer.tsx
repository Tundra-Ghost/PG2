import { useEffect, useMemo, useRef, useState } from 'react';
import {
  coachText,
  taskLine,
  walkingState,
  judgeAction,
  playAction,
  showMe,
  startStage,
  tickRead,
  goalMarks,
  linePoints,
  type BoardLesson,
  type GameState,
  type LessonAction,
  type ReadTask,
  type StageRun,
} from '@pigeon-chess/game-core';
import type { AppSettings } from '../../settings';
import { prefersCalm } from '../../settings';
import { playClick } from '../../sound';
import { devScenarioEventLines, latestFeedLine } from '../../matchFeed';
import Board from '../Board/Board';
import ModifierPanel from '../ModifierPanel/ModifierPanel';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import { ALL_MODIFIERS } from '../../gameCoreLite';
import { CoachLine, CoachPortrait, useCoo, useTouch } from './CoachVoice';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import styles from './Coach.module.css';
import { BackButton } from '../ParkUI/ParkUI';

type Phase =
  /** The coach's lines before the task. */
  | { kind: 'talk'; line: number }
  /** The board is live. */
  | { kind: 'task' }
  /** A stage is done: its praise, then the next stage or the end. */
  | { kind: 'praise' }
  | { kind: 'done' };

interface LessonPlayerProps {
  lesson: BoardLesson;
  settings: AppSettings;
  /** e.g. "M4". */
  onBack: () => void;
  onSkip: () => void;
  onDone: () => void;
  /** Opens the next lesson. Null when this was the last open one. */
  onNext: (() => void) | null;
  /** Opened by a nudge: a way back to the draft or match it came from, shown in place of Next lesson. */
  returnTo?: { label: string; onPick: () => void } | null;
  /** A card lesson (the Modifiers section): the card's icon in the title and its in-game text. */
  card?: string | null;
}

/** How long Chick waits before a scripted reply, and how long Show me holds its move. */
const REPLY_MS = 450;
const SHOW_MS = 1200;

/**
 * One board lesson (design section 5.1): coach lines, then a live board with
 * a one-line goal. A wrong move is taken back with a line. After two wrong
 * tries the right piece is ringed; after three, Show me plays the move and
 * puts the board back.
 */
export default function LessonPlayer({ lesson, settings, onBack, onSkip, onDone, onNext, returnTo = null, card = null }: LessonPlayerProps) {
  const cardData = card ? ALL_MODIFIERS.find(item => item.id === card) ?? null : null;
  const touch = useTouch();
  const say = (line: string) => coachText(line, touch);
  const [stageIndex, setStageIndex] = useState(0);
  const stage = lesson.stages[stageIndex];
  const [run, setRun] = useState<StageRun>(() => startStage(stage, `lesson-${lesson.id}-0`));
  /** The board shown: the run's state, or a step on the way (the player's move before Chick's reply, Show me). */
  const [shown, setShown] = useState<GameState | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'talk', line: 0 });
  /** A line said during the task: why a move was wrong, what a card did. */
  const [remark, setRemark] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Show me is playing its move: the board shows it without a vibration. */
  const [demo, setDemo] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const timers = useRef<number[]>([]);
  /** A stage end is on its way, so it is never scheduled twice. */
  const finishing = useRef(false);
  const boardShell = useRef<HTMLElement>(null);
  const reads = stage.goals.find(goal => goal.type === 'read');

  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), []);
  // Start (or Next into a task) removes the button that had focus: the board takes it, so the
  // keyboard player can move a piece straight away (keyboard audit).
  useEffect(() => {
    if (phase.kind !== 'task' || document.activeElement !== document.body) return;
    boardShell.current?.querySelector<HTMLElement>('[data-square][tabindex="0"]')?.focus({ preventScroll: true });
  }, [phase.kind]);
  // The same holds with Reduce Motion: the board jumps instead of sliding, but a shown move
  // stays on screen long enough to read (section 7.2).
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  /** Opens the next stage, fresh. */
  function nextStage(index: number) {
    finishing.current = false;
    setStageIndex(index);
    setRun(startStage(lesson.stages[index], `lesson-${lesson.id}-${index}`));
    setShown(null);
    setRemark(null);
    setPhase({ kind: 'talk', line: 0 });
  }

  const line =
    phase.kind === 'talk'
      ? say(stage.lines[phase.line])
      : phase.kind === 'praise'
        ? say(stage.praise ?? 'Good.')
        : phase.kind === 'done'
          ? say(lesson.done)
          : remark ?? say(taskLine(stage));
  useCoo(phase.kind === 'task' && remark === null ? null : line);

  function finishStage(next: StageRun) {
    finishing.current = true;
    setRun(next);
    setShown(null);
    setRemark(null);
    setPhase({ kind: 'praise' });
  }

  function act(action: LessonAction) {
    if (phase.kind !== 'task' || busy) return;
    const verdict = judgeAction(stage, run, action);
    if (verdict.kind === 'illegal') return;
    if (verdict.kind === 'wrong') {
      // Show the move, then take it back, so the player sees what happened.
      const tried = playAction(run.state, action);
      setRemark(say(verdict.line));
      if (tried) {
        setBusy(true);
        setShown(tried);
        later(700, () => {
          setShown(null);
          setRun(verdict.run);
          setBusy(false);
        });
      } else {
        setRun(verdict.run);
      }
      return;
    }
    setRemark(null);
    const played = playAction(run.state, action);
    // A Kings-only stage (B1) is not a draw here, so the step buzzes and shows like any move.
    const mine = played && walkingState(stage, played);
    if (verdict.done) {
      // A goal met by Chick's reply (a draw by repetition): show the player's move first, then the reply.
      if (mine && verdict.run.state.moveHistory.length > mine.moveHistory.length) {
        setBusy(true);
        setShown(mine);
        later(REPLY_MS, () => {
          setBusy(false);
          finishStage(verdict.run);
        });
        return;
      }
      return finishStage(verdict.run);
    }
    // The player's move first, then Chick's scripted reply.
    if (mine && mine !== verdict.run.state) {
      setBusy(true);
      setShown(mine);
      later(REPLY_MS, () => {
        setShown(null);
        setRun(verdict.run);
        setBusy(false);
      });
    } else {
      setRun(verdict.run);
    }
  }

  function tick(task: ReadTask) {
    if (!reads || phase.kind !== 'task' || busy || finishing.current || run.read.includes(task)) return;
    const result = tickRead(stage, run, task);
    setRun(result.run);
    if (result.done) {
      finishing.current = true;
      later(500, () => finishStage(result.run));
    }
  }

  // M9: reading a square is a tooltip opening on the board.
  useEffect(() => {
    if (!reads || phase.kind !== 'task' || !boardShell.current) return;
    const shell = boardShell.current;
    const observer = new MutationObserver(() => {
      if (shell.querySelector('[role="tooltip"]')) tick('square');
    });
    observer.observe(shell, { childList: true, subtree: true });
    return () => observer.disconnect();
  });

  function showMove() {
    const shownMove = showMe(stage, run);
    if (!shownMove || busy) return;
    const played = playAction(shownMove.before.state, shownMove.action);
    const after = played && walkingState(stage, played);
    if (!after) return;
    playClick();
    setBusy(true);
    setRemark(say('Like this. Now you.'));
    setRun(shownMove.before);
    setDemo(true);
    setShown(after);
    later(SHOW_MS, () => {
      setShown(null);
      setBusy(false);
      setDemo(false);
    });
  }

  function advance() {
    playClick();
    if (phase.kind === 'talk') {
      if (phase.line + 1 < stage.lines.length) setPhase({ kind: 'talk', line: phase.line + 1 });
      else setPhase({ kind: 'task' });
    } else if (phase.kind === 'praise') {
      if (stageIndex + 1 < lesson.stages.length) nextStage(stageIndex + 1);
      else {
        setPhase({ kind: 'done' });
        onDone();
      }
    }
  }

  const live = phase.kind === 'task' && !busy;
  const hint = phase.kind === 'task' && run.wrongTries >= 2 ? stage.hint : null;
  /** Stars to reach and breadcrumbs to collect, drawn on the squares (Chess Basics). */
  const marks = goalMarks(stage, run);
  /** What the coach's line is about: a piece gets a short pulsing ring, an empty square a gold outline (no fill, so numbers on it stay readable). */
  const pointed = phase.kind === 'talk' ? linePoints(stage, phase.line, run) : [];
  const calm = prefersCalm();
  const canShow = phase.kind === 'task' && run.wrongTries >= 3 && stage.solution.length > 0;
  const board = shown ?? run.state;
  const feed = useMemo(() => latestFeedLine(board, 'You', 'Chick', 'white'), [board]);
  // Dev scenarios (devScenarios.ts) test what a card did: its lines show under the coach (#1244).
  const devLines = useMemo(() => devScenarioEventLines(lesson.id, board), [lesson.id, board]);
  const stepLabel = lesson.stages.length > 1 ? `Step ${stageIndex + 1} of ${lesson.stages.length}: ` : '';

  // Card and Tactics lessons have long names ("T9 Back-rank mate"): shrink, then wrap.
  const wrapTitle = Boolean(cardData) || lesson.track === 'tactics';
  const titleLength = cardData ? lesson.title.length : `${lesson.id} ${lesson.title}`.length;
  return (
    <div className={styles.lesson}>
      <header className={styles.topBar}>
        <BackButton label="Lessons" onClick={() => { playClick(); onBack(); }} />
        <h1
          className={styles.lessonTitle}
          // A long card or tactics name shrinks (to about 13px) and wraps to a second line; it is never cut.
          style={wrapTitle ? { fontSize: `clamp(${cardData ? '0.82rem' : '0.75rem'}, ${(3.6 * Math.min(1, (cardData ? 16 : 13) / titleLength)).toFixed(2)}vw + 0.4rem, 1.5rem)` } : undefined}
        >
          {cardData
            ? <span className={styles.lessonId} aria-hidden="true"><ModifierIcon id={cardData.id} size={24} /></span>
            : <span className={styles.lessonId}>{lesson.id}</span>} {lesson.title}
        </h1>
        {phase.kind === 'done' ? <span className={styles.barSpacer} /> : (
          <button type="button" className={styles.barButton} onClick={() => { playClick(); onSkip(); }}>
            Skip
          </button>
        )}
        <SettingsGear inline />
      </header>
      <p className={styles.goal} aria-live="polite">
        <strong>Goal:</strong> {stepLabel}{coachText(stage.goalText, touch)}
      </p>

      <main className={styles.lessonLayout}>
        <section
          ref={boardShell}
          className={styles.boardShell}
          aria-label="Lesson board"
        >
          {/* The hint ring: a gentle pulse, or a solid ring with Reduce Motion (section 7.2). */}
          {hint && (
            <style>{`[data-lesson-board] [data-square="${hint}"]{outline:4px solid #f2b705;outline-offset:-4px;z-index:2${prefersCalm() ? '' : ';animation:coach-hint 1.2s ease-in-out infinite'}}@keyframes coach-hint{50%{outline-color:#ffe08a}}`}</style>
          )}
          {pointed.length > 0 && (
            <style key={phase.kind === 'talk' ? phase.line : -1}>
              {pointed.map(square => {
                const piece = run.state.pieces.has(square);
                const sel = `[data-lesson-board] [data-square="${square}"]`;
                return piece
                  ? `${sel}::before{content:"";position:absolute;inset:6%;border-radius:50%;border:3px solid #f2b705;box-shadow:0 0 0 2px #112032,inset 0 0 0 1px #112032;pointer-events:none;z-index:2${calm ? '' : ';animation:coach-point 300ms ease-in-out 3'}}`
                  : `${sel}::before{content:"";position:absolute;inset:0;box-shadow:inset 0 0 0 3px #f2b705,inset 0 0 0 5px #112032;pointer-events:none;z-index:1${calm ? '' : ';animation:coach-glow 250ms ease-out'}}`;
              }).join('')}
              {'@keyframes coach-point{50%{transform:scale(1.12);opacity:.65}}@keyframes coach-glow{from{opacity:0}}'}
            </style>
          )}
          {marks.length > 0 && (
            <style>{marks.map(mark => `[data-lesson-board] [data-square="${mark.square}"]::after{content:"${mark.kind === 'star' ? '\\2605' : '\\25CF'}";position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:1;font-size:${mark.kind === 'star' ? '2.1em' : '1.3em'};color:${mark.kind === 'star' ? '#f2b705' : '#b5793a'};text-shadow:0 0 2px #112032,0 0 2px #112032}`).join('')}</style>
          )}
          <div data-lesson-board="">
            <Board
              state={board}
              onMove={move => act({ t: 'move', move })}
              onShooGerald={() => act({ t: 'shoo' })}
              onUndo={() => act({ t: 'undo' })}
              controlColor="white"
              orientation="white"
              haptics={demo ? 'off' : 'mine'}
              onInfo={info => phase.kind === 'task' && setRemark(info)}
              readOnly={!live}
              reserveAbilityRoom
              showLegalMoves={settings.showLegalMoves}
              autoQueen={settings.autoQueen}
              showCoordinates={settings.showCoordinates}
              board3d={settings.board3d}
            />
          </div>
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

          {cardData?.prototypeRules && (
            <details className={styles.cardText}>
              <summary>Card text</summary>
              {cardData.prototypeRules}
            </details>
          )}

          {reads && phase.kind === 'task' && (
            <div className={styles.readTasks}>
              <button type="button" className={styles.secondary} aria-expanded={panelOpen} onClick={() => { playClick(); setPanelOpen(open => !open); tick('panel'); }}>
                {run.read.includes('panel') ? '✓ ' : ''}Modifiers
              </button>
              <button type="button" className={styles.secondary} aria-expanded={feedOpen} onClick={() => { playClick(); setFeedOpen(open => !open); tick('feed'); }}>
                {run.read.includes('feed') ? '✓ ' : ''}Feed
              </button>
              <span className={styles.readSquare}>{run.read.includes('square') ? '✓ ' : ''}Read a square</span>
            </div>
          )}
          {reads && panelOpen && (
            <div className={styles.readPanel}>
              <ModifierPanel state={board} playerColor="white" playerLabel="Your cards" opponentLabel="Chick's cards" />
            </div>
          )}
          {reads && feedOpen && (
            <p className={styles.feed}>
              <span className={styles.speaker}>Feed</span> {feed || 'No moves yet. Make one and look again.'}
            </p>
          )}

          <div className={styles.sheetActions}>
            {(phase.kind === 'talk' || phase.kind === 'praise') && (
              <button type="button" className={styles.primary} onClick={advance}>
                {phase.kind === 'talk' && phase.line + 1 >= stage.lines.length ? 'Start' : 'Next'}
              </button>
            )}
            {phase.kind === 'task' && hint && <span className={styles.hintNote}>Hint: try {hint}.</span>}
            {canShow && (
              <button type="button" className={styles.secondary} onClick={showMove} disabled={busy}>
                Show me
              </button>
            )}
            {phase.kind === 'done' && (
              <>
                <button type="button" className={styles.secondary} onClick={() => { playClick(); onBack(); }}>
                  Back to lessons
                </button>
                {returnTo ? (
                  <button type="button" className={styles.primary} onClick={() => { playClick(); returnTo.onPick(); }}>
                    {returnTo.label}
                  </button>
                ) : onNext && (
                  <button type="button" className={styles.primary} onClick={() => { playClick(); onNext(); }}>
                    Next lesson
                  </button>
                )}
              </>
            )}
          </div>
          {devLines && (
            <div className={`${styles.feed} ${styles.devEvents}`} data-dev-events="">
              <span className={styles.speaker}>Card events</span>
              {devLines.length === 0 ? <p className={styles.devEvent}>None yet.</p> : devLines.map((line, i) => <p key={i} className={styles.devEvent}>{line}</p>)}
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
