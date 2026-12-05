import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardPick } from '../Board/Board';
import type { GameState, Square } from '@pigeon-chess/game-core';
import { napkinBlocker, napkinDef } from '@pigeon-chess/game-core';
import { boardPickSquares, legalTargets, napkinBadges, napkinTrayReason, NAPKIN_STEPS, PROMOTE_TO, squareLabel } from './napkinPlay';
import { napkinName } from './napkinView';
import { ShopIcon } from '../ModifierIcon/ModifierIcon';
import styles from './NapkinTray.module.css';

interface NapkinTrayProps {
  state: GameState;
  /** The Match Napkins in Viktor's hand when the match started. */
  hand: readonly string[];
  onPlay: (id: string, targets: Square[]) => void;
  /** Tap-on-board targeting: the tray hands the board its legal squares while a square is being picked. */
  onBoardPick?: (pick: BoardPick | null) => void;
}

/**
 * The match's Napkin button and tray (docs/design/story-run-shop.md section 6).
 * One Napkin per match, on Viktor's turn, before his move. Targets are picked
 * by tapping a highlighted square on the board, or from the list of legal
 * squares (for screen readers); the play is confirmed with Play or Cancel.
 */
export default function NapkinTray({ state, hand, onPlay, onBoardPick }: NapkinTrayProps) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const played = state.napkins?.played ?? null;
  // Worked out once per position: two-step Napkins check many squares.
  const reasons = useMemo(() => new Map(hand.map(id => [id, state.napkins ? napkinTrayReason(state, id) : 'No Napkins in this match.'])), [state, hand]);
  const anyReason = !state.napkins ? 'No Napkins in this match.' : hand.every(id => reasons.get(id) !== null) ? napkinBlocker(state) ?? 'No Napkin can be played now.' : null;

  // A new position (the bot moved, or the play went through): start the pick again.
  useEffect(() => {
    setChosen(null);
    setPicked([]);
  }, [state]);
  useEffect(() => {
    if (played) setOpen(false);
  }, [played]);

  // The board pick: the legal squares for the current square step, if any.
  // Worked out once per step, and only while the tray is open: two-square Napkins check many squares.
  const boardSquares = useMemo(
    () => (played || !open ? null : boardPickSquares(state, chosen, picked)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, played, open, chosen, picked.join()],
  );
  const boardKey = boardSquares ? `${chosen}|${picked.join()}|${boardSquares.join()}` : '';
  // The Use button goes away when a pick starts: keep keyboard focus in the tray, on Cancel.
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (chosen) cancelRef.current?.focus();
  }, [chosen]);
  // The step this pick is for: a second tap before the tray catches up is ignored.
  const at = picked.length;
  useEffect(() => {
    if (!onBoardPick) return;
    onBoardPick(boardSquares && open ? { squares: boardSquares, onPick: sq => setPicked(p => (p.length === at ? [...p, sq] : p)), hint: 'Tap a highlighted square, or Cancel in the Napkin tray.' } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardKey, open]);
  // Leaving the match (or the tray going away) ends any pick.
  useEffect(() => () => onBoardPick?.(null), [onBoardPick]);

  const badges = napkinBadges(state);
  const badgeLines = [...badges.entries()].flatMap(([pieceId, b]) => {
    const piece = [...state.pieces.values()].find(p => p.id === pieceId);
    return piece ? [`${b.mark}: ${squareLabel(state, piece.square)}, ${b.word}`] : [];
  });

  if (played) {
    return (
      <div className={styles.tray} aria-label="Napkins">
        <p className={styles.chip} role="status">
          <ShopIcon id={played} size={22} className={`${styles.chipIcon} ${styles.crumple}`} /> Napkin played: {napkinName(played)}
        </p>
        {badgeLines.length > 0 && <p className={styles.key}>{badgeLines.join(' · ')}</p>}
      </div>
    );
  }
  if (!hand.length || !state.napkins) return null;

  const steps = chosen ? NAPKIN_STEPS[chosen] ?? [] : [];
  const step = steps[picked.length];
  const ready = chosen !== null && picked.length === steps.length;
  const choices = chosen && step ? (step.kind === 'square' && boardSquares ? boardSquares : legalTargets(state, chosen, picked)) : [];
  const cancel = () => {
    setChosen(null);
    setPicked([]);
  };

  return (
    <div className={styles.tray} aria-label="Napkins">
      {/* While a Napkin picks its targets the button hides, so the board and the prompt fit on a phone. */}
      {!(open && chosen) && <button
        type="button"
        className={styles.napkinButton}
        aria-expanded={open}
        aria-disabled={anyReason !== null}
        onClick={() => {
          setOpen(o => !o);
          cancel();
        }}
      >
        <ShopIcon id="napkin" size={22} /> Napkins <span className={styles.count}>{hand.length}</span>
      </button>}
      {!open && anyReason && <p className={styles.key}>{anyReason}</p>}
      {open && !chosen && (
        <ul className={styles.list}>
          {hand.map((id, i) => {
            const reason = reasons.get(id) ?? null;
            return (
              <li key={`${id}-${i}`} className={styles.item}>
                <ShopIcon id={id} size={36} className={styles.icon} />
                <div className={styles.text}>
                  <strong className={styles.name}>{napkinName(id)}</strong>
                  <span className={styles.rule}>{napkinDef(id)?.rule}</span>
                  {reason && <span className={styles.why}>{reason}</span>}
                </div>
                <button type="button" className={styles.pick} disabled={reason !== null} onClick={() => setChosen(id)}>
                  Use
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open && chosen && (
        <div className={styles.picker}>
          <div className={styles.pickHead}>
          <p className={styles.prompt}>
            <ShopIcon id={chosen} size={22} className={styles.chipIcon} /> <strong>{napkinName(chosen)}</strong>
            {picked.length > 0 && <> · {picked.map(t => (t.length === 1 ? PROMOTE_TO.find(p => p.code === t)?.label : squareLabel(state, t))).join(', ')}</>}
          </p>
            <button ref={cancelRef} type="button" className={styles.cancel} onClick={cancel}>
              Cancel
            </button>
          </div>
          {step && <p className={styles.prompt}>{step.prompt}{step.kind === 'square' && onBoardPick ? ' Tap it on the board.' : ''}</p>}
          {step && (() => {
            const list = (
              <ul className={styles.targets}>
                {choices.map(t => (
                  <li key={t}>
                    <button type="button" className={styles.target} onClick={() => setPicked(p => [...p, t])}>
                      {step.kind === 'promote' ? PROMOTE_TO.find(p => p.code === t)?.label : squareLabel(state, t)}
                    </button>
                  </li>
                ))}
              </ul>
            );
            // With board taps the list is folded away, so the tray stays short and the board stays on screen.
            // It is one tap away for screen readers and keyboards.
            return step.kind === 'square' && onBoardPick ? (
              <details className={styles.listFold}>
                <summary>Pick from a list ({choices.length})</summary>
                {list}
              </details>
            ) : list;
          })()}
          {ready && (
            <div className={styles.actions}>
              <button type="button" className={styles.play} onClick={() => onPlay(chosen, picked as Square[])}>
                Play
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
