import { Trace } from '../Mural/Trace';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { MatchRecord } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { groupReplays, replayRow, runMatchTitle, shareNote, shareReplay, type ReplayRunGroup } from '../../replayList';
import { MAX_PINS, keptWithoutPin, pinReplay, readPins } from '../../replays';
import { ParkEmpty, Plank } from '../ParkUI/ParkUI';
import styles from '../OngoingGames/OngoingGames.module.css';
import { LoadError } from '../LoadState/LoadState';
import own from './ReplaysList.module.css';
import { ParkTopBar, BackButton } from '../ParkUI/ParkUI';

const Newsstand = import.meta.env.VITE_ROOST_BETA === '1'
  ? lazy(() => import('../Post/Newsstand').catch(() => ({ default: () => null })))
  : null;

interface ReplaysListProps {
  records: MatchRecord[];
  onOpen: (record: MatchRecord) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
  /** Opens the bot picker, from the empty list. */
  onPlay?: () => void;
}

/** Finished games to watch again (#274): result, opponent, cards and date. */
export default function ReplaysList({ records, onOpen, onRemove, onBack, onPlay }: ReplaysListProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState('');
  const [pins, setPins] = useState<string[]>(() => readPins());
  useEffect(() => heading.current?.focus(), []);

  /** Pins or unpins: a pinned replay is never pushed out by newer games. */
  const pin = (id: string, on: boolean) => {
    playClick();
    // An old replay is only kept by its pin: say so before it goes with the next new game.
    const leaving = !on && !keptWithoutPin(id);
    const refused = pinReplay(id, on);
    setNotice(refused ?? (on ? 'Pinned. This replay stays until you unpin or remove it.' : leaving ? 'Unpinned. It will be removed when newer games are saved.' : 'Unpinned.'));
    setPins(readPins());
  };
  const remove = (id: string) => {
    onRemove(id);
    setPins(readPins());
  };
  const pinning: PinProps = { pins, onPin: pin };

  /** The game whose link is being made (a bot game is sent to the server first). */
  const [sharingId, setSharingId] = useState<string | null>(null);
  const share = async (record: MatchRecord) => {
    if (sharingId) return;
    playClick();
    setSharingId(record.id);
    try {
      setNotice(shareNote(await shareReplay(record)));
    } finally {
      setSharingId(null);
    }
  };

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        {/* Back, the title and the gear in one row (ParkTopBar puts its children between them). */}
        <ParkTopBar venue="replay"
          onBack={() => {
            playClick();
            onBack();
          }}
        >
          <h1 ref={heading} tabIndex={-1} className={`${styles.title} ${own.title}`}>
            Replays
          </h1>
        </ParkTopBar>
        <p className={styles.lede}>Watch your finished games again. The newest are kept on this device; pin up to {MAX_PINS} to keep them for good.</p>
        {Newsstand && <Suspense fallback={null}><Newsstand /></Suspense>}
        <p className={own.notice} role="status">{notice}</p>

        {records.length === 0 ? (
          <ParkEmpty
            action={onPlay && (
              <Plank
                primary
                onClick={() => {
                  playClick();
                  onPlay();
                }}
              >
                Play a bot
              </Plank>
            )}
          >
            No replays yet. Finish a game and Gerald files it here.
          </ParkEmpty>
        ) : (
          <ul className={styles.list}>
            {groupReplays(records).map(entry =>
              entry.t === 'run' ? (
                <RunGroup key={entry.run.runId} run={entry.run} onOpen={onOpen} onRemove={remove} {...pinning} />
              ) : (
                <MatchRow key={entry.record.id} record={entry.record} onOpen={onOpen} onRemove={onRemove} onShare={share} sharing={sharingId === entry.record.id} {...pinning} />
              ),
            )}
          </ul>
        )}
        <Trace id="splice" flip="reverse" label="One extra frame" />
      </div>
    </div>
  );
}

interface PinProps {
  /** Pinned replay ids. */
  pins: readonly string[];
  onPin: (id: string, on: boolean) => void;
}

