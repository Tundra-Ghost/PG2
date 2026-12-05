import type { ReactNode } from 'react';
import { playClick } from '../../sound';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import appStyles from '../../App.module.css';
import styles from './MatchTopBar.module.css';

/**
 * The top bar of every match (Story, bot, online, 2v1): the wooden Back plank
 * on the left and the wooden Settings gear on the right, as on the park
 * screens. `children` sits between them (the room badge online).
 */
export default function MatchTopBar({ onBack, onSettings, backLabel = 'Back to the menu', children }: { onBack: () => void; onSettings?: () => void; backLabel?: string; children?: ReactNode }) {
  return (
    <header className={`${appStyles.header} ${styles.bar}`}>
      <button
        type="button"
        className={`park-plank park-back ${styles.back}`}
        aria-label={backLabel}
        onClick={() => {
          playClick();
          onBack();
        }}
      >
        <span aria-hidden="true">&lt;-</span> Menu
      </button>
      <span className={`${appStyles.title} ${styles.title}`}>Pigeon Chess</span>
      {children}
      <SettingsGear inline className={styles.gear} onOpen={onSettings} />
    </header>
  );
}
