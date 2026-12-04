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
