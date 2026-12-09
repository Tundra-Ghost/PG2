import { useState } from 'react';
import {
  PUZZLE_DIFFICULTIES,
  createEmptyPuzzle,
  decodePuzzle,
  describeGoal,
  encodePuzzle,
  validatePuzzle,
  type Puzzle,
} from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import { deletePuzzle, newPuzzleId, readPuzzles, savePuzzle } from '../../puzzles/puzzleStore';
import PuzzleEditor from '../PuzzleEditor/PuzzleEditor';
import PuzzlePlay from '../PuzzlePlay/PuzzlePlay';
import { STARTER_PUZZLES } from '../../puzzles/starterPuzzles';
import { nextUnsolvedPuzzle } from '../../puzzles/nextPuzzle';
import { forgetPuzzleDone, readPuzzlesDone } from '../../achievements';
import type { AppSettings } from '../../settings';
import chessTable from '../../assets/park/chess-table-hover.webp';
import { ParkEmpty } from '../ParkUI/ParkUI';
import styles from './PuzzleScreen.module.css';

interface PuzzleScreenProps {
  settings: AppSettings;
  onBack: () => void;
}

function difficultyLabel(puzzle: Puzzle): string {
  return PUZZLE_DIFFICULTIES.find(d => d.id === puzzle.difficulty)?.label ?? 'Egg';
}

export default function PuzzleScreen({ settings, onBack }: PuzzleScreenProps) {
  const [puzzles, setPuzzles] = useState<Puzzle[]>(() => readPuzzles());
  const [editing, setEditing] = useState<Puzzle | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  /** The puzzle on the board, and whether it came from the editor's Test button. */
  const [playing, setPlaying] = useState<{ puzzle: Puzzle; fromEditor: boolean } | null>(null);

  function newPuzzle() {
    playClick();
    setEditing({ ...createEmptyPuzzle(newPuzzleId()), seed: (Date.now() % 100000) + 1 });
  }

  // After a solve: the next unsolved puzzle in list order, or the list when all are solved.
  // The just-solved puzzle is skipped even before it is remembered.
  const next = playing && !playing.fromEditor ? nextUnsolvedPuzzle([...puzzles, ...STARTER_PUZZLES], readPuzzlesDone(), playing.puzzle.id) : null;
  const play = playing && (
    <PuzzlePlay
      key={playing.puzzle.id}
      puzzle={playing.puzzle}
      settings={settings}
      backLabel={playing.fromEditor ? 'Back to editor' : 'Puzzles'}
      onBack={() => setPlaying(null)}
      rememberSolve={!playing.fromEditor}
      nextLabel={next ? 'Next puzzle' : 'All puzzles'}
      onNext={playing.fromEditor ? undefined : () => setPlaying(next ? { puzzle: next, fromEditor: false } : null)}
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
            onSave={puzzle => {
              // A changed puzzle is a new one to solve.
              forgetPuzzleDone(puzzle.id);
              setPuzzles(savePuzzle(puzzle));
            }}
            onTest={puzzle => setPlaying({ puzzle, fromEditor: true })}
            onBack={() => {
              setEditing(null);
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
    try {
      const puzzle = decodePuzzle(code, newPuzzleId());
      setPuzzles(savePuzzle(puzzle));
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
    setPuzzles(deletePuzzle(puzzle.id));
  }

  function renderCard(puzzle: Puzzle, starter: boolean) {
    const ready = validatePuzzle(puzzle).length === 0;
    return (
      <li key={puzzle.id} className={`park-card ${styles.card}`}>
        <div className={styles.cardText}>
          <span className={styles.cardMeta}>
            {difficultyLabel(puzzle)}
            {puzzle.modifiers.length > 0 &&
              ` · ${puzzle.modifiers.length} modifier${puzzle.modifiers.length === 1 ? '' : 's'}`}
            {puzzle.author && ` · by ${puzzle.author}`}
            {!ready && ' · Draft'}
          </span>
          <strong>{puzzle.title}</strong>
          <span>{describeGoal(puzzle)}</span>
        </div>
        <div className={styles.cardActions}>
          <button
            type="button"
            className={`park-plank is-primary ${styles.primaryButton}`}
            disabled={!ready}
            title={ready ? undefined : 'Open the editor to fix this puzzle'}
            onClick={() => {
              playClick();
              setPlaying({ puzzle, fromEditor: false });
            }}
          >
            Play
          </button>
          {starter ? (
            <button
              type="button"
              className={`park-plank ${styles.button}`}
              title="Make your own copy to change"
              onClick={() => setEditing({ ...puzzle, id: newPuzzleId(), title: `${puzzle.title} (copy)`, author: '' })}
            >
              Copy to edit
            </button>
          ) : (
            <>
              <button type="button" className={`park-plank ${styles.button}`} onClick={() => setEditing(puzzle)}>
                Edit
              </button>
              <button type="button" className={`park-plank ${styles.button}`} onClick={() => copy(puzzle)}>
                Copy code
              </button>
              <button type="button" className={`park-plank ${styles.button}`} onClick={() => remove(puzzle)}>
                Delete
              </button>
            </>
          )}
        </div>
      </li>
    );
  }

  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <div className={`park-panel ${styles.panel}`}>
      <header className={styles.header}>
        <button type="button" className={`park-plank ${styles.button}`} onClick={() => {
            playClick();
            onBack();
          }}>
          {'<- Back'}
        </button>
        <div className={styles.heading}>
          <span className={styles.kicker}>Puzzle mode</span>
          <h1 className={`park-sign ${styles.title}`}>Puzzles</h1>
          <p className={styles.subtitle}>
            Build a position, add modifiers, and set a goal. Share it with a code.
          </p>
        </div>
        <img src={chessTable} alt="" className={styles.art} width={96} height={96} />
        <button
          type="button"
          className={`park-plank is-primary ${styles.primaryButton}`}
          onClick={newPuzzle}
        >
          New puzzle
        </button>
      </header>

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
      {message && <p className={styles.message}>{message}</p>}

      <h2 className={styles.sectionTitle}>Your puzzles</h2>
      {puzzles.length === 0 ? (
        <ParkEmpty className={styles.empty}>No puzzles yet. Make one with New puzzle, or copy a starter below.</ParkEmpty>
      ) : (
        <ul className={styles.list}>{puzzles.map(puzzle => renderCard(puzzle, false))}</ul>
      )}

      <h2 className={styles.sectionTitle}>Starter puzzles</h2>
      <ul className={styles.list}>{STARTER_PUZZLES.map(puzzle => renderCard(puzzle, true))}</ul>
      </div>
    </div>
  );
}
