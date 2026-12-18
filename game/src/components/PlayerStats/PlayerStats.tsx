import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  GAME_RECORD_KEYS,
  RECORD_LABELS,
  type PersonalRecordKey,
  type StatKind,
  type StatsVisibility,
} from '../../gameCoreLite';
import { fetchOwnStats, fetchRecordsBoard, saveStatsVisibility, type RecordsBoard } from '../../online/stats';
import { Picker, type PickerOption } from '../ParkUI/Picker';
import { ParkEmpty } from '../ParkUI/ParkUI';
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
  pct,
  type OwnStats,
  type SectionId,
} from './statsView';
import styles from './PlayerStats.module.css';
import { LoadError, Skeleton } from '../LoadState/LoadState';
import type { SessionState } from '../../online/useAccount';
import { playClick } from '../../sound';

/**
 * The Stats screen's server half (docs/stats/catalog.md): the player's own
 * numbers in sections, personal records, fun facts, who can see them, and the
 * game-wide Records and firsts page.
 */

const VISIBILITY_OPTIONS: PickerOption<StatsVisibility>[] = [
  {
    value: 'summary',
    label: 'Summary',
    description: 'Games, wins, losses, draws, peak Elo, favourite card.',
  },
  {
    value: 'full',
    label: 'Everything',
    description: 'All your stats, less who you play most and your losing runs.',
  },
  {
    value: 'hidden',
    label: 'Hidden',
    description: 'Nobody sees your stats. Records show you as "A pigeon".',
  },
];

const PERSONAL_ORDER: PersonalRecordKey[] = [
  'fastestWinMoves',
  'fastestWinMs',
  'longestGame',
  'longestGameMs',
  'biggestComeback',
  'biggestSwing',
  'mostCaptures',
  'mostChecks',
  'mostPromotions',
  'mostEvents',
  'longestWinStreak',
  'longestRankedWinStreak',
  'longestRanked',
  'shortestRanked',
  'peakElo',
  'bestWin',
  'biggestEloGain',
  'fastestBossWin',
  'mostGamesInADay',
];

type Load<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; value: T };

