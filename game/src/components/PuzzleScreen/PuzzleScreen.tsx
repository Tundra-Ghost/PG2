import { drafts, storedExactly } from '../../puzzles/workingCopies';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PUZZLE_DIFFICULTIES,
  createEmptyPuzzle,
  decodePuzzle,
  describeGoal,
  encodePuzzle,
  type Puzzle,
} from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import { deletePuzzle, newPuzzleId, readPuzzles, savePuzzle } from '../../puzzles/puzzleStore';
import PuzzleEditor from '../PuzzleEditor/PuzzleEditor';
import PuzzlePlay from '../PuzzlePlay/PuzzlePlay';
import { STARTER_PUZZLES } from '../../puzzles/starterPuzzles';
import { draftReason, nextUnsolvedPuzzle } from '../../puzzles/nextPuzzle';
import { forgetPuzzleDone, readPuzzlesDone } from '../../achievements';
import type { AppSettings } from '../../settings';
import PieceArt from '../Piece/PieceArt';
import { PencilLine, Play, Plus } from 'lucide-react';

import styles from './PuzzleScreen.module.css';
import { finale, parts, readSlip, type Study } from '../NightSchool/score';
import { MarginHint, Stamp } from '../NightSchool/Margin';
import { MusicBox } from '../NightSchool/MusicBox';
import { ParkTopBar } from '../ParkUI/ParkUI';

// Only fetch the stained glass when the workshop has actually been cleared.
const StainedGlass = lazy(() => import('./ViktorsWindow').catch(() => ({ default: () => <></> })));
function Keepsake() {
  return (
    <Suspense fallback={null}>
      <StainedGlass />
    </Suspense>
  );
}

interface PuzzleScreenProps {
  settings: AppSettings;
  onBack: () => void;
}

function difficultyLabel(puzzle: Puzzle): string {
  return PUZZLE_DIFFICULTIES.find(d => d.id === puzzle.difficulty)?.label ?? 'Egg';
}

