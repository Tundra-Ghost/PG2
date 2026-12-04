import { useEffect, useRef, useState } from 'react';
import { getPayoffBlocker, getStreak, hasPayoffReady, isStreakFogged, keyIsColor, moverKey, type Color, type GameState } from '@pigeon-chess/game-core';
import { playSynth } from '../sfx';
import {
  COUNTDOWN_SECONDS,
  INCOMING_TEXT,
  PAYOFF_NAME,
  RESULT_TAP_GUARD_MS,
  SKIP_AFTER_MS,
  STREAK_SOUNDS,
  milestoneToast,
  type StreakToast,
} from './streakText';
import styles from './StreakHud.module.css';

interface StreakHudProps {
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

/** The streak's popups, the payoff button and the countdown. Rules live in game-core (engine/streak.ts). */
export default function StreakHud({ state, viewerKey, viewerColor, actorKey, onPayoff, readOnly = false, silent = false }: StreakHudProps) {
  const [toast, setToast] = useState<(StreakToast & { id: number; owner?: string }) | null>(null);
  const counts = useRef<Record<string, number> | null>(null);
  const toastId = useRef(0);
  const sound = (name: StreakToast['sound']) => {
    if (name && !silent) playSynth(name);
  };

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
    let next: (StreakToast & { owner?: string }) | null = null;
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
    // A sticky warning stays until that streak changes.
    setToast(current => {
      if (next) {
        sound(next.sound);
        return { ...next, id: ++toastId.current };
      }
      // A sticky warning clears only when the warned player's streak changes.
      return current?.sticky && current.owner && changed.has(current.owner) ? null : current;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countKey]);

  useEffect(() => {
    if (!toast || toast.sticky) return;
    const timer = window.setTimeout(() => setToast(t => (t?.id === toast.id ? null : t)), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const ready = !readOnly && state.status === 'active' && actorKey !== null && hasPayoffReady(state, actorKey);
  const blocker = ready ? getPayoffBlocker(state) : null;
  // Your turn: the player to move is the one this button belongs to (a 2v1 partner's turn is not yours).
  const myTurn = ready && moverKey(state) === actorKey;

  return (
    <>
      {toast && (
        <div key={toast.id} className={`${styles.toast} ${toast.warning ? styles.toastWarning : ''}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
      {ready && (
        <div className={styles.payoffBar}>
          <button type="button" className={styles.payoffButton} disabled={!myTurn || blocker !== null} onClick={onPayoff}>
            <span aria-hidden="true" className={styles.payoffIcon}>☢</span>
            {PAYOFF_NAME}
            <span className={styles.payoffState}>{!myTurn ? 'on your turn' : blocker ?? 'uses your move, wins the game'}</span>
          </button>
        </div>
      )}
      <PayoffCountdown state={state} viewerColor={viewerColor} silent={silent || readOnly} skip={readOnly} />
    </>
  );
}

/** The game ended by the payoff on its last move. */
function endedByPayoff(state: GameState): boolean {
  const last = state.moveHistory[state.moveHistory.length - 1];
  return state.status !== 'active' && !!state.streak?.calledBy && last?.move.nuke === true;
}

/**
 * The countdown after the payoff: the result is already decided, so it blocks
 * nothing. Five seconds, skippable after one. Shown once per game on this device.
 * Reduce Motion: no dimming animation or drifting crumbs; numbers change in place, and the end is a plain cut.
 */
function PayoffCountdown({ state, viewerColor, silent, skip }: { state: GameState; viewerColor: Color; silent: boolean; skip: boolean }) {
  const ended = endedByPayoff(state);
  const [phase, setPhase] = useState<'idle' | 'count' | 'boom' | 'guard'>('idle');
  const [left, setLeft] = useState(COUNTDOWN_SECONDS);
  const [canSkip, setCanSkip] = useState(false);
  const shownFor = useRef<string | null>(null);
  const mine = ended && state.streak?.calledBy !== undefined && keyIsColor(state.streak.calledBy, viewerColor);

  useEffect(() => {
    if (!ended || skip || shownFor.current === state.id) return;
    if (seenBefore(state.id)) return;
    shownFor.current = state.id;
    markSeen(state.id);
    setLeft(COUNTDOWN_SECONDS);
    setCanSkip(false);
    setPhase('count');
    if (!silent) playSynth(STREAK_SOUNDS.siren);
  }, [ended, skip, silent, state.id]);

  useEffect(() => {
    if (phase !== 'count') return;
    const allowSkip = window.setTimeout(() => setCanSkip(true), SKIP_AFTER_MS);
    const tick = window.setInterval(() => {
      setLeft(n => {
        if (n <= 1) {
          setPhase('boom');
          return 0;
        }
        if (!silent) playSynth(STREAK_SOUNDS.tick);
        return n - 1;
      });
    }, 1000);
    return () => {
      window.clearTimeout(allowSkip);
      window.clearInterval(tick);
    };
  }, [phase, silent]);

  useEffect(() => {
    if (phase === 'boom') {
      if (!silent) playSynth(STREAK_SOUNDS.boom);
      const timer = window.setTimeout(() => setPhase('guard'), 400);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'guard') {
      const timer = window.setTimeout(() => setPhase('idle'), RESULT_TAP_GUARD_MS);
      return () => window.clearTimeout(timer);
    }
  }, [phase, silent]);

  if (phase === 'idle') return null;
  const skipNow = () => {
    if (canSkip) setPhase('guard');
  };
  if (phase === 'guard') return <div className={styles.tapGuard} aria-hidden="true" />;
  return (
    <div
      className={`${styles.overlay} ${phase === 'boom' ? styles.overlayBoom : ''}`}
      role="alertdialog"
      aria-label={INCOMING_TEXT}
      tabIndex={-1}
      ref={el => el?.focus()}
      onClick={skipNow}
      onKeyDown={event => {
        if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') skipNow();
      }}
    >
      <div className={`${styles.banner} ${mine ? styles.bannerMine : styles.bannerTheirs}`}>
        <span className={styles.bannerTitle}>{INCOMING_TEXT}</span>
        <span className={styles.count} aria-live="assertive">{left > 0 ? left : ''}</span>
        <span className={styles.skip}>{canSkip ? 'Tap to skip' : ' '}</span>
      </div>
      <div className={styles.crumbs} aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className={styles.crumb} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.35}s` }} />
        ))}
      </div>
    </div>
  );
}

const SEEN_KEY = 'pigeon.finaleSeen';

function seenBefore(id: string): boolean {
  try {
    return (JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[]).includes(id);
  } catch {
    return false;
  }
}

function markSeen(id: string): void {
  try {
    const seen = (JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[]).slice(-20);
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id]));
  } catch {
    // No storage: the countdown may show again after a reload. Harmless.
  }
}

/** The badge next to a player's name: shown from 5 up. */
export function streakBadge(state: GameState, key: string): number | null {
  const n = getStreak(state, key);
  return n >= 5 ? n : null;
}
