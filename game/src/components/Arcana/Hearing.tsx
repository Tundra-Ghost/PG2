import { useLayoutEffect, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, ChevronRight, HelpCircle, Lightbulb, Undo2, X } from 'lucide-react';
import {
  deal,
  blankSeats,
  weigh,
  weights,
  seat,
  suggest,
  needed,
  meets,
  type Seats,
  type Round,
} from './scales';
import { patrons } from './voices';
import { ArcanaArt } from './art';
import type { Stage } from './Book';
import s from './Hearing.module.css';

interface Props extends Stage {
  seed: number;
  round: Round;
  advance: () => void;
}
const lanes = ['Left', 'Middle', 'Right'];
const gates = ['Morning queue', 'After the bell', 'The audit'];
const brief = [
  'Beat two bids. Ties go to the house.',
  'Beat all three bids. Ties still lose.',
  'Match all three weights exactly.',
];
const quotes = [
  'One window closed? They won’t remember by morning.',
  'All three? Let’s see those numbers on my scales.',
  'A little over, a little under. Who’s going to count?',
];
const news = [
  'Two queues fed. The dealer bolts the doors and raises every shutter.',
  'He palms the spare weight. Any surplus now slips into his sleeve. Match the weights exactly.',
  'All three scales balance. Something moves under the dealer’s cuff.',
];

