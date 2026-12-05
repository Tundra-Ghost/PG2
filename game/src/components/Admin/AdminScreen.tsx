import { useEffect, useRef, useState } from 'react';
import { playClick } from '../../sound';
import { GAME_BUILD, describeBuild, type BuildInfo } from '../../version';
import { adminGet } from './adminApi';
import styles from './Admin.module.css';
import StatsPanel from './StatsPanel';
import ModerationPanel from './ModerationPanel';
import SurveysPanel from './SurveysPanel';
import ModifierStatsPanel from './ModifierStatsPanel';
import AchievementStatsPanel from './AchievementStatsPanel';
import ErrorsPanel from './ErrorsPanel';
import FairPlayPanel from './FairPlayPanel';
import FeedbackPanel from './FeedbackPanel';

type Tab = 'overview' | 'stats' | 'modifiers' | 'achievements' | 'surveys' | 'feedback' | 'errors' | 'moderation';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'stats', label: 'Stats' },
  { id: 'modifiers', label: 'Modifiers' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'surveys', label: 'Surveys' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'errors', label: 'Errors' },
  { id: 'moderation', label: 'Moderation' },
];

/** How full the server's data volume is (apps/server disk.ts). */
interface DiskReport {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  usedPct: number;
  warn: boolean;
  warnPct: number;
  parts: { rooms: number; quarantine: number; replays: number; team: number; database: number; other: number };
}

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;

function DiskSection() {
  const [disk, setDisk] = useState<DiskReport | null | undefined>(undefined);
  useEffect(() => {
    adminGet<{ disk: DiskReport | null }>('/disk').then(res => setDisk(res.disk), () => setDisk(null));
  }, []);
  return (
    <section className={styles.section} aria-labelledby="admin-disk">
      <h2 id="admin-disk" className={styles.heading}>Data disk</h2>
      {disk === undefined ? (
        <p className={styles.text}>Loading…</p>
      ) : disk === null ? (
        <p className={styles.text}>No data disk (saved games live in memory), or it could not be read. The server log says which.</p>
      ) : (
        <>
          <p className={styles.text}>
            {disk.usedPct}% used: {mb(disk.usedBytes)} of {mb(disk.totalBytes)}, {mb(disk.freeBytes)} free.
          </p>
          <p className={styles.text}>
            Games in progress {mb(disk.parts.rooms)} · Kept-aside games {mb(disk.parts.quarantine)} · Replays {mb(disk.parts.replays)} · 2v1 games {mb(disk.parts.team)} ·
            Database {mb(disk.parts.database)} · Other {mb(disk.parts.other)}
          </p>
          {disk.warn && (
            <p className={styles.warn} role="status">
              The disk is over {disk.warnPct}% full. The oldest replays are removed first to keep room for live games. To grow the
              disk, run <code>fly volumes list -a pigeon-chess-server</code>, then{' '}
              <code>fly volumes extend VOLUME_ID -s 3 -a pigeon-chess-server</code>.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Overview() {
  const [server, setServer] = useState<BuildInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    adminGet<{ server: BuildInfo }>('/overview').then(
      res => setServer(res.server),
      () => setError('Could not reach the server.'),
    );
  }, []);
  return (
    <>
      <section className={styles.section} aria-labelledby="admin-versions">
        <h2 id="admin-versions" className={styles.heading}>Versions</h2>
        <p className={styles.text}>Game: {describeBuild(GAME_BUILD)}</p>
        <p className={styles.text}>Server: {server ? describeBuild(server) : error ?? 'Loading…'}</p>
        {server && server.version !== GAME_BUILD.version && (
          <p className={styles.warn} role="status">
            The game and the server are on different versions. That is normal after a merge that only touched the
            game, because the server redeploys only when server code changes. If server code changed, check the
            Deploy server workflow.
          </p>
        )}
      </section>
      <DiskSection />
    </>
  );
}

/**
 * The owner's admin area. The menu shows it only to admins and moderators; the
 * server guards every call. Moderators see only the Moderation tab.
 */
export default function AdminScreen({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [role, setRole] = useState<'admin' | 'moderator' | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const check = () => {
    setUnreachable(false);
    adminGet<{ admin?: boolean; moderator?: boolean }>('/check').then(
      res => {
        const next = res.admin ? 'admin' : res.moderator ? 'moderator' : null;
        setRole(next);
        setAllowed(next !== null);
        if (next === 'moderator') setTab('moderation');
      },
      (err: Error) => (err.message === 'forbidden' ? setAllowed(false) : setUnreachable(true)),
    );
  };
  const tabs = role === 'admin' ? TABS : TABS.filter(t => t.id === 'moderation');
  useEffect(() => {
    heading.current?.focus();
    check();
  }, []);

  return (
    <div className={styles.root}>
      <div className={styles.card}>
        <button
          type="button"
          className={styles.back}
          onClick={() => {
            playClick();
            onBack();
          }}
        >
          {'<-'} Back
        </button>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          {allowed === false ? 'Not found' : role === 'moderator' ? 'Moderation' : 'Admin'}
        </h1>
        {allowed === false && <p className={styles.text}>There is nothing here.</p>}
        {unreachable && (
          <>
            <p className={styles.error} role="alert">Could not reach the server.</p>
            <button type="button" className={styles.buttonQuiet} onClick={check}>
              Try again
            </button>
          </>
        )}
        {allowed && (
          <>
            <div className={styles.tabs} role="tablist">
              {tabs.map(t => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className={`${styles.tab} ${tab === t.id ? styles.tabActive : ''}`}
                  onClick={() => {
                    playClick();
                    setTab(t.id);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div role="tabpanel">
              {role === 'admin' && tab === 'overview' && <Overview />}
              {role === 'admin' && tab === 'stats' && <StatsPanel />}
              {role === 'admin' && tab === 'modifiers' && <ModifierStatsPanel />}
              {role === 'admin' && tab === 'achievements' && <AchievementStatsPanel />}
              {role === 'admin' && tab === 'surveys' && <SurveysPanel />}
              {role === 'admin' && tab === 'feedback' && <FeedbackPanel />}
              {role === 'admin' && tab === 'errors' && <ErrorsPanel />}
              {tab === 'moderation' && <FairPlayPanel isAdmin={role === 'admin'} />}
              {role === 'admin' && tab === 'moderation' && <ModerationPanel />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
