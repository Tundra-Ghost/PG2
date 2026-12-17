import { drafts } from '../../puzzles/workingCopies';
import { Check, Copy, Play, Save, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_MODIFIERS,
  CATEGORY_COLORS,
  MAX_PUZZLE_MOVES,
  PUZZLE_DIFFICULTIES,
  PUZZLE_PIECE_TYPES,
  describeGoal,
  encodePuzzle,
  isSharedDraftModifier,
  modifierRegistry,
  validatePuzzle,
  type Color,
  type PieceType,
  type Puzzle,
  type PuzzleGoal,
  type Square,
} from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import PieceArt from '../Piece/PieceArt';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import styles from './PuzzleEditor.module.css';
import { Picker } from '../ParkUI/Picker';
import { ParkTopBar } from '../ParkUI/ParkUI';
import { mateInOne } from './mateInOne';
import { readPuzzles } from '../../puzzles/puzzleStore';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const PIECE_NAMES: Partial<Record<PieceType, string>> = {
  king: 'King',
  queen: 'Queen',
  rook: 'Rook',
  bishop: 'Bishop',
  knight: 'Knight',
  pawn: 'Pawn',
};

type Tool =
  | { kind: 'piece'; type: PieceType; color: Color }
  | { kind: 'erase' }
  | { kind: 'target' }
  | { kind: 'shape' };

const ALL_SQUARES = RANKS.flatMap(rank => FILES.map(file => `${file}${rank}` as Square));

/** Distance from the board centre on each axis, 0.5 for the middle four squares. */
function offCentre(square: Square): [number, number] {
  return [Math.abs(FILES.indexOf(square[0] as (typeof FILES)[number]) - 3.5), Math.abs(Number(square[1]) - 4.5)];
}

const SHAPES: { label: string; closed: (square: Square) => boolean }[] = [
  { label: 'Full', closed: () => false },
  { label: '6×6', closed: sq => Math.max(...offCentre(sq)) > 3 },
  { label: 'Cross', closed: sq => offCentre(sq).every(d => d > 2) },
  { label: 'Diamond', closed: sq => offCentre(sq)[0] + offCentre(sq)[1] > 5 },
];

const START_ROW: PieceType[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];

function startPieces(): Puzzle['pieces'] {
  return FILES.flatMap((file, i) => [
    { square: `${file}1` as Square, type: START_ROW[i], color: 'white' as const },
    { square: `${file}2` as Square, type: 'pawn' as const, color: 'white' as const },
    { square: `${file}7` as Square, type: 'pawn' as const, color: 'black' as const },
    { square: `${file}8` as Square, type: START_ROW[i], color: 'black' as const },
  ]);
}

function goalLimit(goal: PuzzleGoal): number {
  return goal.type === 'survive' ? goal.rounds : goal.moves;
}

function withLimit(goal: PuzzleGoal, limit: number): PuzzleGoal {
  return goal.type === 'survive' ? { ...goal, rounds: limit } : { ...goal, moves: limit };
}

interface PuzzleEditorProps {
  initial: Puzzle;
  recovered: boolean;
  onSave: (puzzle: Puzzle) => boolean;
  /** Plays the puzzle as it stands, saved or not. */
  onTest: (puzzle: Puzzle) => void;
  onBack: () => void;
}

