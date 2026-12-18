import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Feather,
  Film,
  LockKeyhole,
  Newspaper,
  SkipForward,
  Waves,
} from 'lucide-react';
import type { WorkshopProps } from './Tag';
import { boardFerry, dropOff, shifts, type Satchel } from './ledger';
import { type Mate } from './channel';
import { shape } from './guideText';
import { shiftBook } from './shifts';
import { endings, speaker, story, titles } from './passengers';
import { Badge } from './Badge';
import { Quay } from './Quay';
import { Crossing } from './Crossing';
import { stitch, type Scene } from './Tide';
import { prefersCalm } from '../../../settings';
import s from './Harbour.module.css';

type Props = WorkshopProps & { cue: (music: Scene) => void };
type Stage =
  | { page: 'book' }
  | { page: 'scene'; chapter: number; line: number; replaying?: boolean }
  | { page: 'crew' | 'play'; index: number }
  | { page: 'choice' };
const intro = (chapter: number, replaying = false): Stage => ({ page: 'scene', chapter, line: 0, replaying });
const launch = (index: number): Stage =>
  index >= shifts ? intro(3) : { page: index >= 3 ? 'crew' : 'play', index };
const label = (n: number) => String(n).padStart(2, '0');
const lesson = ['Paper', 'Names', 'Fare', 'Evidence', 'Ink', 'Water'];

function Stamps({ book }: { book: Satchel }) {
  return (
    <div className={s.stamps}>
      {shiftBook().map((shift, i) => {
        const passed = i < book.passed,
          clean = book.clean.includes(i);
        return (
          <span
            data-printed={clean ? 'gold' : passed ? 'silver' : 'none'}
            key={i}
            aria-label={shift.name + ' · ' + (clean ? 'Clean' : passed ? 'Rescued' : 'Awaiting rescue')}
          >
            {clean ? <Award size={19} /> : passed ? <Feather size={17} /> : label(i + 1)}
          </span>
        );
      })}
    </div>
  );
}

