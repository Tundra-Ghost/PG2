import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Color, MatchRecord } from '@pigeon-chess/game-core';
import Board from '../Board/Board';
import { useSkinChoice } from '../../skins/choice';
import { replaySkins } from '../../skins/packs';
import { playClick } from '../../sound';
import { reportReplayWatched } from '../../achievements';
import { countStat } from '../../online/stats';
import { REPLAY_SPEEDS, buildReplayView, clockAt, resultLine } from '../../replayView';
import { formatClock } from '../../gameCoreLite';
import { shareNote as linkShareNote, shareReplay } from '../../replayList';
import { isSharedCopy } from '../../replayLinks';
import { discordShareNote, shareToDiscord } from '../../discordShare';
import styles from './ReplayViewer.module.css';

interface ReplayViewerProps {
  record: MatchRecord;
  onBack: () => void;
  showCoordinates?: boolean;
  /** 3D board (beta, Settings > Display). */
  board3d?: boolean;
  /** Show the other side in the packs its player had (#245). */
  showOpponentSkins?: boolean;
}

/** Replays watched to the end this session, so each counts once. */
const WATCHED = new Set<string>();

const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');

/**
 * Watch a finished game again (#274): step, jump, autoplay, a move list and
 * a board flip. The board shows what the record's seat saw; Reveal all shows
 * everything, which is fine because the game is over.
 */
