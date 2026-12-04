import { useRef, useState, type FormEvent } from 'react';
import { sendFeedback } from '../../online/feedback';
import { playClick } from '../../sound';
import { GAME_BUILD, describeBuild } from '../../version';
import styles from './Roadmap.module.css';

/** The server allows a short suggestion only (MAX_SUGGESTION_CHARS). */
export const SUGGESTION_MAX = 300;

/** A short suggestion for a card, mode or fix. It goes through the feedback system, tagged as a suggestion. */
export default function SuggestionBox() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    playClick();
    setBusy(true);
    const sent = await sendFeedback('suggestion', text, { screen: 'roadmap', version: describeBuild(GAME_BUILD) });
    setBusy(false);
    if (sent.ok) {
      setText('');
      // Send turns off once the field is empty, so focus goes back to the field.
      input.current?.focus();
      setResult({ ok: true, text: 'Thank you! The flock will read it. Good ideas end up on this roadmap.' });
    } else {
      setResult({ ok: false, text: sent.reason });
    }
  }

  return (
    <form className={styles.suggest} onSubmit={submit} aria-labelledby="roadmap-suggest">
      <h2 id="roadmap-suggest" className={styles.sectionTitle}>Suggestion box</h2>
      <label className={styles.suggestLabel} htmlFor="roadmap-suggest-text">
        Suggest a card, mode or fix
      </label>
      <div className={styles.suggestRow}>
        <input
          id="roadmap-suggest-text"
          ref={input}
          className={styles.suggestInput}
          value={text}
          onChange={e => {
            setText(e.target.value);
            setResult(null);
          }}
          placeholder="A card where pigeons..."
          maxLength={SUGGESTION_MAX}
          minLength={3}
          required
          autoComplete="off"
        />
        <button type="submit" className={styles.suggestSend} disabled={busy || text.trim().length < 3}>
          {busy ? 'Sending…' : 'Send'}
        </button>
      </div>
      {/* Always on the page, so screen readers hear the thank-you when its text arrives. */}
      <p className={styles.suggestThanks} role="status">{result?.ok ? result.text : ''}</p>
      <p className={styles.suggestError} role="alert">{result && !result.ok ? result.text : ''}</p>
    </form>
  );
}