export default function Harbour({ book, mark, settings, leave, cue, back }: Props) {
  const [state, go] = useState<Stage>(() => (book.passed ? { page: 'book' } : intro(0)));
  const [mate, appoint] = useState<Mate>('bishop');
  const [calm] = useState(prefersCalm);
  const field = useRef<HTMLDivElement>(null);
  const latest = useRef(state);
  const posts = shiftBook(mate);
  const chair = () => go({ page: 'book' });
  const reserved = book.clean.length === shifts;
  const postmarked = useRef(false);
  const music: Scene =
    state.page === 'play'
      ? state.index >= 3
        ? 'chase'
        : 'ferry'
      : state.page === 'scene' && state.chapter > 3
        ? 'dawn'
        : state.page === 'book' && book.endings.length
          ? 'dawn'
          : 'ferry';
  useLayoutEffect(() => {
    if (state.page === 'play' || state.page === 'book') return;
    back.current = () => {
      chair();
      return true;
    };
    return () => {
      back.current = undefined;
    };
  }, [back, state.page]);
  useEffect(() => {
    cue(music);
  }, [music, cue]);
  useLayoutEffect(() => {
    const node = field.current;
    if (node) {
      const top = node.closest('dialog');
      if (top) top.scrollTop = 0;
      if (state.page !== latest.current.page || state.page !== 'scene') node.focus({ preventScroll: true });
    }
    latest.current = state;
  }, [state]);
  function launchJob(index: number) {
    stitch('turn');
    go(launch(index));
  }
  function nextJob(index: number) {
    if (index === 1 || index === 3 || index === 5) go(intro((index + 1) / 2));
    else launchJob(index + 1);
  }
  function decide(choice: 0 | 1) {
    mark(boardFerry(book, choice));
    stitch(choice ? 'wash' : 'ticket');
    go(intro(4 + choice));
  }
  function layout() {
    if (state.page === 'play') {
      const i = state.index;
      return (
        <Crossing
          key={i}
          back={back}
          post={posts[i]}
          number={i}
          settings={settings}
          stamp={(clean) => mark(dropOff(book, i, clean))}
          next={() => nextJob(i)}
          leave={chair}
        />
      );
    }
    if (state.page === 'scene') {
      const { chapter, line, replaying } = state;
      const script = story[chapter],
        shot = script[line],
        last = line === script.length - 1;
      const finish = () => {
        if (replaying || chapter > 3) chair();
        else if (chapter === 3) go({ page: 'choice' });
        else launchJob(chapter * 2);
      };
      const forward = () => {
        if (last) return finish();
        // The hidden answering phrase belongs to the gold postmark. Paging
        // back over the reveal should not restart it or cut off its tail.
        if (chapter >= 4 && reserved && line + 2 === script.length && !postmarked.current) {
          postmarked.current = true;
          stitch('home');
        }
        go({ ...state, line: line + 1 });
      };
      return (
        <div className={s.reel} data-reel={chapter}>
          <div className={s.pic}>
            <Quay key={chapter + '-' + line} shot={shot} gl={settings.board3d} calm={calm} />
          </div>
          <div className={s.script}>
            <small>
              {titles[chapter]} · {label(line + 1)} / {label(script.length)}
            </small>
            <div aria-live="polite" aria-atomic="true">
              <h1>{speaker(shot)}</h1>
              <blockquote>“{shot.line}”</blockquote>
            </div>
            {chapter >= 4 && last && (
              <>
                <p>
                  {chapter === 4 ? 'The warrant ran on page one.' : 'The city has lost the list.'} A folded
                  feather now marks your Journal.
                </p>
                {reserved && (
                  <p className={s.postmark}>
                    Six clean seals · A note from Ada
                    <br />
                    “The little one kept both slices. Excellent.”
                  </p>
                )}
              </>
            )}
            <div className={s.nav}>
              <button
                type="button"
                aria-label="Previous line"
                disabled={line === 0}
                onClick={() => go({ ...state, line: line - 1 })}
              >
                <ArrowLeft size={20} />
              </button>
              <button type="button" className={s.action} onClick={forward}>
                {!last
                  ? 'Next'
                  : replaying || chapter > 3
                    ? 'Shift book'
                    : chapter === 3
                      ? 'Decide'
                      : 'To the river'}{' '}
                <ArrowRight size={18} />
              </button>
              {!last ? (
                <button type="button" onClick={finish}>
                  <SkipForward size={16} /> Skip scene
                </button>
              ) : null}
            </div>
          </div>
        </div>
      );
    }
    if (state.page === 'crew') {
      const { index } = state,
        post = posts[index];
      return (
        <div className={s.crew}>
          <small>
            Shift {label(index + 1)} · {post.coats.length + post.waiting.length} birds
          </small>
          <h1>{post.name}</h1>
          <p>Your rook needs a partner. Pick one for this crossing.</p>
          <div className={s.choose}>
            {(['bishop', 'knight'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={mate === kind}
                onClick={() => {
                  appoint(kind);
                  stitch('dial', kind === 'bishop' ? 0 : 2);
                }}
              >
                <span>
                  <Badge kind={kind} />
                </span>
                <b>{kind}</b>
                {shape[kind]}
                {mate === kind && <Check size={18} aria-hidden />}
              </button>
            ))}
          </div>
          <div className={s.nav}>
            <button type="button" onClick={chair}>
              <BookOpen size={18} /> Shifts
            </button>
            <button
              className={s.action}
              type="button"
              onClick={() => {
                go({ page: 'play', index });
                stitch('gate');
              }}
            >
              Start shift <ArrowRight size={18} />
            </button>
          </div>
        </div>
      );
    }
    if (state.page === 'choice') {
      return (
        <div className={s.reel}>
          <div className={s.pic}>
            <Quay shot={story[3][1]} gl={settings.board3d} calm={calm} still />
          </div>
          <div className={s.script}>
            <small>The last page</small>
            <h1>What survives?</h1>
            <p>Ada holds the register over the rail. The order and the addresses share one sheet.</p>
            <div className={s.verdict}>
              <button type="button" onClick={() => decide(0)}>
                <Newspaper />
                <span>
                  <b>{endings[0]}</b>Expose the Crown’s order and the families it names.
                </span>
              </button>
              <button type="button" onClick={() => decide(1)}>
                <Waves />
                <span>
                  <b>{endings[1]}</b>Protect their homes and lose the evidence.
                </span>
              </button>
            </div>
            <p className={s.foot}>You can revisit this choice in the shift book.</p>
          </div>
        </div>
      );
    }
    const resume =
      book.passed === shifts
        ? book.endings.length
          ? 'Revisit the last page'
          : 'Board the ferry'
        : 'Play shift ' + (book.passed + 1);
    return (
      <div className={s.book}>
        <div className={s.title}>
          <small>
            Night shift · {book.passed} / {shifts} complete
          </small>
          <h1>The shift book</h1>
          <Stamps book={book} />
          <p>
            {reserved
              ? 'Every passenger made it home with a clean seal.'
              : 'Keep all your helpers and avoid dry hits for a clean seal.'}
          </p>
          <button
            className={s.action}
            type="button"
            onClick={() => {
              if (book.passed === shifts && book.endings.length) go({ page: 'choice' });
              else if ([0, 2, 4, 6].includes(book.passed)) go(intro(book.passed / 2));
              else launchJob(book.passed);
            }}
          >
            {resume}
            <ArrowRight size={17} />
          </button>
          <button type="button" onClick={leave}>
            Return to journal
          </button>
        </div>
        <div className={s.list}>
          <h2>Crossings</h2>
          {posts.map((post, i) => (
            <button key={i} type="button" disabled={i > book.passed} onClick={() => launchJob(i)}>
              <span>{label(i + 1)}</span>
              <b>{post.name}</b>
              {i > book.passed ? (
                <LockKeyhole size={17} aria-label="Locked" />
              ) : book.clean.includes(i) ? (
                <Award size={19} aria-label="Clean" />
              ) : i < book.passed ? (
                <Check size={18} aria-label="Done" />
              ) : (
                <ArrowRight size={18} aria-hidden />
              )}
            </button>
          ))}
          <h2>
            <Film size={18} aria-hidden /> Screens at the quay
          </h2>
          <div className={s.films}>
            {story.map(
              (_, i) =>
                (i < 4 ? book.passed >= i * 2 : book.endings.includes(i - 4)) && (
                  <button type="button" key={i} onClick={() => go(intro(i, true))}>
                    {lesson[i]}
                  </button>
                ),
            )}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div ref={field} tabIndex={-1} className={s.room} data-harbour={state.page}>
      {layout()}
    </div>
  );
}
