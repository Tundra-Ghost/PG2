import { useEffect, useRef, useState } from 'react';
import type { MatchRecord } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { groupReplays, replayRow, runMatchTitle, shareReplay, type ReplayRunGroup } from '../../replayList';
import styles from '../OngoingGames/OngoingGames.module.css';
import own from './ReplaysList.module.css';

interface ReplaysListProps {
  records: MatchRecord[];
  onOpen: (record: MatchRecord) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
}

/** Finished games to watch again (#274): result, opponent, cards and date. */
export default function ReplaysList({ records, onOpen, onRemove, onBack }: ReplaysListProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => heading.current?.focus(), []);

  const share = async (record: MatchRecord) => {
    playClick();
    const done = await shareReplay(record);
    setNotice(done === 'copied' ? 'Link copied. Anyone with it can watch this game.' : done === 'shared' ? '' : 'Could not share the link on this device.');
  };

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        <button
          type="button"
          className={styles.back}
          onClick={() => {
            playClick();
            onBack();
          }}
        >
          <span aria-hidden="true">{'<-'}</span> Back
        </button>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Replays
        </h1>
        <p className={styles.lede}>Watch your finished games again. The newest are kept on this device.</p>
        <p className={own.notice} role="status">{notice}</p>

        {records.length === 0 ? (
          <p className={styles.lede}>No finished games yet. Play one and it shows up here.</p>
        ) : (
          <ul className={styles.list}>
            {groupReplays(records).map(entry =>
              entry.t === 'run' ? (
                <RunGroup key={entry.run.runId} run={entry.run} onOpen={onOpen} onRemove={onRemove} />
              ) : (
                <MatchRow key={entry.record.id} record={entry.record} onOpen={onOpen} onRemove={onRemove} onShare={share} />
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

interface MatchRowProps {
  record: MatchRecord;
  onOpen: (record: MatchRecord) => void;
  onRemove: (id: string) => void;
  onShare?: (record: MatchRecord) => void;
  /** Overrides the row title: a run's matches show their floor. */
  title?: string;
}

/** One finished game: watch it, share it (online) or remove it. */
function MatchRow({ record, onOpen, onRemove, onShare, title }: MatchRowProps) {
  const row = replayRow(record);
  const name = title ?? row.title;
  return (
    <li className={styles.row}>
      <button
        type="button"
        className={styles.resume}
        aria-label={`Watch ${name}. ${row.result}. ${row.meta}.${row.modifiers ? ` Cards: ${row.modifiers}.` : ''}`}
        onClick={() => {
          playClick();
          onOpen(record);
        }}
      >
        <span className={styles.info}>
          <span className={styles.topLine}>
            <span className={title ? own.floor : styles.opponent}>{name}</span>
            <span className={`${own.result} ${own[row.tone]}`}>{row.result}</span>
          </span>
          <span className={styles.meta}>{row.meta}</span>
          {row.modifiers && <span className={styles.mods}>{row.modifiers}</span>}
        </span>
      </button>
      <span className={own.actions}>
        {row.shareable && onShare && (
          <button type="button" className={own.action} onClick={() => onShare(record)} aria-label={`Share the replay of ${name}`}>
            Share
          </button>
        )}
        <button
          type="button"
          className={own.action}
          aria-label={`Remove the replay of ${name}`}
          onClick={() => {
            playClick();
            onRemove(record.id);
          }}
        >
          Remove
        </button>
      </span>
    </li>
  );
}

/** A Story run: one row with the Tower, date and result; open it for each floor's match. */
function RunGroup({ run, onOpen, onRemove }: { run: ReplayRunGroup; onOpen: (record: MatchRecord) => void; onRemove: (id: string) => void }) {
  return (
    <li className={own.run}>
      <details className={own.details}>
        <summary className={own.summary} aria-label={`${run.title}. ${run.result}. ${run.meta}. ${run.matches.length} match${run.matches.length === 1 ? '' : 'es'}.`}>
          <span className={styles.info}>
            <span className={styles.topLine}>
              <span className={styles.opponent}>{run.title}</span>
              <span className={`${own.result} ${own[run.tone]}`}>{run.result}</span>
            </span>
            <span className={styles.meta}>{run.meta}</span>
          </span>
          <span className={own.chevron} aria-hidden="true" />
        </summary>
        <ul className={own.runList}>
          {run.matches.map(record => (
            <MatchRow key={record.id} record={record} title={runMatchTitle(record)} onOpen={onOpen} onRemove={onRemove} />
          ))}
        </ul>
        <button
          type="button"
          className={own.removeRun}
          onClick={() => {
            playClick();
            for (const record of run.matches) onRemove(record.id);
          }}
        >
          Remove this run
        </button>
      </details>
    </li>
  );
}

/** Shown while a shared link loads, or when it cannot. */
export function SharedReplayStatus({ message, onBack }: { message: string; onBack: () => void }) {
  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        <button type="button" className={styles.back} onClick={onBack}>
          <span aria-hidden="true">{'<-'}</span> Menu
        </button>
        <h1 className={styles.title}>Replay</h1>
        <p className={styles.lede} role="status">{message}</p>
      </div>
    </div>
  );
}
