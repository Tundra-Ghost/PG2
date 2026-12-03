import { useState } from 'react';
import { PARK_SHEET, ParkPanel, Plank } from '../ParkUI/ParkUI';
import { takeResetNotice } from '../../accountReset';
import styles from './Notices.module.css';

const TEXT = {
  account: 'Your account was reset. Your name and ELO stay.',
  device: 'This device was cleared. Your ELO stays.',
} as const;

/** Read once per page load: React may call a state initializer twice. */
let pending: 'account' | 'device' | null | undefined;
const firstNotice = () => (pending === undefined ? (pending = takeResetNotice()) : pending);

/** Shown once after the reload that follows "Reset my account" or "Clear data on this device" (#412). */
export default function ResetNotice() {
  const [kind, setKind] = useState(firstNotice);
  return (
    <div className={`${PARK_SHEET} ${styles.region}`} role="status" aria-live="polite">
      {kind && (
        <ParkPanel className={styles.card} data-reset-notice>
          <p className={styles.text}>{TEXT[kind]}</p>
          <div className={styles.actions}>
            <Plank onClick={() => { pending = null; setKind(null); }}>OK</Plank>
          </div>
        </ParkPanel>
      )}
    </div>
  );
}
