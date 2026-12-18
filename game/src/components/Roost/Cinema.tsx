import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Pause,
  Play,
  RotateCcw,
  LogOut,
  BookOpen,
  Gauge,
  Feather,
  StepForward,
} from 'lucide-react';
import { screenplay, type Sequence } from './Screenplay';
import { FilmPreference, skipFamiliar } from './FilmPreference';
import { blocking, readingKey } from './CinemaCues';
import { Projection } from './Projection';
import { Portrait } from './Cast';
import { momentSound } from './MomentAudio';
import { voiceTrack } from './CastVoice';
import { heroes, districts } from './lore';
import { cinemaMusic, stopCinema } from './audio';
import { districtStyle } from './ArenaArt';
import { prefersCalm } from '../../settings';
import type { createDirector } from './CinemaStage';
import s from './Cinema.module.css';

export const scenes = Object.entries(screenplay).map(([id, seq]) => ({ id, title: seq.title }));
type Props = {
  scene: string;
  // Optional side stories share the director without entering the campaign gallery.
  sequence?: Sequence;
  hero: number;
  onDone: (reading?: string) => void;
  onBeat: (beat: number) => void;
  beat: number;
  paused: boolean;
  onExit?: () => void;
  history?: string[];
};

function name(id: number) {
  return id < 0 ? '' : id < 8 ? heroes[id][0] : districts[id - 8][1];
}

// The theatre preference lasts across consecutive scenes, independently of
// campaign saves and journal playback. Timelines always resume on a whole line.
let autoAdvance = true;
let playbackRate = 1;
export default function Cinema(props: Props) {
  const script = props.sequence ?? screenplay[props.scene];
  const reading = script && readingKey(props.scene, script, props.hero);
  // Lock the decision at entry. Changing the preference in the pause menu
  // affects future scenes, never the one currently playing or a resumed line.
  const [skip] = useState(
    () => !!reading && !props.sequence && !props.beat && !!props.history?.includes(reading) && skipFamiliar(),
  );
  const finished = useRef(false);
  useEffect(() => {
    if (skip && !props.paused && !finished.current) {
      finished.current = true;
      props.onDone(reading);
    }
  }, [skip, props.paused, props.onDone, reading]);
  if (skip) return null;
  const finish = () => props.onDone(reading);
  return script ? (
    <Playback key={props.scene} {...props} script={script} onDone={finish} />
  ) : (
    <button onClick={finish}>Continue</button>
  );
}

