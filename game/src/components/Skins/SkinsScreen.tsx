import { useEffect } from 'react';
import NewHere from '../NewHere/NewHere';
import type { UnlockNotice } from '../../unlocks';
import type { ProgressionSave } from '../../gameCoreLite';
import { playClick } from '../../sound';
import SetBuilder from '../Scrapbook/SetBuilder';
import AvatarEditor from '../Scrapbook/AvatarEditor';
import SkinsPanel from '../Settings/SkinsPanel';
import styles from '../Scrapbook/Scrapbook.module.css';
import skin from './SkinsScreen.module.css';
import type { SessionState } from '../../online/useAccount';
import { savedLine } from '../../online/savedLine';
import { ParkTopBar } from '../ParkUI/ParkUI';

interface SkinsScreenProps {
  save: ProgressionSave;
  owned: Record<string, string>;
  /** Where the saved session stands: the sign-in line shows only once the player is known to be signed out. */
  session: SessionState;
  onChange: (change: (save: ProgressionSave) => ProgressionSave) => void;
  onBack: () => void;
  /** Opens the Scrapbook, where everything found is listed. */
  onScrapbook?: () => void;
  /** Profile > Edit profile > Dress your pigeon opens straight on the pigeon. */
  focusPigeon?: boolean;
  /** What was new here when the page opened: a line at the top and a tag on each. */
  newHere?: readonly UnlockNotice[];
}

/**
 * Skins (the bread stall): where you change your look. Piece sets (whole or mixed),
 * boards, move effects, Gerald and your pigeon. Ownership is checked again by the server.
 */
export default function SkinsScreen({ save, owned, session, onChange, onBack, onScrapbook, focusPigeon, newHere = [] }: SkinsScreenProps) {
  const saved = savedLine(session, 'it');
  // Item ids ("board:playroom") that just arrived, for the tags on their tiles.
  const newIds = new Set(newHere.map(n => n.key.replace(/^item:/, '')));
  useEffect(() => {
    if (focusPigeon) document.getElementById('avatar-title')?.scrollIntoView({ block: 'start' });
  }, [focusPigeon]);

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.page} ${skin.page}`}>
        <ParkTopBar
          onBack={() => {
            playClick();
            onBack();
          }}
        />
        <h1 className={styles.title}>Skins</h1>
        <NewHere notices={newHere} />
        <p className={styles.lede}>
          Change how your pieces, board and pigeon look. Looks only: nothing here changes the rules.
          {saved && ` ${saved}`}
        </p>
        {onScrapbook && (
          <button
            type="button"
            className={skin.link}
            onClick={() => {
              playClick();
              onScrapbook();
            }}
          >
            See everything you have found in the Scrapbook
            <span aria-hidden="true">›</span>
          </button>
        )}
        <SetBuilder owned={owned} newIds={newIds} />
        <section className={`${styles.builder} ${skin.looks}`} aria-labelledby="skins-looks-title">
          <h2 id="skins-looks-title" className={styles.h2}>Board, moves and Gerald</h2>
          <SkinsPanel withPieces={false} newIds={newIds} />
        </section>
        <AvatarEditor save={save} owned={owned} onChange={onChange} />
      </div>
    </div>
  );
}
