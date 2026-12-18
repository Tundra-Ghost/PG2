import { useState, type CSSProperties } from 'react';
import { RotateCw, FlipHorizontal, Undo2, Lightbulb } from 'lucide-react';
import { Proof, type Table } from './Proof';
import {
  holes,
  edge,
  symmetric,
  toggle,
  firstPose,
  registered,
  turn,
  flip,
  orient,
  marks,
  clear,
  crossing,
  beam,
  coord,
} from './studio';
import s from './Studio.module.css';

const indices = Array.from({ length: 36 }, (_, i) => i);
const maskHints = [
  'A half turn swaps top and bottom, left and right.',
  'c5, b4 and f4 have no partners. Imagine the sheet upside down.',
  'Open d2, e3 and a3.',
];
const rimHints = [
  'Look just beyond the playable board.',
  'One edge has a break in its middle.',
  'Rub the right-hand edge.',
];

export function Stencil({ mask, ...props }: Table & { mask: boolean }) {
  const [cuts, put] = useState<number[]>([]);
  const [miss, missed] = useState('');
  const { sound, solve } = props;
  const success = mask ? symmetric(cuts) : cuts.includes(1);
  const edges = ['Top', 'Right', 'Bottom', 'Left'];
  const wipe = (i: number) => {
    if (success) return;
    put([i]);
    sound('paper');
    if (i === 1) solve();
    else missed('The chalk dust settles in one clean line. Look for a split.');
  };
  const cut = (i: number) => {
    if (success || holes.includes(i)) return;
    const next = toggle(cuts, i, 3);
    if (symmetric(next)) solve();
    else if (next !== cuts) sound(next.length > cuts.length ? 'dab' : 'lift', next.length + 1);
    put(next);
  };
  const stamped = [...holes, ...cuts];
  const check = cuts.length === 3 && !success;
  return (
    <Proof
      {...props}
      success={success}
      title={mask ? 'Two drips' : 'The outside edge'}
      prompt={
        mask
          ? 'Cut three more holes. The pattern must look the same after a half turn. Tap a fresh cut to undo it.'
          : 'One of these four chalk lines hides a crack. Rub the broken edge of the print.'
      }
      hints={mask ? maskHints : rimHints}
      status={mask ? <span>{3 - cuts.length} cuts left · old cuts are brass</span> : null}
      result={
        success
          ? mask
            ? 'Both sides line up. Rain will draw the same pattern on the pavement.'
            : 'The paper hinges out over the river. A bridge, just wide enough for two.'
          : mask
            ? check
              ? 'The red notches need a partner across the centre. Lift a fresh cut to try again.'
              : ''
            : miss
      }
      picture={
        mask ? (
          <div className={s.mask}>
            {indices.map((i) => {
              const fixed = holes.includes(i),
                drawn = cuts.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={(fixed ? 'Original hole ' : drawn ? 'Lift cut ' : 'Cut ') + coord(i, 6)}
                  aria-pressed={fixed || drawn}
                  disabled={fixed || success}
                  data-orphan={(check && stamped.includes(i) && !stamped.includes(35 - i)) || undefined}
                  onClick={() => cut(i)}
                >
                  {fixed ? '◇' : drawn ? '◆' : coord(i, 6)}
                </button>
              );
            })}
          </div>
        ) : (
          <div className={s.rim} data-won={success || undefined}>
            <div>
              {indices.map((i) => (
                <i key={i} data-edge={edge(i) || undefined} />
              ))}
            </div>
            {edges.map((side, i) => (
              <button
                key={side}
                aria-label={'Rub ' + side.toLowerCase() + ' edge'}
                type="button"
                onClick={() => wipe(i)}
                data-side={side}
                data-rubbed={cuts[0] === i || undefined}
              >
                <svg viewBox="0 0 200 32" aria-hidden="true">
                  <path
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="3"
                    d={i === 1 ? 'M4 16L74 15 91 13 94 23M109 8L119 17 196 16' : 'M4 16L55 15 118 17 196 16'}
                  />
                </svg>
              </button>
            ))}
          </div>
        )
      }
    >
      {mask && (
        <div className={s.helper}>
          <button disabled={!cuts.length} onClick={() => cut(cuts[cuts.length - 1])}>
            <Undo2 size={17} />
            Undo cut
          </button>
        </div>
      )}
    </Proof>
  );
}

