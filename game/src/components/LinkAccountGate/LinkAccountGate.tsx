import { playClick } from '../../sound';
import styles from '../OnlineMatch/OnlineMatch.module.css';
import { Skeleton } from '../LoadState/LoadState';
import { SettingsGear } from '../SettingsGear/SettingsGear';

interface LinkAccountGateProps {
  /** A saved session is still being checked. */
  checking: boolean;
  playerName: string;
  onLink: () => void;
  onSignIn: () => void;
  onBack: () => void;
}

/** Online play needs an account. Guests see this in place of the lobby. */
export default function LinkAccountGate({ checking, playerName, onLink, onSignIn, onBack }: LinkAccountGateProps) {
  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        {/* The same header as the lobby: Back, the title and the gear in one row. */}
        <header className={styles.header}>
          <button
            className={`park-plank park-back ${styles.back}`}
            onClick={() => {
              playClick();
              onBack();
            }}
          >
            &lt;- Back
          </button>
          <h1 className={styles.title}>Play Online</h1>
          <SettingsGear inline className={styles.gear} />
        </header>
        {checking ? (
          <Skeleton label="Checking your account" shape="lines" count={3} />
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
