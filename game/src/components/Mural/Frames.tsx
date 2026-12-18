import { useState } from 'react';
import { FlipHorizontal, StepBack, StepForward, Undo2 } from 'lucide-react';
import { Plate, Stamp } from './Plate';
import { Proof, type Table } from './Proof';
import { still } from './projection';
import type { Square } from './studies';
import s from './Studio.module.css';

const sequence = [still(0), still(1), still(2)];
const captions = [
  'All the pieces are home.',
  'White pawn d4. Both black knights at home.',
  'White pawn d4, black knight f6.',
];
const titles = ['Frame B', 'Frame C', 'Frame A'];
const canisters = [2, 0, 1];
export function Splice(props: Table) {
  const [shown, show] = useState(2);
  const [strip, set] = useState<number[]>([]);
  const success = strip.length === 3;
  const [miss, note] = useState('');
  function splice() {
    if (success) return;
    if (shown !== strip.length) {
      note(
        [
          'Start with every piece on its home square.',
          'White moves first. Watch the pawn in front of the queen.',
          'Black has moved a knight. Find the frame where it lands.',
        ][strip.length],
      );
      props.sound('wrong');
      return;
    }
    note('');
    if (shown === 2) props.solve();
    else props.sound('shutter');
    set([...strip, shown]);
  }
  return (
    <Proof
      {...props}
      title="Continuity error"
      prompt="Splice three frames in order. Begin before the first move. Pick a frame to inspect, then add it to the reel."
      hints={[
        'Look for gaps in the starting line.',
        'White moves a pawn before Black brings out a knight.',
        'Splice B, then C, then A.',
      ]}
      success={success}
      status={
        <span>
          {strip.length} of 3 frames spliced · {titles[shown]}
        </span>
      }
      result={
        success ? 'The missing second rolls by. Black’s knight takes its mark just as the rain starts.' : miss
      }
      picture={<Plate caption={titles[shown] + '. ' + captions[shown]} frame={sequence[shown]} />}
    >
      <div className={s.reel}>
        {canisters.map((i) => (
          <button
            key={i}
            aria-label={'Inspect ' + titles[i]}
            aria-pressed={shown === i}
            onClick={() => {
              note('');
              show(i);
              props.sound('shutter');
            }}
          >
            <Plate frame={sequence[i]} caption={captions[i]} small />
            <span>
              {titles[i]} {strip.includes(i) ? '✓' : ''}
            </span>
          </button>
        ))}
      </div>
      <div className={s.tools}>
        <button
          disabled={strip.length === 0}
          onClick={() => {
            note('');
            show(strip[strip.length - 1]);
            set(strip.slice(0, -1));
            props.sound('lift');
          }}
        >
          <Undo2 size={16} />
          Undo
        </button>
        <button disabled={strip.includes(shown)} onClick={splice}>
          Splice {titles[shown].slice(-1)}
        </button>
      </div>
    </Proof>
  );
}

export function Understudy(props: Table) {
  const [at, show] = useState(2);
  const [flip, turn] = useState(false);
  const [seen, watched] = useState(false);
  const [response, note] = useState('');
  const [success, win] = useState(false);
  const actions = [
    'Go back before Black played.',
    'Now flip the board to take the black seat.',
    'Run it forward once to see the knight land.',
  ];
  const step = (n: number) => {
    if (n === 1) watched(true);
    props.sound('shutter');
    show(n);
  };
  const choose = (sq: Square) => {
    if (sq === 'g8') {
      win(true);
      props.solve();
    } else {
      note(
        sq === 'b8'
          ? 'That knight is still there. Try stepping back to see its partner.'
          : 'A bishop stood on f8. Look beside it on the back rank.',
      );
      props.sound('wrong');
    }
  };
  const ready = seen && flip && at === 2;
  const squares: Square[] = ['f8', 'b8', 'g8'];
  return (
    <Proof
      {...props}
      title="The understudy"
      prompt={
        ready
          ? 'Where did the knight on f6 come from? You’re watching from Black’s side.'
          : !seen
            ? actions[0]
            : !flip
              ? actions[1]
              : actions[2]
      }
      hints={[
        'Play backwards to see which square the knight returns to.',
        'With the board flipped, the h-file is on the left.',
        'The knight started on g8.',
      ]}
      success={success}
      result={
        success ? 'The stand-in steps off the set. A tiny director’s chair unfolds beneath him.' : response
      }
      picture={
        <Plate
          caption={(flip ? 'Black' : 'White') + ' seat. ' + captions[at]}
          frame={sequence[at]}
          flipped={flip}
          choices={ready && !success ? squares : []}
          pick={choose}
        />
      }
    >
      <div className={s.tools}>
        <button
          disabled={at === 1}
          onClick={() => {
            note('');
            step(1);
          }}
        >
          <StepBack size={16} />
          Back one
        </button>
        <button
          aria-pressed={flip}
          onClick={() => {
            note('');
            turn(!flip);
            props.sound('rotate');
          }}
        >
          <FlipHorizontal size={16} />
          Flip
        </button>
        <button disabled={at === 2} onClick={() => step(2)}>
          <StepForward size={16} />
          Play
        </button>
      </div>
      {ready && (
        <div className={s.choices}>
          {squares.map((sq) => (
            <button key={sq} onClick={() => choose(sq)}>
              {sq}
            </button>
          ))}
        </div>
      )}
    </Proof>
  );
}

const models = ['bishop', 'knight', 'rook'] as const;
const traces = [
  ['Dogleg', 'M25 82V27H53'],
  ['Straight', 'M50 82V16'],
  ['Diagonal', 'M17 82L83 16'],
];
const order = [1, 2, 0];
export function Match(props: Table) {
  const [turn, advance] = useState(0);
  const [miss, note] = useState('');
  const success = turn === 3;
  const slot = order[Math.min(turn, 2)];
  function choose(n: number) {
    if (success) return;
    if (n !== slot) {
      props.sound('wrong');
      note(
        [
          'The bishop stays on one colour. Try the slanted trail.',
          'The knight turns once mid-jump. Look for a bend.',
          'A rook keeps a straight file or rank.',
        ][n],
      );
      return;
    }
    if (turn === 2) props.solve();
    else props.sound('dab', 2 + turn);
    note('');
    advance(turn + 1);
  }
  return (
    <Proof
      {...props}
      title="A good likeness"
      prompt="The pieces ran through the wet paint. Match each trail to the piece that made it."
      status={<span>{turn} of 3 silhouettes found</span>}
      hints={[
        'Each trail is a single move.',
        'The knight leaves a right angle. The bishop keeps to one colour.',
        'Knight, rook, bishop.',
      ]}
      success={success}
      result={
        success ? 'A fire escape, a chimney and an aerial. Someone saw a street in a box of chessmen.' : miss
      }
      picture={
        <div className={s.trails}>
          {traces.map(([label, d], i) => (
            <div key={label} data-active={i === turn || undefined} data-found={i < turn || undefined}>
              <svg viewBox="0 0 100 102" aria-hidden="true">
                <path d={d} fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round" />
                <path d={d} fill="none" stroke="#121424" strokeWidth="4" strokeDasharray="2 6" />
              </svg>
              <span>{label}</span>
              {i < turn ? <Stamp type={models[order[i]]} /> : <b>?</b>}
            </div>
          ))}
        </div>
      }
    >
      <div className={s.choices}>
        {models.map((type, i) => (
          <button key={type} disabled={order.indexOf(i) < turn} onClick={() => choose(i)}>
            <Stamp type={type} />
            {type}
          </button>
        ))}
      </div>
    </Proof>
  );
}
