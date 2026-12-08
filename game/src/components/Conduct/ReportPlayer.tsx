import { trapTab } from '../../a11y/useModalSheet';
import { useEffect, useRef, useState } from 'react';
import { playClick } from '../../sound';
import { MAX_REPORT_NOTE, REPORT_REASONS, reportPlayer, type ReportReason } from '../../online/conduct';
import styles from './Conduct.module.css';

/**
 * "Report player" for an online game against another account. One report per
 * game; the server checks that too, along with a daily limit.
 */
/** Room and opponent pairs reported this visit (another account in the room has a different opponent), so "Report sent" survives the result card closing and opening. */
const sentRooms = new Set<string>();

export default function ReportPlayer({ roomId, opponent }: { roomId: string; opponent: string }) {
  const [open, setOpen] = useState(false);
  const [sentFor, setSentFor] = useState<string | null>(null);
  if (sentFor === roomId || sentRooms.has(`${roomId}:${opponent}`)) {
    return <button type="button" className={styles.reportLink} disabled>Report sent</button>;
  }
  return (
    <>
      <button
        type="button"
        className={styles.reportLink}
        onClick={() => {
          playClick();
          setOpen(true);
        }}
      >
        Report {opponent}
      </button>
      {open && (
        <ReportDialog
          roomId={roomId}
          opponent={opponent}
          onClose={() => setOpen(false)}
          onSent={() => {
            setOpen(false);
            sentRooms.add(`${roomId}:${opponent}`);
            setSentFor(roomId);
          }}
        />
      )}
    </>
  );
}

function ReportDialog({ roomId, opponent, onClose, onSent }: { roomId: string; opponent: string; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLFormElement>(null);
  // The match re-renders on every clock tick; the effect must not re-run and steal focus from the note.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    first.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
      // Tab stays inside the report (#893).
      else if (card.current) trapTab(event, card.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const send = async () => {
    if (!reason) return setError('Pick a reason.');
    playClick();
    setSending(true);
    setError(null);
    const failed = await reportPlayer(roomId, reason, note.trim());
    setSending(false);
    if (failed) setError(failed);
    else onSent();
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <form
        ref={card}
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={event => event.stopPropagation()}
        onSubmit={event => {
          event.preventDefault();
          void send();
        }}
      >
        <h2 id="report-title" className={styles.heading}>Report {opponent}</h2>
        <p className={styles.text}>A moderator will look at this game. {opponent} is not told who reported them.</p>
        <fieldset className={styles.reasons}>
          <legend>What happened?</legend>
          {REPORT_REASONS.map((r, i) => (
            <label key={r.id} className={styles.choice}>
              <input
                ref={i === 0 ? first : undefined}
                type="radio"
                name="report-reason"
                value={r.id}
                checked={reason === r.id}
                onChange={() => setReason(r.id)}
              />
              {r.label}
            </label>
          ))}
        </fieldset>
        <label className={styles.label}>
          Note (optional)
          <textarea className={styles.note} value={note} maxLength={MAX_REPORT_NOTE} onChange={e => setNote(e.target.value)} />
        </label>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={styles.primary} disabled={sending}>{sending ? 'Sending…' : 'Send report'}</button>
        </div>
      </form>
    </div>
  );
}
