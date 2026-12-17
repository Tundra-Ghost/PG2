import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, Clock3, Fingerprint, RotateCw } from 'lucide-react';
import { playPageTurn } from '../../sound';
import { playRail } from '../../sfx';
import { useFinds } from './finds';
import { Keepsake } from './Keepsake';
import { collection, lead, labels, isMark, stamps, type Exhibit } from './reliquary';
import { addMark, keepBook, openBook, type Book } from './stampBook';
import { CaseClock } from './CaseClock';
import s from './Cabinet.module.css';

export function Cabinet({ ascend }: { ascend: () => void }) {
  const finds = useFinds();
  const items = collection(finds);
  const [view, set] = useState<Exhibit | 'clock' | undefined>();
  const [opened, turn] = useState(false);
  const [where, hint] = useState(false);
  const [entry, update] = useState(() => openBook(finds));
  const book = entry.marks.every((id) => finds.has(id)) ? entry : openBook(finds);
  const clock = finds.has('belfry') || finds.has('bell');
  const root = useRef<HTMLDivElement>(null);
  const last = useRef<string>();
  const current = view === 'clock' || (view && finds.has(view)) ? view : undefined;
  function change(target?: typeof view) {
    playPageTurn();
    turn(false);
    hint(false);
    set(target);
  }
  function save(next: Book) {
    keepBook(next);
    update(next);
  }
  useLayoutEffect(() => {
    const panel = root.current;
    if (!panel) return;
    if (current) {
      panel.parentElement?.scrollTo(0, 0);
      panel.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
      last.current = current;
    } else if (last.current) {
      const target = panel.querySelector<HTMLElement>('[data-id="' + last.current + '"]');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest' });
    }
  }, [current]);
  const first = !clock && !book.marks.length;
  return (
    <div className={s.cabinet} ref={root}>
      {current ? (
        <>
          <button type="button" className={s.back} data-first="" onClick={() => change()}>
            <ArrowLeft size={18} /> All relics
          </button>
          {current === 'clock' ? (
            <CaseClock ready={clock} ascend={ascend} book={book} save={save} back={() => change()} />
          ) : (
            <Inspection
              item={current}
              opened={opened}
              ready={clock}
              book={book}
              where={where}
              onTurn={() => {
                playRail(opened ? 'point' : 'punch', 1);
                turn(!opened);
                hint(false);
              }}
              onHint={() => {
                playPageTurn();
                hint(!where);
              }}
              onStamp={() => {
                if (isMark(current)) {
                  const next = addMark(book, current);
                  playRail('relay', next.marks.length * 2);
                  save(next);
                  change(next.marks.length === 3 ? 'clock' : undefined);
                }
              }}
            />
          )}
        </>
      ) : (
        <>
          {first && (
            <p className={s.note}>Pick up a relic and turn it over. Some bear a clockmaker’s mark.</p>
          )}
          {!finds.has('ticket') && (
            <p className={s.tip}>In the park after dark, something hangs from the table.</p>
          )}
          {!first && (
            <button type="button" className={s.drawer} data-id="clock" onClick={() => change('clock')}>
              <Clock3 aria-hidden />
              <span>
                {clock ? 'The thirteenth bell' : 'The drawer clock'}
                <small>
                  {clock
                    ? finds.has('bell')
                      ? 'Return to the tower'
                      : 'Enter the tower'
                    : book.marks.length === 3
                      ? 'Set the hour'
                      : book.marks.length + ' of 3 marks'}
                </small>
              </span>
              <ChevronRight aria-hidden />
            </button>
          )}
          <ul className={s.shelves}>
            {items.map((item) => {
              const ink = !clock && isMark(item) && book.marks.some((id) => stamps[id] === stamps[item]);
              return (
                <li key={item}>
                  <h3>
                    <button
                      type="button"
                      data-id={item}
                      data-ink={ink || undefined}
                      className={s.tile}
                      onClick={() => change(item)}
                    >
                      <span className={s.preview}>
                        <Keepsake item={item} />
                      </span>
                      <span>{labels[item][0]}</span>
                      {ink && <Fingerprint size={18} aria-label="Mark traced" />}
                    </button>
                  </h3>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

type Props = {
  item: Exhibit;
  opened: boolean;
  ready: boolean;
  where: boolean;
  book: Book;
  onTurn: () => void;
  onHint: () => void;
  onStamp: () => void;
};
function Inspection({ item, opened, ready, where, book, onTurn, onHint, onStamp }: Props) {
  const finds = useFinds();
  const [title, desc] = labels[item];
  const mark = isMark(item) ? stamps[item] : null;
  const ink = book.marks.some((id) => stamps[id] === mark);
  const clue = lead(finds, item);
  return (
    <article className={s.detail}>
      <div className={s.inspect} data-held="">
        <button
          type="button"
          className={s.card}
          data-opened={opened || undefined}
          aria-label={opened ? 'Show front of ' + title : 'Inspect back of ' + title}
          onClick={onTurn}
        >
          <span className={s.art}>
            <Keepsake item={item} />
          </span>
          <span className={s.reverse} aria-hidden>
            {mark ? (
              <>
                <Clock3 size={30} />
                <b>
                  {mark > 0 ? '+' : '−'}
                  {Math.abs(mark)}
                </b>
                <span>Hours</span>
              </>
            ) : (
              <BookOpen size={52} />
            )}
          </span>
        </button>
      </div>
      <div className={s.copy}>
        <h3>{title}</h3>
        <button type="button" className={s.flip} onClick={onTurn} aria-pressed={opened}>
          <RotateCw size={17} aria-hidden /> {opened ? 'Show front' : 'Turn over'}
        </button>
        <div aria-live="polite">
          {!opened ? (
            <p>{desc}</p>
          ) : (
            <>
              {mark !== null && !ready && (
                <>
                  <p>
                    Wind {mark > 0 ? 'ahead' : 'back'} {Math.abs(mark)}{' '}
                    {Math.abs(mark) === 1 ? 'hour' : 'hours'}.
                  </p>
                  {ink ? (
                    <p className={s.confirm}>Mark already traced.</p>
                  ) : book.marks.length < 3 ? (
                    <button type="button" className={s.press} onClick={onStamp}>
                      <Fingerprint aria-hidden /> Trace mark
                    </button>
                  ) : (
                    <p>The clock is full. Set the hour.</p>
                  )}
                </>
              )}
              {!mark && !ready && <p>No clock mark. There’s a note in pencil.</p>}
              {clue ? (
                <div className={s.letter}>
                  <p>{where ? clue[2] : clue[1]}</p>
                  <button type="button" onClick={onHint}>
                    {where ? 'Read the note' : 'Where to look'}
                  </button>
                </div>
              ) : (
                <p>The final line is signed “B. Beak, lost property.”</p>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
