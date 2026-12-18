import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useHoldResultMoment } from '../components/GameStatus/resultHold';
import { STREAK_GOAL } from '../gameCoreLite';
import { prefersCalm } from '../settings';
import { INCOMING_TEXT, RESULT_TAP_GUARD_MS, SKIP_AFTER_MS } from './streakText';
import { RollMark } from './RollMark';
import { flourish } from './figures';
import { beatAt, fadeMs, finishAt } from './finale';
import { warmClock } from './clockLoader';
import s from './Flourish.module.css';

function Dial({ zero }: { zero: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const screen = ref.current;
    if (!screen) return;
    const pending = warmClock();
    if (!pending) return;
    let disposed = false;
    let frame = 0;
    let model: ReturnType<NonNullable<Awaited<typeof pending>>['breadClock']> | undefined;
    const stop = () => {
      cancelAnimationFrame(frame);
      model?.dispose();
      model = undefined;
    };
    const fallback = () => {
      setReady(false);
      stop();
    };
    screen.addEventListener('webglcontextlost', fallback);
    // Paint the enamel and first numeral before compiling any shaders.
    // Do not tie the count or the skip gate to the first 3D frame.
    void pending.then((lib) => {
      if (disposed || !lib) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => start(lib));
      });
    });
    function start(lib: NonNullable<Awaited<typeof pending>>) {
      try {
        if (!screen || disposed || document.hidden || performance.now() - zero > finishAt - 600) return;
        const side = Math.min(
          680,
          Math.max(296, Math.ceil(screen.clientWidth * Math.min(2, devicePixelRatio))),
        );
        screen.width = screen.height = side;
        model = lib.breadClock(screen);
        let last = -100;
        const animate = (now: number) => {
          if (!model || disposed) return;
          const elapsed = Math.max(0, now - zero);
          if (now - last > 1000 / 36) {
            try {
              model.render(Math.min(finishAt + fadeMs, elapsed));
            } catch {
              fallback();
              return;
            }
            last = now;
          }
          if (elapsed < finishAt + fadeMs) frame = requestAnimationFrame(animate);
        };
        animate(performance.now());
        if (model) setReady(true);
      } catch {
        if (!disposed) fallback();
      }
    }
    return () => {
      disposed = true;
      screen.removeEventListener('webglcontextlost', fallback);
      stop();
    };
  }, [zero]);
  return (
    <>
      {!ready && (
        <div className={s.enamel} aria-hidden>
          <div className={s.grain}>
            {Array.from({ length: 25 }, (_, i) => (
              <i key={i} style={{ transform: 'rotate(' + i * 14.4 + 'deg)' }} />
            ))}
          </div>
          <div className={s.medallion}>
            <RollMark size={32} />
          </div>
        </div>
      )}
      <canvas ref={ref} aria-hidden data-brass={ready || undefined} />
    </>
  );
}

const ledger = 'pigeon.finaleSeen';
function seen() {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(ledger) ?? '[]');
    if (Array.isArray(ids)) return ids.filter((x): x is string => typeof x === 'string').slice(-20);
  } catch {
    /* Session storage can be unavailable. */
  }
  return [];
}

/** Occupies the normal splash slot so the victory splash, achievement
 * toast and result controls cannot steal focus during the final count. */
export default function GrandFinish({ mine, id, onDone }: { mine: boolean; id: string; onDone: () => void }) {
  useHoldResultMoment();
  const [zero] = useState(() => performance.now());
  const [calm] = useState(prefersCalm);
  const [alreadySeen] = useState(() => seen().includes(id));
  const dialog = useRef<HTMLDialogElement>(null);
  const [skipped, setSkipped] = useState(false);
  const [beat, setBeat] = useState(() => beatAt(0));
  const done = useRef(onDone);
  done.current = onDone;
  const skip = useRef<(stamp: number) => void>(() => {});

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel || alreadySeen) {
      done.current();
      return;
    }
    panel.showModal();
    panel.focus({ preventScroll: true });
    try {
      sessionStorage.setItem(ledger, JSON.stringify([...new Set([...seen(), id])].slice(-20)));
    } catch {
      /* Gameplay never depends on storage. */
    }
    return () => panel.close();
  }, [id, alreadySeen]);

  useEffect(() => {
    if (alreadySeen) return;
    let timer = 0;
    let complete = false;
    let stopTick: (() => void) | undefined;
    let stopWhistle: (() => void) | undefined;
    let previous = 0;
    const hush = () => {
      stopTick?.();
      stopWhistle?.();
    };
    function finish() {
      if (complete) return;
      complete = true;
      window.clearTimeout(timer);
      hush();
      done.current();
    }
    skip.current = (stamp) => {
      // Delivered input can be older than the frame now on screen.
      const now = performance.now();
      const pressed = stamp > 0 && stamp <= now ? stamp : now;
      if (complete || pressed - zero < SKIP_AFTER_MS || now - zero >= finishAt) return;
      complete = true;
      hush();
      window.clearTimeout(timer);
      setSkipped(true);
      setBeat(beatAt(finishAt + fadeMs));
      timer = window.setTimeout(() => done.current(), RESULT_TAP_GUARD_MS);
    };
    function step() {
      const ms = performance.now() - zero;
      const next = beatAt(ms);
      if (next.phase === 'end' || document.hidden) {
        finish();
        return;
      }
      setBeat(next);
      if (next.phase === 'bloom' && previous > 0) {
        hush();
        flourish('boom');
      }
      if (next.count && next.count !== previous) {
        if (!previous) stopWhistle = flourish('siren');
        stopTick = flourish('tick', next.count);
      }
      previous = next.count;
      const until =
        next.phase === 'count'
          ? Math.floor(ms / 1000) * 1000 + 1000
          : next.phase === 'bloom'
            ? finishAt + fadeMs
            : finishAt + fadeMs + RESULT_TAP_GUARD_MS;
      timer = window.setTimeout(step, Math.max(1, Math.ceil(until - ms)));
    }
    const hide = () => {
      if (document.hidden) finish();
    };
    document.addEventListener('visibilitychange', hide);
    timer = window.setTimeout(step, 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
      hush();
    };
  }, [zero, alreadySeen]);

  if (alreadySeen) return null;
  return createPortal(
    <dialog
      ref={dialog}
      className={s.stage}
      aria-labelledby="finish-banner"
      data-finish={beat.phase}
      data-mine={mine}
      data-still={calm || skipped}
      onClick={(e) => skip.current(e.timeStamp)}
      onCancel={(e) => {
        e.preventDefault();
        skip.current(e.timeStamp);
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (['Escape', ' ', 'Enter'].includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) skip.current(e.timeStamp);
        }
      }}
    >
      {!calm && !skipped && (
        <div className={s.drift} aria-hidden>
          {Array.from({ length: 28 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 37 + 9) % 100) + '%',
                animationDuration: 3300 + (i % 6) * 275 + 'ms',
                animationDelay: -((i * 793) % 4800) + 'ms',
              }}
            />
          ))}
        </div>
      )}
      <div className={s.plate}>
        <div className={s.ribbon}>
          <span>{STREAK_GOAL} captures in a row</span>
          <h2 id="finish-banner">{INCOMING_TEXT}</h2>
        </div>
        <div className={s.clock}>
          <Dial zero={zero} />
          <span className={s.number} role="timer" aria-live="polite">
            {beat.count || ''}
          </span>
        </div>
        <button type="button" aria-disabled={!beat.canSkip} className={s.skip}>
          {beat.canSkip ? 'Tap to skip' : 'Match decided'}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
