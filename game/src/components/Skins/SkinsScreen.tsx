import { useEffect } from 'react';
import type { ProgressionSave } from '../../gameCoreLite';
import { playClick } from '../../sound';
import SetBuilder from '../Scrapbook/SetBuilder';
import AvatarEditor from '../Scrapbook/AvatarEditor';
import SkinsPanel from '../Settings/SkinsPanel';
import styles from '../Scrapbook/Scrapbook.module.css';
import skin from './SkinsScreen.module.css';

interface SkinsScreenProps {
  save: ProgressionSave;
  owned: Record<string, string>;
  signedIn: boolean;
  onChange: (change: (save: ProgressionSave) => ProgressionSave) => void;
  onBack: () => void;
  /** Opens the Scrapbook, where everything found is listed. */
  onScrapbook?: () => void;
  /** Profile > Edit Pigeon opens straight on the pigeon. */
  focusPigeon?: boolean;
}

/**
 * Skins (the bread stall): where you change your look. Piece sets (whole or mixed),
 * boards, move effects, Gerald and your pigeon. Ownership is checked again by the server.
 */
export default function SkinsScreen({ save, owned, signedIn, onChange, onBack, onScrapbook, focusPigeon }: SkinsScreenProps) {
  useEffect(() => {
    if (focusPigeon) document.getElementById('avatar-title')?.scrollIntoView({ block: 'start' });
  }, [focusPigeon]);

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={styles.page}>
        <button
          type="button"
          className={styles.back}
          onClick={() => {
            playClick();
            onBack();
          }}
        >
          {'<-'} Back
        </button>
        <h1 className={styles.title}>Skins</h1>
        <p className={styles.lede}>
          Change how your pieces, board and pigeon look. Looks only: nothing here changes the rules.{' '}
          {signedIn ? 'Saved on your account.' : 'Saved on this device. Sign in to keep it on every device.'}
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
          </button>
        )}
        <SetBuilder owned={owned} />
        <section className={`${styles.builder} ${skin.looks}`} aria-labelledby="skins-looks-title">
          <h2 id="skins-looks-title" className={styles.h2}>Board, moves and Gerald</h2>
          <SkinsPanel withPieces={false} />
        </section>
        <AvatarEditor save={save} owned={owned} onChange={onChange} />
      </div>
    </div>
  );
}