export default function PuzzleEditor({ initial, recovered, onSave, onTest, onBack }: PuzzleEditorProps) {
  const [puzzle, setPuzzle] = useState<Puzzle>(initial);
  const [tool, setTool] = useState<Tool>({ kind: 'piece', type: 'queen', color: 'white' });
  const [saved, setSaved] = useState<Puzzle | null>(recovered ? null : initial);
  const dirty = saved !== puzzle;
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    if (dirty) setTemporary(!drafts.keep(puzzle));
    else drafts.discard(puzzle.id);
  }, [dirty, puzzle]);
  // Keep whole immutable snapshots so a board-shape change can also restore removed pieces.
  const [history, setHistory] = useState<Puzzle[]>([]);
  const [focusSquare, setFocusSquare] = useState<Square>('a8');
  // A new puzzle, or a copy of a starter, is not in the store yet: it offers Save until saved once.
  const [stored, setStored] = useState(() => readPuzzles().some(p => p.id === initial.id));
  const [notice, setNotice] = useState<string | null>(null);
  const testButton = useRef<HTMLButtonElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);

  const problems = useMemo(() => validatePuzzle(puzzle), [puzzle]);
  const mate = useMemo(
    () => problems.length ? undefined : mateInOne(puzzle),
    [problems.length, puzzle.pieces, puzzle.toMove, puzzle.closed, puzzle.goal, puzzle.modifiers],
  );
  const playableMods = useMemo(() => {
    const live = new Set(modifierRegistry.getAll().map(def => def.id));
    return ALL_MODIFIERS.filter(card => live.has(card.id));
  }, []);
  const pieceAt = useMemo(() => new Map(puzzle.pieces.map(p => [p.square, p])), [puzzle.pieces]);
  const target = puzzle.goal.type === 'capture' ? puzzle.goal.target : null;
  const closedSet = useMemo(() => new Set(puzzle.closed), [puzzle.closed]);

  function update(change: Partial<Puzzle>) {
    setPuzzle(prev => ({ ...prev, ...change }));
    setHistory(previous => [...previous.slice(-49), puzzle]);
    setNotice(null);
  }

  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    playClick();
    setHistory(history.slice(0, -1));
    setPuzzle(previous);
    setNotice(null);
    if (tool.kind === 'target' && previous.goal.type !== 'capture') {
      setTool({ kind: 'piece', type: 'queen', color: previous.toMove });
    }
  }

  /** Sets the board shape. Pieces left outside it come off the board. */
  function setClosed(closed: Square[]) {
    const shut = new Set(closed);
    const kept = puzzle.pieces.filter(p => !shut.has(p.square));
    update({ closed, pieces: kept });
    const lost = puzzle.pieces.length - kept.length;
    if (lost > 0) setNotice(`Removed ${lost} piece${lost === 1 ? '' : 's'} outside the board.`);
  }

  function handleSquare(square: Square) {
    if (tool.kind === 'shape') {
      setClosed(
        closedSet.has(square) ? puzzle.closed.filter(sq => sq !== square) : [...puzzle.closed, square],
      );
      return;
    }
    if (closedSet.has(square)) {
      setNotice(`${square} is closed. Use Edit shape to open it.`);
      return;
    }
    if (tool.kind === 'target') {
      const targetPiece = pieceAt.get(square);
      if (!targetPiece || targetPiece.color === puzzle.toMove || targetPiece.type === 'king') {
        setNotice('Choose an enemy piece other than the king.');
        return;
      }
      if (puzzle.goal.type === 'capture') update({ goal: { ...puzzle.goal, target: square } });
      setTool({ kind: 'piece', type: 'queen', color: puzzle.toMove });
      return;
    }
    const rest = puzzle.pieces.filter(p => p.square !== square);
    const current = pieceAt.get(square);
    if (tool.kind === 'erase') {
      if (current) update({ pieces: rest });
      return;
    }
    // Clicking the same piece again takes it off, so mistakes need no tool switch.
    if (current && current.type === tool.type && current.color === tool.color) {
      update({ pieces: rest });
      return;
    }
    // One king per side: placing a king moves it.
    const kept = tool.type === 'king' ? rest.filter(p => !(p.type === 'king' && p.color === tool.color)) : rest;
    update({ pieces: [...kept, { square, type: tool.type, color: tool.color }] });
  }

  function setGoalType(type: PuzzleGoal['type']) {
    if (tool.kind === 'target' && type !== 'capture') {
      setTool({ kind: 'piece', type: 'queen', color: puzzle.toMove });
    }
    const limit = goalLimit(puzzle.goal);
    if (type === 'survive') update({ goal: { type, rounds: limit } });
    else if (type === 'checkmate') update({ goal: { type, moves: limit } });
    else {
      const enemy = puzzle.pieces.find(p => p.color !== puzzle.toMove && p.type !== 'king');
      update({ goal: { type, moves: limit, target: enemy?.square ?? 'd5' } });
      if (!enemy) setTool({ kind: 'target' });
    }
  }

  function addModifier(id: string) {
    if (!id || puzzle.modifiers.some(mod => mod.id === id)) return;
    update({
      modifiers: [...puzzle.modifiers, { id, owner: isSharedDraftModifier(id) ? null : puzzle.toMove }],
    });
  }

  async function copyCode() {
    playClick();
    const code = encodePuzzle(puzzle);
    try {
      await navigator.clipboard.writeText(code);
      setNotice('Puzzle code copied.');
    } catch {
      window.prompt('Copy this puzzle code:', code);
    }
  }

  function save() {
    playClick();
    if (!onSave(puzzle)) {
      setNotice('Couldn’t save on this device. Copy the puzzle code to keep your work.');
      return;
    }
    setSaved(puzzle);
    setStored(true);
    // The header says "Saved" now; the notice only adds the draft case.
    setNotice(problems.length ? 'Saved as a draft. Fix the problems below to play it.' : null);
    // The Save button gives way to the "Saved" note: keep the keyboard on the next step.
    requestAnimationFrame(() => (testButton.current && !testButton.current.disabled ? testButton.current : copyButton.current)?.focus());
  }

  function back() {
    playClick();
    if (dirty && !window.confirm('Discard your unsaved changes and leave?')) return;
    drafts.discard(puzzle.id);
    onBack();
  }

  // "Click" with a mouse or trackpad, "Tap" on a touch screen (the same rule as the bot line, #1041).
  const verb = usePointerVerb();
  const toolLabel =
    tool.kind === 'shape'
      ? `${verb} squares to close or open them. Closed squares are off the board.`
      : tool.kind === 'target'
      ? `${verb} the enemy piece to capture.`
      : tool.kind === 'erase'
        ? `${verb} a piece to remove it.`
        : `${verb} a square to place a ${tool.color} ${PIECE_NAMES[tool.type]?.toLowerCase()}. ${verb} it again to remove it.`;

  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <header className={`park-panel ${styles.header}`}>
        <ParkTopBar onBack={back} className={styles.topBar} />
        <div>
          <span className={styles.kicker}>Puzzle creator</span>
          <h1 className={styles.title}>{puzzle.title || 'Untitled puzzle'}</h1>
          <p className={styles.goalLine}>{describeGoal(puzzle)}</p>
          {dirty && (temporary || saved === null) && (
            <p role="status" className={styles.goalLine}>
              {temporary ? 'Storage blocked. Copy your code before reloading.' : 'Unsaved edit recovered. Save to keep it.'}
            </p>
          )}
        </div>
        <div className={styles.headerActions}>
          {dirty || !stored ? (
            <button type="button" className={styles.secondaryButton} onClick={save}>
              <Save size={16} aria-hidden /> Save
            </button>
          ) : (
            <span className={styles.savedNote} role="status">
              <Check size={16} aria-hidden /> Saved
            </span>
          )}
          <button ref={copyButton} type="button" className={styles.secondaryButton} onClick={copyCode}>
            <Copy size={16} aria-hidden /> Copy code
          </button>
          <button
            ref={testButton}
            type="button"
            className={styles.primaryButton}
            disabled={problems.length > 0}
            title={problems.length ? 'Fix the problems listed below first' : 'Play it against the bot'}
            onClick={() => {
              playClick();
              onTest(puzzle);
            }}
          >
            <Play size={16} aria-hidden /> Test
          </button>
        </div>
      </header>
      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <main className={styles.layout}>
        <section className={`park-panel ${styles.palette}`} aria-label="Pieces">
          <h2 className={styles.sectionTitle}>Pieces</h2>
          {(['white', 'black'] as const).map(color => (
            <div key={color} className={`${styles.paletteRow} ${color === 'black' ? styles.paletteRowBlack : ''}`}>
              {PUZZLE_PIECE_TYPES.map(type => {
                const active = tool.kind === 'piece' && tool.type === type && tool.color === color;
                return (
                  <button
                    key={type}
                    type="button"
                    className={`${styles.paletteButton} ${active ? styles.active : ''}`}
                    aria-pressed={active}
                    aria-label={`${color === 'white' ? 'White' : 'Black'} ${PIECE_NAMES[type]?.toLowerCase()}`}
                    title={`${color === 'white' ? 'White' : 'Black'} ${PIECE_NAMES[type]}`}
                    onClick={() => setTool({ kind: 'piece', type, color })}
                  >
                    <PieceArt type={type} color={color} className={styles.paletteArt} />
                  </button>
                );
              })}
            </div>
          ))}
          <div className={styles.paletteTools}>
            <button
              type="button"
              className={`${styles.toolButton} ${tool.kind === 'erase' ? styles.active : ''}`}
              aria-pressed={tool.kind === 'erase'}
              onClick={() => setTool({ kind: 'erase' })}
            >
              Eraser
            </button>
            <button type="button" className={styles.toolButton} onClick={() => update({ pieces: [] })}>
              Clear
            </button>
            <button type="button" className={styles.toolButton} onClick={() => update({ pieces: startPieces() })}>
              Start position
            </button>
          </div>

          <h2 className={`${styles.sectionTitle} ${styles.shapeTitle}`}>Board shape</h2>
          <button
            type="button"
            className={`${styles.toolButton} ${styles.shapeEdit} ${tool.kind === 'shape' ? styles.active : ''}`}
            aria-pressed={tool.kind === 'shape'}
            onClick={() => setTool(tool.kind === 'shape' ? { kind: 'piece', type: 'queen', color: puzzle.toMove } : { kind: 'shape' })}
          >
            {tool.kind === 'shape' ? 'Done editing shape' : 'Edit shape'}
          </button>
          <div className={styles.shapeRow}>
            {SHAPES.map(shape => (
              <button
                key={shape.label}
                type="button"
                className={styles.toolButton}
                onClick={() => setClosed(ALL_SQUARES.filter(shape.closed))}
              >
                {shape.label}
              </button>
            ))}
          </div>
          <p className={styles.hint}>{64 - puzzle.closed.length} of 64 squares open.</p>
        </section>

        <section className={styles.boardWrap} aria-label="Puzzle board">
          <div className={styles.toolBar}>
            <span role="status">{toolLabel}</span>
            <button className={styles.secondaryButton} type="button" onClick={undo} disabled={!history.length}>
              <Undo2 size={16} aria-hidden /> Undo
            </button>
          </div>
          {/* The same outer frame as the Test board: files above and below, ranks either side (Editor audit). */}
          <div className={styles.boardFrame}>
          <div className={`${styles.coordRow} ${styles.coordTop}`} aria-hidden="true">
            {FILES.map(file => <span key={file}>{file}</span>)}
          </div>
          <div className={`${styles.coordCol} ${styles.coordLeft}`} aria-hidden="true">
            {RANKS.map(rank => <span key={rank}>{rank}</span>)}
          </div>
          <div className={styles.board} role="group" aria-label="Arrow keys move between squares. Enter or Space applies the current tool.">
            {RANKS.map((rank, r) =>
              FILES.map((file, f) => {
                const square = `${file}${rank}` as Square;
                const piece = pieceAt.get(square);
                const dark = (r + f) % 2 === 1;
                const isClosed = closedSet.has(square);
                return (
                  <button
                    key={square}
                    type="button"
                    className={[
                      styles.square,
                      dark ? styles.dark : styles.light,
                      isClosed ? styles.closed : '',
                      tool.kind === 'shape' ? styles.shaping : '',
                      square === target ? styles.target : '',
                    ].join(' ')}
                    aria-label={isClosed ? `${square} closed` : piece ? `${square} ${piece.color} ${piece.type}` : square}
                    tabIndex={focusSquare === square ? 0 : -1}
                    onFocus={() => setFocusSquare(square)}
                    onKeyDown={event => {
                      if (event.altKey || event.metaKey || event.ctrlKey) return;
                      const col = f + Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
                      const row = r + Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
                      if (col === f && row === r) return;
                      event.preventDefault();
                      if (col < 0 || col > 7 || row < 0 || row > 7) return;
                      const buttons = event.currentTarget.parentElement?.querySelectorAll('button');
                      buttons?.[row * 8 + col]?.focus();
                    }}
                    onClick={() => handleSquare(square)}
                    onContextMenu={event => {
                      event.preventDefault();
                      if (piece) update({ pieces: puzzle.pieces.filter(p => p.square !== square) });
                    }}
                  >
                    {piece && <PieceArt type={piece.type} color={piece.color} className={styles.squareArt} />}
                  </button>
                );
              }),
            )}
          </div>
          <div className={`${styles.coordCol} ${styles.coordRight}`} aria-hidden="true">
            {RANKS.map(rank => <span key={rank}>{rank}</span>)}
          </div>
          <div className={`${styles.coordRow} ${styles.coordBottom}`} aria-hidden="true">
            {FILES.map(file => <span key={file}>{file}</span>)}
          </div>
          </div>
          <div className={problems.length ? styles.problems : mate === false ? styles.draft : styles.ready} role="status">
            {problems.length ? (
              <>
                <strong>Before testing</strong>
                <ul>
                  {problems.map(problem => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </>
            ) : mate === false ? (
              <>
                <strong>No checkmate in one yet.</strong>{' '}
                {puzzle.pieces.length === 2
                  ? 'Add an attacking piece such as a rook or queen.'
                  : 'Move a piece or allow more moves.'}{' '}
                You can still test and save this draft.
              </>
            ) : (
              <strong>{mate ? 'Verified · Checkmate in one' : 'Ready to test'}</strong>
            )}
          </div>
        </section>

        <section className={`park-panel ${styles.settings}`} aria-label="Puzzle settings">
          <h2 className={styles.sectionTitle}>Details</h2>
          <label className={styles.field}>
            <span>Title</span>
            <input
              value={puzzle.title}
              maxLength={60}
              onChange={event => update({ title: event.target.value })}
            />
          </label>
          <label className={styles.field}>
            <span>Author</span>
            <input
              value={puzzle.author}
              maxLength={30}
              placeholder="Your name"
              onChange={event => update({ author: event.target.value })}
            />
          </label>
          <div className={styles.field}>
            <span>Difficulty</span>
            <div className={styles.segmented}>
              {PUZZLE_DIFFICULTIES.map(d => (
                <button
                  key={d.id}
                  type="button"
                  className={puzzle.difficulty === d.id ? styles.active : ''}
                  aria-pressed={puzzle.difficulty === d.id}
                  onClick={() => update({ difficulty: d.id })}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <h2 className={styles.sectionTitle}>Goal</h2>
          <div className={styles.field}>
            <span>Solver (moves first)</span>
            <div className={styles.segmented}>
              {(['white', 'black'] as const).map(color => (
                <button
                  key={color}
                  type="button"
                  className={puzzle.toMove === color ? styles.active : ''}
                  aria-pressed={puzzle.toMove === color}
                  onClick={() => update({ toMove: color })}
                >
                  {color === 'white' ? 'White' : 'Black'}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.goalRow}>
            <Picker
              tone="blue"
              className={styles.field}
              labelClassName={styles.pickerLabel}
              label="Goal"
              value={puzzle.goal.type}
              onChange={setGoalType}
              options={[
                { value: 'checkmate', label: 'Checkmate' },
                { value: 'capture', label: 'Capture a piece' },
                { value: 'survive', label: 'Survive' },
              ]}
            />
            <Picker
              tone="blue"
              className={styles.field}
              labelClassName={styles.pickerLabel}
              label={puzzle.goal.type === 'survive' ? 'Rounds' : 'Within'}
              value={String(goalLimit(puzzle.goal))}
              onChange={v => update({ goal: withLimit(puzzle.goal, Number(v)) })}
              options={Array.from({ length: MAX_PUZZLE_MOVES }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
            />
          </div>
          {puzzle.goal.type === 'capture' && (
            <button
              type="button"
              aria-pressed={tool.kind === 'target'}
              className={`${styles.toolButton} ${tool.kind === 'target' ? styles.active : ''}`}
              onClick={() => setTool({ kind: 'target' })}
            >
              {tool.kind === 'target' ? `${verb} the target on the board` : `Target: ${puzzle.goal.target} (change)`}
            </button>
          )}

          <h2 className={styles.sectionTitle}>Modifiers</h2>
          {puzzle.modifiers.length === 0 && <p className={styles.hint}>No modifiers. Plain chess rules.</p>}
          <ul className={styles.modList}>
            {puzzle.modifiers.map(mod => {
              const card = ALL_MODIFIERS.find(c => c.id === mod.id);
              const shared = isSharedDraftModifier(mod.id);
              return (
                <li
                  key={mod.id}
                  className={styles.modRow}
                  style={{ '--category-color': card ? CATEGORY_COLORS[card.category] : undefined } as React.CSSProperties}
                >
                  <ModifierIcon id={mod.id} size={28} className={styles.modIcon} />
                  <div className={styles.modText}>
                    <strong>{card?.name ?? mod.id}</strong>
                    <span>{card?.prototypeRules ?? card?.description}</span>
                  </div>
                  <div className={styles.modControls}>
                    {shared ? (
                      <span className={styles.sharedTag} title="Affects both sides">
                        Shared
                      </span>
                    ) : (
                      <div className={styles.segmented} aria-label="Who owns it">
                        {(['white', 'black'] as const).map(color => (
                          <button
                            key={color}
                            type="button"
                            className={mod.owner === color ? styles.active : ''}
                            aria-pressed={mod.owner === color}
                            onClick={() =>
                              update({
                                modifiers: puzzle.modifiers.map(m => (m.id === mod.id ? { ...m, owner: color } : m)),
                              })
                            }
                          >
                            {color === 'white' ? 'White' : 'Black'}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      className={styles.removeButton}
                      aria-label={`Remove ${card?.name ?? mod.id}`}
                      onClick={() => update({ modifiers: puzzle.modifiers.filter(m => m.id !== mod.id) })}
                    >
                      ×
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {puzzle.modifiers.length > 0 && (
            <button
              type="button"
              className={styles.toolButton}
              title="Changes where random modifiers start, like lava tiles and vents. Use Test to see the result."
              onClick={() => update({ seed: Math.floor(Math.random() * 1_000_000) + 1 })}
            >
              Reroll random setup
            </button>
          )}
          <Picker
            tone="blue"
            className={styles.field}
            labelClassName={styles.pickerLabel}
            label="Add a modifier"
            value=""
            placeholder="Choose…"
            onChange={addModifier}
            options={playableMods.map(card => {
              const added = puzzle.modifiers.some(mod => mod.id === card.id);
              return {
                value: card.id,
                label: card.name,
                description: card.categoryName,
                icon: <ModifierIcon id={card.id} size={24} />,
                disabled: added,
                disabledReason: added ? 'Already in this puzzle.' : undefined,
              };
            })}
          />


        </section>
      </main>
    </div>
  );
}

const POINTER_QUERY = '(hover: hover) and (pointer: fine)';

/** "Click" when the main pointer is a mouse or trackpad, "Tap" on a touch screen. Follows changes. */
function usePointerVerb(): 'Click' | 'Tap' {
  const query = () => (typeof window !== 'undefined' && window.matchMedia?.(POINTER_QUERY).matches) ?? false;
  const [mouse, setMouse] = useState(query);
  useEffect(() => {
    const list = window.matchMedia?.(POINTER_QUERY);
    if (!list) return;
    const update = () => setMouse(list.matches);
    list.addEventListener?.('change', update);
    return () => list.removeEventListener?.('change', update);
  }, []);
  return mouse ? 'Click' : 'Tap';
}