interface MatchRowProps extends PinProps {
  record: MatchRecord;
  onOpen: (record: MatchRecord) => void;
  onRemove: (id: string) => void;
  onShare?: (record: MatchRecord) => void;
  /** This row's link is being made. */
  sharing?: boolean;
  /** Overrides the row title: a run's matches show their floor. */
  title?: string;
}

/** One finished game: watch it, share it (online) or remove it. */
function MatchRow({ record, onOpen, onRemove, onShare, sharing = false, title, pins, onPin }: MatchRowProps) {
  const row = replayRow(record);
  const name = title ?? row.title;
  const pinned = pins.includes(record.id);
  return (
    <li className={`${styles.row} ${own.row}`}>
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
            {pinned && <span className={own.pinned}>Pinned</span>}
          </span>
          <span className={styles.meta}>{row.meta}</span>
          {row.modifiers && <span className={styles.mods}>{row.modifiers}</span>}
        </span>
      </button>
      <span className={own.actions}>
        {row.shareable && onShare && (
          <button type="button" className={own.action} disabled={sharing} onClick={() => onShare(record)} aria-label={`Share the replay of ${name}`}>
            {sharing ? 'Sharing...' : 'Share'}
          </button>
        )}
        <button type="button" className={own.action} aria-pressed={pinned} onClick={() => onPin(record.id, !pinned)} aria-label={`Pin the replay of ${name}`}>
          {pinned ? 'Unpin' : 'Pin'}
        </button>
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

const OPEN_RUNS_KEY = 'pigeon-chess-replays-open';

/** Runs left open, so Back from a floor's replay finds its run still open. */
function readOpenRuns(): string[] {
  try {
    const list: unknown = JSON.parse(sessionStorage.getItem(OPEN_RUNS_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writeOpenRuns(ids: string[]): void {
  try {
    sessionStorage.setItem(OPEN_RUNS_KEY, JSON.stringify(ids));
  } catch {
    // Not kept: the run just starts closed next time.
  }
}

/** A Story run: one row with the Tower, date and result; open it for each floor's match. */
function RunGroup({ run, onOpen, onRemove, pins, onPin }: { run: ReplayRunGroup; onOpen: (record: MatchRecord) => void; onRemove: (id: string) => void } & PinProps) {
  const [open, setOpen] = useState(() => readOpenRuns().includes(run.runId));
  return (
    <li className={own.run}>
      <details
        className={own.details}
        open={open}
        onToggle={event => {
          const now = event.currentTarget.open;
          setOpen(now);
          const rest = readOpenRuns().filter(id => id !== run.runId);
          writeOpenRuns(now ? [...rest, run.runId] : rest);
        }}
      >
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
            <MatchRow key={record.id} record={record} title={runMatchTitle(record)} onOpen={onOpen} onRemove={onRemove} pins={pins} onPin={onPin} />
          ))}
        </ul>
        <button
          type="button"
          className={own.removeRun}
          aria-label={`Remove the replays of ${run.title}, ${run.meta}`}
          onClick={() => {
            playClick();
            // Pinned matches stay: a pin is only undone on purpose.
            const pinnedHere = run.matches.filter(record => pins.includes(record.id)).length;
            const removable = run.matches.length - pinnedHere;
            if (removable === 0) return;
            const kept = pinnedHere ? ` ${pinnedHere} pinned replay${pinnedHere === 1 ? '' : 's'} will be kept.` : '';
            if (!window.confirm(`Remove ${removable} replay${removable === 1 ? '' : 's'} of this run? This cannot be undone.${kept}`)) return;
            for (const record of run.matches) if (!pins.includes(record.id)) onRemove(record.id);
          }}
        >
          Remove this run
        </button>
      </details>
    </li>
  );
}

/** Shown when a shared link cannot load, with Retry. */
export function SharedReplayStatus({ message, onBack, onRetry }: { message: string; onBack: () => void; onRetry: () => void }) {
  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        <ParkTopBar venue="replay" onBack={() => { playClick(); onBack(); }} backLabel="Menu" />
        <h1 className={styles.title}>Replay</h1>
        <LoadError what="That replay" message={message} onRetry={onRetry} />
      </div>
    </div>
  );
}