export default function ReplayViewer({ record, onBack, showCoordinates = true, board3d = false, showOpponentSkins = true }: ReplayViewerProps) {
  const view = useMemo(() => buildReplayView(record), [record]);
  const ownSkins = useSkinChoice();
  const skins = useMemo(
    () => replaySkins(ownSkins, record.skins, record.seat, showOpponentSkins),
    [ownSkins, record.skins, record.seat, showOpponentSkins],
  );
  const last = view ? view.frames.length - 1 : 0;
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [flipped, setFlipped] = useState(false);
  const [revealAll, setRevealAll] = useState(false);
  const [shareNote, setShareNote] = useState('');
  /** Which share is waiting (a bot game is sent to the server first), or null. */
  const [sharing, setSharing] = useState<'link' | 'discord' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const activeStep = useRef<HTMLButtonElement>(null);
  const stepList = useRef<HTMLOListElement>(null);

  useEffect(() => heading.current?.focus(), []);

  const goTo = useCallback(
    (next: number) => {
      // Pieces keep their ids across frames, so a jump slides them the short way. Reduce Motion snaps them.
      setFrame(Math.max(0, Math.min(last, next)));
    },
    [last],
  );

  // Autoplay: one step per tick, and stop at the end.
  useEffect(() => {
    if (!playing) return;
    if (frame >= last) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setFrame(current => Math.min(last, current + 1)), REPLAY_SPEEDS[speed].ms);
    return () => window.clearTimeout(timer);
  }, [playing, frame, last, speed]);

  // Watching to the last step counts once per replay (Instant Replay, #275).
  useEffect(() => {
    if (!view || last === 0 || frame < last || WATCHED.has(record.id)) return;
    WATCHED.add(record.id);
    // A shared copy of a bot or local game is not counted: anyone can make new ones.
    if (!isSharedCopy(record) && reportReplayWatched(record.id)) void countStat('replaysWatched');
  }, [view, frame, last, record]);

  // Keep the current move in view in the list.
  useEffect(() => {
    // Scroll the list only, never the page: on a phone the list sits below the board.
    const list = stepList.current;
    const item = activeStep.current;
    if (!list || !item) return;
    // The list is positioned, so offsetTop is measured from its top.
    const top = item.offsetTop;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + item.offsetHeight - list.clientHeight;
  }, [frame]);

  const onKey = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT') return;
    if (event.key === 'ArrowRight') goTo(frame + 1);
    else if (event.key === 'ArrowLeft') goTo(frame - 1);
    else if (event.key === 'Home') goTo(0);
    else if (event.key === 'End') goTo(last);
    else return;
    event.preventDefault();
    setPlaying(false);
  };

  const date = new Date(record.finishedAt);
  const dateText = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  if (!view) {
    return (
      <div className={styles.root}>
        <div className={styles.missing}>
          <button type="button" className={styles.back} onClick={() => { playClick(); onBack(); }}>
            <span aria-hidden="true">{'<-'}</span> Back
          </button>
          <h1 ref={heading} tabIndex={-1} className={styles.title}>Replay</h1>
          <p className={styles.lede}>This replay cannot be played in this version of the game.</p>
        </div>
      </div>
    );
  }

  const seat = record.seat;
  const showAll = revealAll || !seat;
  const state = showAll || !view.seatFrames ? view.frames[frame] : view.seatFrames[frame];
  const steps = showAll ? view.fullSteps : view.steps;
  const bottom: Color = seat ?? 'white';
  const orientation = flipped ? other(bottom) : bottom;
  const current = frame > 0 ? steps[frame - 1] : null;
  const end = view.frames[last];
  const top = other(orientation);
  const atEnd = frame >= last;
  // Timed games keep each side's clock after every action; older replays have none.
  const clocks = clockAt(record, frame);

  const press = (fn: () => void) => () => {
    playClick();
    fn();
  };

  return (
    <div className={styles.root} onKeyDown={onKey}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={press(onBack)}>
          <span aria-hidden="true">{'<-'}</span> Back
        </button>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>Replay</h1>
        <p className={styles.result}>{resultLine(record, end)}</p>
        <p className={styles.meta}>
          {record.players.white} (White) vs {record.players.black} (Black)
          {dateText ? ` · ${dateText}` : ''}
        </p>
        {view.olderRules.length > 0 && (
          <p className={styles.meta}>Played under older rules for {view.olderRules.join(', ')}. It plays back the way it was played.</p>
        )}
      </header>

      <div className={styles.layout}>
        <section className={styles.boardSide} aria-label="Board">
          <p className={styles.playerTop}>
            {record.players[top]}
            {clocks && <span className={styles.clock}><span className={styles.srOnly}>, clock </span>{formatClock(clocks[top])}</span>}
          </p>
          <div className={styles.boardBox}>
            <Board
              state={state}
              orientation={orientation}
              controlColor={seat ?? undefined}
              readOnly
              silent
              seeAll={showAll}
              showLegalMoves={false}
              showCoordinates={showCoordinates}
              board3d={board3d}
              skins={skins}
            />
          </div>
          <p className={styles.playerBottom}>
            {record.players[orientation]}
            {clocks && <span className={styles.clock}><span className={styles.srOnly}>, clock </span>{formatClock(clocks[orientation])}</span>}
          </p>

          <div className={styles.caption} aria-live="polite">
            {current ? (
              <>
                <span className={styles.captionMove}>
                  {current.moveNumber}. {current.side ? `${record.players[current.side]}: ` : ''}
                  {current.label}
                </span>
                {current.events.map((line, i) => (
                  <span key={i} className={styles.captionEvent}>{line}</span>
                ))}
              </>
            ) : (
              <span className={styles.captionMove}>Start position</span>
            )}
          </div>

          <div className={styles.controls} role="group" aria-label="Replay controls">
            <button type="button" className={styles.control} onClick={press(() => { setPlaying(false); goTo(0); })} disabled={frame === 0} aria-label="Jump to start">
              <span aria-hidden="true">{'|<'}</span>
            </button>
            <button type="button" className={styles.control} onClick={press(() => { setPlaying(false); goTo(frame - 1); })} disabled={frame === 0} aria-label="Step back">
              <span aria-hidden="true">{'<'}</span>
            </button>
            <button
              type="button"
              className={`${styles.control} ${styles.play}`}
              onClick={press(() => {
                if (playing) setPlaying(false);
                else {
                  if (atEnd) goTo(0);
                  setPlaying(true);
                }
              })}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className={styles.control} onClick={press(() => { setPlaying(false); goTo(frame + 1); })} disabled={atEnd} aria-label="Step forward">
              <span aria-hidden="true">{'>'}</span>
            </button>
            <button type="button" className={styles.control} onClick={press(() => { setPlaying(false); goTo(last); })} disabled={atEnd} aria-label="Jump to end">
              <span aria-hidden="true">{'>|'}</span>
            </button>
          </div>

          <label className={styles.scrub}>
            <span className={styles.srOnly}>Step</span>
            <input
              type="range"
              min={0}
              max={last}
              value={frame}
              onChange={event => {
                setPlaying(false);
                goTo(Number(event.target.value));
              }}
            />
            <span className={styles.count}>
              {frame} / {last}
            </span>
          </label>

          <div className={styles.options}>
            <button
              type="button"
              className={styles.option}
              onClick={press(() => setSpeed(i => (i + 1) % REPLAY_SPEEDS.length))}
              aria-label={`Speed ${REPLAY_SPEEDS[speed].label}. Tap to change.`}
            >
              Speed {REPLAY_SPEEDS[speed].label}
            </button>
            <button type="button" className={styles.option} onClick={press(() => setFlipped(on => !on))} aria-pressed={flipped}>
              Flip board
            </button>
            {seat && (
              <button type="button" className={styles.option} onClick={press(() => setRevealAll(on => !on))} aria-pressed={revealAll}>
                {revealAll ? 'Show my view' : 'Reveal all'}
              </button>
            )}
            <button
              type="button"
              className={styles.option}
              disabled={sharing !== null}
              onClick={press(() => {
                setSharing('link');
                void shareReplay(record)
                  .then(done => setShareNote(linkShareNote(done)))
                  .finally(() => setSharing(null));
              })}
            >
              {sharing === 'link' ? 'Sharing...' : 'Share link'}
            </button>
            <button
              type="button"
              className={styles.option}
              disabled={sharing !== null}
              onClick={press(() => {
                setSharing('discord');
                void shareToDiscord(record, end)
                  .then(done => setShareNote(discordShareNote(done)))
                  .finally(() => setSharing(null));
              })}
            >
              {sharing === 'discord' ? 'Sharing...' : 'Share to Discord'}
            </button>
          </div>
          <p className={styles.hint} role="status">{shareNote}</p>
          {seat && (
            <p className={styles.hint}>
              {revealAll ? 'Showing every piece and move.' : 'Showing what you could see during the game.'}
            </p>
          )}
        </section>

        <section className={styles.listSide} aria-label="Moves">
          <h2 className={styles.listTitle}>Moves</h2>
          <ol ref={stepList} className={styles.steps}>
            <li>
              <button
                type="button"
                ref={frame === 0 ? activeStep : undefined}
                className={`${styles.step} ${frame === 0 ? styles.stepActive : ''}`}
                aria-current={frame === 0 ? 'step' : undefined}
                onClick={() => { setPlaying(false); goTo(0); }}
              >
                Start
              </button>
            </li>
            {steps.map(step => (
              <li key={step.frame}>
                <button
                  type="button"
                  ref={frame === step.frame ? activeStep : undefined}
                  className={`${styles.step} ${frame === step.frame ? styles.stepActive : ''}`}
                  aria-current={frame === step.frame ? 'step' : undefined}
                  onClick={() => { setPlaying(false); goTo(step.frame); }}
                >
                  <span className={styles.stepNumber}>
                    {step.moveNumber}
                    {step.side === 'black' ? '...' : '.'}
                  </span>
                  <span className={styles.stepLabel}>{step.label}</span>
                  {step.events.length > 0 && <span className={styles.stepEvent} title={step.events.join(' ')}>card</span>}
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
