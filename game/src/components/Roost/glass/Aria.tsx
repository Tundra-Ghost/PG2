import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Lightbulb,
  Music2,
  Play,
  RotateCcw,
  Square,
  Undo2,
  X,
} from 'lucide-react';
import { discover } from '../../NightLine/finds';
import { lowerMusicForSolo } from '../../../music';
import { getSoundOptions, playPageTurn } from '../../../sound';
import { prefersCalm, type AppSettings } from '../../../settings';
import { districtStyle } from '../ArenaArt';
import { scout } from '../ArenaScout';
import { act, moves } from '../battle';
import { square } from '../scouting';
import type { Battle } from '../types';
import { playAria, playPane } from './AriaAudio';
import { GlassWindow } from './GlassWindow';
import { etude, etudes, failure, result, solution } from './etudes';
import { mend, trail, windows } from './ledger';
import s from './Aria.module.css';

const Arena = lazy(() => import('../Arena'));
const pitches = ['A four', 'C five', 'F five', 'E five', 'C sharp five', 'D five'];
const names = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];

// Each repair changes the view of the skyline. Give every note its own
// short line so a player who returns after days can pick up the thread.
const story = [
  'The choir fled when the bells froze. Pip taps a shard of glass. A bird answers.',
  'One light in the park. The answer comes again, from the wrong side of the glass.',
  'A second outline settles on the wire beside the first. Neither leaves a footprint in the snow.',
  'Pip recognises the tune. The choir used to sing it when a bird came home too late for supper.',
  'Four little shadows in the glass. They have been keeping watch all winter.',
  'An empty perch. One last piece of glass, wrapped in a slip of paper that reads “For whoever stays behind.”',
  'Six notes, six lights. The window was a score. Play it for the birds still out in the cold.',
];
const ending = 'At first light a thousand birds answer. A choir pin glints on the sill.';

type Props = {
  settings: AppSettings;
  sound: (b: Battle, calm: boolean) => void;
  close: () => void;
};