/** `deviceStats`: this device's older stat cards, shown under My stats only. */
export default function PlayerStats({
  signedIn,
  campaign,
  deviceStats,
  deviceEmpty = false,
  session = signedIn ? 'signedIn' : 'signedOut',
  onRetrySession = () => undefined,
}: {
  signedIn: boolean;
  /** Local Rule the Roost archive, separate from device matches and account results. */
  campaign?: ReactNode;
  deviceStats?: ReactNode;
  /** This device has no finished games, so deviceStats is an empty card, left out when signed in. */
  deviceEmpty?: boolean;
  /** Where the saved session stands; only `signedOut` asks the player to sign in (#1017). */
  session?: SessionState;
  onRetrySession?: () => void;
}) {
  const [view, setView] = useState<'mine' | 'records'>('mine');
  const [mine, setMine] = useState<Load<{ stats: OwnStats; visibility: StatsVisibility }>>({
    state: 'loading',
  });
  const [board, setBoard] = useState<Load<RecordsBoard>>({ state: 'loading' });
  const [section, setSection] = useState<SectionId | 'all' | 'personal' | 'facts' | 'privacy'>('all');
  const [kind, setKind] = useState<StatKind | 'all'>('all');
  const [saving, setSaving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mineTry, setMineTry] = useState(0);
  const [boardTry, setBoardTry] = useState(0);
  const saveId = useRef(0);
  const privacy = useRef<HTMLElement>(null);
  const pending = useRef(false);
  useEffect(() => {
    // A disabled combobox loses focus while visibility is being saved. Do
    // not steal it if the player has already gone to another control.
    if (!busy && pending.current && document.activeElement === document.body) {
      privacy.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus({ preventScroll: true });
    }
    pending.current = busy;
  }, [busy]);

  useEffect(() => {
    if (!signedIn) {
      saveId.current++;
      setBusy(false);
      setSaving(null);
      setMine({ state: 'loading' });
      setBoard({ state: 'loading' });
      setKind('all');
      setSection('all');
      return;
    }
    // Never show the last account's numbers while this one loads.
    setMine({ state: 'loading' });
    let live = true;
    fetchOwnStats().then(
      value => live && setMine({ state: 'ready', value }),
      () => live && setMine({ state: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [signedIn, mineTry]);

  const boardNeeded = view === 'records' && board.state === 'loading';
  useEffect(() => {
    if (!boardNeeded) return;
    let live = true;
    fetchRecordsBoard().then(
      value => live && setBoard({ state: 'ready', value }),
      () => live && setBoard({ state: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [boardNeeded, boardTry]);

  const stats = mine.state === 'ready' ? mine.value.stats : null;
  const sections = useMemo(() => (stats ? buildSections(stats) : []), [stats]);
  const facts = useMemo(() => (stats ? funFacts(stats) : []), [stats]);
  const kinds = stats ? playedKinds(stats) : [];

  const selected = kind === 'all' ? stats?.all : stats?.byKind[kind];
  const mode = kind === 'all' ? 'All games' : KIND_LABELS[kind];

  async function changeVisibility(next: StatsVisibility) {
    if (mine.state !== 'ready' || busy) return;
    const before = mine.value.visibility;
    const id = ++saveId.current;
    const setVisibility = (level: StatsVisibility) =>
      setMine(prev =>
        prev.state === 'ready' ? { state: 'ready', value: { ...prev.value, visibility: level } } : prev,
      );
    setVisibility(next);
    setBusy(true);
    setSaving('Saving…');
    try {
      await saveStatsVisibility(next);
      if (id !== saveId.current) return;
      setSaving('Saved.');
      // Your name on the Records page follows the new setting.
      setBoard({ state: 'loading' });
    } catch {
      if (id !== saveId.current) return;
      setVisibility(before);
      setSaving('Could not save. Try again.');
    } finally {
      if (id === saveId.current) setBusy(false);
    }
  }

  const tabs = (
    <div className={styles.switch} role="group" aria-label="Stats pages">
      <button
        type="button"
        aria-pressed={view === 'mine'}
        className={view === 'mine' ? styles.switchOn : styles.switchOff}
        onClick={() => {
          playClick();
          setView('mine');
        }}
      >
        My stats
      </button>
      <button
        type="button"
        aria-pressed={view === 'records'}
        className={view === 'records' ? styles.switchOn : styles.switchOff}
        onClick={() => {
          playClick();
          setView('records');
        }}
      >
        Records and firsts
      </button>
    </div>
  );

  if (view === 'records') {
    return (
      <section className={styles.root} aria-label="Records and firsts">
        {tabs}
        {board.state === 'loading' && <Skeleton label="Loading records" shape="list" count={5} server />}
        {board.state === 'error' && (
          <LoadError
            what="Records"
            onRetry={() => {
              setBoard({ state: 'loading' });
              setBoardTry(n => n + 1);
            }}
          />
        )}
        {board.state === 'ready' && <RecordsPage board={board.value} />}
      </section>
    );
  }

  if (!signedIn && (session === 'checking' || session === 'unknown')) {
    return (
      <section className={styles.root} aria-label="Your stats">
        {tabs}
        {campaign}
        {deviceStats}
        {session === 'checking' ? (
          <Skeleton label="Checking your account" shape="tiles" count={6} server />
        ) : (
          <LoadError
            what="Your account"
            message="Can't reach the game server to check your account."
            onRetry={onRetrySession}
          />
        )}
      </section>
    );
  }

  if (!signedIn) {
    return (
      <section className={styles.root} aria-label="Your stats">
        {tabs}
        {campaign}
        {deviceStats}
        <p className={styles.note}>Sign in to track captures, checks, streaks and personal records.</p>
      </section>
    );
  }

  return (
    <section className={styles.root} aria-label="Your stats">
      {tabs}
      {campaign}
      {mine.state === 'loading' && <Skeleton label="Loading your stats" shape="tiles" count={6} server />}
      {mine.state === 'error' && <LoadError what="Your stats" onRetry={() => setMineTry(n => n + 1)} />}
      {stats &&
        stats.all.games === 0 &&
        (deviceEmpty ? (
          <ParkEmpty>No games counted yet. Finish a game and your stats start here.</ParkEmpty>
        ) : (
          <p className={styles.note}>No games on this account yet. Your device results are below.</p>
        ))}
      {stats && stats.all.games > 0 && (
        <>
          <div className={styles.summary}>
            <Picker<StatKind | 'all'>
              label="Account match results"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'all', label: 'All games' },
                ...kinds.map(k => ({ value: k, label: KIND_LABELS[k] })),
              ]}
            />
            {selected && (
              <div>
                <div className={styles.hero}>
                  {(
                    [
                      [selected.games, 'Games'],
                      [selected.wins, 'Wins'],
                      [selected.draws, 'Draws'],
                      [selected.losses, 'Losses'],
                    ] as const
                  ).map(([n, label]) => (
                    <div key={label} className={styles.heroNumber}>
                      <span className={styles.big}>{n.toLocaleString('en-US')}</span>
                      <span className={styles.small}>{label}</span>
                    </div>
                  ))}
                </div>
                <div className={styles.split} aria-hidden>
                  <i style={{ flex: selected.wins }} />
                  <i style={{ flex: selected.draws }} />
                  <i style={{ flex: selected.losses }} />
                </div>
                <p role="status" className={styles.kindLine}>
                  <strong>{mode}</strong> · {pct(selected.wins, selected.games)} won
                </p>
              </div>
            )}
          </div>
          {/* Only W/L/D is collected by mode. The other dimensions are
              totals across the account, including personal records. */}
          <div className={styles.detailHeading}>
            <div>
              <h3>All games</h3>
              {!!stats.records.longestWinStreak?.value && (
                <p className={styles.note}>Best win streak · {stats.records.longestWinStreak.value}</p>
              )}
            </div>
            <Picker<typeof section>
              label="Account details"
              value={section}
              onChange={setSection}
              options={[
                { value: 'all', label: 'Every section' },
                ...sections.map(s => ({ value: s.id, label: SECTION_TITLES[s.id] })),
                { value: 'personal', label: 'Personal records' },
                ...(facts.length ? [{ value: 'facts' as const, label: 'Fun facts' }] : []),
                { value: 'privacy', label: 'Who can see my stats' },
              ]}
            />
          </div>
          {section !== 'privacy' && section !== 'facts' && section !== 'personal' && (
            <div className={styles.grid} data-single={section !== 'all' || undefined}>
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
          )}

          {(section === 'all' || section === 'personal') && (
            <article className={styles.card}>
              <h3 className={styles.cardTitle}>Personal records</h3>
              <ul className={styles.records}>
                {PERSONAL_ORDER.filter(key => stats.records[key]).map(key => (
                  <li key={key} className={styles.record}>
                    <span className={styles.recordName}>{recordLabel(key)}</span>
                    <span className={styles.recordValue}>
                      {formatRecordValue(stats.records[key]!.value, RECORD_LABELS[key].unit)}
                    </span>
                    <span className={styles.recordDate}>{formatDate(stats.records[key]!.at)}</span>
                  </li>
                ))}
              </ul>
              {PERSONAL_ORDER.every(key => !stats.records[key]) && (
                <p className={styles.note}>Records come from online games against other players.</p>
              )}
            </article>
          )}

          {(section === 'all' || section === 'facts') && facts.length > 0 && (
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
        <article ref={privacy} className={styles.card}>
          <h3 className={styles.cardTitle}>Who can see your stats</h3>
          <Picker<StatsVisibility>
            label="Other players see"
            value={mine.value.visibility}
            onChange={changeVisibility}
            options={VISIBILITY_OPTIONS}
            disabled={busy}
          />
          <p className={styles.note} aria-live="polite">
            {saving ?? 'You always see all of your own stats.'}
          </p>
        </article>
      )}
      {/* Signed in, the account's numbers (or its own empty card) cover it: a device card that
          says "no games" would only contradict them. */}
      {!deviceEmpty && deviceStats}
    </section>
  );
}

function RecordsPage({ board }: { board: RecordsBoard }) {
  const [filter, choose] = useState<PersonalRecordKey | 'all' | 'firsts'>('all');
  const records = board.records.filter(
    r => r.entries.length > 0 && (GAME_RECORD_KEYS as readonly string[]).includes(r.key),
  );
  return (
    <>
      <p className={styles.note}>
        Records come from online games between players. Bots, guests and games left to expire do not count.
        Tower firsts come from checked Story runs.
      </p>
      {records.length === 0 && (
        <ParkEmpty>No records yet. Play online games against other players to set them.</ParkEmpty>
      )}
      {records.length > 1 && (
        <Picker<typeof filter>
          label="Show records"
          value={filter}
          onChange={choose}
          options={[
            { value: 'all', label: 'All records and firsts' },
            { value: 'firsts', label: 'Firsts' },
            ...records.map(r => ({ value: r.key, label: recordLabel(r.key) })),
          ]}
        />
      )}
      {(filter === 'all' || filter === 'firsts') && (
        <article className={styles.card}>
          <h3 className={styles.cardTitle}>Firsts</h3>
          {board.firsts.length === 0 ? (
            <p className={styles.note}>Nobody has done a first yet. It could be you.</p>
          ) : (
            <ul className={`${styles.records} ${styles.firsts}`}>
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
      )}
      {filter !== 'firsts' && (
        <div className={styles.grid} data-single={filter !== 'all' || undefined}>
          {records
            .filter(r => filter === 'all' || r.key === filter)
            .map(record => (
              <article key={record.key} className={styles.card}>
                <h3 className={styles.cardTitle}>{recordLabel(record.key)}</h3>
                <ol className={styles.podium}>
                  {record.entries.map((entry, i) => (
                    <li key={`${entry.name}-${i}`} className={styles.podiumRow}>
                      <span className={styles.place}>{i + 1}</span>
                      <span className={styles.recordName}>{entry.name}</span>
                      <span className={styles.recordValue}>
                        {formatRecordValue(entry.value, RECORD_LABELS[record.key].unit)}
                      </span>
                      <span className={styles.recordDate}>{formatDate(entry.at)}</span>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
        </div>
      )}
    </>
  );
}
