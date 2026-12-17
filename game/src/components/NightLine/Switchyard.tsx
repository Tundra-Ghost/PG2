import { useState } from 'react';
import { Lightbulb, RotateCcw, Zap } from 'lucide-react';
import { playRail } from '../../sfx';
import { readSignal, storePage } from './waybill';
import { discover, useFinds } from './finds';
import { lead, ports, start, trace, tracks, turn } from './switchboard';
import s from './Night.module.css';

const arms = ['M50 50V0', 'M50 50H100', 'M50 50V100', 'M50 50H0'];
const tile = (i: number) => String.fromCharCode(65 + (i % 3)) + (1 + Math.floor(i / 3));

export default function Switchyard({ next }: { next: () => void }) {
  const found = useFinds().has('signal');
  const [tiles, setTiles] = useState(() => {
    const current = readSignal(found ? tracks : start);
    return !found && trace(current).solved ? start : current;
  });
  const arrange = (board: number[]) => {
    setTiles(board);
    storePage('signal', board);
  };
  const [hint, peek] = useState(-1);
  const { live, signals, solved } = trace(tiles);
  const count = signals.slice(1).filter(Boolean).length;
  const wrong = tiles.findIndex((v, i) => v !== tracks[i]);
  function rotate(i: number) {
    if (solved) return;
    const board = tiles.slice();
    board[i] = turn(board[i]);
    const after = trace(board);
    playRail(after.solved ? 'train' : after.live.size > live.size ? 'relay' : 'point', i);
    if (after.solved) discover('signal');
    arrange(board);
    if (i === hint && board[i] === tracks[i]) peek(-1);
  }
  return (
    <div className={s.repair}>
      <div className={s.trackFrame}>
        <div className={s.switches} role="group" aria-label="Station switches">
          {tiles.map((mask, i) => (
            <button
              key={i}
              type="button"
              data-live={live.has(i) || undefined}
              data-hint={i === hint || undefined}
              aria-disabled={solved}
              aria-label={tile(i) + ' · ' + lead(mask).join(', ') + (live.has(i) ? ' · powered' : ' · dark')}
              onClick={() => rotate(i)}
            >
              <svg key={mask} aria-hidden="true" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#70533d"
                  strokeWidth="1.2"
                  strokeDasharray="1 4"
                />
                {arms.map((path, j) =>
                  mask & (1 << j) ? (
                    <g key={j}>
                      <path d={path} stroke="#0b0811" strokeWidth="22" />
                      <path d={path} stroke="currentColor" strokeWidth="13" />
                      <path d={path} stroke="#170f17" strokeWidth="7" />
                    </g>
                  ) : null,
                )}
                <circle cx="50" cy="50" r="16" fill="#140f1c" stroke="currentColor" strokeWidth="3" />
                <path d="M50 39l9 11-9 11-9-11Z" stroke="none" fill={live.has(i) ? 'currentColor' : 'none'} />
                <circle cx="50" cy="50" r="4" fill="currentColor" />
              </svg>
              <small>{tile(i)}</small>
            </button>
          ))}
          {ports.map(({ name }, i) => (
            <span
              key={name}
              data-slot={i}
              data-lit={signals[i] || undefined}
              aria-label={name + (signals[i] ? ' connected' : ' disconnected')}
            >
              {i === 0 ? <Zap size={21} fill="currentColor" /> : name}
            </span>
          ))}
        </div>
      </div>
      <article>
        <h3>{solved ? 'Signal clear' : 'Dead circuit'}</h3>
        <p role="status">
          {solved
            ? 'A train whistle carries through the brickwork. The ticket press spits out a scrap of mail.'
            : count + ' of 3 lamps lit. Turn the switches to carry power from the bolt to every lamp.'}
        </p>
        {solved ? (
          <>
            <button className={s.action} onClick={next}>
              Collect the mail
            </button>
            <div className={s.assist}>
              <button
                onClick={() => {
                  arrange(start);
                  peek(-1);
                  playRail('point');
                }}
              >
                <RotateCcw size={17} /> Replay circuit
              </button>
            </div>
          </>
        ) : (
          <>
            <div className={s.assist}>
              <button
                onClick={() => {
                  arrange(start);
                  peek(-1);
                  playRail('point');
                }}
              >
                <RotateCcw size={17} />
                Reset
              </button>
              <button onClick={() => peek(wrong)}>
                <Lightbulb size={17} />
                Hint
              </button>
            </div>
            {hint >= 0 && (
              <p role="status">
                Turn {tile(hint)} to join {lead(tracks[hint]).join(' and ')}.
              </p>
            )}
          </>
        )}
      </article>
    </div>
  );
}