export default function Aria({ settings, sound, close }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [lit, restore] = useState(() => windows(trail()));
  const [index, choose] = useState<number>();
  const [pulse, light] = useState<number>();
  const [progress, progressTo] = useState<number>();
  const [heard, finish] = useState(false);
  const stop = useRef<() => void>();
  const calm = settings.reduceMotion || prefersCalm();
  const performing = progress !== undefined;
  function silence() {
    stop.current?.();
    stop.current = undefined;
    light(undefined);
    progressTo(undefined);
  }
  useLayoutEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    const hide = () => {
      if (document.hidden) silence();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stop.current?.();
      modal.close();
    };
  }, []);
  useLayoutEffect(() => {
    const modal = ref.current!;
    modal.scrollTop = 0;
    modal.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [index]);
  function note(i: number) {
    silence();
    light(i);
    const end = playPane(i);
    const timer = window.setTimeout(() => light(undefined), 930);
    stop.current = () => {
      window.clearTimeout(timer);
      end();
    };
  }
  function perform() {
    silence();
    const opts = getSoundOptions();
    const release = opts.sfxEnabled && opts.sfxVolume > 0 ? lowerMusicForSolo() : () => {};
    const start = performance.now();
    progressTo(0);
    const end = playAria(light);
    let timer = 0;
    function beat() {
      const t = (performance.now() - start) / 12000;
      if (t >= 1) {
        silence();
        discover('aria');
        finish(true);
      } else {
        progressTo(t);
        timer = window.setTimeout(beat, calm ? 120 : 33);
      }
    }
    timer = window.setTimeout(beat, 33);
    stop.current = () => {
      window.clearTimeout(timer);
      end();
      release();
    };
  }
  function enter(i: number | undefined) {
    silence();
    playPageTurn();
    choose(i);
  }
  function leave() {
    if (performing) silence();
    else if (index !== undefined) enter(undefined);
    else close();
  }
  return (
    <dialog
      ref={ref}
      aria-label="The Glass Aria"
      className={s.gallery}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        leave();
      }}
    >
      {index === undefined ? (
        <div className={s.room}>
          <div className={s.window}>
            <GlassWindow lit={lit} pulse={pulse} progress={progress} calm={calm} />
            {pitches.slice(0, lit).map((pitch, i) => (
              <button
                key={pitch}
                type="button"
                onClick={() => note(i)}
                style={{
                  left: 50 + 33 * Math.sin((Math.PI * i) / 3) + '%',
                  top: 50 - 33 * Math.cos((Math.PI * i) / 3) + '%',
                }}
                className={s.note}
                disabled={performing}
                aria-label={'Play ' + names[i] + ' · ' + pitch}
                data-active={pulse === i}
              >
                <Music2 aria-hidden size={18} />
              </button>
            ))}
          </div>
          <div className={s.score}>
            <div className={s.top}>
              <small>Choir loft · {lit} / 6</small>
              <button type="button" onClick={close} aria-label="Close the gallery">
                <X size={20} />
              </button>
            </div>
            <h2 tabIndex={-1}>The Glass Aria</h2>
            <p aria-live="polite">{heard ? ending : story[lit]}</p>
            <div className={s.keys}>
              {etudes.map(({ title }, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={i > lit || performing}
                  aria-label={
                    i < lit ? 'Replay ' + title : i === lit ? 'Begin ' + title : 'Locked pane ' + (i + 1)
                  }
                  data-lit={i < lit}
                  aria-current={lit === i ? 'step' : undefined}
                  title={title}
                  onClick={() => enter(i)}
                >
                  {i < lit ? <Check size={17} /> : i + 1}
                </button>
              ))}
            </div>
            {lit < 6 ? (
              <button type="button" className={s.main} onClick={() => enter(lit)}>
                {etudes[lit].title}
                <ArrowRight size={19} />
              </button>
            ) : (
              <button type="button" className={s.main} onClick={performing ? silence : perform}>
                {performing ? (
                  <>
                    <Square size={17} />
                    Stop performance
                  </>
                ) : (
                  <>
                    <Play size={18} />
                    {heard ? 'Play again' : 'Play the aria'}
                  </>
                )}
              </button>
            )}
            {performing ? (
              <progress aria-label="Performance" value={progress} max={1} />
            ) : (
              <span>
                {heard ? 'Choir pin · Lost property' : lit ? 'Play a lit note or revisit a puzzle.' : 'Solve a puzzle to light each pane.'}
              </span>
            )}
          </div>
        </div>
      ) : (
        <Rehearsal
          key={index}
          index={index}
          settings={settings}
          sound={sound}
          close={() => enter(undefined)}
          next={() => enter(index === 5 ? undefined : index + 1)}
          win={() => {
            restore(windows(mend(index)));
            note(index);
          }}
        />
      )}
    </dialog>
  );
}

