import { Trace } from '../Mural/Trace';
import { ArrowRight, Lightbulb, RotateCcw, Target, Trophy, Undo2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  buildPuzzleState,
  chessEngine,
  getPuzzleProgress,
  type GameState,
  type Puzzle,
} from '@pigeon-chess/game-core';
import { requestBotMove } from '../../bot/requestBotMove';
import type { AppSettings } from '../../settings';
import { playClick } from '../../sound';
import Board from '../Board/Board';
import ModifierPanel from '../ModifierPanel/ModifierPanel';
import { rememberPuzzleDone, reportPuzzleSolved } from '../../achievements';
import { countStat } from '../../online/stats';
import { builtInPuzzleId } from '../../puzzles/starterPuzzles';
import styles from './PuzzlePlay.module.css';
import { BackButton } from '../ParkUI/ParkUI';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import {
  checkAdvice,
  failureReason,
  liveGoal,
  recentLava,
  starterHint,
  openingMove,
  debrief,
  defenderLine,
} from './puzzleNotes';
import SolvedFeathers from './SolvedFeathers';

/** The defender. Pigeon searches a few plies deep, so it finds real defences. */
const DEFENDER_BOT = 'pigeon';

interface PuzzlePlayProps {
  puzzle: Puzzle;
  settings: AppSettings;
  onBack: () => void;
  /** Shown as "Back to editor" when the puzzle is being tested. */
  backLabel?: string;
  /** After a solve: opens the next puzzle (or the list). Unset for an editor test. */
  onNext?: () => void;
  /** "Next puzzle", or "All puzzles" when every puzzle is solved. */
  nextLabel?: string;
  /** Remember the solve for "Next puzzle". Off for an editor test. */
  rememberSolve?: boolean;
  /** Optional workshop clues, hidden once the puzzle is solved. */
  extraHint?: ReactNode;
  /** Optional workshop discovery on success. */
  solvedExtra?: ReactNode;
}

/**
 * Fired on window once a puzzle is solved, for the solved celebration (motion is the
 * animator's): `detail` is { puzzleId, moves }. The panel also gets the `puzzle-solved`
 * class and the screen `data-solved`, so CSS can hook in too.
 */
export const PUZZLE_SOLVED_EVENT = 'pigeon:puzzle-solved';

/** The line under a solved puzzle's name: how many moves it took. */
export function solvedLine(puzzle: Puzzle, used: number): string {
  if (puzzle.goal.type === 'survive')
    return `Survived ${puzzle.goal.rounds} round${puzzle.goal.rounds === 1 ? '' : 's'}.`;
  return `Solved in ${used} move${used === 1 ? '' : 's'} of ${puzzle.goal.moves}.`;
}

