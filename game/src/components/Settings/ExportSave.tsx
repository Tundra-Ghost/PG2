import { useState } from 'react';
import { downloadSave } from '../../saveExport';
import { playClick } from '../../sound';
import styles from './Settings.module.css';

/**
 * "Export save": downloads everything this browser keeps for Pigeon Chess as
 * one file, so it can be brought to the new app. Shown signed in and as a guest.
 */
export default function ExportSave() {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`${styles.row} ${styles.rowStatic}`}>
      <div className={styles.rowBody}>
        <span className={styles.rowLabel}>Export save</span>
        <span className={styles.rowSub} role="status">
          {failed ? 'This browser blocked the download. Try another browser.' : 'Download your progress as a file'}
        </span>
      </div>
      <button
        type="button"
        className={`${styles.accountSecondary} ${styles.tapTarget}`}
        aria-label="Export save"
        onClick={() => {
          playClick();
          setFailed(!downloadSave());
        }}
      >
        Export
      </button>
    </div>
  );
}