function Playback({
  script,
  history,
  scene,
  hero,
  paused,
  beat,
  onBeat,
  onDone,
  onExit,
}: Omit<Props, 'onDone'> & { script: Sequence; onDone: () => void }) {
  const cuts = useMemo(() => blocking(script, hero), [script, hero]);
  const index = cuts[beat] ? beat : 0;
  const cut = cuts[index],
    shot = cut.shot;
  const canvas = useRef<HTMLCanvasElement>(null);
  const theater = useRef<ReturnType<typeof createDirector>>(undefined);
  const transport = useRef({ cut, time: 0 });
  const progress = useRef<HTMLSpanElement>(null);
  const pauseDialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'waiting' | 'flat' | 'live'>('waiting');
  const [held, hold] = useState(false);
  const [auto, toggle] = useState(autoAdvance);
  const [rate, changeRate] = useState(playbackRate);
  const [log, showLog] = useState(false);
  const lastLine = useRef<HTMLButtonElement>(null);
  const duration = cuts[cuts.length - 1].start + cuts[cuts.length - 1].shot.seconds;
  const remaining = Math.ceil((duration - cut.start) / rate);
  const [take, retake] = useState(0);
  const final = index === cuts.length - 1;
  const stopped = paused || held || mode === 'waiting';
  const next = () => (final ? onDone() : onBeat(index + 1));
  const previous = () => {
    if (index > 0) onBeat(index - 1);
  };
  const latest = useRef({ next, previous, auto });
  latest.current = { next, previous, auto };
  const district = script.location;
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let live = true;
    const fallback = () => {
      if (live) setMode('flat');
    };
    const waiting = window.setTimeout(fallback, 4500);
    import('./CinemaStage')
      .then(({ createDirector }) => {
        if (!live) return;
        const director = createDirector(target, cuts, district, (ok) => {
          window.clearTimeout(waiting);
          if (live) setMode(ok ? 'live' : 'flat');
        });
        theater.current = director;
        if (!director) {
          window.clearTimeout(waiting);
          fallback();
        }
      })
      .catch(fallback);
    return () => {
      live = false;
      window.clearTimeout(waiting);
      theater.current?.dispose();
      theater.current = undefined;
    };
  }, [cuts, district]);

  useEffect(() => {
    // Let the old bed play until the first frame can actually take over.
    if (mode === 'waiting' && !paused) return;
    cinemaMusic(scene, district, hero, stopped, index, shot);
  }, [scene, district, hero, stopped, index, shot, mode, paused]);
  useEffect(() => () => stopCinema(), []);
  useEffect(() => {
    if (held) pauseDialog.current?.showModal();
    else {
      pauseDialog.current?.close();
      showLog(false);
    }
  }, [held]);
  useEffect(() => {
    if (log) lastLine.current?.scrollIntoView({ block: 'nearest' });
  }, [log]);

  useEffect(() => {
    const cursor = transport.current;
    if (cursor.cut !== cut) {
      cursor.cut = cut;
      cursor.time = 0;
    }
    const calm = prefersCalm();
    const paint = () => theater.current?.render(cut, cursor.time, calm);
    paint();
    if (stopped) return;
    const origin = performance.now() - (1000 * cursor.time) / rate;
    let request = 0,
      last = -Infinity;
    const hush = voiceTrack(cut.notes, cursor.time, calm ? 0 : cut.side, rate);
    const quiet = momentSound(shot.moment, shot.seconds, cursor.time, rate);
    const tick = (now: number) => {
      if (document.hidden) return;
      const t = Math.max(0, (now - origin) * 0.001 * rate);
      cursor.time = Math.min(t, shot.seconds);
      if (!calm && now - last >= 1000 / 28 && t <= shot.seconds) {
        paint();
        last = now;
      }
      if (progress.current)
        progress.current.style.transform = 'scaleX(' + (cut.start + cursor.time) / duration + ')';
      if (t >= shot.seconds) {
        if (latest.current.auto) latest.current.next();
        else if (!calm) paint();
        // Stop scheduling frames while the reader considers the last pose.
        return;
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      hush?.();
      quiet?.();
    };
  }, [cut, duration, mode, rate, shot, stopped, take]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || paused || held) return;
      if ((e.code === 'Space' || e.key === 'Enter') && e.target instanceof HTMLButtonElement) return;
      if (e.key === 'Escape' || e.code === 'Space') hold(true);
      else if (e.key === 'ArrowLeft') latest.current.previous();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') latest.current.next();
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [held, paused]);
  const replay = (line: number) => {
    hold(false);
    transport.current.time = 0;
    if (index === line) retake((n) => n + 1);
    else onBeat(line);
  };

  return (
    <section
      className={s.screen}
      style={districtStyle(district)}
      data-cinema={mode}
      data-moment={shot.moment}
      aria-label={script.title}
    >
      <header className={s.top}>
        <div className={s.title}>
          <small>{districts[district][0]}</small>
          <h2>{script.title}</h2>
        </div>
        <button type="button" title="Pause scene" aria-label="Pause scene" onClick={() => hold(true)}>
          <Pause size={19} />
        </button>
        <button type="button" className={s.skip} title="Skip scene" aria-label="Skip scene" onClick={onDone}>
          <ChevronsRight size={18} />
          Skip
        </button>
      </header>
      <div className={s.stage} aria-hidden="true" onClick={next}>
        {mode !== 'live' && (
          <div
            className={s.fallback}
            data-camera={shot.camera}
            data-company={cut.visible.length}
            data-side={cut.marks.indexOf(cut.visible[0])}
            data-show={!!cut.projection}
          >
            <Projection cut={cut} />
            {cut.visible.map((id) => (
              <div
                key={id}
                data-talk={id === cut.speaker}
                style={{
                  order: cut.marks.indexOf(id) === 1 ? 1 : 0,
                  transform:
                    cut.marks.length > 1 &&
                    cut.marks.indexOf(id) !== 2 &&
                    id >= 8 !== (cut.marks.indexOf(id) === 1)
                      ? 'scaleX(-1)'
                      : undefined,
                }}
              >
                <Portrait id={id} />
              </div>
            ))}
          </div>
        )}
        <canvas ref={canvas} style={{ opacity: mode === 'live' ? 1 : 0 }} />
        <div className={s.vignette} />
      </div>
      <footer className={s.lower}>
        <div className={s.subtitle} onClick={next} aria-live="polite" aria-atomic="true">
          <div className={s.speaker}>
            {cut.speaker >= 0 ? name(cut.speaker) : <Feather size={22} aria-hidden />}
          </div>
          <p className={cut.speaker < 0 ? s.description : undefined}>{shot.line}</p>
        </div>
        <div className={s.actions}>
          <button
            type="button"
            title="Previous line"
            aria-label="Previous line"
            disabled={!index}
            onClick={previous}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            aria-label="Automatic advance"
            aria-pressed={auto}
            title={auto ? 'Switch to manual advance' : 'Advance automatically'}
            onClick={() => {
              autoAdvance = !auto;
              toggle(!auto);
              if (!auto && transport.current.time >= shot.seconds) next();
            }}
          >
            {auto ? <Play size={16} /> : <StepForward size={16} />}
            {auto ? 'Auto' : 'Manual'}
          </button>
          <span className={s.count}>
            {index + 1} / {cuts.length}
          </span>
          <span className={s.progress}>
            <span ref={progress} />
          </span>
          <button type="button" className={s.next} onClick={next}>
            {final ? 'Finish' : 'Next'}
            <ChevronRight size={18} />
          </button>
        </div>
      </footer>
      <dialog
        ref={pauseDialog}
        className={s.dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (log) showLog(false);
          else hold(false);
        }}
        aria-label="Scene paused"
      >
        <small>
          Scene paused · {index + 1} / {cuts.length}
        </small>
        <h2>{script.title}</h2>
        {log ? (
          <>
            <p>Choose a line to play from there.</p>
            <div className={s.transcript} role="group" aria-label="Dialogue so far">
              {cuts.slice(0, index + 1).map((line) => (
                <button
                  type="button"
                  key={line.index}
                  ref={line === cut ? lastLine : null}
                  aria-current={line === cut ? 'step' : undefined}
                  onClick={() => replay(line.index)}
                >
                  <small>
                    {line.index + 1} · {name(line.speaker) || 'Scene'}
                  </small>
                  {line.shot.line}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => showLog(false)}>
              Back to pause menu
            </button>
          </>
        ) : (
          <>
            <button type="button" className={s.next} onClick={() => hold(false)}>
              <Play size={18} />
              Resume
            </button>
            <div className={s.pace} role="group" aria-label="Scene speed">
              <Gauge size={19} aria-hidden />
              {[1, 1.5, 2].map((speed) => (
                <button
                  key={speed}
                  type="button"
                  aria-pressed={rate === speed}
                  onClick={() => {
                    playbackRate = speed;
                    changeRate(speed);
                  }}
                >
                  {speed}×
                </button>
              ))}
            </div>
            <p>
              {auto ? 'Auto' : 'Manual'} ·{' '}
              {remaining < 60
                ? remaining + ' sec'
                : Math.floor(remaining / 60) + ' min ' + (remaining % 60) + ' sec'}{' '}
              from this line
            </p>
            <button type="button" onClick={() => showLog(true)}>
              <BookOpen size={18} /> Dialogue so far
            </button>
            <button type="button" onClick={() => replay(0)}>
              <RotateCcw size={18} />
              Replay scene
            </button>
            <button type="button" onClick={onDone}>
              <ChevronsRight size={19} />
              Skip scene
            </button>
            {history && <FilmPreference />}
            {onExit && (
              <button type="button" onClick={onExit}>
                <LogOut size={18} />
                Exit scene
              </button>
            )}
          </>
        )}
      </dialog>
    </section>
  );
}
