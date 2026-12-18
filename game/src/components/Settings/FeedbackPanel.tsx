import { useState, type FormEvent } from 'react';
import { sendFeedback, type FeedbackKind } from '../../online/feedback';
import { playClick } from '../../sound';
import styles from './Settings.module.css';
import { useConnection } from './useConnection';
import { RadioGroup } from '../../a11y/radioGroup';

const KINDS: { id: FeedbackKind; label: string; placeholder: string }[] = [
  { id: 'bug', label: 'Bug', placeholder: 'What happened, and what did you expect? Steps to repeat it help a lot.' },
  { id: 'idea', label: 'Idea', placeholder: 'A modifier, a feature, something that would make it more fun…' },
  { id: 'other', label: 'Other', placeholder: 'Anything else on your mind.' },
];

/** Sends a bug report or idea, with the screen and match details attached automatically. */
export default function FeedbackPanel({ context }: { context: () => Record<string, unknown> }) {
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const online = useConnection();
  const canSend = online && !busy && message.trim().length >= 3;
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSend) return;
    playClick();
    setBusy(true);
    const sent = await sendFeedback(kind, message, context());
    setBusy(false);
    if (sent.ok) {
      setMessage('');
      setResult({ ok: true, text: 'Thanks! Viktor has filed it under "urgent".' });
    } else {
      setResult({ ok: false, text: sent.reason });
    }
  }

  const current = KINDS.find(k => k.id === kind)!;
  return (
    <form className={styles.accountForm} onSubmit={submit}>
      <RadioGroup className={styles.kindRow} aria-label="Feedback type">
        {KINDS.map(k => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            className={`${styles.kindBtn} ${kind === k.id ? styles.kindBtnOn : ''}`}
            onClick={() => {
              playClick();
              setKind(k.id);
            }}
          >
            {k.label}
          </button>
        ))}
      </RadioGroup>
      <textarea
        className={`${styles.accountInput} ${styles.feedbackText}`}
        value={message}
        onChange={e => {
          setMessage(e.target.value);
          setResult(null);
        }}
        placeholder={current.placeholder}
        aria-label="Your feedback"
        aria-describedby="feedback-help"
        readOnly={busy}
        maxLength={2000}
        required
        minLength={3}
      />
      <span className={styles.rowSub} id="feedback-help">
        {!online
          ? 'Reconnect to send. Your draft stays here while Settings is open.'
          : message.trim().length < 3
            ? 'Enter at least 3 characters to send.'
            : `${message.length} of 2,000 characters`}
      </span>
      {result && (
        <p className={result.ok ? styles.accountSuccess : styles.accountError} role="status">
          {result.text}
        </p>
      )}
      <p className={styles.accountNote}>
        Reports include the game screen, page address, browser, window size, time and any match details.
        If you’re signed in, your username is included.
      </p>
      <button type="submit" className={styles.accountPrimary} disabled={!canSend} aria-describedby="feedback-help">
        {busy ? 'Sending…' : 'Send feedback'}
      </button>
    </form>
  );
}
