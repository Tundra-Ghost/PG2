import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, Check, Crown, Feather, KeyRound, Lightbulb, RotateCw } from 'lucide-react';
import type { WorkshopProps } from './Tag';
import { advance, evidence, marks, nudge, pins, printTag } from './ledger';
import { Press, type Pull } from './Press';
import { tide, stitch, type Scene } from './Tide';
import { prefersCalm } from '../../../settings';
import s from './Workshop.module.css';

const Harbour = lazy(() =>
  import('./Harbour').catch(() => ({
    default: ({ leave }: WorkshopProps & { cue: (scene: Scene) => void }) => (
      <div className={s.bench}>
        <p role="alert">The crossing couldn’t load. Reconnect and reopen the game to try again.</p>
        <button type="button" onClick={leave}>
          Return to the Journal
        </button>
      </div>
    ),
  })),
);
const icons = [Feather, KeyRound, Bell, Crown];
function WorkshopBench({ book, settings, mark, follow }: WorkshopProps & { follow: () => void }) {
  const [pull, move] = useState<Pull>(book.solved ? 'open' : 'rest');
  const [light, illuminate] = useState(book.solved ? 4 : 0);
  const [start, turn] = useState(0);
  const [clue, hint] = useState(false);
  const [failures, tally] = useState(0);
  const [calm] = useState(prefersCalm);
  const timer = useRef(0);
  const busy = pull === 'rolling' || pull === 'unfold';
  const next = useRef<HTMLButtonElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    if (pull === 'open' && start) next.current?.focus({ preventScroll: true });
  }, [pull, start]);
  function crank() {
    if (busy || book.solved) return;
    const matches = pins(book);
    const win = matches === 4;
    move(win ? 'unfold' : 'rolling');
    illuminate(0);
    turn(performance.now());
    hint(false);
    stitch('roll');
    // Stamp a correct setting immediately. No progress loss if the player
    // closes the lid, switches apps or reloads during the paper animation.
    if (win) mark(printTag(book));
    timer.current = window.setTimeout(
      () => {
        illuminate(matches);
        if (win) {
          stitch('unfold');
          move('open');
        } else {
          stitch('snag', matches);
          move('jam');
          tally((n) => n + 1);
        }
      },
      calm ? 170 : win ? 2250 : 840,
    );
  }
  const text =
    pull === 'jam'
      ? `${light} of 4 in the right place. ${light === 0 ? 'Try different neighbors.' : 'Check the order.'}`
      : pull === 'rolling'
        ? 'Checking the stitches…'
        : pull === 'unfold'
          ? 'The wheel is turning backward…'
          : clue
            ? nudge(book)
            : 'Tap each wheel to change its mark.';
  return (
    <div className={s.bench}>
      <div className={s.machine}>
        <div className={s.mast}>
          <small>Under the bandstand</small>
          <h1>{pull === 'open' ? 'A paper passenger' : 'The lost ticket'}</h1>
        </div>
        <Press pull={pull} pins={light} calm={calm} clock={start} settings={settings} />
        <div className={s.plate} aria-hidden>
          Municipal steam works · No. {String(book.key + 1).padStart(2, '0')}
        </div>
      </div>
      {pull === 'open' ? (
        <div className={s.paper}>
          <small>Return to sender · 00:01</small>
          <h2>Special delivery</h2>
          <p>A paper pigeon shakes out its wings. Its chest bears the black stamp of a rook.</p>
          <blockquote>
            “I think you took me a few turns ago. Would you mind terribly taking me home?”
          </blockquote>
          <p>Below the rollers, a staircase leads down to the water.</p>
          <button type="button" className={s.go} ref={next} onClick={follow}>
            {book.passed ? 'Return to the ferry' : 'Follow the rook'} <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      ) : (
        <div className={s.card}>
          <div className={s.paper}>
            <small>Reverse · Instructions in blue ink</small>
            <h2>The night shift</h2>
            <ol>
              {evidence(book.key).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          </div>
          <div className={s.dials} role="group" aria-label="Punch order, left to right">
            {book.dials.map((value, i) => {
              const Icon = icons[value];
              return (
                <button
                  key={i}
                  type="button"
                  aria-disabled={busy}
                  aria-label={
                    'Wheel ' + (i + 1) + ', ' + marks[value] + '. Change to ' + marks[(value + 1) % 4]
                  }
                  onClick={() => {
                    if (busy) return;
                    stitch('dial', (value + 1) % 4);
                    mark(advance(book, i));
                    move('rest');
                    illuminate(0);
                    hint(false);
                  }}
                >
                  <small>{i + 1}</small>
                  <Icon size={28} aria-hidden />
                  <b>{marks[value]}</b>
                </button>
              );
            })}
          </div>
          <div className={s.answer} role="status" aria-live="polite">
            {text}
          </div>
          <div className={s.actions}>
            <button
              type="button"
              disabled={busy}
              aria-pressed={clue}
              onClick={() => {
                hint(!clue);
                move('rest');
                stitch('turn');
              }}
            >
              <Lightbulb size={17} aria-hidden /> {failures > 1 ? 'Get help' : 'Hint'}
            </button>
            <button className={s.go} type="button" aria-disabled={busy} onClick={crank}>
              {pull === 'unfold' ? <Check size={20} aria-hidden /> : <RotateCw size={18} aria-hidden />} Pull
              handle
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Workshop(props: WorkshopProps) {
  const orchestra = useRef<ReturnType<typeof tide> | undefined>(undefined);
  const [scene, cue] = useState<Scene>('workshop');
  useEffect(() => {
    const group = tide();
    orchestra.current = group;
    return () => group.dispose();
  }, []);
  useEffect(() => {
    orchestra.current?.conduct(scene);
  }, [scene]);
  return scene === 'workshop' ? (
    <WorkshopBench
      {...props}
      follow={() => {
        stitch('turn');
        cue('ferry');
      }}
    />
  ) : (
    <Suspense fallback={<p role="status">Opening the sluice…</p>}>
      <Harbour {...props} cue={cue} />
    </Suspense>
  );
}
