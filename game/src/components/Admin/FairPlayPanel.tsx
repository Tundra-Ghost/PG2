import { useEffect, useRef, useState } from 'react';
import { playClick } from '../../sound';
import { appBase, pathFor } from '../../routes';
import { adminGet, adminPost, modGet, modPost } from './adminApi';
import styles from './Admin.module.css';

interface Flag {
  code: string;
  why: string;
}

interface QueueEntry {
  userId: string;
  username: string;
  reports: number;
  flags: Flag[];
  lastAt: number;
}

interface PlayerGame {
  gameId: number;
  roomId: string;
  finishedAt: number;
  kind: 'ranked' | 'casual';
  status: string;
  result: 'win' | 'loss' | 'draw';
  opponent: string;
  before: number | null;
  delta: number | null;
  opponentBefore: number | null;
  replayId: string | null;
  rolledBack: boolean;
  moves: number;
  medianThinkMs: number | null;
}

interface PlayerCase {
  account: { id: string; username: string; createdAt: string; banned: { reason: string; bannedAt: number } | null };
  role: 'admin' | 'moderator' | 'player';
  elo: number;
  flags: Flag[];
  reports: { id: number; at: number; reporter: string; roomId: string; reason: string; note: string; open: boolean }[];
  sanctions: { id: number; kind: string; reason: string; createdAt: number; createdBy: string; endsAt: number | null; liftedAt: number | null }[];
  games: PlayerGame[];
  ratingHistory: { at: number; elo: number; delta: number; source: 'game' | 'rollback'; roomId: string | null }[];
}

interface AuditEntry {
  id: number;
  at: number;
  admin: string;
  action: string;
  target: string;
  detail: string;
}

const when = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
const replayHref = (id: string) => `${pathFor('replay', appBase(window.location.pathname))}?id=${encodeURIComponent(id)}`;

function activeNow(s: PlayerCase['sanctions'][number]): boolean {
  return s.liftedAt === null && (s.endsAt === null || s.endsAt > Date.now());
}

