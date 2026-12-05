import { useEffect, useState } from 'react';
import { PARK_SHEET, ParkPanel, Plank } from '../ParkUI/ParkUI';
import { takeResetNotice } from '../../accountReset';
import { dismissMovingNotice, movingNoticeDismissed, movingNoticeEnabled } from '../../movingNotice';
import { playClick } from '../../sound';
import styles from './Notices.module.css';

const RESET_TEXT = {
  account: 'Your account was reset. Your name and ELO stay.',
  device: 'This device was cleared. Your ELO stays.',
} as const;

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
}

/**
 * Park-style notices at the top of the screen, stacked in one live region:
 * a friend's challenge with Accept and Decline (#408), and "your account was reset"
 * once after the reload that follows a reset (#412), and "Pigeon Chess is moving" when the
 * owner turns it on (movingNotice.ts). They never take focus.
 */
export default function Notices({ challenges, showChallenge, onAccept, onDecline, signedIn, showMoving, onCreateAccount }: NoticesProps) {
  const [reset, setReset] = useState(firstReset);
  // Off by default (movingNotice.ts). Once closed, it stays closed on this device.
  const [moving, setMoving] = useState(() => movingNoticeEnabled() && !movingNoticeDismissed());
  // The live region is in the page before its content, so screen readers announce it.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 100);
    return () => window.clearTimeout(timer);
  }, []);
  const challenge = showChallenge ? challenges[0] : undefined;

  return (
    <div className={`${PARK_SHEET} ${styles.region}`} role="status" aria-live="polite">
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
      {ready && challenge && (
        <ParkPanel className={styles.card} data-challenge-banner>
          <p className={styles.text}>{challenge.team ? `${challenge.from} invites you to a 2v1 game against the bot!` : `${challenge.from} challenges you to a casual game!`}</p>
          <div className={styles.actions}>
            <Plank primary onClick={() => { playClick(); onAccept(challenge.from, challenge.roomId); }}>Accept</Plank>
            <Plank onClick={() => onDecline(challenge.from, challenge.roomId)}>Decline</Plank>
          </div>
        </ParkPanel>
      )}
    </div>
  );
}
