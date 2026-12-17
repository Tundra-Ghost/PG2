import { useState } from 'react';
import { Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { playRail } from '../../sfx';
import { PiecePortrait } from '../Roost/PiecePortrait';
import { address, hint, initial, itinerary, stamps } from './mail';
import { readRoute, storePage } from './waybill';
import { discover } from './finds';
import s from './Courier.module.css';

const reach = {
  knight: 'two steps, then one sideways',
  rook: 'in a straight line',
  queen: 'straight or diagonally',
  king: 'one square in any direction',
  bishop: 'diagonally',
};

export default function Courier({ back }: { back: () => void }) {
  const [path, set] = useState(readRoute);
  const [tip, say] = useState('');
  const [highlight, point] = useState<number>();
  const { from, kind, remaining, legal, text, done } = itinerary(path);
  const move = (next: number[]) => {
    point(undefined);
    say('');
    storePage('mail', itinerary(next).done ? initial : next);
    set(next);
  };
  function land(i: number) {
    if (done) return;
    if (!legal.includes(i)) {
      say(
        !remaining.includes(i)
          ? 'Land on a marked piece to collect its letter.'
          : 'The ' + kind + ' moves ' + reach[kind] + '. Choose a glowing seal.',
      );
      return;
    }
    const next = [...path, i];
    move(next);
    const finished = itinerary(next).done;
    playRail(finished ? 'train' : 'relay', next.length - 1);
    if (finished) discover('mail');
  }
  const more = () => {
    const i = hint(path);
    point(i);
    say(
      i === undefined
        ? 'This route has no delivery. Undo a capture and try the hint again.'
        : 'Carry the mail to ' + address(i) + ' first.',
    );
  };
  return (
    <div className={s.courier}>
      <div className={s.board} role="group" aria-label="Courier board">
        {Array.from({ length: 25 }, (_, i) => {
          const stamp = stamps[i];
          const here = from === i;
          const filled = stamp && (here || remaining.includes(i));
          const target = legal.includes(i);
          return (
            <button
              key={i}
              data-current={here || undefined}
              data-reach={target || undefined}
              data-guide={highlight === i || undefined}
              disabled={!filled || here || done}
              aria-label={
                address(i) +
                (filled ? ' · ' + stamp.kind : ' · empty') +
                (here ? ' · your courier' : target ? ' · in reach' : '')
              }
              onClick={() => land(i)}
            >
              <small>{address(i)}</small>
              {filled && <PiecePortrait size="95%" unit={stamp} />}
              {target && <span aria-hidden="true">✦</span>}
              {path.includes(i) && !here && <b>{path.indexOf(i) + 1}</b>}
            </button>
          );
        })}
      </div>
      <section>
        <div className={s.tape} aria-label={'Collected letters ' + text}>
          {Array.from(text.padEnd(8, '·'), (c, i) => (
            <span key={i}>{c}</span>
          ))}
        </div>
        <h3>{done ? 'The missing fare' : 'Borrowed wings'}</h3>
        {done ? (
          <p>
            Leave the park for Rule the Roost → Legacy. Find the five seats and wake the paper birds. Stamp
            the fare on the back of the dealer’s ticket.
          </p>
        ) : (
          <>
            <p>Take all eight pieces. Each capture gives you its moves. No empty landings.</p>
            <p role="status">
              {legal.length
                ? tip || 'From ' + address(from) + ', fly ' + reach[kind] + ' as a ' + kind + '.'
                : 'No captures left. Undo and change course.'}
            </p>
          </>
        )}
        <div className={s.tools}>
          {!done && (
            <button disabled={path.length === 1} onClick={() => move(path.slice(0, -1))}>
              <Undo2 size={17} />
              Undo
            </button>
          )}
          {!done && (
            <button onClick={more}>
              <Lightbulb size={17} />
              Hint
            </button>
          )}
          <button onClick={() => move(initial)}>
            <RotateCcw size={17} />
            {done ? 'Replay' : 'Reset'}
          </button>
        </div>
        <button onClick={back}>Back to Mail</button>
      </section>
    </div>
  );
}
