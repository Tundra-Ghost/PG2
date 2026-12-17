import { useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { empty, hint, hooks, place, readBeam, type Beam } from './balance';
import { lots, stock, type Curio } from './stock';
import { Relic, SilverFlight, Watchbird } from './Relic';
import { useChimes } from './chimes';
import s from './Balance.module.css';

const weight = (id: Curio) => stock[id].weight + (stock[id].weight === 1 ? ' gram' : ' grams');
const location = (i: number) => (hooks[i] < 0 ? 'left ' : 'right ') + Math.abs(hooks[i]);

export default function Balance({ back }: { back: () => void }) {
  const [moves, record] = useState<Beam[]>([empty]);
  const [active, choose] = useState<Curio>();
  const [tip, tell] = useState('');
  const sound = useChimes();
  const beam = moves[moves.length - 1];
  const { left, right, open } = readBeam(beam);
  const angle = 8 * Math.tanh((right - left) / 13);
  const instruction = active
    ? 'Hang ' + stock[active].weight + ' on a hook. Occupied hooks swap.'
    : beam.every(Boolean)
      ? 'Choose any weight, then a second hook to swap.'
      : 'Select a weight below, then a hook. Each hook multiplies its weight.';
  function select(id: Curio) {
    choose(active === id ? undefined : id);
    tell('');
    sound('latch');
  }
  function hook(i: number) {
    const prior = beam[i];
    if (!active) {
      if (prior) select(prior);
      else tell('Select a weight from the tray first.');
      return;
    }
    const next = place(beam, active, i);
    choose(undefined);
    tell('');
    if (next === beam) return;
    record([...moves, next]);
    if (readBeam(next).open) {
      sound('safe');
      window.dispatchEvent(new Event('pigeon:cabinet'));
    } else sound('chain');
  }
  function help() {
    const clue = hint(beam);
    if (!clue) return;
    tell('Try ' + stock[clue.id].weight + ' on ' + location(clue.index) + '. Use that hook to hang it.');
    choose(clue.id);
    sound('latch');
  }
  function rewind(all: boolean) {
    choose(undefined);
    tell('');
    record(all ? [empty] : moves.slice(0, -1));
    sound('chain');
  }
  return (
    <div className={s.game}>
      <div
        className={s.machine}
        data-open={open || undefined}
        style={{ '--tilt': angle + 'deg' } as CSSProperties}
      >
        <div className={s.score} aria-hidden="true">
          <b data-heavy={left > right || undefined}>L {left}</b>
          <b data-heavy={right > left || undefined}>{right} R</b>
        </div>
        <span className={s.post} />
        <div className={s.bird}>
          <Watchbird awake={open} />
        </div>
        <div className={s.arm} role="group" aria-label="Beam hooks">
          {beam.map((id, i) => (
            <button
              type="button"
              key={i}
              disabled={open}
              aria-label={location(i) + ' · ' + (id ? weight(id) : 'empty')}
              data-slot={i}
              data-armed={(id && id === active) || undefined}
              onClick={() => hook(i)}
            >
              <b>×{Math.abs(hooks[i])}</b>
              <span>{id ? stock[id].weight : '+'}</span>
            </button>
          ))}
        </div>
        <span className={s.pivot} />
        <span className={s.pendulum} />
      </div>
      {open ? (
        <section className={s.prize}>
          <div className={s.safe}>
            <SilverFlight />
          </div>
          <div role="status">
            <h3>The silver pawn</h3>
            <span className={s.sr}>Balanced at {left} each.</span>
            <p>“About time. I pawned the key.” A clockwork feather lands in Lost &amp; Found.</p>
          </div>
          <button type="button" onClick={() => rewind(true)}>
            <RotateCcw size={17} />
            Play again
          </button>
          <button type="button" onClick={back}>
            Receipts
            <ArrowRight size={17} />
          </button>
        </section>
      ) : (
        <div className={s.controls}>
          <p>Hang all six weights. Keep the two totals equal to open the safe.</p>
          <div className={s.tray} role="group" aria-label="Curio weights">
            {lots.map((id) => {
              const previous = beam.indexOf(id);
              return (
                <button
                  type="button"
                  key={id}
                  aria-label={
                    weight(id) + ' · ' + stock[id].name + (previous < 0 ? '' : ' · ' + location(previous))
                  }
                  aria-pressed={active === id}
                  data-hanging={previous >= 0 || undefined}
                  onClick={() => select(id)}
                >
                  <Relic id={id} small />
                  <b>{stock[id].weight}</b>
                </button>
              );
            })}
          </div>
          <p role="status" className={s.tip}>
            {tip || instruction}
            <span className={s.sr}>
              {' '}
              Left total {left}. Right total {right}.
            </span>
          </p>
          <div className={s.row}>
            <button type="button" onClick={back} aria-label="Return to receipts">
              <ArrowLeft size={18} />
            </button>
            <button type="button" onClick={() => rewind(false)} disabled={moves.length === 1}>
              <Undo2 size={16} />
              Undo
            </button>
            <button type="button" onClick={help}>
              <Lightbulb size={16} />
              Hint
            </button>
            <button type="button" onClick={() => rewind(true)} aria-label="Reset weights">
              <RotateCcw size={17} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