export default function PuzzleScreen({ settings, onBack }: PuzzleScreenProps) {
  const [puzzles, setPuzzles] = useState<Puzzle[]>(() => readPuzzles());
  const draftsById = useMemo(() => new Map(puzzles.map(p => [p.id, draftReason(p)])), [puzzles]);
  const [copies, setCopies] = useState(() => drafts.list());
  const [editing, setEditing] = useState<Puzzle | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  /** The puzzle on the board, and whether it came from the editor's Test button. */
  const [playing, setPlaying] = useState<{ puzzle: Puzzle; fromEditor: boolean } | null>(null);

  // These compositions have their own return trip. They never enter the
  // player's editor, share-code store or the regular Next puzzle rotation.
  const [study, setStudy] = useState<Study | null>(null);
  const [arrival, setArrival] = useState<'box' | 'encore' | null>(null);
  // Retain solved notes for this visit even when browser storage is blocked.
  const [stamps, setStamps] = useState(() => new Set<string>());
  const stamp = useCallback((part: Study) => {
    setStamps(notes => (notes.has(part.puzzle.id) ? notes : new Set(notes).add(part.puzzle.id)));
  }, []);

  // All three screens live at /puzzles. A browser route change would usually
  // reset the viewport. Here the editor also stays mounted behind its test.
  const opener = useRef<string>();
  const library = useRef<HTMLDivElement>(null);
  const page = study
    ? 'play/' + study.puzzle.id
    : playing
      ? 'play/' + playing.puzzle.id
      : editing
        ? 'editor'
        : 'list';
  const previous = useRef(page);
  useEffect(() => {
    const before = previous.current;
    previous.current = page;
    if (page === 'list') {
      if (arrival) return; // The music box handles its own arrival.
      const el = [...(library.current?.querySelectorAll<HTMLButtonElement>('[data-launch]') ?? [])].find(
        button => button.dataset.launch === opener.current && !button.disabled,
      );
      if (el) {
        el.focus({ preventScroll: true });
        (el.closest('li') ?? el).scrollIntoView({ block: 'nearest' });
        return;
      }
    }
    window.scrollTo(0, 0);
    const selector =
      page === 'editor' && before.startsWith('play/')
        ? '[data-editor-test]'
        : page.startsWith('play/')
          ? '[data-puzzle-heading]'
          : '[data-workshop-heading]';
    document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }, [page, arrival]);

  function startStudy(part: Study) {
    window.scrollTo(0, 0);
    setStudy(part);
  }

  if (study) {
    const final = study === finale;
    return (
      <PuzzlePlay
        key={study.puzzle.id}
        puzzle={study.puzzle}
        settings={settings}
        extraHint={<MarginHint study={study} />}
        solvedExtra={<Stamp study={study} onStamp={stamp} />}
        onBack={() => {
          setStudy(null);
          setArrival('box');
        }}
        nextLabel={final ? 'Play encore' : 'Open music box'}
        onNext={() => {
          setStudy(null);
          setArrival(final ? 'encore' : 'box');
        }}
      />
    );
  }

  function newPuzzle() {
    playClick();
    setArrival(null);
    setEditing({ ...createEmptyPuzzle(newPuzzleId()), seed: (Date.now() % 100000) + 1 });
  }

  const solved = readPuzzlesDone();
  const completesWorkshop =
    playing &&
    !playing.fromEditor &&
    STARTER_PUZZLES.includes(playing.puzzle) &&
    STARTER_PUZZLES.every(p => p === playing.puzzle || solved.has(p.id));

  // After a solve: the next unsolved puzzle in list order, or the list when all are solved.
  // The just-solved puzzle is skipped even before it is remembered.
  const next =
    playing && !playing.fromEditor
      ? nextUnsolvedPuzzle([...puzzles, ...STARTER_PUZZLES], solved, playing.puzzle.id)
      : null;
  const play = playing && (
    <PuzzlePlay
      key={playing.puzzle.id}
      puzzle={playing.puzzle}
      settings={settings}
      backLabel={playing.fromEditor ? 'Back to editor' : 'Puzzles'}
      onBack={() => setPlaying(null)}
      rememberSolve={!playing.fromEditor}
      solvedExtra={completesWorkshop ? <Keepsake /> : undefined}
      nextLabel={next ? 'Next puzzle' : 'All puzzles'}
      onNext={
        playing.fromEditor
          ? undefined
          : () => {
              if (next) opener.current = 'play-' + next.id;
              setPlaying(next ? { puzzle: next, fromEditor: false } : null);
            }
      }
    />
  );

  if (editing) {
    // The editor stays mounted while testing so unsaved changes survive.
    return (
      <>
        <div hidden={Boolean(playing)}>
          <PuzzleEditor
            key={editing.id}
            initial={editing}
            recovered={copies.some(p => p.id === editing.id)}
            onSave={puzzle => {
              const updated = savePuzzle(puzzle);
              if (!storedExactly(puzzle, updated)) return false;
              forgetPuzzleDone(puzzle.id);
              setPuzzles(updated);
              return true;
            }}
            onTest={puzzle => setPlaying({ puzzle, fromEditor: true })}
            onBack={() => {
              setEditing(null);
              setCopies(drafts.list());
              setPuzzles(readPuzzles());
            }}
          />
        </div>
        {play}
      </>
    );
  }

  if (play) return play;

  function importCode() {
    playClick();
    const slip = readSlip(code);
    if (slip) {
      setCode('');
      setMessage(null);
      startStudy(slip);
      return;
    }
    try {
      const puzzle = decodePuzzle(code, newPuzzleId());
      const updated = savePuzzle(puzzle);
      if (!storedExactly(puzzle, updated)) {
        setMessage('Couldn’t save on this device. Keep the code and try again when storage is available.');
        return;
      }
      setPuzzles(updated);
      setCode('');
      setMessage(`Added "${puzzle.title}".`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That is not a puzzle code.');
    }
  }

  async function copy(puzzle: Puzzle) {
    playClick();
    const text = encodePuzzle(puzzle);
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`Copied the code for "${puzzle.title}".`);
    } catch {
      window.prompt('Copy this puzzle code:', text);
    }
  }

  function remove(puzzle: Puzzle) {
    if (!window.confirm(`Delete "${puzzle.title}"?`)) return;
    const remaining = deletePuzzle(puzzle.id);
    if (remaining.some(p => p.id === puzzle.id)) {
      setMessage('Couldn’t delete that puzzle from this device.');
      return;
    }
    setPuzzles(remaining);
  }

  const found = new Set([...stamps, ...solved]);
  const cleared = STARTER_PUZZLES.filter(p => solved.has(p.id)).length;
  function renderCard(puzzle: Puzzle, starter: boolean) {
    const issue = starter ? undefined : draftsById.get(puzzle.id);
    const ready = !issue;
    return (
      <li
        key={puzzle.id}
        className={`park-card ${styles.card}`}
        data-solved={solved.has(puzzle.id) || undefined}
      >
        <div className={styles.position} aria-hidden="true">
          {puzzle.closed.map(square => (
            <span
              key={square}
              className={styles.closed}
              style={{ gridColumn: square.charCodeAt(0) - 96, gridRow: 9 - Number(square[1]) }}
            />
          ))}
          {puzzle.pieces.map(({ square, type, color }) => (
            <span
              key={square}
              className={
                puzzle.goal.type === 'capture' && puzzle.goal.target === square ? styles.target : undefined
              }
              data-side={color}
              style={{ gridColumn: square.charCodeAt(0) - 96, gridRow: 9 - Number(square[1]) }}
            >
              <PieceArt type={type} color={color} />
            </span>
          ))}
        </div>
        <div className={styles.cardText}>
          <span className={styles.cardMeta}>
            {solved.has(puzzle.id) && '✓ Solved · '}
            {difficultyLabel(puzzle)}
            {puzzle.modifiers.length > 0 &&
              ` · ${puzzle.modifiers.length} modifier${puzzle.modifiers.length === 1 ? '' : 's'}`}
            {puzzle.author && ` · by ${puzzle.author}`}
          </span>
          <strong id={`puzzle-${puzzle.id}`}>{puzzle.title || 'Untitled puzzle'}</strong>
          <span>{issue ?? describeGoal(puzzle)}</span>
        </div>
        <div className={styles.cardActions}>
          <button
            type="button"
            className={`park-plank is-primary ${styles.button}`}
            aria-describedby={`puzzle-${puzzle.id}`}
            data-launch={'play-' + puzzle.id}
            disabled={!ready}
            title={ready ? undefined : 'Open the editor to fix this puzzle'}
            onClick={() => {
              playClick();
              setArrival(null);
              setPlaying({ puzzle, fromEditor: false });
            }}
          >
            <Play size={15} aria-hidden /> Play
          </button>
          {starter ? (
            <button
              type="button"
              className={`park-quiet ${styles.quietButton}`}
              data-launch={'copy-' + puzzle.id}
              title="Make your own copy to change"
              aria-describedby={`puzzle-${puzzle.id}`}
              onClick={() => {
                setArrival(null);
                setEditing({ ...puzzle, id: newPuzzleId(), title: `${puzzle.title} (copy)`, author: '' });
              }}
            >
              <PencilLine size={15} aria-hidden /> Copy to edit
            </button>
          ) : (
            <>
              <button
                type="button"
                className={`park-quiet ${styles.quietButton}`}
                aria-describedby={`puzzle-${puzzle.id}`}
                data-launch={'edit-' + puzzle.id}
                onClick={() => {
                  setArrival(null);
                  setEditing(copies.find(p => p.id === puzzle.id) ?? puzzle);
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className={`park-quiet ${styles.quietButton}`}
                onClick={() => copy(puzzle)}
              >
                Copy code
              </button>
              <button
                type="button"
                className={`park-quiet ${styles.quietButton}`}
                onClick={() => remove(puzzle)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      </li>
    );
  }

  return (
    <div
      ref={library}
      className={`${styles.root} menu-theme park-screen`}
      onClickCapture={event => {
        const button = (event.target as Element).closest<HTMLButtonElement>('button[data-launch]');
        if (button) opener.current = button.dataset.launch;
      }}
    >
      <div className={`park-panel ${styles.panel}`}>
        <header className={styles.header}>
          <ParkTopBar
            venue="puzzles"
            onBack={() => {
              playClick();
              onBack();
            }}
          />
          <div className={styles.heading}>
            <h1 tabIndex={-1} data-workshop-heading className="park-title">
              Puzzles
            </h1>
            <p className={styles.subtitle}>Solve a position or build one to share.</p>
          </div>
          <button
            type="button"
            className={`park-plank is-primary ${styles.primaryButton}`}
            data-launch="new"
            onClick={newPuzzle}
          >
            <Plus size={18} aria-hidden /> New puzzle
          </button>
        </header>

        {copies.length > 0 && (
          <section className={styles.unsaved} aria-label="Unsaved edits">
            <h2 className={styles.sectionTitle}>Unsaved in this tab</h2>
            {copies.map(copy => (
              <div key={copy.id}>
                <strong>{copy.title || 'Untitled puzzle'}</strong>
                <button
                  type="button"
                  className="park-plank"
                  data-launch={'resume-' + copy.id}
                  onClick={() => {
                    playClick();
                    setArrival(null);
                    setEditing(copy);
                  }}
                >
                  Resume edit
                </button>
                <button
                  type="button"
                  className="park-quiet"
                  onClick={() => {
                    if (window.confirm('Discard these unsaved changes?')) setCopies(drafts.discard(copy.id));
                  }}
                >
                  Discard
                </button>
              </div>
            ))}
          </section>
        )}

        <form
          className={styles.importRow}
          onSubmit={event => {
            event.preventDefault();
            importCode();
          }}
        >
          <input
            value={code}
            placeholder="Paste a puzzle code"
            aria-label="Puzzle code"
            onChange={event => setCode(event.target.value)}
          />
          <button type="submit" className={`park-plank ${styles.button}`} disabled={!code.trim()}>
            Add
          </button>
        </form>
        {message && (
          <p className={styles.message} role="status">
            {message}
          </p>
        )}

        {parts.some(part => found.has(part.puzzle.id)) ? (
          <MusicBox found={found} returning={!!arrival} autoplay={arrival === 'encore'} onPlay={startStudy} />
        ) : (
          cleared === STARTER_PUZZLES.length && (
            <p className={styles.message}>
              Someone scratched a moon into the workbench. I saw one just like it on Coach’s portrait in
              Learn.
            </p>
          )
        )}

        {puzzles.length > 0 && (
          <>
            <h2 className={styles.sectionTitle}>Your puzzles</h2>
            <ul className={styles.list}>{puzzles.map(puzzle => renderCard(puzzle, false))}</ul>
          </>
        )}
        <h2 className={styles.sectionTitle}>
          Starter puzzles · {cleared}/{STARTER_PUZZLES.length} solved
          <span className={styles.progress} aria-hidden="true">
            {STARTER_PUZZLES.map(puzzle => (
              <i key={puzzle.id} data-filled={solved.has(puzzle.id) || undefined} />
            ))}
          </span>
        </h2>
        <ul className={styles.list}>{STARTER_PUZZLES.map(puzzle => renderCard(puzzle, true))}</ul>
        {cleared === STARTER_PUZZLES.length && (
          <div className={styles.keepsake}>
            <Keepsake />
          </div>
        )}
      </div>
    </div>
  );
}
