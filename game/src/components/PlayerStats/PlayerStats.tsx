import { useEffect, useMemo, useState } from 'react';
import { GAME_RECORD_KEYS, RECORD_LABELS, type PersonalRecordKey, type StatKind, type StatsVisibility } from '../../gameCoreLite';
import { fetchOwnStats, fetchRecordsBoard, saveStatsVisibility, type RecordsBoard } from '../../online/stats';
import { Picker, type PickerOption } from '../ParkUI/Picker';
import {
  KIND_LABELS,
  SECTION_TITLES,
  buildSections,
  firstLabel,
  formatDate,
  formatRecordValue,
  funFacts,
  playedKinds,
  recordLabel,
  wldLine,
  type OwnStats,
  type SectionId,
} from './statsView';
import styles from './PlayerStats.module.css';

/**
 * The Stats screen's server half (docs/stats/catalog.md): the player's own
 * numbers in sections, personal records, fun facts, who can see them, and the
 * game-wide Records and firsts page.
 */

const VISIBILITY_OPTIONS: PickerOption<StatsVisibility>[] = [
  { value: 'summary', label: 'Summary', description: 'Games, wins, losses, draws, peak ELO, favourite card.' },
  { value: 'full', label: 'Everything', description: 'All your stats, less who you play most and your losing runs.' },
  { value: 'hidden', label: 'Hidden', description: 'Nobody sees your stats. Records show you as "A pigeon".' },
];

const PERSONAL_ORDER: PersonalRecordKey[] = [
  'fastestWinMoves', 'fastestWinMs', 'longestGame', 'longestGameMs', 'biggestComeback', 'biggestSwing', 'mostCaptures', 'mostChecks',
  'mostPromotions', 'mostEvents', 'longestWinStreak', 'longestRankedWinStreak', 'longestRanked', 'shortestRanked', 'peakElo', 'bestWin',
  'biggestEloGain', 'fastestBossWin', 'mostGamesInADay',
];

type Load<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; value: T };

