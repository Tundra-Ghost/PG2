import { useEffect, useRef, useState } from 'react';
import type { MatchRecord } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { replayRow, shareReplay } from '../../replayList';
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
            {records.map(record => {
              const row = replayRow(record);
              return (
                <li key={row.id} className={styles.row}>
                  <button
                    type="button"
                    className={styles.resume}
                    aria-label={`Watch ${row.title}. ${row.result}. ${row.meta}.${row.modifiers ? ` Cards: ${row.modifiers}.` : ''}`}
                    onClick={() => {
                      playClick();
                      onOpen(record);
                    }}
                  >
                    <span className={styles.info}>
                      <span className={styles.topLine}>
                        <span className={styles.opponent}>{row.title}</span>
                        <span className={`${own.result} ${own[row.tone]}`}>{row.result}</span>
                      </span>
                      <span className={styles.meta}>{row.meta}</span>
                      {row.modifiers && <span className={styles.mods}>{row.modifiers}</span>}
                    </span>
                  </button>
                  <span className={own.actions}>
                    {row.shareable && (
                      <button type="button" className={own.action} onClick={() => void share(record)} aria-label={`Share the replay of ${row.title}`}>
                        Share
                      </button>
                    )}
                    <button
                      type="button"
                      className={own.action}
                      aria-label={`Remove the replay of ${row.title}`}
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
            })}
          </ul>
        )}
      </div>
    </div>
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
