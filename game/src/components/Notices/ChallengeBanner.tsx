import { PARK_SHEET, ParkPanel, Plank } from '../ParkUI/ParkUI';
import { playClick } from '../../sound';
import styles from './Notices.module.css';

interface ChallengeBannerProps {
  /** Friends' challenges still waiting, newest data from the friend list. */
  challenges: { from: string; roomId: string }[];
  /** False on screens where the banner would get in the way (a match, the Friends screen). */
  show: boolean;
  onAccept: (roomId: string) => void;
  onDecline: (from: string) => void;
}

/** "Alice challenges you" with Accept and Decline, on any menu screen (#408). Never takes focus. */
export default function ChallengeBanner({ challenges, show, onAccept, onDecline }: ChallengeBannerProps) {
  const first = challenges[0];
  return (
    <div className={`${PARK_SHEET} ${styles.region}`} role="status" aria-live="polite">
      {show && first && (
        <ParkPanel className={styles.card} data-challenge-banner>
          <p className={styles.text}>{first.from} challenges you to a casual game!</p>
          <div className={styles.actions}>
            <Plank primary onClick={() => { playClick(); onAccept(first.roomId); }}>Accept</Plank>
            <Plank onClick={() => onDecline(first.from)}>Decline</Plank>
          </div>
        </ParkPanel>
      )}
    </div>
  );
}