export function Registration(props: Table) {
  const [p, set] = useState(firstPose);
  const aligned = registered(p);
  const symbols = ['◆', '✚', '●'];
  const target = marks.map((m) => orient(m, p));
  const change = (next: typeof p) => {
    if (aligned) return;
    if (registered(next)) props.solve();
    else props.sound(next.mirror !== p.mirror ? 'paper' : 'rotate');
    set(next);
  };
  return (
    <Proof
      {...props}
      title="In the margins"
      prompt="Match the turquoise marks on the tissue to their gold twins on the page."
      hints={[
        'The centre of the page stays still.',
        'A mirror image needs a flip. Try it before turning the print.',
        'From the start, flip once, then turn once.',
      ]}
      success={aligned}
      status={<span>{marks.filter((v, i) => v === target[i]).length} of 3 marks aligned</span>}
      result={aligned ? 'The two stains make one print. Someone has been here before.' : undefined}
      picture={
        <div
          className={s.tissue}
          role="img"
          aria-label={marks
            .map(
              (m, i) =>
                ['Diamond', 'Cross', 'Circle'][i] + ' on ' + coord(target[i], 5) + ', match ' + coord(m, 5),
            )
            .join('. ')}
        >
          {indices.slice(0, 25).map((i) => (
            <i key={i}>{marks.includes(i) ? symbols[marks.indexOf(i)] : ''}</i>
          ))}
          <div
            className={s.film}
            style={{ transform: 'rotate(' + p.turns * 90 + 'deg) scaleX(' + (p.mirror ? -1 : 1) + ')' }}
          >
            {indices.slice(0, 25).map((i) => (
              <i key={i} data-same={(marks.includes(i) && orient(i, p) === i) || undefined}>
                {marks.includes(i) ? symbols[marks.indexOf(i)] : ''}
              </i>
            ))}
          </div>
        </div>
      }
    >
      <div className={s.tools}>
        <button onClick={() => change(flip(p))}>
          <FlipHorizontal size={18} />
          Flip
        </button>
        <button onClick={() => change(turn(p))}>
          <RotateCw size={18} />
          Turn
        </button>
        <button onClick={() => change(firstPose)}>Reset</button>
      </div>
    </Proof>
  );
}

export function Lamps(props: Table) {
  const [lights, set] = useState([13]);
  const failed = crossing(lights),
    ready = clear(lights);
  function place(n: number) {
    if (n === 13 || ready) return;
    const next = toggle(lights, n, 4);
    if (clear(next)) props.solve();
    else props.sound(next.length <= lights.length ? 'lift' : 'lamp', next.length);
    set(next);
  }
  return (
    <Proof
      {...props}
      title="Keep clear"
      prompt="Fit three more lights. They shine like queens. No two may share a row, column or diagonal. The light on b1 is bolted down."
      hints={[
        'A lit square is already in another beam. Start on a dark one.',
        'Only one dark square remains on rank 2 after the first light is bolted down.',
        'Install lights at d2, a3 and c4.',
      ]}
      success={ready}
      status={<span>{4 - lights.length} left · tap a light to lift it</span>}
      result={
        ready
          ? 'Four beams. No glare. The whole wall comes into focus.'
          : failed.length
            ? 'The crossed beams wash out the print. Lift a light marked ×.'
            : undefined
      }
      picture={
        <div className={s.lamps}>
          {indices.slice(0, 16).map((i) => {
            const occupied = lights.includes(i);
            const bad = failed.includes(i);
            const rays = lights.filter((x) => x !== i && beam(x, i));
            const square = coord(i, 4);
            return (
              <button
                key={i}
                disabled={ready || i === 13}
                aria-label={
                  square +
                  (i === 13 ? ' fixed' : occupied ? ' lift lamp' : ' place lamp') +
                  (rays.length ? ' in beam' : '')
                }
                aria-pressed={occupied}
                data-clash={bad || undefined}
                data-ray={rays.length || undefined}
                onClick={() => place(i)}
              >
                {rays.map((r) => (
                  <i
                    key={r}
                    style={
                      {
                        '--turn':
                          Math.atan2(Math.floor(r / 4) - Math.floor(i / 4), (r % 4) - (i % 4)) + 'rad',
                      } as CSSProperties
                    }
                  />
                ))}
                {occupied && <Lightbulb aria-hidden size={32} fill="currentColor" />}
                <span>{square}</span>
                {bad && <b>×</b>}
              </button>
            );
          })}
        </div>
      }
    >
      <div className={s.helper}>
        <button disabled={lights.length === 1} onClick={() => place(lights[lights.length - 1])}>
          <Undo2 size={17} />
          Undo lamp
        </button>
      </div>
    </Proof>
  );
}
