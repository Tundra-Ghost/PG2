import { playClick } from '../../sound';
import { Globe2, Link2, WifiOff } from 'lucide-react';
import { portable } from '../../portable';
import styles from './LinkAccountGate.module.css';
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
export default function LinkAccountGate({
  session,
  onRetrySession,
  playerName,
  onLink,
  onSignIn,
  onBack,
}: LinkAccountGateProps) {
  return (
    <div className={`${styles.root} menu-theme`}>
      <div className={styles.card}>
        <ParkTopBar
          onBack={() => {
            playClick();
            onBack();
          }}
        />
        <div className={styles.content}>
          <div className={styles.mark} aria-hidden="true">
            {portable ? <WifiOff /> : <Globe2 />}
          </div>
          <h1>Play online</h1>
          {portable ? (
            <>
              <p className={styles.lede}>
                This edition keeps your runs on this device. Multiplayer matches are on the main Pigeon Chess site.
              </p>
              <button
                className={styles.action}
                onClick={() => {
                  playClick();
                  onBack();
                }}
              >
                Back to the park
              </button>
            </>
          ) : session === 'checking' ? (
            <Skeleton label="Checking your account" shape="lines" count={3} server />
          ) : session === 'unknown' ? (
            <LoadError
              what="Your account"
              message="Can't reach the game server to check your account."
              onRetry={onRetrySession}
            />
          ) : (
            <>
              <p className={styles.lede}>
                Link <strong>{playerName}</strong> to an account to challenge other players and sync your profile
                across devices.
              </p>
              <button className={styles.action} onClick={onLink}>
                <Link2 size={18} aria-hidden="true" /> Link account
              </button>
              <button className={styles.alternate} onClick={onSignIn}>
                I already have an account
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
