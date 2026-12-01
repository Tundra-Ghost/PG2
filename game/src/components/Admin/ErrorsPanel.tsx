import { useEffect, useState } from 'react';
import { playClick } from '../../sound';
import { adminGet, adminPost } from './adminApi';
import styles from './Admin.module.css';

interface ErrorGroup {
  key: string;
  kind: string;
  message: string;
  topFrame: string;
  count: number;
  firstSeen: number;
  lastSeen: number;
  versions: string[];
  devices: string[];
  screens: string[];
  accounts: number;
  sampleStack: string;
  resolved: boolean;
}

const when = (at: number) =>
  new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';

/** Crash reports from players, grouped by message and top stack frame (docs/admin.md). */
export default function ErrorsPanel() {
  const [groups, setGroups] = useState<ErrorGroup[] | null>(null);
  const [reports, setReports] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () =>
    adminGet<{ groups: ErrorGroup[]; reports: number }>('/errors').then(
      res => {
        setGroups(res.groups);
        setReports(res.reports);
        setError(null);
      },
      () => setError('Could not load error reports.'),
    );
  useEffect(() => {
    void load();
  }, []);

  const resolve = async (key: string) => {
    playClick();
    setBusy(key);
    try {
      await adminPost('/errors/resolve', { key });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (error && !groups) return <p className={styles.error} role="alert">{error}</p>;
  if (!groups) return <p className={styles.text}>Loading…</p>;
  const open = groups.filter(g => !g.resolved);
  const shown = showResolved ? groups : open;

  return (
    <section className={styles.section} aria-labelledby="admin-errors">
      <h2 id="admin-errors" className={styles.heading}>Errors</h2>
      <div className={styles.tiles}>
        <div className={styles.tile}><span className={styles.tileLabel}>Open groups</span><span className={styles.tileValue}>{open.length}</span></div>
        <div className={styles.tile}><span className={styles.tileLabel}>Reports kept</span><span className={styles.tileValue}>{reports}</span></div>
      </div>
      <p className={styles.text}>
        Crashes players hit, grouped by message and the line of code it came from. Reports are kept 30 days, at most
        5,000. A resolved group comes back if the error happens again.
      </p>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.filters}>
        <button type="button" className={styles.buttonQuiet} onClick={() => { playClick(); setShowResolved(v => !v); }}>
          {showResolved ? 'Hide resolved' : `Show resolved (${groups.length - open.length})`}
        </button>
        <button type="button" className={styles.buttonQuiet} onClick={() => { playClick(); void load(); }}>
          Refresh
        </button>
      </div>
      {shown.length === 0 && <p className={styles.text}>{groups.length === 0 ? 'No errors reported. Nice.' : 'No open errors.'}</p>}
      <ul className={styles.errorList}>
        {shown.map(group => (
          <li key={group.key} className={`${styles.errorItem} ${group.resolved ? styles.errorResolved : ''}`}>
            <p className={styles.errorMessage}>{group.message}</p>
            {group.topFrame && <p className={styles.errorFrame}>{group.topFrame}</p>}
            <dl className={styles.errorMeta}>
              <div><dt>Count</dt><dd>{group.count}</dd></div>
              <div><dt>Accounts</dt><dd>{group.accounts}</dd></div>
              <div><dt>First seen</dt><dd>{when(group.firstSeen)}</dd></div>
              <div><dt>Last seen</dt><dd>{when(group.lastSeen)}</dd></div>
              <div><dt>Kind</dt><dd>{group.kind}</dd></div>
              <div><dt>Devices</dt><dd>{group.devices.join(', ')}</dd></div>
              <div><dt>Screens</dt><dd>{group.screens.join(', ')}</dd></div>
              <div><dt>Versions</dt><dd>{group.versions.slice(0, 4).join(', ')}{group.versions.length > 4 ? ` +${group.versions.length - 4}` : ''}</dd></div>
            </dl>
            {group.sampleStack && (
              <details>
                <summary className={styles.errorSummary}>Sample stack</summary>
                <pre className={styles.errorStack}>{group.sampleStack}</pre>
              </details>
            )}
            {group.resolved ? (
              <p className={styles.text}>Resolved.</p>
            ) : (
              <button type="button" className={styles.button} disabled={busy === group.key} onClick={() => void resolve(group.key)}>
                {busy === group.key ? 'Saving…' : 'Mark resolved'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
