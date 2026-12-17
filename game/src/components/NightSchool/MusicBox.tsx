import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Music2, Play, Square } from 'lucide-react';
import { keyboard, pluck } from './bells';
import { Carillon } from './Carillon';
import { finale, parts, slips, type Study } from './score';
import { playKey, type Song } from './tune';
import styles from './MusicBox.module.css';

// Keys in Coach's order. A longer gap lets the wooden comb ring at line ends.
const scores: Record<Song, [key: number, beats: number, bass?: number][]> = {
  midnight: [
    [0, 2, 0],
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 3, 4],
    [2, 1],
    [4, 1],
    [3, 1],
    [0, 2, 2],
    [1, 2],
    [3, 2],
    [0, 4, 0],
  ],
  echo: [
    [4, 1, 4],
    [3, 1],
    [2, 1],
    [1, 2],
    [0, 1, 4],
    [4, 1],
    [2, 1],
    [4, 1],
    [0, 1, 1],
    [3, 1],
    [1, 1],
    [2, 2, 2],
    [4, 4, 4],
  ],
};

interface Props {
  found: ReadonlySet<string>;
  returning: boolean;
  autoplay: boolean;
  onPlay: (study: Study) => void;
}

export function MusicBox({ found, returning, autoplay, onPlay }: Props) {
  const id = useId();
  const latch = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(returning);
  const [phrase, setPhrase] = useState<string[]>([]);
  const [last, setLast] = useState('');
  const [song, setSong] = useState<Song | null>(autoplay ? 'midnight' : null);
  const [echo, setEcho] = useState(false);
  const [heard, setHeard] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const songs = parts.filter((study) => found.has(study.puzzle.id));
  const complete = songs.length === parts.length;
  const finished = found.has(finale.puzzle.id);

  useEffect(() => {
    if (!open) return;
    if (returning) latch.current?.focus({ preventScroll: true });
    latch.current?.scrollIntoView({ block: 'start' });
  }, [open, returning]);

  useEffect(() => {
    if (!song) return;
    const stop = () => {
      setSong(null);
      setLast('');
    };
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    let beat = 0;
    const timers = scores[song].map(([index, beats, bass], i) => {
      const start = beat * (song === 'midnight' ? 210 : 175);
      beat += beats;
      return window.setTimeout(() => {
        if (document.hidden) return stop();
        if (!i) {
          setHeard(true);
          window.dispatchEvent(new Event('pigeon:encore'));
        }
        const note = parts[index].note;
        setLast(note);
        pluck(note);
        if (bass !== undefined) pluck(parts[bass].note, 0.5);
      }, start);
    });
    timers.push(window.setTimeout(stop, beat * (song === 'midnight' ? 210 : 175)));
    return () => {
      document.removeEventListener('visibilitychange', hide);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [song]);

  function press(note: string) {
    if (song) return;
    pluck(note);
    const next = playKey(phrase, note, finished);
    setLast(note);
    setPhrase(next.complete ? [] : next.phrase);
    if (next.complete) {
      if (finished) {
        setEcho(next.echo);
        setSong(next.echo ? 'echo' : 'midnight');
      } else setUnlocked(true);
    }
  }

  function toggleSong() {
    setLast('');
    setPhrase([]);
    setSong(song ? null : echo ? 'echo' : 'midnight');
  }

  const message = song
    ? song === 'echo'
      ? 'The Answering Roof · Duet'
      : 'Midnight at the Bandstand'
    : finished
      ? echo
        ? 'The roof answered. Play from I for the first tune.'
        : 'Every tune has an echo. Try it backwards.'
      : unlocked
        ? 'A sixth score slid out beneath the keys.'
        : last && !phrase.length
          ? 'A stray note. Begin again at I.'
          : phrase.length
            ? phrase.length + ' of 5 notes · Next up, ' + slips[phrase.length].number
            : 'Play the saved squares on the brass keys, I to V.';

  return (
    <div className={styles.case}>
      <button
        ref={latch}
        className={styles.latch}
        type="button"
        aria-controls={id}
        aria-expanded={open}
        onClick={() => {
          if (song) toggleSong();
          setOpen(!open);
        }}
      >
        <Music2 size={20} aria-hidden />
        <strong>Night School</strong>
        <span>{finished ? 'Encore' : songs.length + '/5'}</span>
        <ChevronDown size={18} aria-hidden />
      </button>
      <div hidden={!open} id={id}>
        <div className={styles.content}>
          {complete && (
            <div className={styles.instrument}>
              <Carillon
                playing={!!song}
                echo={echo}
                keyIndex={keyboard.findIndex((item) => item.note === last)}
              />
              <div className={styles.keys} role="group" aria-label="Music box keys">
                {keyboard.map(({ note }) => (
                  <button
                    key={note}
                    type="button"
                    aria-label={note}
                    aria-disabled={!!song}
                    data-ringing={last === note || undefined}
                    onClick={() => press(note)}
                  >
                    {note}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className={styles.desk}>
            <div
              className={styles.tickets}
              role="group"
              aria-label="Saved notes in order. Select a square to replay that puzzle."
            >
              {parts.map((study, i) => {
                const number = slips[i].number;
                return found.has(study.puzzle.id) ? (
                  <button
                    key={number}
                    type="button"
                    title={study.puzzle.title}
                    aria-label={number + ' · ' + study.note + ' · Replay ' + study.puzzle.title}
                    data-sounded={phrase.includes(study.note) || undefined}
                    onClick={() => onPlay(study)}
                  >
                    <span>{number}</span>
                    {study.note}
                  </button>
                ) : (
                  <span key={number} aria-label={number + ' missing'}>
                    <span>{number}</span>–
                  </span>
                );
              })}
            </div>
            {complete ? (
              <>
                <p role="status">{message}</p>
                {finished && (
                  <button className={'park-main ' + styles.action} type="button" onClick={toggleSong}>
                    {song ? <Square size={16} aria-hidden /> : <Play size={16} aria-hidden />}
                    {song ? 'Stop' : 'Play encore'}
                  </button>
                )}
                {(unlocked || finished) && (
                  <button
                    className={(finished ? 'park-quiet ' : 'park-main ') + styles.action}
                    type="button"
                    onClick={() => onPlay(finale)}
                  >
                    {finished ? 'Replay finale' : 'Play finale'}
                  </button>
                )}
              </>
            ) : (
              <p>
                Tap the moon on Coach’s portrait in each Learn tab. Add each word as a puzzle code and win all
                five notes to wind the music box.
              </p>
            )}
            <small>
              {heard
                ? 'Look in Lost & Found under More in the park.'
                : 'Tap a saved note to replay its puzzle.'}
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
