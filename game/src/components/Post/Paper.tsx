import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, RotateCcw, Undo2, X } from 'lucide-react';
import { useModalSheet } from '../../a11y/useModalSheet';
import type { Story } from './reporter';
import { sessionOnly } from './ledger';
import { articles } from './stories';
import { answer, help, misprints, nextLetter, start, step } from './drums';
import { Woodcut } from './Woodcut';
import { usePressSound } from './pressSound';
import s from './Paper.module.css';

type Props = { issues: readonly Story[]; exit: () => void };
const numerals = ['I', 'II', 'III', 'IV'];

function Furniture() {
  return (
    <svg viewBox="0 0 160 30" aria-hidden>
      <path d="M6 15H154M38 11H68M92 11H122M38 19H68M92 19H122" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M80 3L90 15 80 27 70 15Z M10 12L14 15 10 18 6 15Z M150 12L154 15 150 18 146 15Z"
        fill="currentColor"
      />
      <path d="M80 9L84 15 80 21 76 15Z" fill="#342223" />
    </svg>
  );
}

function Article({ id }: { id: Story | 'edition' }) {
  const extra = id === 'edition';
  const story = extra
    ? {
        title: 'Rook takes the night shift',
        body: 'The last train left without the evening papers. A rook took the straight line to the river and handed each copy to a pigeon.',
        line: 'One copy addressed to nobody was left at Lost & Found.',
      }
    : articles[id];
  return (
    <article className={s.page} data-extra={extra || undefined}>
      <div className={s.strip} aria-hidden="true">
        <b>{extra ? 'Stop press' : 'Park edition'}</b>
        <span>One crumb</span>
      </div>
      <Woodcut kind={id} />
      <div className={s.story} aria-live="polite" aria-atomic="true">
        <h3 tabIndex={-1} aria-describedby="post-copy post-caption">
          {story.title}
        </h3>
        <p id="post-copy">{story.body}</p>
        <p id="post-caption" className={s.caption}>
          {story.line}
        </p>
      </div>
    </article>
  );
}