type PuzzleProps = Props & { index: number; win: () => void; next: () => void };
function Rehearsal({ index, settings, sound, close, next, win }: PuzzleProps) {
  const { title, objective, hint } = etudes[index];
  const [frames, set] = useState(() => [etude(index)]);
  const b = frames[frames.length - 1];
  const [from, pick] = useState<number | null>(null);
  const [to, preview] = useState<number | null>(null);
  const [clue, more] = useState<'hint' | 'move' | 'stuck'>();
  const state = result(index, b);
  const ready = state === 'playing';
  const won = state === 'won';
  const legal = from === null ? [] : moves(b, from);
  const { forecasts, risk } = useMemo(
    () => scout(b, from, (after) => failure(index, after)),
    [b, from, index],
  );
  const path = to !== null && from !== null ? square(b, from) + ' → ' + square(b, to) : '';
  const line = to !== null ? forecasts[to]?.summary : '';
  const miss = to !== null && forecasts[to]?.terminal;
  const controls = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!controls.current?.closest('dialog')?.contains(document.activeElement))
      controls.current
        ?.querySelector<HTMLButtonElement>('button:not(:disabled)')
        ?.focus({ preventScroll: true });
  }, [state, from, to]);
  function reset(stack: Battle[]) {
    more(undefined);
    set(stack);
    pick(null);
    preview(null);
  }
  function commit() {
    if (!ready || from === null || to === null || !legal.includes(to)) return;
    const after = act(b, from, to);
    if (after === b) return;
    sound(after, settings.reduceMotion || prefersCalm());
    reset([...frames, after]);
    if (result(index, after) === 'won') win();
  }
  function tap(at: number) {
    if (!ready) return;
    if (legal.includes(at)) {
      if (to === at) commit();
      else preview(at);
      return;
    }
    preview(null);
    more(undefined);
    pick(at !== from && b.units.some((u) => !u.enemy && u.at === at) ? at : null);
  }
  function nudge() {
    if (!clue) {
      preview(null);
      more('hint');
      return;
    }
    const step = solution(index, b)?.[0];
    if (!step) {
      preview(null);
      more('stuck');
      return;
    }
    pick(step[0]);
    preview(step[1]);
    more('move');
  }
  const message = won
    ? 'The glass rings true. No allies lost.'
    : state === 'lost'
      ? failure(index, b) || 'Out of moves. Try a different opening.'
      : path
        ? path + ' · ' + (line || 'Ready to play')
        : clue === 'stuck'
          ? 'No solution from here. Undo a move or restart.'
          : clue === 'hint'
            ? hint
            : from !== null
              ? 'Choose a lit square to preview. Tap it again to play.'
              : 'Tap an ally, then a destination. You can undo any move.';
  return (
    <div className={s.puzzle} style={districtStyle(b.spec.district)}>
      <div className={s.brief}>
        <div className={s.top}>
          <button type="button" onClick={close} aria-label="Back to the window">
            <ArrowLeft size={20} />
          </button>
          <small>Pane {index + 1} / 6</small>
          <span>
            {b.meter}% chaos{b.charged ? ' · Live pawns' : ''}
          </span>
        </div>
        <h2 tabIndex={-1}>{title}</h2>
        <p>
          <b>Clear the rivals. Lose no allies.</b> {objective}
        </p>
      </div>
      <div className={s.board} aria-disabled={!ready} role="group" aria-label="Puzzle board">
        <Suspense fallback={<p role="status">Setting the board…</p>}>
          <Arena
            battle={b}
            settings={settings}
            selected={from}
            legal={legal}
            tilt={35}
            onPick={tap}
            forecasts={forecasts}
            risk={from !== null ? risk : undefined}
            preview={to}
          />
        </Suspense>
      </div>
      <div ref={controls} className={s.actions}>
        <div className={s.status} data-state={miss ? 'lost' : state} role="status">
          <strong>
            {won
              ? 'Pane restored'
              : miss
                ? 'Puzzle would fail'
                : ready
                  ? 'Move ' + frames.length
                  : 'Try another line'}
          </strong>
          <p>{message}</p>
        </div>
        <div className={s.tools}>
          {path ? (
            <button
              onClick={() => {
                preview(null);
                more(undefined);
              }}
            >
              Cancel
            </button>
          ) : (
            <button onClick={() => reset(frames.slice(0, -1))} disabled={frames.length === 1}>
              <Undo2 size={16} /> Undo
            </button>
          )}
          {won ? (
            <button className={s.main} onClick={next}>
              {index === 5 ? 'Return to the window' : 'Next puzzle'}
              <ArrowRight size={18} />
            </button>
          ) : path ? (
            <button className={s.main} onClick={commit}>
              <Play size={16} /> Play {path}
            </button>
          ) : (
            <>
              <button onClick={() => reset([frames[0]])}>
                <RotateCcw size={16} /> Reset
              </button>
              {ready && (
                <button onClick={nudge} disabled={clue === 'stuck'}>
                  {clue ? (
                    <>
                      <Eye size={16} /> Show move
                    </>
                  ) : (
                    <>
                      <Lightbulb size={16} /> Hint
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
