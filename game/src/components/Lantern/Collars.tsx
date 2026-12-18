import { CircleCheck, CornerUpLeft, Eye, Lightbulb, Play, RotateCcw, RotateCw } from 'lucide-react';
import {
  aligned,
  carry,
  gearing,
  guide,
  names,
  notch,
  wheels,
  type Plate,
  type Twist,
  type Wheels,
} from './gears';
import s from './Matinee.module.css';

const numeral = ['I', 'II', 'III'];
const hand = (by: number) => (by > 0 ? 'clockwise' : 'counterclockwise');
type Controls = {
  id: number;
  current: Wheels;
  cost: number;
  par: number;
  tip?: Twist;
  compare: boolean;
  preview: () => void;
  play: () => void;
  help: () => void;
  undo: () => void;
  move: (t: Twist) => void;
};

function Marker({ angle }: { angle: number }) {
  const n = notch(angle),
    count = Math.min(n, 8 - n);
  const Icon = n > 4 ? RotateCw : RotateCcw;
  if (!n) return <>Aligned</>;
  return (
    <span className={s.mark}>
      {n !== 4 && <Icon aria-label={hand(n > 4 ? 1 : -1)} size={14} />}
      {count} {n === 4 ? 'either way' : 'to top'}
    </span>
  );
}

// Give each wheel a fixed home even if the instructions wrap. Showing the
// target never alters the move stack or signals an alignment to the score.
export function Collars({ id, current, cost, par, tip, compare, preview, help, move, undo, play }: Controls) {
  const ready = aligned(current);
  const carryIndex = tip ? Math.abs(gearing[id][tip.wheel]) - 1 : -1;
  const steps = guide(id, current)?.distance;
  const line = ready
    ? 'All three marks line up. Ready to project.'
    : compare
      ? 'This is the finished picture. Tap Return to see your slide again.'
      : tip
        ? 'Turn ' +
          names[tip.wheel] +
          ' ' +
          hand(tip.by) +
          '. ' +
          steps +
          (steps === 1 ? ' turn' : ' turns') +
          ' left by the shortest route.'
        : id === 8
          ? 'Bring all three marks to the top. Each press turns one layer by one notch.'
          : 'Line up all three marks at the top. Linked rings turn together, or in reverse.';
  return (
    <div className={s.align}>
      <div className={s.eyebrow}>
        <span>
          {cost} {cost === 1 ? 'turn' : 'turns'}
        </span>
        <span>Par {par}</span>
      </div>
      <p className={s.rule} role="status">
        {line}
      </p>
      <div className={s.gears}>
        {wheels.map((i) => {
          const n = notch(current[i]);
          const rotate = (by: 1 | -1) => {
            const Icon = by === 1 ? RotateCw : RotateCcw;
            return (
              <button
                aria-label={names[i] + ' ' + hand(by)}
                aria-describedby={'link-' + i}
                disabled={compare}
                data-hint={(tip?.wheel === i && tip.by === by) || undefined}
                onClick={() => move({ wheel: i, by })}
              >
                <Icon />
              </button>
            );
          };
          return (
            <div
              key={i}
              data-wheel={i}
              data-aligned={!n || undefined}
              data-linked={carryIndex === i || undefined}
              className={s.gear}
            >
              {rotate(-1)}
              <div id={'link-' + i}>
                <b>
                  {numeral[i]} · {names[i]} {n === 0 && <CircleCheck size={17} />}
                </b>
                <small>
                  <Marker angle={current[i]} /> · {carry(id, i)}
                </small>
              </div>
              {rotate(1)}
            </div>
          );
        })}
      </div>
      <div className={s.row}>
        <button disabled={!cost || compare} onClick={undo}>
          <CornerUpLeft />
          Undo
        </button>
        {ready ? (
          <button className={s.primary} onClick={play}>
            <Play fill="currentColor" />
            Play film
          </button>
        ) : (
          <>
            <button aria-pressed={compare} onClick={preview}>
              <Eye />
              {compare ? 'Return' : 'Goal'}
            </button>
            <button aria-pressed={!!tip} onClick={help} disabled={compare}>
              <Lightbulb />
              {tip ? 'Hide' : 'Hint'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
