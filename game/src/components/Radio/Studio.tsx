import { useState, useEffect, type CSSProperties, useRef } from 'react';
import { ChevronLeft, ChevronRight, Radio, RadioTower, RotateCcw, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { discover } from '../NightLine/finds';
import { Performance } from '../Roost/Cast';
import { ledger, useLog } from './ledger';
import { stations, type Station } from './frequencies';
import { announcer, recordings, dialGags } from './recordings';
import { address, calls, frequency, dial, assist, connect, jump } from './aerial';
import { strength } from './reception';
import { prefersCalm } from '../../settings';
import { radioTone } from './airSound';
import s from './Studio.module.css';

interface Props {
  close: () => void;
  station?: Station;
}
type Game = (typeof import('../Shortwave/Shortwave'))['default'];
const reward = () => {
  ledger.add('aerial');
  discover('aerial');
};
const min = 880,
  max = 1080;
export default function Studio({ close, station }: Props) {
  const [Game, load] = useState<Game>();
  const [dialling, open] = useState(false);
  const [failure, fail] = useState(false);
  const playing = !!Game;
  useEffect(() => {
    if (!dialling) return;
    let active = true;
    fail(false);
    import('../Shortwave/Shortwave')
      .then((m) => {
        if (active) load(() => m.default);
      })
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        if (active) open(false);
      });
    return () => {
      active = false;
    };
  }, [dialling]);
  const owned = useLog();
  const programs = stations.filter((a) => owned.has(a.id));
  const [value, set] = useState<number>(station?.frequency ?? programs[0]?.frequency ?? min);
  const [locked, lock] = useState<number>();
  const [tape, rewind] = useState(0);
  const [path, route] = useState([12]);
  const [problem, warn] = useState('');
  const [show, hints] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const ready = programs.length >= 3;
  const bars = strength(value, [
    ...programs.map((p) => p.frequency),
    ...Object.keys(dialGags).map(Number),
    ...(ready ? [frequency] : []),
  ]);
  const weak = bars > 0 && bars < 10;
  const online = ready && locked === frequency && value === locked;
  const completed = owned.has('relay');
  const current = programs.find((s) => s.frequency === locked && value === locked);
  const line = current
    ? recordings[current.id]
    : locked !== undefined && value === locked
      ? dialGags[locked]
      : undefined;
  useEffect(() => {
    if (line) return radioTone('station', value);
  }, [line, tape]);
  const closeBy = stations.find((s) => s.frequency === value && value === locked);
  const next = stations.find((item) => !owned.has(item.id));
  const stepsLeft = Math.max(0, 3 - programs.length);
  const active = path[path.length - 1];
  const nextCall = calls[Math.floor(path.length / 2)];
  const jumpTip =
    path.length % 2 ? 'Land on ' + nextCall + '.' : 'Find a relay one jump from ' + nextCall + '.';
  const board = useRef<HTMLDivElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (online && completed && path.length === 6) launch.current?.focus();
  }, [completed, online]);
  function revise(steps: number) {
    warn('');
    route(path.slice(0, steps));
    radioTone('detent');
  }
  const retune = (v: number, go = false) => {
    if (dialling) open(false);
    set(Math.max(min, Math.min(max, v)));
    radioTone('detent');
    if (go) {
      if (v === value) rewind((t) => t + 1);
      top.current?.closest('dialog')?.scrollTo(0, 0);
    }
  };
  useEffect(() => {
    if (playing) return;
    const timer = window.setTimeout(() => lock(value), 200);
    return () => window.clearTimeout(timer);
  }, [value, playing]);
  useEffect(() => {
    if (!online || value !== locked) return;
    if (!completed) board.current?.scrollIntoView({ block: 'nearest' });
    return radioTone('open', 1);
  }, [online, locked, value]);
  function link(i: number) {
    const result = connect(path, i);
    warn(result.problem);
    if (result.problem) {
      radioTone('miss');
      return;
    }
    if (result.path.length === 6) {
      ledger.add('relay');
      radioTone('confirm', 5);
    } else radioTone('relay', result.path.length);
    route(result.path);
  }

  return (
    <div className={s.cabinet}>
      {Game && createPortal(<Game exit={() => load(undefined)} reward={reward} />, document.body)}
      <header>
        <Radio size={26} aria-hidden />
        <div>
          <small>Municipal wireless · No. 17</small>
          <h2 ref={top}>Rook Radio</h2>
        </div>
        <button type="button" onClick={close} aria-label="Close radio">
          <X />
        </button>
      </header>
      <div
        className={s.lens}
        data-still={prefersCalm() || undefined}
        style={{ '--at': (value - min) * 0.5 + '%' } as CSSProperties}
      >
        <div className={s.reading}>
          <i data-on={!!line || online} /> <b>{dial(value)}</b> MHz{' '}
          <span>{online ? 'Return signal' : line ? 'On air' : weak ? 'Faint signal' : 'Tuning'}</span>
        </div>
        <div className={s.dial}>
          <div aria-hidden="true">
            {[88, 92, 96, 100, 104, 108].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
          {programs.map((p) => (
            <i key={p.id} style={{ left: (p.frequency - min) / 2 + '%' }} />
          ))}
          <b />
          <input
            aria-label="Tuning"
            aria-valuetext={dial(value) + ' MHz'}
            type="range"
            min={min}
            max={max}
            step={1}
            value={value}
            onChange={(e) => retune(Number(e.target.value))}
          />
        </div>
        <div className={s.controls}>
          <button aria-label="Tune down" disabled={value === min} onClick={() => retune(value - 1)}>
            <ChevronLeft />
          </button>
          <div aria-hidden="true" className={s.grille}>
            <div
              className={s.meter}
              key={String(!!line || online) + '-' + tape}
              data-locked={!!line || online || undefined}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} data-lit={i < bars || undefined} />
              ))}
            </div>
          </div>
          <button aria-label="Tune up" disabled={value === max} onClick={() => retune(value + 1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      {online ? (
        <div className={s.aerial} ref={board}>
          {completed ? (
            <>
              <RadioTower aria-hidden size={42} />
              <div>
                <h3>{owned.has('aerial') ? 'Brass aerial' : 'We hear you.'}</h3>
                <p>
                  {owned.has('aerial')
                    ? 'A keepsake is waiting in Lost & Found. The tower is still taking calls.'
                    : 'The little receivers in the gutters are blinking back. For once, the whole tower goes quiet to listen.'}
                </p>
              </div>
              <button className={s.call} ref={launch} disabled={dialling} onClick={() => open(true)}>
                {dialling ? 'Connecting…' : failure ? 'Retry connection' : 'Answer the tower'}
              </button>
              {failure && (
                <p role="status">No signal. Reconnect to download this station. Your progress is safe.</p>
              )}
            </>
          ) : (
            <>
              <div className={s.grid} role="group" aria-label="Set the aerial">
                {Array.from({ length: 25 }, (_, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-label={
                      address(i) +
                      (i === active
                        ? ' knight'
                        : path.includes(i)
                          ? ' used'
                          : jump(active, i)
                            ? ' available'
                            : '')
                    }
                    aria-disabled={!jump(active, i) || path.includes(i)}
                    data-lit={(jump(active, i) && !path.includes(i)) || undefined}
                    data-now={active === i || undefined}
                    data-used={path.includes(i) || undefined}
                    onClick={() => link(i)}
                  >
                    {i === active ? <span aria-hidden>♞</span> : address(i)}
                  </button>
                ))}
              </div>
              <div className={s.instructions}>
                <small>Patch the aerial</small>
                <h3>Three calls</h3>
                <p>Five knight jumps. Hit the calls in order on jumps 1, 3 and 5. Use each square once.</p>
                <ol>
                  {calls.map((c, i) => (
                    <li data-ok={path.length > 2 * i + 1 || undefined} key={c}>
                      {2 * i + 1 < path.length ? '✓ ' : ''}
                      {c}
                    </li>
                  ))}
                </ol>
                <p role="status">
                  Jump {path.length} · {problem || jumpTip}
                </p>
                <div className={s.tools}>
                  <button disabled={path.length < 2} onClick={() => revise(path.length - 1)}>
                    Undo
                  </button>
                  <button onClick={() => warn(assist(path))}>Hint</button>
                  <button disabled={path.length < 2} onClick={() => revise(1)}>
                    <RotateCcw size={15} /> Reset
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className={s.screen} aria-live="polite">
          {line ? (
            <>
              <div className={s.speaker} key={locked + '-' + tape}>
                <Performance id={line[0]} />
              </div>
              <div>
                <small>{announcer(line[0])}</small>
                <h3>{current?.title ?? 'Crossed wires'}</h3>
                <p>“{line[1]}”</p>
                {current && <strong>{current.task}</strong>}
              </div>
            </>
          ) : (
            <div>
              <small>Between stations</small>
              <h3>{closeBy ? 'A scrambled recording' : weak ? 'A voice in the static' : 'Carrier noise'}</h3>
              <p>
                {closeBy
                  ? 'To unscramble it, ' + closeBy.task.charAt(0).toLowerCase() + closeBy.task.slice(1)
                  : weak
                    ? 'Tap the arrows. The lights climb as the signal gets clearer.'
                    : 'Turn the dial, or pick one of the saved stations below.'}
              </p>
            </div>
          )}
        </div>
      )}
      <div className={s.log}>
        <div>
          <b>{programs.length} saved</b>
          <span>{ledger.temporary() ? 'Only in this window' : 'Journal · Journey'}</span>
        </div>
        <div className={s.presets}>
          {programs.map((p) => (
            <button key={p.id} aria-pressed={value === p.frequency} onClick={() => retune(p.frequency, true)}>
              {dial(p.frequency)}
            </button>
          ))}
        </div>
        {ready ? (
          <div className={s.clue}>
            <span>
              {completed ? 'Outside line open' : 'Three calls · ' + calls.join(' · ')}
              <br />
              Return frequency · 101.7
            </span>
            <button onClick={() => retune(frequency, true)}>Tune 101.7</button>
          </div>
        ) : (
          <p>
            Find {stepsLeft} more {stepsLeft === 1 ? 'station' : 'stations'} to hear the return frequency.
          </p>
        )}
        {next && (
          <>
            <button className={s.tip} onClick={() => hints(!show)} aria-expanded={show}>
              {show ? 'Hide lead' : 'Find another station'}
            </button>
            {show && (
              <p>
                {dial(next.frequency)} MHz · {next.task}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
