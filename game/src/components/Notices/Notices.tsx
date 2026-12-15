import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PARK_SHEET, ParkPanel, Plank } from '../ParkUI/ParkUI';
import { takeResetNotice } from '../../accountReset';
import { dismissMovingNotice, movingNoticeDismissed, movingNoticeEnabled } from '../../movingNotice';
import { playClick } from '../../sound';
import styles from './Notices.module.css';

const RESET_TEXT = {
  account: 'Your account was reset. Your name and Elo stay.',
  device: 'This device was cleared. Your Elo stays.',
} as const;

/** The challenges put off with Later. Kept outside the component: it remounts on every screen change. */
let putOff: readonly string[] = [];

/** Read once per page load: React may call a state initializer twice. */
let pendingReset: 'account' | 'device' | null | undefined;
const firstReset = () => (pendingReset === undefined ? (pendingReset = takeResetNotice()) : pendingReset);

interface NoticesProps {
  /** Friends' challenges still waiting for you to join. */
  challenges: { from: string; roomId: string; team?: boolean }[];
  /** False where a challenge would get in the way (a match, a puzzle, Story, the Friends screen). */
  showChallenge: boolean;
  onAccept: (from: string, roomId: string) => void;
  onDecline: (from: string, roomId: string) => void;
  /** Signed in: the moving notice says the account comes along instead of asking for one. */
  signedIn: boolean;
  /** False where the moving notice would get in the way (a match, a puzzle, Story). */
  showMoving: boolean;
  /** Opens Settings on "Create account". */
  onCreateAccount: () => void;
  /** Over a full-screen overlay screen (the Roost, your profile): the notices sit above it. */
  raised?: boolean;
}

/**
 * The challenges the notice shows: all of them while one is new, none once "Later" covered them
 * all (a new one brings the whole list back), and none where challenges would get in the way.
 */
export function shownChallenges<T extends { roomId: string }>(challenges: readonly T[], show: boolean, later: readonly string[]): readonly T[] {
  if (!show || !challenges.some(c => !later.includes(c.roomId))) return [];
  return challenges;
}

/** The line for one challenge, after the challenger's name. */
const challengeKind = (team?: boolean) => (team ? 'invites you to a 2v1 game against the bot!' : 'challenges you to a casual game!');

/**
 * Park-style notices at the top of the screen, stacked in one live region:
 * a friend's challenge with Accept and Decline (#408), and "your account was reset"
 * once after the reload that follows a reset (#412), and "Pigeon Chess is moving" when the
 * owner turns it on (movingNotice.ts). They never take focus.
 */
export default function Notices({ challenges, showChallenge, onAccept, onDecline, signedIn, showMoving, onCreateAccount, raised = false }: NoticesProps) {
  const [reset, setReset] = useState(firstReset);
  // Off by default (movingNotice.ts). Once closed, it stays closed on this device.
  const [moving, setMoving] = useState(() => movingNoticeEnabled() && !movingNoticeDismissed());
  // The live region is in the page before its content, so screen readers announce it.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 100);
    return () => window.clearTimeout(timer);
  }, []);
  // Pending challenges show together in one notice (full-profile audit). "Later" hides it until a
  // new challenge arrives; answering one takes it off the list.
  const [laterFor, setLaterFor] = useState<readonly string[]>(() => putOff);
  const later = (ids: readonly string[]) => {
    putOff = ids;
    setLaterFor(ids);
  };
  const shown = shownChallenges(challenges, showChallenge, laterFor);
  // When the button that had focus goes (a row answered, Later), focus moves to the next one in the
  // notices, so a keyboard player does not start again from the top of the page.
  const region = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const was = focused.current;
    // Only when that button left the page and focus fell to the page itself.
    if (!was || was.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    focused.current = null;
    // Keyboard players only (main.tsx marks a key press): a tap or click needs no focus moved.
    if (!document.documentElement.hasAttribute('data-keyboard')) return;
    region.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  });

  return (
    <div
      ref={region}
      className={`${PARK_SHEET} ${styles.region} ${raised ? styles.raised : ''}`}
      role="status"
      aria-live="polite"
      // Only what changed is read, not every notice and button again.
      aria-atomic="false"
      onFocus={event => { focused.current = event.target as HTMLElement; }}
      onBlur={event => {
        const left = event.target as HTMLElement;
        // Focus moved on by the player (still on the page): forget it. A removed button keeps it.
        window.setTimeout(() => { if (left.isConnected && focused.current === left) focused.current = null; }, 0);
      }}
    >
      {ready && reset && (
        <ParkPanel className={styles.card} data-reset-notice>
          <p className={styles.text}>{RESET_TEXT[reset]}</p>
          <div className={styles.actions}>
            <Plank onClick={() => { playClick(); pendingReset = null; setReset(null); }}>OK</Plank>
          </div>
        </ParkPanel>
      )}
      {ready && moving && showMoving && (
        <ParkPanel className={styles.card} data-moving-notice>
          <p className={styles.text}>
            {signedIn
              ? 'Pigeon Chess is moving to a new app. Your account comes with you.'
              : 'Pigeon Chess is moving. Create a free account to keep your progress.'}
          </p>
          <div className={styles.actions}>
            {!signedIn && (
              <Plank primary onClick={() => { dismissMovingNotice(); setMoving(false); onCreateAccount(); }}>Create account</Plank>
            )}
            <Plank onClick={() => { playClick(); dismissMovingNotice(); setMoving(false); }}>{signedIn ? 'OK' : 'Later'}</Plank>
          </div>
        </ParkPanel>
      )}
      {ready && shown.length === 1 && (
        <ParkPanel className={styles.card} data-challenge-banner>
          <p className={styles.text}><span className={styles.name}>{shown[0].from}</span> {challengeKind(shown[0].team)}</p>
          <div className={styles.actions}>
            <Plank primary onClick={() => { playClick(); onAccept(shown[0].from, shown[0].roomId); }}>Accept</Plank>
            <Plank onClick={() => onDecline(shown[0].from, shown[0].roomId)}>Decline</Plank>
            <button type="button" className={styles.later} onClick={() => { playClick(); later([shown[0].roomId]); }}>Later</button>
          </div>
        </ParkPanel>
      )}
      {ready && shown.length > 1 && (
        <ParkPanel className={`${styles.card} ${styles.group}`} data-challenge-banner>
          <div className={styles.groupHead}>
            <p className={styles.text}>{shown.length} challenges</p>
            <button type="button" className={styles.later} onClick={() => { playClick(); later(shown.map(c => c.roomId)); }}>Later</button>
          </div>
          <ul className={styles.list}>
            {shown.map(c => (
              <li key={c.roomId} className={styles.row}>
                <span className={styles.rowText}><span className={styles.name}>{c.from}</span> {c.team ? '2v1 against the bot' : 'casual game'}</span>
                <span className={styles.actions}>
                  <Plank primary onClick={() => { playClick(); onAccept(c.from, c.roomId); }} aria-label={`Accept ${c.from}'s challenge`}>Accept</Plank>
                  <Plank onClick={() => onDecline(c.from, c.roomId)} aria-label={`Decline ${c.from}'s challenge`}>Decline</Plank>
                </span>
              </li>
            ))}
          </ul>
        </ParkPanel>
      )}
    </div>
  );
}
