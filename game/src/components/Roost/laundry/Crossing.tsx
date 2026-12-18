import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, Lightbulb, Redo2, RotateCcw, Undo2, Waves, X } from 'lucide-react';
import { prefersCalm, type AppSettings } from '../../../settings';
import { openGate, incoming, play, square, type Move, type Passage, type Shift, type Tide } from './channel';
import { shifts } from './ledger';
import type { BackLayer } from './Tag';
import { guide, type Line } from './lifeline';
import { present, rewind, seek, playMove } from './reel';
import { shape, warning, verdict, describe, result } from './guideText';
import { WaterTable } from './WaterTable';
import { stitch } from './Tide';
import s from './Crossing.module.css';

type Props = {
  back: BackLayer;
  post: Shift;
  number: number;
  settings: AppSettings;
  stamp: (clean: boolean) => void;
  next: () => void;
  leave: () => void;
};

const teach = [
  'Tap the ivory rook, then take the pawn on the blue waves at b3.',
  'Wait on blue waves. A pawn drifting onto you there is rescued, too.',
  'Follow the steam around the bend. A rag blocks your old square for one turn after a dry hit.',
  'Watch the vents. + opens next turn and − goes dark. The tide uses today’s steam.',
  'Catch two at once. Take one pawn on steam with a second pawn right above it.',
  'The vents change sides. Watch each inlet and use your other helper to cover the far bank.',
];
const count = (n: number) => String(n).padStart(2, '0');
const padLabel = (p: Passage) => square(p.step.from) + ' → ' + square(p.step.to);
function describeDrift(t: Tide) {
  const immediate = incoming(t);
  const arrival = immediate[0] ?? t.waiting[0];
  if (!arrival) return 'All birds in the channel';
  const wait = arrival.due - t.turn;
  return wait <= 1 ? 'Next · ' + square(arrival.at) : square(arrival.at) + ' in ' + wait + ' moves';
}

function* solve(t: Tide): Generator<number, Line> {
  const first = yield* guide(t, 0, 620);
  if (first.complete) return first;
  return yield* guide(t, 2, 1600);
}

function Manual({ close, post }: { close: () => void; post: Shift }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={s.manual}
      aria-labelledby="water-rules"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <header>
        <h2 id="water-rules">Read the river</h2>
        <button type="button" aria-label="Close rules" onClick={close}>
          <X />
        </button>
      </header>
      <p>
        Every dark pawn carries one bird. Return them all before any pawn falls past row 1. Take your time.
        Nothing here costs a campaign life.
      </p>
      <ol>
        <li>
          <b>Move one helper.</b> Tap it, then tap a marked square. Tap the same piece to cancel.{' '}
          {post.helpers.map((h) => (
            <span key={h.id}>
              {h.kind} · {shape[h.kind]}
            </span>
          ))}
        </li>
        <li>
          <b>Catch in steam ✓</b> Take a pawn on a turquoise wave to free its bird. Or wait there and let a
          pawn drift onto you. You can do both in one turn.
        </li>
        <li>
          <b>Watch dry land ↺</b> A dry capture sends the same pawn to the top of its column. It leaves a
          blocking rag on your old square for one turn. If a pawn drifts onto you on dry stone, you lose that
          helper.
        </li>
        <li>
          <b>Then the tide pulls.</b> All other pawns move down one square. Arrows above the board show new
          arrivals. A red ! marks the last row. If two birds arrive together at one inlet, the second waits.
        </li>
        <li>
          <b>Then the steam changes.</b> A + opens, a − closes. The current turn always uses the waves you see
          now.
        </li>
      </ol>
      <p>
        <b>Clean seal</b> · Bring every bird home without a dry hit or a lost helper. Hints, Undo and Retry
        are always free.
      </p>
      <p>
        Arrows move focus. Enter selects and Escape cancels. Confirm a risky destination by choosing it again.
      </p>
      <button type="button" onClick={close}>
        Back to the river
      </button>
    </dialog>
  );
}

