import { playClick } from '../../sound';
import styles from '../OnlineMatch/OnlineMatch.module.css';
import { ParkTopBar } from '../ParkUI/ParkUI';
import { LoadError, Skeleton } from '../LoadState/LoadState';
import type { SessionState } from '../../online/useAccount';

interface LinkAccountGateProps {
  /** Where the saved session stands; only `signedOut` shows the link buttons (#1017). */
  session: SessionState;
  /** Checks the session again after the server could not be reached. */
  onRetrySession: () => void;
  playerName: string;
  onLink: () => void;
  onSignIn: () => void;
  onBack: () => void;
}

/** Online play needs an account. Guests see this in place of the lobby. */
export default function LinkAccountGate({ session, onRetrySession, playerName, onLink, onSignIn, onBack }: LinkAccountGateProps) {
  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        {/* Back, the title and the gear in one row, as in the lobby. */}
        <ParkTopBar
          onBack={() => {
            playClick();
            onBack();
          }}
        >
          <h1 className={styles.title}>Play online</h1>
        </ParkTopBar>
        {session === 'checking' ? (
          <Skeleton label="Checking your account" shape="lines" count={3} />
        ) : session === 'unknown' ? (
          <LoadError what="Your account" message="Can't reach the game server to check your account." onRetry={onRetrySession} />
        ) : (
          <>
            <p className={styles.lede}>
              Online play needs an account. Link one to keep <strong>{playerName}</strong> and its progress
              on every device.
            </p>
            <button className={`park-plank is-primary ${styles.action}`} onClick={onLink}>
              Link account
            </button>
            <button className={`park-plank ${styles.action}`} onClick={onSignIn}>
              I already have an account
            </button>
          </>
        )}
      </div>
    </div>
  );
}