export function Hearing({ seed, round, advance, cue, calm }: Props) {
  const d = useMemo(() => deal(round, seed), [round, seed]);
  const [row, set] = useState<Seats>(blankSeats);
  const [undo, remember] = useState<Seats[]>([]);
  const [target, focus] = useState<number>();
  const [advice, guide] = useState<ReturnType<typeof suggest>>();
  const [read, announce] = useState('');
  const [count, strike] = useState(-1);
  const [help, instruct] = useState(false);
  const [hover, peek] = useState<number>();
  const [asked, ask] = useState<number>();

  const submit = useRef<HTMLButtonElement>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const resume = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (help) {
      opened.current = true;
      resume.current?.focus({ preventScroll: true });
      resume.current?.scrollIntoView({ block: 'nearest' });
    } else if (opened.current) {
      helpButton.current?.focus({ preventScroll: true });
    }
  }, [help]);
  const filled = !row.includes(null);
  const place = target ?? row.indexOf(null);
  const exact = round === 2;
  const readings = row.map((_, i) => weigh(row, i));
  const holds = readings.map(({ total }, i) => meets(round, total, d.bids[i]));
  const successes = holds.filter(Boolean).length;
  const passed = successes >= needed(round);
  const playing = count < 0,
    done = count === 3;
  const selected = hover ?? asked;
  useEffect(() => {
    cue('deal');
    if (exact) cue('cheat', 8);
  }, []);
  useEffect(() => {
    if (playing) return;
    if (done) {
      cue(passed ? 'win' : 'fall');
      submit.current?.focus({ preventScroll: true });
      return;
    }
    const card = readings[count];
    const sound = holds[count] ? 'take' : card.total === d.bids[count] ? 'tie' : 'lose';
    cue(sound, card.id ?? 8);
    const id = window.setTimeout(() => strike(count + 1), calm ? 235 : 460);
    return () => window.clearTimeout(id);
  }, [count]);

  function clear() {
    guide(undefined);
    ask(undefined);
    focus(undefined);
    announce('');
    peek(undefined);
  }
  function edit(next: Seats, index: number, id: number) {
    clear();
    if (next === row) return;
    remember((prev) => [...prev.slice(-29), row]);
    set(next);

    cue(next[index] === null ? 'unpick' : 'mark', id);
    if (next[index] != null) announce(patrons[id].name + ' · ' + weights[id].detail);
  }
  function card(id: number) {
    if (!playing) return;
    const from = row.indexOf(id);
    if (from !== -1 && (target === undefined || target === from)) {
      const next = row.slice();
      next[from] = null;
      edit(next, from, id);
    } else if (place === -1) {
      const chosen = asked !== id;
      clear();
      if (chosen) ask(id);
      cue(chosen ? 'slide' : 'unpick', id);
    } else edit(seat(d, row, id, place), place, id);
  }
  function gate(i: number) {
    if (!playing) return;
    if (asked != null) {
      edit(seat(d, row, asked, i), i, asked);
      return;
    }
    clear();
    focus(target === i ? undefined : i);
    cue('slide', row[i] ?? 8);
  }
  function back() {
    const previous = undo.at(-1);
    if (!previous) return;
    clear();
    set(previous);
    remember(undo.slice(0, -1));
    cue('unpick');
  }
  function hint() {
    clear();
    cue('hint');
    if (filled && passed) {
      announce('The scales are ready. Show your hand.');
      return;
    }
    const tip = suggest(d, row);
    if (!tip) return;
    guide(tip);
    focus(tip.place);
  }
  function play() {
    if (!playing && !done) {
      strike(3);
      return;
    }
    if (done) {
      if (passed) advance();
      else {
        clear();
        strike(-1);
        cue('fan');
      }
    } else if (filled) {
      clear();
      cue('slide');
      strike(0);
    }
  }
  const targeted = target === undefined ? null : readings[target];
  const detail =
    targeted?.id != null && target !== undefined
      ? [
          patrons[targeted.id].name + ' ' + weights[targeted.id].base,
          ...targeted.gifts.map(
            (g) => '+ ' + g.amount + ' from ' + (g.id === targeted.id ? lanes[target] : patrons[g.id].name),
          ),
        ].join(' ')
      : '';
  const tip = advice
    ? 'Try ' +
      patrons[advice.id].name +
      ' on the ' +
      lanes[advice.place].toLowerCase() +
      '. ' +
      weights[advice.id].detail
    : '';
  const message = done
    ? passed
      ? round === 0 && successes === 3
        ? 'All three queues fed. The dealer changes the rules for the night shift.'
        : news[round]
      : exact
        ? 'The dealer pockets any extra. Match each number exactly.'
        : 'You need ' + needed(round) + ' clear wins. Raise any ties or move the bonus cards.'
    : !playing
      ? 'Weighing ' + lanes[count].toLowerCase() + '…'
      : tip ||
        (asked != null
          ? 'Choose a window for ' + patrons[asked].name + '.'
          : selected != null
            ? patrons[selected].name + ' · ' + weights[selected].detail
            : detail
              ? detail + '. Pick a card to swap.'
              : target != null
                ? 'Choose a card for the ' + lanes[target].toLowerCase() + ' window.'
                : read ||
                  (filled
                    ? 'Tap a window to change its card.'
                    : 'Tap three cards in order. Arrows give points to other cards. Tap ? for the full hand.'));
  if (help)
    return (
      <section className={s.instructions}>
        <div className={s.top}>
          <h2>Reading the scales</h2>
          <button
            ref={resume}
            onClick={() => {
              instruct(false);
              cue('fan');
            }}
          >
            Back to hand <ChevronRight size={16} />
          </button>
        </div>
        <p>
          <b>{brief[round]}</b>{' '}
          {exact ? 'If the target is 6, both 5 and 7 fail.' : 'A bid of 5 takes at least 6 to beat.'}
        </p>
        <p>
          Pick three cards from left to right. Each starts at the number in its corner. Add the bonuses below.
          A neighbour is one window away.
        </p>
        <div className={s.examples}>
          {d.hand.map((id) => (
            <div key={id}>
              <span>
                <ArcanaArt index={id} calm />
              </span>
              <b>{weights[id].base}</b>
              <p>
                <strong>
                  {patrons[id].name} · {weights[id].seal}
                </strong>
                {weights[id].detail}
              </p>
            </div>
          ))}
        </div>
        <p>
          Tap a window to see the maths, then choose any card to swap in. Tap a played card to take it back.
          Use Hint for one helpful placement.
        </p>
      </section>
    );
  return (
    <section className={s.floor} data-round={round} data-busy={!playing} data-done={done}>
      <div className={s.title}>
        <small>
          {round + 1} / 3 · {gates[round]}
        </small>
        <h2>{brief[round]}</h2>
      </div>
      <div className={s.dealer}>
        <div>
          <ArcanaArt index={8} calm={calm} />
        </div>
        <q>{quotes[round]}</q>
      </div>
      <div className={s.scales} role="group" aria-label="Ration windows">
        {readings.map(({ id, total }, i) => {
          const name = id === null ? 'Empty' : patrons[id].name;
          const tally = (exact ? 'Match ' : 'Beat ') + d.bids[i];
          const status =
            id === null
              ? ''
              : holds[i]
                ? exact
                  ? 'Exact'
                  : 'Open'
                : exact
                  ? total > d.bids[i]
                    ? 'High'
                    : 'Low'
                  : total === d.bids[i]
                    ? 'Tie'
                    : 'Low';
          return (
            <button
              key={i}
              className={s.gate}
              data-next={place === i && playing}
              data-revealed={count >= i}
              data-result={id === null ? 'empty' : holds[i] ? 'win' : 'lose'}
              aria-label={[lanes[i], tally, name, id !== null ? total + ' · ' + status : ''].join(' · ')}
              aria-pressed={target === i}
              disabled={!playing}
              onClick={() => gate(i)}
            >
              <span className={s.bid}>
                <span>{lanes[i]}</span>
                <b>
                  {exact ? '=' : '>'} {d.bids[i]}
                </b>
              </span>
              <span className={s.chair} key={id ?? -1}>
                {id !== null ? <ArcanaArt index={id} calm /> : <span>{place === i ? 'Next' : '+'}</span>}
              </span>
              <span className={s.score}>
                {id === null ? (
                  '—'
                ) : (
                  <>
                    <b>{total}</b>· {status}
                  </>
                )}
              </span>
              {count >= i && <span className={s.stamp}>{holds[i] ? <Check /> : <X />}</span>}
            </button>
          );
        })}
      </div>
      <div className={s.voice} data-tip={!!tip} role="status">
        {message}
      </div>
      <div
        className={s.hand}
        role="group"
        aria-label="Your five cards"
        onPointerLeave={() => peek(undefined)}
      >
        {d.hand.map((id, i) => {
          const p = patrons[id];
          const w = weights[id];
          const at = row.indexOf(id);
          return (
            <button
              key={id}
              className={s.card}
              aria-pressed={at !== -1}
              data-lit={asked === id || advice?.id === id}
              style={{ '--slot': i } as CSSProperties}
              aria-label={p.name + ' · ' + w.base + ' · ' + w.detail + (at < 0 ? '' : ' Played ' + lanes[at])}
              disabled={!playing}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') peek(id);
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) peek(id);
              }}
              onBlur={() => peek(undefined)}
              onClick={() => card(id)}
            >
              <span className={s.face}>
                <ArcanaArt index={id} calm />
                <b>{w.base}</b>
                {at >= 0 && <strong>{lanes[at]}</strong>}
              </span>
              <span className={s.name}>{p.name}</span>
              <span className={s.mark}>{w.seal}</span>
            </button>
          );
        })}
      </div>
      <div className={s.controls}>
        <button
          className={s.help}
          aria-label="How to play"
          aria-pressed={help}
          ref={helpButton}
          disabled={!playing}
          onClick={() => {
            instruct(true);
            cue('fan');
          }}
        >
          <HelpCircle size={20} />
        </button>
        <button aria-label="Undo placement" onClick={back} disabled={!playing || !undo.length}>
          <Undo2 size={20} />
          <span>Undo</span>
        </button>
        <button onClick={hint} disabled={!playing}>
          <Lightbulb size={18} />
          Hint
        </button>
        <button ref={submit} className={s.show} disabled={!filled} onClick={play}>
          {done
            ? passed
              ? round === 2
                ? 'Lift the mask'
                : 'Next hand'
              : 'Try again'
            : playing
              ? filled
                ? 'Show hand'
                : 'Choose ' + (3 - row.filter((c) => c != null).length)
              : 'Skip'}
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  );
}