export default function PuzzlePlay({
  puzzle,
  settings,
  onBack,
  backLabel = 'Puzzles',
  onNext,
  nextLabel = 'Next puzzle',
  rememberSolve = true,
  extraHint,
  solvedExtra,
}: PuzzlePlayProps) {
  const start = useMemo(() => buildPuzzleState(puzzle), [puzzle]);
  const [state, setState] = useState<GameState>(start);
  const [thinking, setThinking] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [hintOpen, showHint] = useState(false);
  const [reveal, showMove] = useState(false);
  const [checkpoints, setCheckpoints] = useState<GameState[]>([]);
  const [resetKey, setResetKey] = useState(0);
  const starter = useMemo(() => builtInPuzzleId(puzzle), [puzzle]);
  const hint = starterHint(starter, start, state);
  const check = useMemo(() => checkAdvice(puzzle, state), [puzzle, state]);
  const burn = starter === 'starter-hot-floor' ? recentLava(state) : undefined;
  const firstMove = state.moveHistory.length === 0 ? openingMove(starter) : undefined;
  const reply = defenderLine(starter, state);
  const lesson = debrief(starter, state);
  const progress = getPuzzleProgress(puzzle, start, state);
  const solver = puzzle.toMove;
  const defender = solver === 'white' ? 'black' : 'white';

  useEffect(() => setState(start), [start]);

  const solved = progress.status === 'solved';
  const solvedHeading = useRef<HTMLHeadingElement>(null);
  const goalPanel = useRef<HTMLElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const focusAfterReset = useRef(false);
  // Restore focus when the new position commits. A deferred frame could
  // otherwise steal focus back from a square selected immediately on retry.
  useLayoutEffect(() => {
    if (!focusAfterReset.current) return;
    focusAfterReset.current = false;
    goalPanel.current?.focus();
  }, [state, resetKey]);
  useEffect(() => {
    if (progress.status === 'failed') retry.current?.focus();
  }, [progress.status]);

  // Snapshot only complete decisions on ordinary boards and the lava
  // challenge. Never rewind hidden information or multi-action card turns.
  const canPractice =
    progress.limit > 1 && (puzzle.modifiers.length === 0 || starter === 'starter-hot-floor');
  function stepBack() {
    const previous = checkpoints[checkpoints.length - 1];
    if (!previous) return;
    playClick();
    setInfo(null);
    setCheckpoints(checkpoints.slice(0, -1));
    focusAfterReset.current = true;
    setState(previous);
  }
  function restart() {
    playClick();
    setInfo(null);
    setCheckpoints([]);
    showMove(false);
    focusAfterReset.current = true;
    if (state === start) setResetKey(key => key + 1);
    setState(start);
  }

  useEffect(() => {
    if (!solved) return;
    if (starter && reportPuzzleSolved(starter)) void countStat('puzzlesSolved');
    if (rememberSolve) rememberPuzzleDone(puzzle.id);
    window.dispatchEvent(
      new CustomEvent(PUZZLE_SOLVED_EVENT, { detail: { puzzleId: puzzle.id, moves: progress.used } }),
    );
    // Keyboard and screen reader users land on the result.
    solvedHeading.current?.focus();
    // progress.used is read once, at the solve, so it is not a dependency.
  }, [solved, puzzle, rememberSolve]);

  useEffect(() => {
    if (progress.status !== 'playing') return;
    if (state.status !== 'active' || state.turn !== defender) return;

    let cancelled = false;
    setThinking(true);
    const timer = setTimeout(() => {
      void requestBotMove(DEFENDER_BOT, state, defender).then(move => {
        if (cancelled) return;
        setThinking(false);
        if (move) {
          setState(prev => (prev === state ? chessEngine.applyMove(prev, move) : prev));
        } else if (chessEngine.canShooGerald(state)) {
          setState(prev => (prev === state ? chessEngine.shooGerald(prev) : prev));
        }
      });
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setThinking(false);
    };
  }, [state, defender, progress.status]);

  useEffect(() => {
    if (!info) return;
    const timer = setTimeout(() => setInfo(null), 2200);
    return () => clearTimeout(timer);
  }, [info]);

  const finished = progress.status !== 'playing';
  const turnLine = finished
    ? null
    : state.turn === solver
      ? check || 'Your move.'
      : thinking
        ? 'The defender is thinking…'
        : 'Defender to move.';

  return (
    <div className={`${styles.root} menu-theme park-screen`} data-solved={solved || undefined}>
      <header className={`park-panel ${styles.header}`}>
        <BackButton
          label={backLabel}
          onClick={() => {
            playClick();
            onBack();
          }}
        />
        <div className={styles.titleBlock}>
          <span className={styles.kicker}>Puzzle{puzzle.author && ` by ${puzzle.author}`}</span>
          <h1 tabIndex={-1} data-puzzle-heading className={styles.title}>
            {puzzle.title}
          </h1>
        </div>
        <button type="button" className={`${styles.button} ${styles.restart}`} onClick={restart}>
          <RotateCcw size={16} aria-hidden /> Restart
        </button>
        <SettingsGear inline />
      </header>

      <main className={styles.layout}>
        <section
          ref={goalPanel}
          tabIndex={-1}
          className={`park-panel ${styles.goalPanel} ${solved ? `${styles.solvedPanel} puzzle-solved` : ''}`}
          aria-live="polite"
        >
          {solved ? (
            <>
              <span className={styles.solvedKicker}>
                <Trophy size={18} aria-hidden /> Solved
                <SolvedFeathers />
              </span>
              <h2 ref={solvedHeading} tabIndex={-1} className={styles.solvedTitle}>
                {puzzle.title}
              </h2>
              <p className={styles.solvedLine}>
                {puzzle.goal.type === 'survive' && state.status !== 'active'
                  ? progress.message
                  : solvedLine(puzzle, progress.used)}
              </p>
              {lesson && <p className={styles.lesson}>{lesson}</p>}
              {solvedExtra}
              {starter === 'starter-small-world' && <Trace id="border" label="Inspect the edge" />}
              <div className={styles.solvedActions}>
                {onNext && (
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => {
                      playClick();
                      onNext();
                    }}
                  >
                    {nextLabel} <ArrowRight size={16} aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  className={onNext ? styles.button : styles.primaryButton}
                  onClick={restart}
                >
                  <RotateCcw size={16} aria-hidden /> Play again
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.goalRow}>
                <div>
                  <span className={styles.kicker}>
                    <Target size={16} aria-hidden /> Goal
                  </span>
                  <p className={styles.goal}>{liveGoal(puzzle, start, state)}</p>
                </div>
                {hint && (
                  <button
                    type="button"
                    className={styles.button}
                    aria-expanded={hintOpen}
                    onClick={() => {
                      playClick();
                      showHint(!hintOpen);
                      showMove(false);
                    }}
                  >
                    <Lightbulb size={16} aria-hidden /> {hintOpen ? 'Hide hint' : 'Hint'}
                  </button>
                )}
              </div>
              {/* One pip per move. A one-move puzzle shows none: a single empty pip looked like a stray box,
                  and the line below already says "1 move left." (#1128). */}
              {!finished && progress.limit > 1 && (
                <div className={styles.meter} aria-label={`${progress.used} of ${progress.limit} used`}>
                  {Array.from({ length: progress.limit }, (_, i) => (
                    <span key={i} className={i < progress.used ? styles.pipUsed : styles.pip} />
                  ))}
                </div>
              )}
              <div className={styles.feedback}>
                {burn && <p className={styles.burn}>{burn}</p>}
                <p className={finished ? styles.failed : styles.status}>
                  {finished ? failureReason(state, progress.message) : progress.message}
                </p>
                {turnLine && <p className={styles.turn}>{turnLine}</p>}
              </div>
              {reply && !finished && <p className={styles.reply}>{reply}</p>}
              {hintOpen && hint && (
                <div className={styles.hint}>
                  {reveal && firstMove ? firstMove : hint}
                  {firstMove && (
                    <button
                      type="button"
                      className={styles.button}
                      onClick={() => {
                        playClick();
                        showMove(!reveal);
                      }}
                    >
                      {reveal ? 'Show clue' : 'Show first move'}
                    </button>
                  )}
                </div>
              )}
              {info && <p className={styles.info}>{info}</p>}
              {extraHint}
              {(finished || checkpoints.length > 0) && (
                <div className={styles.solvedActions}>
                  {checkpoints.length > 0 && (
                    <button type="button" className={styles.button} onClick={stepBack}>
                      <Undo2 size={16} aria-hidden /> Take back
                    </button>
                  )}
                  {finished && (
                    <button type="button" className={styles.primaryButton} ref={retry} onClick={restart}>
                      <RotateCcw size={16} aria-hidden /> Try again
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <section className={styles.boardShell}>
          <Board
            key={resetKey}
            state={state}
            onStateChange={next => {
              if (finished) return;
              if (
                canPractice &&
                state.turn === solver &&
                next.moveHistory.length > state.moveHistory.length
              ) {
                setCheckpoints(steps => [...steps, state]);
              }
              setState(next);
            }}
            readOnly={finished}
            controlColor={solver}
            orientation={solver}
            onInfo={setInfo}
            showLegalMoves={settings.showLegalMoves}
            autoQueen={settings.autoQueen}
            showCoordinates={settings.showCoordinates}
            board3d={settings.board3d}
          />
        </section>

        {state.activeModifiers.length > 0 && (
          <section className={styles.modifiers}>
            <ModifierPanel
              state={state}
              playerColor={solver}
              playerLabel={`${solver === 'white' ? 'White' : 'Black'} (you)`}
              opponentLabel={`${defender === 'white' ? 'White' : 'Black'} (defender)`}
            />
          </section>
        )}
      </main>
    </div>
  );
}
