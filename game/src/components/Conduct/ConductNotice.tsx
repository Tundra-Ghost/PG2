import { useModalSheet } from '../../a11y/useModalSheet';
import { useEffect, useRef, useState } from 'react';
import { playClick } from '../../sound';
import { fetchConductStatus, markNoticeSeen, type ConductStatus } from '../../online/conduct';
import styles from './Conduct.module.css';

const day = (ms: number) => new Date(ms).toLocaleDateString();

/** Shows a moderator's warnings once, after sign-in. Mutes and ranked bans are named alongside. */
export default function ConductNotice({ accountId }: { accountId: string | null }) {
  const [status, setStatus] = useState<ConductStatus | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setStatus(null);
    if (!accountId) return;
    let live = true;
    void fetchConductStatus().then(found => {
      if (live && found && found.warnings.length > 0) setStatus(found);
    });
    return () => {
      live = false;
    };
  }, [accountId]);

  const close = () => {
    if (!status) return;
    playClick();
    for (const warning of status.warnings) void markNoticeSeen(warning.id);
    setStatus(null);
  };
  // Keyboard (#893): Tab stays in the notice. No Escape: OK is the only answer, and one Escape
  // must not also close what sits underneath. Declared before the focus effect below, so focus
  // goes back to what had it before the notice, not to OK.
  const card = useModalSheet(status !== null, close, { focus: false, escape: false });

  useEffect(() => {
    if (status) button.current?.focus();
  }, [status]);

  if (!status) return null;
  return (
    <div className={styles.backdrop}>
      <div ref={card} className={styles.card} role="alertdialog" aria-modal="true" aria-labelledby="conduct-title">
        <h2 id="conduct-title" className={styles.heading}>A note from the moderators</h2>
        {status.warnings.map(w => (
          <p key={w.id} className={styles.text}>{w.reason}</p>
        ))}
        {status.mutedUntil !== false && (
          <p className={styles.text}>Your chat is muted{status.mutedUntil ? ` until ${day(status.mutedUntil)}` : ''}.</p>
        )}
        {status.rankedBanUntil !== false && (
          <p className={styles.text}>
            You can't play Ranked{status.rankedBanUntil ? ` until ${day(status.rankedBanUntil)}` : ''}. Casual games are still open.
          </p>
        )}
        <p className={styles.text}>Please keep games fair and friendly.</p>
        <div className={styles.actions}>
          <button ref={button} type="button" className={styles.primary} onClick={close}>OK</button>
        </div>
      </div>
    </div>
  );
}