export default function Paper({ issues, exit }: Props) {
  const dialog = useModalSheet(true, exit);
  const content = useRef<HTMLDivElement>(null);
  const [issue, setIssue] = useState(0);
  const [press, enter] = useState(false);
  const [stack, setStack] = useState([start]);
  const [clue, show] = useState<0 | 1 | 2>(0);
  const word = stack[stack.length - 1];
  const printed = word === answer;
  const hint = help(word);
  const id = issues[issue % issues.length];
  const sound = usePressSound(press ? undefined : id);
  // Each section replaces the button that opened it. Keep focus within
  // the sheet, and let the first drum read the instructions on entry.
  const sectionName = !press ? 'paper' : printed ? 'edition' : 'machine';
  const previous = useRef(sectionName);
  useLayoutEffect(() => {
    if (sectionName === previous.current) return;
    previous.current = sectionName;
    const selector = sectionName === 'machine' ? 'button' : 'h3';
    content.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
    if (content.current) content.current.scrollTop = 0;
  }, [sectionName]);
  const turnPage = (n: number) => {
    setIssue((issue + n + issues.length) % issues.length);
    if (content.current) content.current.scrollTop = 0;
  };
  function section(on: boolean) {
    if (on) sound('paper');
    enter(on);
  }
  function reset() {
    sound('ratchet');
    show(0);
    setStack([start]);
    if (content.current) content.current.scrollTop = 0;
  }
  function lever(n: number) {
    if (printed) return;
    const line = step(word, n);
    setStack([...stack, line]);
    if (line === answer) {
      sound('edition', n);
      window.dispatchEvent(new Event('pigeon:extra'));
    } else sound(misprints[line] ? 'misprint' : 'ratchet', n);
  }
  const hintText =
    clue === 1
      ? 'Set the four drums to ROOK. Start on the left.'
      : clue === 2 && hint
        ? 'Press ' +
          numerals[hint.lever] +
          ' ' +
          (hint.times === 1 ? 'once' : hint.times + ' times') +
          ' to set ' +
          answer[hint.lever] +
          '.'
        : '';
  return (
    <div className={s.veil} onClick={exit}>
      <section
        className={s.panel}
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <div>
            <small>Fleet Street · Night desk</small>
            <h2 id="post-title" tabIndex={-1}>
              The Pigeon Post
            </h2>
          </div>
          <button type="button" onClick={exit} aria-label="Close newspaper">
            <X size={20} />
          </button>
        </header>
        <div className={s.scroll} ref={content}>
          {!press ? (
            <>
              <Article id={id} />
              {issues.length > 1 && (
                <div className={s.leaf}>
                  <button type="button" aria-label="Previous clipping" onClick={() => turnPage(-1)}>
                    <ChevronLeft size={22} />
                  </button>
                  <b>
                    Clipping {(issue % issues.length) + 1} / {issues.length}
                  </b>
                  <button type="button" aria-label="Next clipping" onClick={() => turnPage(1)}>
                    <ChevronRight size={22} />
                  </button>
                </div>
              )}
              {issues.length < 3 ? (
                <div className={s.rumour}>
                  <strong>Three stories start the press · {issues.length} / 3</strong>
                  <p>
                    We file curious openings and unlikely moves in Standard chess. Try{' '}
                    {!issues.includes('bird')
                      ? 'opening with the f-pawn two squares.'
                      : !issues.includes('orange')
                        ? 'opening with the b-pawn two squares.'
                        : 'opening with the g-pawn two squares.'}
                  </p>
                </div>
              ) : (
                <button className={s.action} type="button" onClick={() => section(true)}>
                  Behind the press
                  <Furniture />
                </button>
              )}
              {sessionOnly() && (
                <p className={s.warning}>Storage blocked · keep this tab open to keep your clippings.</p>
              )}
            </>
          ) : printed ? (
            <>
              <Article id="edition" />
              <div className={s.leaf}>
                <button type="button" onClick={() => section(false)}>
                  Clippings
                </button>
                <button type="button" onClick={reset}>
                  Reset press
                </button>
              </div>
            </>
          ) : (
            <div className={s.machine}>
              <div className={s.chase}>
                <div className={s.nameplate}>
                  <Furniture />
                  No. 4<Furniture />
                </div>
                <div
                  className={s.keys}
                  role="group"
                  aria-label="Type drums"
                  aria-describedby="post-riddle post-rules"
                >
                  {[...word].map((letter, i) => (
                    <button
                      type="button"
                      key={i}
                      data-hint={(clue === 2 && i === hint?.lever) || undefined}
                      aria-label={
                        'Drum ' +
                        (i + 1) +
                        ' · ' +
                        letter +
                        ' to ' +
                        nextLetter(letter) +
                        (i === 3 ? '' : ' · previous letter on drum ' + (i + 2))
                      }
                      onClick={() => lever(i)}
                    >
                      <span>
                        <b key={letter}>{letter}</b>
                      </span>
                      <strong>{numerals[i]}</strong>
                    </button>
                  ))}
                </div>
                <p className={s.ring}>C → R → O → W → K → C</p>
              </div>
              <div className={s.desk}>
                <h3>Editor’s riddle</h3>
                <p id="post-riddle">Set the name of a bird that moves in straight lines on a chessboard.</p>
                <p id="post-rules">Each drum steps forward and turns its right neighbour back one letter.</p>
                <div className={s.notes} role="status" aria-atomic="true">
                  <b>{word}</b>
                  <span>{misprints[word] || hintText || 'The rightmost drum turns alone.'}</span>
                  {misprints[word] && hintText && <span>{hintText}</span>}
                </div>
                <div className={s.actions}>
                  <button type="button" onClick={() => section(false)} aria-label="Back to clippings">
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    disabled={stack.length === 1}
                    onClick={() => {
                      sound('ratchet');
                      setStack(stack.slice(0, -1));
                    }}
                  >
                    <Undo2 size={15} />
                    Undo
                  </button>
                  <button type="button" onClick={() => show(clue === 2 ? 0 : clue === 1 ? 2 : 1)}>
                    <Lightbulb size={15} />
                    {clue === 2 ? 'Hide' : clue === 1 ? 'Help' : 'Hint'}
                  </button>
                  <button type="button" aria-label="Reset press" onClick={reset}>
                    <RotateCcw size={17} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