export default function PlayerStats({ signedIn }: { signedIn: boolean }) {
  const [view, setView] = useState<'mine' | 'records'>('mine');
  const [mine, setMine] = useState<Load<{ stats: OwnStats; visibility: StatsVisibility }>>({ state: 'loading' });
  const [board, setBoard] = useState<Load<RecordsBoard>>({ state: 'loading' });
  const [section, setSection] = useState<SectionId | 'all'>('all');
  const [kind, setKind] = useState<StatKind | 'all'>('all');
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    fetchOwnStats().then(
      value => live && setMine({ state: 'ready', value }),
      () => live && setMine({ state: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [signedIn]);

  useEffect(() => {
    if (view !== 'records' || board.state === 'ready') return;
    let live = true;
    fetchRecordsBoard().then(
      value => live && setBoard({ state: 'ready', value }),
      () => live && setBoard({ state: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [view, board.state]);

  const stats = mine.state === 'ready' ? mine.value.stats : null;
  const sections = useMemo(() => (stats ? buildSections(stats) : []), [stats]);
  const facts = useMemo(() => (stats ? funFacts(stats) : []), [stats]);
  const kinds = stats ? playedKinds(stats) : [];

  async function changeVisibility(next: StatsVisibility) {
    if (mine.state !== 'ready') return;
    const before = mine.value.visibility;
    setMine({ state: 'ready', value: { ...mine.value, visibility: next } });
    setSaving('Saving…');
    try {
      await saveStatsVisibility(next);
      setSaving('Saved.');
    } catch {
      setMine({ state: 'ready', value: { ...mine.value, visibility: before } });
      setSaving('Could not save. Try again.');
    }
  }

  const tabs = (
    <div className={styles.switch} role="tablist" aria-label="Stats pages">
      <button type="button" role="tab" aria-selected={view === 'mine'} className={view === 'mine' ? styles.switchOn : styles.switchOff} onClick={() => setView('mine')}>
        My stats
      </button>
      <button type="button" role="tab" aria-selected={view === 'records'} className={view === 'records' ? styles.switchOn : styles.switchOff} onClick={() => setView('records')}>
        Records and firsts
      </button>
    </div>
  );

  if (view === 'records') {
    return (
      <section className={styles.root} aria-label="Records and firsts">
        {tabs}
        {board.state === 'loading' && <p className={styles.note}>Loading records…</p>}
        {board.state === 'error' && <p className={styles.note}>Records could not load. Check your connection and try again.</p>}
        {board.state === 'ready' && <RecordsPage board={board.value} />}
      </section>
    );
  }

  if (!signedIn) {
    return (
      <section className={styles.root} aria-label="Your stats">
        {tabs}
        <p className={styles.note}>Sign in to keep full stats for every game you play: captures, checks, streaks, records and more.</p>
      </section>
    );
  }

  return (
    <section className={styles.root} aria-label="Your stats">
      {tabs}
      {mine.state === 'loading' && <p className={styles.note}>Loading your stats…</p>}
      {mine.state === 'error' && <p className={styles.note}>Your stats could not load. Check your connection and try again.</p>}
      {stats && stats.all.games === 0 && <p className={styles.note}>No games counted yet. Finish a game and your stats start here.</p>}
      {stats && stats.all.games > 0 && (
        <>
          <div className={styles.hero}>
            <div className={styles.heroNumber}>
              <span className={styles.big}>{stats.all.games.toLocaleString('en-US')}</span>
              <span className={styles.small}>games</span>
            </div>
            <div className={styles.heroNumber}>
              <span className={styles.big}>{stats.all.wins.toLocaleString('en-US')}</span>
              <span className={styles.small}>wins</span>
            </div>
            <div className={styles.heroNumber}>
              <span className={styles.big}>{stats.records.longestWinStreak?.value ?? 0}</span>
              <span className={styles.small}>streak</span>
            </div>
          </div>

          <div className={styles.filters}>
            <Picker<StatKind | 'all'>
              label="Results for"
              value={kind}
              onChange={setKind}
              options={[{ value: 'all', label: 'All games' }, ...kinds.map(k => ({ value: k, label: KIND_LABELS[k] }))]}
            />
            <Picker<SectionId | 'all'>
              label="Section"
              value={section}
              onChange={setSection}
              options={[{ value: 'all', label: 'Every section' }, ...sections.map(s => ({ value: s.id, label: SECTION_TITLES[s.id] }))]}
            />
          </div>
          <p className={styles.kindLine}>
            <strong>{kind === 'all' ? 'All games' : KIND_LABELS[kind]}:</strong> {wldLine(kind === 'all' ? stats.all : stats.byKind[kind])}
          </p>

          <div className={styles.grid}>
            {sections
              .filter(s => section === 'all' || s.id === section)
              .map(s => (
                <article key={s.id} className={styles.card}>
                  <h3 className={styles.cardTitle}>{s.title}</h3>
                  <dl className={styles.rows}>
                    {s.rows.map(row => (
                      <div key={row.label} className={styles.row}>
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
          </div>

          <article className={styles.card}>
            <h3 className={styles.cardTitle}>Personal records</h3>
            <ul className={styles.records}>
              {PERSONAL_ORDER.filter(key => stats.records[key]).map(key => (
                <li key={key} className={styles.record}>
                  <span className={styles.recordName}>{recordLabel(key)}</span>
                  <span className={styles.recordValue}>{formatRecordValue(stats.records[key]!.value, RECORD_LABELS[key].unit)}</span>
                  <span className={styles.recordDate}>{formatDate(stats.records[key]!.at)}</span>
                </li>
              ))}
            </ul>
            {PERSONAL_ORDER.every(key => !stats.records[key]) && <p className={styles.note}>Records come from online games against other players.</p>}
          </article>

          {facts.length > 0 && (
            <article className={styles.card}>
              <h3 className={styles.cardTitle}>Fun facts</h3>
              <ul className={styles.facts}>
                {facts.map(fact => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            </article>
          )}
        </>
      )}
      {mine.state === 'ready' && (
        <article className={styles.card}>
          <h3 className={styles.cardTitle}>Who can see your stats</h3>
          <Picker<StatsVisibility> label="Other players see" value={mine.value.visibility} onChange={changeVisibility} options={VISIBILITY_OPTIONS} />
          <p className={styles.note} aria-live="polite">{saving ?? 'You always see all of your own stats.'}</p>
        </article>
      )}
    </section>
  );
}

function RecordsPage({ board }: { board: RecordsBoard }) {
  const records = board.records.filter(r => r.entries.length > 0 && (GAME_RECORD_KEYS as readonly string[]).includes(r.key));
  return (
    <>
      <p className={styles.note}>Records come from online games between players. Bots, guests and games left to expire do not count. Tower firsts come from checked Story runs.</p>
      <article className={styles.card}>
        <h3 className={styles.cardTitle}>Firsts</h3>
        {board.firsts.length === 0 ? (
          <p className={styles.note}>Nobody has done a first yet. It could be you.</p>
        ) : (
          <ul className={styles.records}>
            {board.firsts.map(first => (
              <li key={first.key} className={styles.record}>
                <span className={styles.recordName}>{firstLabel(first.key)}</span>
                <span className={styles.recordValue}>{first.name}</span>
                <span className={styles.recordDate}>{formatDate(first.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
      <div className={styles.grid}>
        {records.map(record => (
          <article key={record.key} className={styles.card}>
            <h3 className={styles.cardTitle}>{recordLabel(record.key)}</h3>
            <ol className={styles.podium}>
              {record.entries.map((entry, i) => (
                <li key={`${entry.name}-${i}`} className={styles.podiumRow}>
                  <span className={styles.place}>{i + 1}</span>
                  <span className={styles.recordName}>{entry.name}</span>
                  <span className={styles.recordValue}>{formatRecordValue(entry.value, RECORD_LABELS[record.key].unit)}</span>
                  <span className={styles.recordDate}>{formatDate(entry.at)}</span>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>
      {records.length === 0 && <p className={styles.note}>No records yet. Play online games against other players to set them.</p>}
    </>
  );
}