export function Crossing({ back, post, number, settings, stamp, next, leave }: Props) {
  const [calm] = useState(prefersCalm);
  const [reel, change] = useState(() => rewind(openGate(post)));
  const [manual, explain] = useState(false);
  const [selection, pick] = useState<number | null>(null);
  const [pinned, pin] = useState<Passage>();
  const [hover, look] = useState<number | null>(null);
  const [preview, toggle] = useState(false);
  const [message, say] = useState('');
  const [busy, lock] = useState(false);
  const [computing, search] = useState(false);
  const [animate, motion] = useState<Move>();
  const [confirm, ask] = useState<'leave' | 'restart'>();
  const timer = useRef<number>(0);
  const board = useRef<HTMLDivElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const t = present(reel);
  const over = !!t.end;
  const last = reel.record[reel.shown - 1];
  const cursor = t.helpers.find((h) => h.at === selection);
  const line = useMemo(
    () => (selection !== null && hover !== null ? play(t, { from: selection, to: hover }) : undefined),
    [selection, hover, t],
  );
  const view = pinned ?? line;
  const danger = warning(t);
  const changing = t.currents.length > 1;
  const locked = busy || computing || !!confirm || manual;
  const showResult = last && t.end && !busy;

  function clear() {
    pick(null);
    pin(undefined);
    look(null);
    say('');
    ask(undefined);
  }
  function scrub(position: number) {
    if (busy) return;
    clear();
    motion(undefined);
    search(false);
    stitch('turn');
    change(seek(reel, position));
  }
  function perform(p: Passage) {
    const updated = playMove(reel, p.step);
    if (updated === reel) return;
    const after = present(updated);
    clear();
    lock(true);
    motion(p.step);
    change(updated);
    if (p.dry) stitch('split');
    else if (p.wash.length) stitch('splash', after.rescued);
    else stitch('sweep', p.step.to % 4);
    if (after.end === 'done') stamp(after.clean);
    timer.current = window.setTimeout(
      () => {
        lock(false);
        if (after.end === 'done') stitch('gate');
        else if (after.end) stitch('sink');
        else if (p.swept.length) stitch('snag');
        else if (p.catch.length) stitch('shelter', after.rescued);
        else if (p.arrivals.length) stitch('wake');
      },
      calm ? 80 : 530,
    );
  }
  function choose(at: number) {
    if (locked || over) return;
    if (pinned?.step.to === at) {
      perform(pinned);
      return;
    }
    const h = t.helpers.find((h) => h.at === at);
    if (h) {
      clear();
      if (at !== selection) {
        pick(at);
        stitch('dial', t.helpers.indexOf(h));
      }
      return;
    }
    const p = selection === null ? undefined : play(t, { from: selection, to: at });
    if (!p) {
      pin(undefined);
      say(describe(t, at) + (cursor ? ' · Choose a lit move.' : ' · Pick an ivory piece.'));
      return;
    }
    if (preview || p.dry || p.swept.length || (p.next.end && p.next.end !== 'done')) {
      pin(p);
      say('');
      stitch('turn');
    } else perform(p);
  }
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  useLayoutEffect(() => {
    if (showResult) resultHeading.current?.focus({ preventScroll: true });
  }, [showResult]);
  useEffect(() => {
    if (!computing || over) return;
    let frame = 0;
    const solver = solve(t);
    function step() {
      const start = performance.now();
      while (performance.now() - start < 6) {
        const line = solver.next();
        if (!line.done) continue;
        search(false);
        const move = line.value.route[0];
        if (!move) {
          say('No route found from here. Undo a move and try Hint again.');
          return;
        }
        pick(move.from);
        pin(play(t, move));
        say('Hint');
        stitch('turn');
        return;
      }
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [t, computing, over]);

  function request(action: 'leave' | 'restart') {
    if (busy) return;
    search(false);
    if (!reel.shown || over || action === confirm) {
      if (action === 'leave') leave();
      else {
        clear();
        motion(undefined);
        change(rewind(openGate(post)));
        stitch('turn');
      }
    } else {
      clear();
      ask(action);
    }
  }
  useLayoutEffect(() => {
    back.current = () => {
      if (manual) explain(false);
      else if (confirm) ask(undefined);
      else if (computing) search(false);
      else if (pinned || selection !== null || preview) {
        clear();
        toggle(false);
      } else request('leave');
      return true;
    };
    return () => {
      back.current = undefined;
    };
  });
  const first = !t.turn && !cursor;
  const prompt = busy
    ? result(last)
    : computing
      ? 'Following the current…'
      : view
        ? (message === 'Hint' ? 'Hint · ' : '') + padLabel(view) + ' · ' + result(view)
        : message ||
          (first ? teach[number] : danger) ||
          (cursor ? shape[cursor.kind] : last ? padLabel(last) + ' · ' + result(last) : teach[number]);
  return (
    <div className={s.route} ref={board} data-crossing={number + 1} data-current={t.turn}>
      {manual && <Manual post={post} close={() => explain(false)} />}
      <div className={s.mast}>
        <button type="button" onClick={() => request('leave')} disabled={busy}>
          <BookOpen size={18} /> Shifts
        </button>
        <div>
          <small>
            Shift {count(number + 1)} / {count(shifts)}
          </small>
          <h1>{post.name}</h1>
        </div>
        <button type="button" onClick={() => explain(true)} aria-haspopup="dialog">
          Rules
        </button>
      </div>
      <div className={s.tally}>
        <span>
          <b>
            {t.rescued} / {t.total}
          </b>{' '}
          safe
        </span>
        <span data-clean={t.clean}>
          {t.clean ? <Check size={16} aria-hidden /> : null}
          {t.clean ? 'Clean' : 'Inked'}
        </span>
        <span>{describeDrift(t)}</span>
      </div>
      <div className={s.field}>
        <WaterTable
          state={t}
          selection={selection}
          pinned={pinned}
          still={calm}
          useGL={settings.board3d}
          choose={choose}
          look={look}
          dismiss={clear}
          locked={locked}
          animate={animate}
        />
      </div>
      <div className={s.side}>
        {showResult ? (
          <div className={s.finish} data-won={t.end === 'done'}>
            <small>
              {t.end === 'done' ? (t.clean ? 'Clean seal earned' : 'Shift stamped') : 'No lives spent'}
            </small>
            <h2 ref={resultHeading} tabIndex={-1}>
              {t.end === 'done' ? 'Home and dry' : 'Caught in the wash'}
            </h2>
            <p>{verdict(last)}</p>
            {t.end === 'done' ? (
              <button className={s.gold} type="button" onClick={next}>
                {number === shifts - 1 ? 'Board the ferry' : 'Continue'} <ArrowRight size={18} />
              </button>
            ) : (
              <button type="button" className={s.gold} onClick={() => scrub(reel.shown - 1)}>
                <Undo2 size={18} /> Undo last move
              </button>
            )}
            <button type="button" onClick={() => request('restart')}>
              Retry shift
            </button>
          </div>
        ) : confirm ? (
          <div className={s.finish}>
            <h2>{confirm === 'restart' ? 'Start this shift over?' : 'Leave this shift?'}</h2>
            <p>Finished shifts stay stamped. This board will reset.</p>
            <button type="button" className={s.gold} onClick={clear}>
              Keep playing
            </button>
            <button type="button" onClick={() => request(confirm)}>
              {confirm === 'restart' ? 'Restart now' : 'Leave board'}
            </button>
          </div>
        ) : (
          <>
            <div className={s.brief}>
              <small>Every bird must reach the ferry</small>
              <p>
                {first
                  ? 'Pawns drift toward the spillway after each move. Catch them on a wave or wait there to intercept them.'
                  : teach[number]}
              </p>
              <span>
                <Waves size={19} /> Rescue in steam {changing ? ' · + opens · − closes' : ''}
              </span>
            </div>
            <div
              className={s.tell}
              role="status"
              data-warning={
                !busy &&
                !first &&
                !!(view
                  ? view.dry || view.swept.length || (view.next.end && view.next.end !== 'done')
                  : danger)
              }
            >
              <small>
                {busy
                  ? 'Tide moving'
                  : pinned
                    ? 'Tap ' + square(pinned.step.to) + ' again to play'
                    : computing
                      ? 'Finding a move'
                      : cursor
                        ? cursor.kind +
                          ' ' +
                          square(cursor.at) +
                          ' · ' +
                          (preview ? 'Preview on' : 'Choose a square')
                        : 'Turn ' + (t.turn + 1) + ' · Choose a helper'}
              </small>
              <p>{prompt}</p>
            </div>
            <div className={s.keys}>
              <button
                type="button"
                title="Undo"
                aria-label="Undo"
                disabled={busy || !reel.shown}
                onClick={() => scrub(reel.shown - 1)}
              >
                <Undo2 />
              </button>
              <button
                type="button"
                title="Redo"
                aria-label="Redo"
                disabled={busy || reel.shown === reel.record.length}
                onClick={() => scrub(reel.shown + 1)}
              >
                <Redo2 />
              </button>
              <button
                type="button"
                aria-pressed={preview}
                disabled={busy || computing}
                onClick={() => {
                  toggle(!preview);
                  pin(undefined);
                  say('');
                  stitch('turn');
                }}
              >
                Preview
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  clear();
                  search(!computing);
                }}
              >
                <Lightbulb size={17} />
                {computing ? 'Stop' : 'Hint'}
              </button>
              <button
                type="button"
                title="Restart shift"
                aria-label="Restart shift"
                disabled={busy}
                onClick={() => request('restart')}
              >
                <RotateCcw />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
