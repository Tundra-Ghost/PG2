import { useEffect, useMemo, useState } from 'react';
import { ALL_MODIFIERS } from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import { adminGet } from './adminApi';
import { percent, sortRows, type ModifierStatsSummary, type SortKey } from './modifierStats';
import styles from './Admin.module.css';

const NAMES = new Map(ALL_MODIFIERS.map(card => [card.id, card.name]));
const nameOf = (id: string) => NAMES.get(id) ?? id;

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Modifier' },
  { key: 'games', label: 'Games' },
  { key: 'winRate', label: 'Win rate' },
  { key: 'pickRate', label: 'Pick rate' },
];

/** Win rate, pick rate and games per modifier from finished online drafts, and how often players use Random. */
export default function ModifierStatsPanel() {
  const [stats, setStats] = useState<ModifierStatsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: 'games', descending: true });
  useEffect(() => {
    adminGet<ModifierStatsSummary>('/modifier-stats').then(setStats, () => setError('Could not load modifier stats.'));
  }, []);
  const rows = useMemo(
    () => (stats ? sortRows(stats.modifiers, sort.key, nameOf, sort.descending) : []),
    [stats, sort],
  );
  if (error) return <p className={styles.error} role="alert">{error}</p>;
  if (!stats) return <p className={styles.text}>Loading…</p>;

  const { random } = stats;
  const drafts = random.random + random.hand;
  const flagged = stats.modifiers.filter(m => m.flagged).length;
  return (
    <>
      <section className={styles.section} aria-labelledby="admin-modstats">
        <h2 id="admin-modstats" className={styles.heading}>Modifiers in online games</h2>
        <div className={styles.tiles}>
          <div className={styles.tile}><span className={styles.tileLabel}>Drafted games</span><span className={styles.tileValue}>{stats.games}</span></div>
          <div className={styles.tile}><span className={styles.tileLabel}>Average length</span><span className={styles.tileValue}>{stats.averagePlies === null ? '–' : `${stats.averagePlies} plies`}</span></div>
          <div className={styles.tile}><span className={styles.tileLabel}>Flagged</span><span className={styles.tileValue}>{flagged}</span></div>
        </div>
        <p className={styles.text}>
          Win rate counts a draw as half a win. A card is flagged when it has {stats.minGamesForFlag} or more games and wins
          under 40% or over 60%. Only finished online games with a draft are counted.
        </p>
        {rows.length === 0 ? (
          <p className={styles.text}>No finished drafted games yet.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  {COLUMNS.map(col => (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={sort.key === col.key ? (sort.descending ? 'descending' : 'ascending') : 'none'}
                    >
                      <button
                        type="button"
                        className={styles.sortBtn}
                        onClick={() => {
                          playClick();
                          setSort(s => (s.key === col.key ? { key: col.key, descending: !s.descending } : { key: col.key, descending: col.key !== 'name' }));
                        }}
                      >
                        {col.label}
                        {sort.key === col.key ? (sort.descending ? ' ↓' : ' ↑') : ''}
                      </button>
                    </th>
                  ))}
                  <th scope="col">W / D / L</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.id} className={row.flagged ? styles.flagRow : undefined}>
                    <td>
                      {nameOf(row.id)}
                      {row.flagged && <span className={styles.flag}> Flagged</span>}
                    </td>
                    <td>{row.games}</td>
                    <td>{percent(row.winRate)}</td>
                    <td>{percent(row.pickRate)}</td>
                    <td>{row.wins} / {row.draws} / {row.losses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className={styles.section} aria-labelledby="admin-random">
        <h2 id="admin-random" className={styles.heading}>Random vs hand-picked drafts</h2>
        <div className={styles.tiles}>
          <div className={styles.tile}><span className={styles.tileLabel}>Random</span><span className={styles.tileValue}>{random.random} ({percent(drafts ? random.random / drafts : null)})</span></div>
          <div className={styles.tile}><span className={styles.tileLabel}>Hand-picked</span><span className={styles.tileValue}>{random.hand} ({percent(drafts ? random.hand / drafts : null)})</span></div>
        </div>
        {random.weeks.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Week of</th>
                  <th scope="col">Random</th>
                  <th scope="col">Hand-picked</th>
                  <th scope="col">Random share</th>
                </tr>
              </thead>
              <tbody>
                {[...random.weeks].reverse().map(week => {
                  const share = week.random / (week.random + week.hand);
                  return (
                    <tr key={week.week}>
                      <td style={{ whiteSpace: 'nowrap' }}>{week.week}</td>
                      <td>{week.random}</td>
                      <td>{week.hand}</td>
                      <td>
                        <span className={styles.shareBar} aria-hidden="true"><span style={{ width: `${share * 100}%` }} /></span>
                        {percent(share)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className={styles.text}>Each game has two drafts, one per player.</p>
      </section>
    </>
  );
}
