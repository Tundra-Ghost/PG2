import { useState } from 'react';
import { Bell, Check, LockKeyhole, RotateCcw, HelpCircle } from 'lucide-react';
import { playRail } from '../../sfx';
import { playPageTurn } from '../../sound';
import { discover, useFinds } from './finds';
import { hours, stamps, labels, tracings } from './reliquary';
import { blankBook, strike, type Book } from './stampBook';
import s from './Cabinet.module.css';

type Props = {
  ready: boolean;
  book: Book;
  ascend: () => void;
  save: (entry: Book) => void;
  back: () => void;
};
export function CaseClock({ ready, book, ascend, save, back }: Props) {
  const finds = useFinds();
  const [hint, ask] = useState(false);
  const [miss, tried] = useState<number>();
  const moves = hours(book.marks);
  const index = book.correct;
  // Use cumulative travel, so a backward turn across XII still animates backward.
  const rotation = book.marks.slice(0, index).reduce((angle, mark) => angle + stamps[mark] * 30, 0);
  const at = moves[index - 1] ?? 12;
  const current = book.marks[index];
  const jump = current && stamps[current];
  function choose(n: number) {
    const next = strike(book, n);
    if (next === book) {
      tried(n);
      playRail('point');
      return;
    }
    ask(false);
    tried(undefined);
    playRail(next.correct === 3 ? 'train' : 'relay', next.correct * 2);
    save(next);
    if (next.correct === 3) discover('belfry');
  }
  if (ready)
    return (
      <div className={s.threshold}>
        <span className={s.lip}>
          <Bell size={76} />
        </span>
        <small>Cathedral Square</small>
        <h3>The thirteenth bell</h3>
        <p>
          {finds.has('bell')
            ? 'A small pair of muddy footprints runs up the wall.'
            : 'The drawer slides out. Behind it, a spiral staircase rises into the dark.'}
        </p>
        <button type="button" className={s.press} onClick={ascend}>
          Climb the stairs
        </button>
      </div>
    );
  const marks = tracings(finds);
  const source = marks.find((id) => !book.marks.some((other) => stamps[other] === stamps[id]));
  const full = book.marks.length === 3;
  return (
    <section className={s.lock} data-winding={full || undefined} aria-label="The drawer clock">
      <h3>The drawer clock</h3>
      <div className={s.pins} aria-label="Clock impressions">
        {[0, 1, 2].map((i) => {
          const key = book.marks[i];
          return (
            <div key={i} data-next={(full && i === index) || undefined} data-past={i < index || undefined}>
              {key ? (
                <>
                  <span>{labels[key][0]}</span>
                  <b>
                    {i < index && <Check size={14} aria-label="Set" />}
                    {stamps[key] > 0 ? '+' : ''}
                    {stamps[key]}
                  </b>
                </>
              ) : (
                <LockKeyhole aria-label="Empty" size={22} />
              )}
            </div>
          );
        })}
      </div>
      {!full ? (
        <>
          <p>Trace the marks on the backs of three different relics. Both lamps leave the same mark.</p>
          <p className={s.tip}>
            {source
              ? 'Try the ' + labels[source][0].toLowerCase().replace(/^the /, '') + '.'
              : 'Turn a relic over for a lead outside the cabinet.'}
          </p>
          <button type="button" className={s.press} onClick={back}>
            Inspect relics
          </button>
        </>
      ) : (
        <div className={s.works}>
          <div className={s.dial} role="group" aria-label="Choose the next hour">
            <span className={s.needle} style={{ transform: 'rotate(' + rotation + 'deg)' }} />
            <span className={s.rivet} aria-hidden />
            {Array.from({ length: 12 }, (_, i) => {
              const n = i + 1;
              const angle = (n * Math.PI) / 6;
              return (
                <button
                  type="button"
                  key={n}
                  aria-label={'Hour ' + n}
                  aria-current={n === at ? 'step' : undefined}
                  data-miss={n === miss || undefined}
                  onClick={() => choose(n)}
                  style={{ left: 50 + 40 * Math.sin(angle) + '%', top: 50 - 40 * Math.cos(angle) + '%' }}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <div className={s.setting}>
            <div role="status">
              <p>
                {miss && <>At {miss} the hand springs back. </>}From {at}, count {Math.abs(jump)}{' '}
                {jump > 0 ? 'clockwise' : 'counterclockwise'}. Tap that hour.
              </p>
              {hint && (
                <p className={s.confirm}>
                  {at} {jump > 0 ? '+' : '−'} {Math.abs(jump)} lands on {moves[index]}.
                </p>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  playPageTurn();
                  ask(!hint);
                }}
                aria-expanded={hint}
              >
                <HelpCircle size={17} aria-hidden />
                {hint ? 'Hide hint' : 'Hint'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playRail('point');
                  save(blankBook());
                  back();
                }}
              >
                <RotateCcw size={16} aria-hidden /> Clear marks
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