function CaseCard({ id, isAdmin, onChanged }: { id: string; isAdmin: boolean; onChanged: () => void }) {
  const [data, setData] = useState<PlayerCase | null>(null);
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const current = useRef(id);
  current.current = id;

  const load = () => {
    const forId = id;
    return modGet<PlayerCase>(`/players/${encodeURIComponent(forId)}`).then(
      res => current.current === forId && setData(res),
      () => current.current === forId && setMessage('Could not load the player.'),
    );
  };
  useEffect(() => {
    setData(null);
    setMessage(null);
    setPicked(new Set());
    setReason('');
    setDays('');
    void load();
  }, [id]);

  const act = async (path: string, extra: Record<string, unknown>, done: string, ask?: string) => {
    playClick();
    if (!reason.trim()) return setMessage('Give a reason first. It goes in the audit log.');
    if ('days' in extra && days.trim() && dayCount === null) return setMessage('Days must be a whole number from 1 to 365, or empty for no end.');
    if (ask && !window.confirm(ask)) return;
    try {
      await modPost(`/players/${encodeURIComponent(id)}${path}`, { reason, ...extra });
      setMessage(done);
      setReason('');
      setDays('');
      setPicked(new Set());
      await load();
      onChanged();
    } catch (err) {
      setMessage((err as Error).message);
    }
  };

  const setRole = async (grant: boolean) => {
    playClick();
    try {
      await adminPost(`/moderators/${encodeURIComponent(id)}/${grant ? 'grant' : 'revoke'}`, {});
      setMessage(grant ? 'Now a moderator.' : 'No longer a moderator.');
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  };

  const trimmedDays = days.trim();
  const dayCount = /^\d{1,3}$/.test(trimmedDays) && Number(trimmedDays) >= 1 && Number(trimmedDays) <= 365 ? Number(trimmedDays) : null;

  if (!data) return message ? <p className={styles.error} role="alert">{message}</p> : <p className={styles.text}>Loading…</p>;
  const { account } = data;
  const muted = data.sanctions.find(s => s.kind === 'mute' && activeNow(s));
  const rankedBan = data.sanctions.find(s => s.kind === 'ranked_ban' && activeNow(s));
  const daysBody = { days: dayCount };
  const gainable = data.games.filter(g => g.kind === 'ranked' && !g.rolledBack && (g.delta ?? 0) > 0);

  return (
    <section className={styles.section} aria-labelledby="mod-case">
      <h3 id="mod-case" className={styles.heading}>{account.username}</h3>
      <p className={styles.text}>
        Rating {data.elo} · joined {account.createdAt.slice(0, 10)} · {data.role}
        {account.banned ? ` · banned: ${account.banned.reason}` : ''}
        {muted ? ' · chat muted' : ''}
        {rankedBan ? ' · barred from Ranked' : ''}
      </p>

      <h4 className={styles.heading}>Why flagged</h4>
      {data.flags.length === 0 ? (
        <p className={styles.text}>No automatic flags right now.</p>
      ) : (
        <ul className={styles.list}>
          {data.flags.map(f => <li key={f.code + f.why}>{f.why}</li>)}
        </ul>
      )}

      <h4 className={styles.heading}>Reports</h4>
      {data.reports.length === 0 ? (
        <p className={styles.text}>None.</p>
      ) : (
        <ul className={styles.list}>
          {data.reports.map(r => (
            <li key={r.id}>
              {when(r.at)} · {r.reporter} · {r.reason} · game {r.roomId}
              {r.note ? `: ${r.note}` : ''}
              {r.open ? '' : ' (dismissed)'}
            </li>
          ))}
        </ul>
      )}

      {message && <p className={styles.text} role="status">{message}</p>}
      {data.role === 'player' || (isAdmin && data.role === 'moderator') ? (
        <div className={styles.filters}>
          <label className={styles.field}>
            Reason (logged)
            <input className={styles.input} value={reason} maxLength={300} onChange={e => setReason(e.target.value)} />
          </label>
          <label className={styles.field}>
            Days (empty: no end)
            <input className={styles.input} value={days} inputMode="numeric" pattern="[0-9]*" maxLength={3} onChange={e => setDays(e.target.value)} />
          </label>
          <div className={styles.actionRow}>
            <button type="button" className={styles.buttonQuiet} onClick={() => void act('/dismiss', {}, 'Dismissed. They leave the queue until something new happens.')}>Dismiss</button>
            <button type="button" className={styles.button} onClick={() => void act('/warn', {}, 'Warned. They see it next time they open the game.')}>Warn</button>
            <button type="button" className={styles.button} onClick={() => void act(muted ? '/unmute' : '/mute', daysBody, muted ? 'Chat unmuted.' : 'Chat muted.')}>
              {muted ? 'Unmute chat' : 'Mute chat'}
            </button>
            <button type="button" className={styles.button} onClick={() => void act(rankedBan ? '/ranked-unban' : '/ranked-ban', daysBody, rankedBan ? 'Ranked ban lifted.' : 'Barred from Ranked. Casual still works.')}>
              {rankedBan ? 'Lift ranked ban' : 'Ranked ban'}
            </button>
            <button
              type="button"
              className={styles.buttonDanger}
              onClick={() =>
                void act(
                  account.banned ? '/unban' : '/ban',
                  {},
                  account.banned ? 'Unbanned.' : 'Banned and signed out.',
                  account.banned ? undefined : `Ban ${account.username}? They are signed out and can't sign in.`,
                )
              }
            >
              {account.banned ? 'Unban' : 'Full ban'}
            </button>
          </div>
        </div>
      ) : (
        <p className={styles.text}>{data.role === 'admin' ? 'Admins cannot be moderated here.' : 'Only an admin can act on a moderator.'}</p>
      )}
      {isAdmin && data.role !== 'admin' && (
        <button type="button" className={`${styles.buttonQuiet} ${styles.selfStart}`} onClick={() => void setRole(data.role !== 'moderator')}>
          {data.role === 'moderator' ? 'Remove moderator' : 'Make moderator'}
        </button>
      )}

      <h4 className={styles.heading}>Recent games</h4>
      {data.games.length === 0 ? (
        <p className={styles.text}>No online games saved yet.</p>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Pick</th>
                  <th scope="col">When (UTC)</th>
                  <th scope="col">Opponent</th>
                  <th scope="col">Result</th>
                  <th scope="col">Rating</th>
                  <th scope="col">Moves · median think</th>
                  <th scope="col">Replay</th>
                </tr>
              </thead>
              <tbody>
                {data.games.map(g => {
                  const can = gainable.includes(g);
                  return (
                    <tr key={g.gameId}>
                      <td>
                        {can && (
                          <input
                            type="checkbox"
                            className={styles.check}
                            aria-label={`Roll back game ${g.roomId} on ${when(g.finishedAt)}`}
                            checked={picked.has(g.gameId)}
                            onChange={e => {
                              const next = new Set(picked);
                              if (e.target.checked) next.add(g.gameId);
                              else next.delete(g.gameId);
                              setPicked(next);
                            }}
                          />
                        )}
                      </td>
                      <td>{when(g.finishedAt)}</td>
                      <td>
                        {g.opponent}
                        {g.opponentBefore !== null ? ` (${g.opponentBefore})` : ''}
                      </td>
                      <td>
                        {g.result} · {g.kind}
                        {g.status === 'abandoned' ? ' · abandoned' : ''}
                      </td>
                      <td>
                        {g.before !== null && g.delta !== null ? `${g.before} ${g.delta >= 0 ? '+' : ''}${g.delta}` : '-'}
                        {g.rolledBack ? ' (rolled back)' : ''}
                      </td>
                      <td>
                        {g.moves}
                        {g.medianThinkMs !== null ? ` · ${(g.medianThinkMs / 1000).toFixed(1)}s` : ''}
                      </td>
                      <td>
                        {g.replayId ? (
                          <a className={styles.link} href={replayHref(g.replayId)} target="_blank" rel="noopener noreferrer">Watch</a>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {gainable.length > 0 && data.role === 'player' && (
            <button
              type="button"
              className={`${styles.button} ${styles.selfStart}`}
              disabled={picked.size === 0}
              onClick={() =>
                void act('/rollback', { gameIds: [...picked] }, 'Rating gains rolled back. Opponents got their points back.', `Roll back ${picked.size} game(s)?`)
              }
            >
              Roll back picked games ({picked.size})
            </button>
          )}
        </>
      )}

      <h4 className={styles.heading}>Rating history</h4>
      {data.ratingHistory.length === 0 ? (
        <p className={styles.text}>No ranked games yet.</p>
      ) : (
        <ul className={styles.list}>
          {data.ratingHistory.slice(0, 30).map((p, i) => (
            <li key={`${p.at}-${i}`}>
              {when(p.at)} · {p.elo} ({p.delta >= 0 ? '+' : ''}
              {p.delta}){p.source === 'rollback' ? ' · rollback' : ''}
            </li>
          ))}
        </ul>
      )}

      <h4 className={styles.heading}>Past actions</h4>
      {data.sanctions.length === 0 ? (
        <p className={styles.text}>None.</p>
      ) : (
        <ul className={styles.list}>
          {data.sanctions.map(s => (
            <li key={s.id}>
              {when(s.createdAt)} · {s.kind.replace('_', ' ')} by {s.createdBy}: {s.reason}
              {s.endsAt ? ` · until ${when(s.endsAt)}` : ''}
              {s.liftedAt ? ' · lifted' : ''}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The fair-play queue: reported and flagged players, their games, and what moderators can do. */
export default function FairPlayPanel({ isAdmin }: { isAdmin: boolean }) {
  const [queue, setQueue] = useState<QueueEntry[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ id: string; username: string }[] | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [moderators, setModerators] = useState<{ id: string; username: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    setError(null);
    modGet<{ players: QueueEntry[] }>('/queue').then(res => setQueue(res.players), () => setError('Could not load the queue.'));
    if (!isAdmin) modGet<{ entries: AuditEntry[] }>('/audit').then(res => setAudit(res.entries), () => undefined);
    if (isAdmin) adminGet<{ moderators: { id: string; username: string }[] }>('/moderators').then(res => setModerators(res.moderators), () => undefined);
  };
  useEffect(refresh, [isAdmin]);

  const open = (id: string) => {
    playClick();
    setSelected(id);
  };

  return (
    <>
      <section className={styles.section} aria-labelledby="mod-queue">
        <h2 id="mod-queue" className={styles.heading}>Fair play queue</h2>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {queue && queue.length === 0 && <p className={styles.text}>Nobody is reported or flagged.</p>}
        {queue && queue.length > 0 && (
          <ul className={styles.queue}>
            {queue.map(entry => (
              <li key={entry.userId}>
                <button
                  type="button"
                  className={`${styles.queueItem} ${selected === entry.userId ? styles.tabActive : ''}`}
                  aria-pressed={selected === entry.userId}
                  onClick={() => open(entry.userId)}
                >
                  <strong>{entry.username}</strong>
                  <span>
                    {entry.reports} report{entry.reports === 1 ? '' : 's'} · {entry.flags.length} flag{entry.flags.length === 1 ? '' : 's'}
                  </span>
                  {entry.flags.slice(0, 2).map(f => <span key={f.code + f.why}>{f.why}</span>)}
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className={styles.filters}
          onSubmit={event => {
            event.preventDefault();
            playClick();
            modGet<{ accounts: { id: string; username: string }[] }>(`/accounts?q=${encodeURIComponent(query)}`).then(
              res => setFound(res.accounts),
              () => setError('Search failed.'),
            );
          }}
        >
          <label className={styles.field}>
            Open any player
            <input className={styles.input} value={query} maxLength={40} onChange={e => setQuery(e.target.value)} required />
          </label>
          <button type="submit" className={styles.button}>Search</button>
        </form>
        {found && found.length === 0 && <p className={styles.text}>No accounts match.</p>}
        {found && found.length > 0 && (
          <div className={styles.tabs}>
            {found.map(a => (
              <button
                key={a.id}
                type="button"
                className={`${styles.tab} ${selected === a.id ? styles.tabActive : ''}`}
                aria-pressed={selected === a.id}
                onClick={() => open(a.id)}
              >
                {a.username}
              </button>
            ))}
          </div>
        )}
        {isAdmin && (
          <p className={styles.text}>
            Moderators: {moderators.length ? moderators.map(m => m.username).join(', ') : 'none yet'}. Open a player to make them one.
          </p>
        )}
      </section>

      {selected && <CaseCard id={selected} isAdmin={isAdmin} onChanged={refresh} />}

      {!isAdmin && (
        <section className={styles.section} aria-labelledby="mod-audit">
          <h2 id="mod-audit" className={styles.heading}>Audit log</h2>
          {audit.length === 0 ? (
            <p className={styles.text}>No actions yet.</p>
          ) : (
            <ul className={styles.list}>
              {audit.map(e => (
                <li key={e.id}>
                  {when(e.at)} · {e.admin} · {e.action} · {e.target}
                  {e.detail ? `: ${e.detail}` : ''}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
