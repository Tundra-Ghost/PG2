import { useEffect, useState } from 'react';
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENTS, isAchievementLive } from '../../gameCoreLite';
import { adminGet } from './adminApi';
import styles from './Admin.module.css';

interface AchievementCounts {
  counts: Record<string, number>;
  /** Accounts that have synced achievements (every signed-in player). */
  players: number;
}

const SECTION = new Map(ACHIEVEMENT_CATEGORIES.map(category => [category.id, category.name]));

/** Accounts that unlocked each achievement (#275), by section. Guests are not counted. */
export default function AchievementStatsPanel() {
  const [data, setData] = useState<AchievementCounts | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    adminGet<AchievementCounts>('/achievements').then(setData, () => setError('Could not load achievement counts.'));
  }, []);
  if (error) return <p className={styles.error} role="alert">{error}</p>;
  if (!data) return <p className={styles.text}>Loading…</p>;

  const share = (n: number) => (data.players > 0 ? `${Math.round((n / data.players) * 100)}%` : '–');
  return (
    <section className={styles.section} aria-labelledby="admin-achievements">
      <h2 id="admin-achievements" className={styles.heading}>Achievements</h2>
      <div className={styles.tiles}>
        <div className={styles.tile}><span className={styles.tileLabel}>Accounts synced</span><span className={styles.tileValue}>{data.players}</span></div>
      </div>
      <p className={styles.text}>
        Accounts that unlocked each achievement. Share is out of accounts synced. Guests are not counted. Coming-soon cards are hidden from players until
        their feature ships.
      </p>
      <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Achievement unlock counts">
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Achievement</th>
              <th scope="col">Section</th>
              <th scope="col">Players</th>
              <th scope="col">Share</th>
            </tr>
          </thead>
          <tbody>
            {ACHIEVEMENTS.map(def => {
              const n = data.counts[def.id] ?? 0;
              return (
                <tr key={def.id}>
                  <th scope="row" className={styles.rowName}>
                    {def.name}
                    {!isAchievementLive(def) ? ' (coming soon)' : ''}
                  </th>
                  <td>{SECTION.get(def.category) ?? def.category}</td>
                  <td>{n}</td>
                  <td>{share(n)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
