import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import {
  getPayoffBlocker,
  getStreak,
  hasPayoffReady,
  isStreakFogged,
  keyIsColor,
  moverKey,
  type Color,
  type GameState,
} from '@pigeon-chess/game-core';
import { flourish } from './figures';
import { RollMark } from './RollMark';
import { warmClock } from './clockLoader';
import { PAYOFF_NAME, milestoneToast, type StreakToast } from './streakText';
import styles from './StreakHud.module.css';

interface StreakHudProps {
  slot?: HTMLElement | null;
  state: GameState;
  /** The player this screen belongs to: a colour, or a 2v1 seat. Null on a shared local board. */
  viewerKey: string | null;
  /** The viewer's colour, for whose pieces count as the enemy's. */
  viewerColor: Color;
  /** The player who may press the button now (the side to move on a shared board). */
  actorKey: string | null;
  /** Sends the payoff move. */
  onPayoff: () => void;
  readOnly?: boolean;
  silent?: boolean;
}

const TOAST_MS = 3000;

/** The streak's popups, the payoff button. Rules live in game-core (engine/streak.ts). */
export default function StreakHud({
  slot,
  state,
  viewerKey,
  viewerColor,
  actorKey,
  onPayoff,
  readOnly = false,
  silent = false,
}: StreakHudProps) {
  const [toast, setToast] = useState<(StreakToast & { id: number; owner?: string }) | null>(null);
  const counts = useRef<Record<string, number> | null>(null);
  const toastId = useRef(0);
  // Milestone popups: compare each count with the last one seen.
  const count = state.streak?.count;
  // Online every state is a fresh copy: compare by value, not by reference.
  const countKey = JSON.stringify(count ?? null);
  useEffect(() => {
    if (!count) return;
    const before = counts.current;
    counts.current = { ...count };
    if (!before || readOnly) return;
    const fogged = isStreakFogged(state);
    let next: (StreakToast & { owner: string }) | null = null;
    const changed = new Set<string>();
    for (const [key, value] of Object.entries(count)) {
      if ((before[key] ?? 0) === value) continue;
      changed.add(key);
      const mine = viewerKey === null ? true : key === viewerKey;
      // The opponent's warnings are off with fog, and partners in 2v1 do not get enemy warnings about each other.
      if (!mine && (fogged || keyIsColor(key, viewerColor))) continue;
      if (value < (before[key] ?? 0)) continue;
      // 2v1: the bot never gets the payoff, so its last warnings would be false.
      if (state.seats && key === 'bot' && value >= 24) continue;
      const toast = milestoneToast(value, mine);
      if (toast) next = { ...toast, owner: key };
    }
    // React may replay a state updater. Audio and IDs belong to the
    // actual milestone, never inside that updater.
    if (next) {
      if (next.sound && !silent) flourish(next.sound, count[next.owner]);
      setToast({ ...next, id: ++toastId.current });
    } else {
      setToast((current) => (current?.owner && changed.has(current.owner) ? null : current));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countKey]);

  useEffect(() => {
    if (!toast || toast.sticky) return;
    const timer = window.setTimeout(() => setToast((t) => (t?.id === toast.id ? null : t)), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const ready =
    !readOnly && state.status === 'active' && actorKey !== null && hasPayoffReady(state, actorKey);
  useEffect(() => {
    if (ready) warmClock();
  }, [ready]);
  const blocker = ready ? getPayoffBlocker(state) : null;
  // Your turn: the player to move is the one this button belongs to (a 2v1 partner's turn is not yours).
  const myTurn = ready && moverKey(state) === actorKey;

  const tone = toast?.warning ? styles.toastWarning : '';
  const notice = ready ? (
    <div className={styles.payoffBar}>
      <button
        type="button"
        className={styles.payoffButton}
        disabled={!myTurn || blocker !== null}
        onClick={onPayoff}
      >
        <RollMark />
        {PAYOFF_NAME}
        <span className={styles.payoffState}>
          {!myTurn ? 'On your turn' : (blocker ?? 'Play to win now')}
        </span>
      </button>
    </div>
  ) : toast && !readOnly && state.status === 'active' ? (
    <div key={toast.id} className={styles.toast + ' ' + tone} role="status" aria-live="polite">
      {toast.text}
      {slot && <small>{state.turn === 'white' ? 'White' : 'Black'} to move</small>}
    </div>
  ) : null;
  return slot && notice ? createPortal(notice, slot) : notice;
}

/** The badge next to a player's name: shown from 5 up. */
export function streakBadge(state: GameState, key: string): number | null {
  const n = getStreak(state, key);
  return n >= 5 ? n : null;
}
