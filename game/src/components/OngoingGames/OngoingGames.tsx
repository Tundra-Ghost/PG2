import { useRef, useState } from 'react';
import { playClick } from '../../sound';
import { abandonLabel, describeSave, resumeLabel, type OngoingRow } from '../../ongoingGames';
import type { SavedBotGame } from '../../savedBotGames';
import LeaveMatchDialog from '../LeaveMatchDialog/LeaveMatchDialog';
import styles from './OngoingGames.module.css';
import { ParkEmpty, ParkTopBar, Plank } from '../ParkUI/ParkUI';
import { LoadError, Skeleton } from '../LoadState/LoadState';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';

interface OngoingGamesProps {
  games: SavedBotGame[];
  onResume: (game: SavedBotGame) => void;
  onAbandon: (game: SavedBotGame) => void;
  onBack: () => void;
  onPlay: () => void;
  /** Why a game just left the list, if one did. */
  notice?: string | null;
  /** Online games, already described. They are resigned from inside the match, not here. */
  online?: OngoingRow[];
  /** A line about the online games, e.g. the server is out of reach. */
  onlineNote?: string | null;
  /** Still asking the server for online games: skeleton rows show where they will appear. */
  onlineLoading?: boolean;
  /** The online games could not be checked: say so with Retry, never "No games in progress" (#1017). */
  onlineError?: { message: string; onRetry: () => void } | null;
  onResumeOnline?: (roomId: string) => void;
}

type Entry = { row: OngoingRow; save: SavedBotGame | null };

/** Bot games saved on this device and online games still running, last played first. Tap one to pick it up. */
export default function OngoingGames({
  games,
  onResume,
  onAbandon,
  onBack,
  onPlay,
  notice,
  online = [],
  onlineNote,
  onlineLoading = false,
  onlineError = null,
  onResumeOnline,
}: OngoingGamesProps) {
  const [confirming, setConfirming] = useState<SavedBotGame | null>(null);
  /** The Abandon button that opened the confirm, so Cancel can hand focus back. */
  const opener = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmRow = confirming ? describeSave(confirming) : null;
  // Bot and online games together, last played first.
  const entries: Entry[] = [
    ...games.map(save => ({ row: describeSave(save), save })),
    ...online.map(row => ({ row, save: null })),
  ].sort((a, b) => b.row.updatedMs - a.row.updatedMs);

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        <ParkTopBar venue="games"
          onBack={() => {
            playClick();
            onBack();
          }}
        />
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Ongoing games
        </h1>
        <p className={styles.lede}>
          Bot games save after every move. Online games stay open on the server. Pick one up where you left it.
        </p>
        {onlineNote && <p className={styles.lede}>{onlineNote}</p>}
        <p className={styles.notice} role="status">
          {notice ?? ''}
        </p>

        {onlineError && <LoadError what="Your online games" message={onlineError.message} onRetry={onlineError.onRetry} />}
        {entries.length === 0 && onlineError ? null : entries.length === 0 && onlineLoading ? (
          <Skeleton label="Checking your online games" shape="list" count={2} server />
        ) : entries.length === 0 ? (
          <ParkEmpty
            action={(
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
            No games in progress. Start one and it waits here for you.
          </ParkEmpty>
        ) : (
          <ul className={styles.list}>
            {entries.map(({ row, save: game }) => {
              return (
                <li key={`${row.kind}-${row.id}`} className={styles.row}>
                  <button
                    className={styles.resume}
                    aria-label={resumeLabel(row)}
                    onClick={() => {
                      playClick();
                      if (game) onResume(game);
                      else onResumeOnline?.(row.id);
                    }}
                  >
                    {row.portrait ? (
                      <img src={row.portrait} alt="" className={styles.portrait} />
                    ) : row.avatar ? (
                      <span className={styles.portrait} aria-hidden="true">
                        <PigeonAvatar parts={row.avatar} size={36} />
                      </span>
                    ) : (
                      <span className={styles.portrait} aria-hidden="true">
                        {row.opponent.slice(0, 1)}
                      </span>
                    )}
                    <span className={styles.info}>
                      <span className={styles.topLine}>
                        <span className={styles.opponent}>{row.opponent}</span>
                        <span className={row.yourMove ? styles.yourMove : styles.status}>{row.status}</span>
                      </span>
                      <span className={styles.meta}>
                        {row.lastPlayed ? `${row.side} · ${row.lastPlayed}` : row.side}
                      </span>
                      {row.modifiers && <span className={styles.mods}>{row.modifiers}</span>}
                    </span>
                  </button>
                  {game && (
                  <button
                    className={styles.abandon}
                    aria-label={abandonLabel(row)}
                    onClick={event => {
                      playClick();
                      opener.current = event.currentTarget;
                      setConfirming(game);
                    }}
                  >
                    Abandon
                  </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {entries.length > 0 && onlineLoading && <Skeleton label="Checking your online games" shape="list" count={1} server />}
      </div>

      {confirming && confirmRow && (
        <LeaveMatchDialog
          heading="Abandon this game?"
          text={confirmRow.abandonIsLoss ? 'It will count as a loss.' : 'It will be removed from the list.'}
          leaveLabel="Abandon"
          stayLabel="Cancel"
          onStay={() => {
            setConfirming(null);
            opener.current?.focus();
          }}
          onLeave={() => {
            playClick();
            onAbandon(confirming);
            setConfirming(null);
            // The row is gone; start again from the heading.
            heading.current?.focus();
          }}
        />
      )}
    </div>
  );
}
