import { useEffect, useRef, useState } from 'react';
import { playClick } from '../../sound';
import { adminGet, adminPost } from './adminApi';
import styles from './Admin.module.css';

interface Entry {
  id: number;
  createdAt: number;
  kind: string;
  message: string;
  username: string | null;
  status: 'open' | 'done';
}

const KINDS = [
  { id: '', label: 'All' },
  { id: 'suggestion', label: 'Suggestions' },
  { id: 'bug', label: 'Bugs' },
  { id: 'idea', label: 'Ideas' },
  { id: 'other', label: 'Other' },
];

const when = (at: number) =>
  new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';

/** Player feedback and Roadmap suggestions, newest first (the latest 200). */
export default function FeedbackPanel() {
  const [kind, setKind] = useState('suggestion');
  const [showDone, setShowDone] = useState(false);
  const [data, setData] = useState<{ entries: Entry[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  /** The latest request. An older answer that arrives after a filter change is dropped. */
  const latest = useRef(0);
  const load = () => {
    const ask = ++latest.current;
    return adminGet<{ entries: Entry[]; total: number }>(`/feedback?kind=${kind}${showDone ? '&status=all' : ''}`).then(
      res => {
        if (ask !== latest.current) return;
        setData(res);
        setError(null);
      },
      () => {
        if (ask === latest.current) setError('Could not load feedback.');
      },
    );
  };
  useEffect(() => {
    void load();
  }, [kind, showDone]);

  const markDone = async (id: number) => {
    playClick();
    setBusy(id);
    try {
      await adminPost('/feedback/done', { ids: [id] });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className={styles.section} aria-labelledby="admin-feedback">
      <h2 id="admin-feedback" className={styles.heading}>Feedback</h2>
      <p className={styles.text}>
        Bugs and ideas from Settings, and suggestions from the Roadmap suggestion box. Mark one done once it is handled.
      </p>
      <div className={styles.filters} role="radiogroup" aria-label="Feedback type">
        {KINDS.map(k => (
          <button
            key={k.id || 'all'}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            className={kind === k.id ? styles.button : styles.buttonQuiet}
            onClick={() => {
              playClick();
              setKind(k.id);
            }}
          >
            {k.label}
          </button>
        ))}
        <button type="button" className={styles.buttonQuiet} aria-pressed={showDone} onClick={() => { playClick(); setShowDone(v => !v); }}>
          {showDone ? 'Hide done' : 'Show done'}
        </button>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!data && !error && <p className={styles.text}>Loading…</p>}
      {data && data.entries.length === 0 && <p className={styles.text}>Nothing here yet.</p>}
      {data && data.total > data.entries.length && (
        <p className={styles.text}>Showing the newest {data.entries.length} of {data.total}.</p>
      )}
      <ul className={styles.errorList}>
        {data?.entries.map(entry => (
          <li key={entry.id} className={`${styles.errorItem} ${entry.status === 'done' ? styles.errorResolved : ''}`}>
            <p className={styles.errorMessage}>{entry.message}</p>
            <dl className={styles.errorMeta}>
              <div><dt>Type</dt><dd>{entry.kind}</dd></div>
              <div><dt>From</dt><dd>{entry.username ?? 'guest'}</dd></div>
              <div><dt>Sent</dt><dd>{when(entry.createdAt)}</dd></div>
              <div><dt>Id</dt><dd>{entry.id}</dd></div>
            </dl>
            {entry.status === 'done' ? (
              <p className={styles.text}>Done.</p>
            ) : (
              <button type="button" className={styles.button} disabled={busy === entry.id} onClick={() => void markDone(entry.id)}>
                {busy === entry.id ? 'Saving…' : 'Mark done'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
