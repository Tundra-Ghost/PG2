import { trail, learn, keys, chords, windows } from './glass/ledger';
import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleCheck,
  CirclePlay,
  Eye,
  Feather,
  Link2,
  Play,
  Music2,
  RotateCcw,
  Shield,
  SkipForward,
  Undo2,
  X,
} from 'lucide-react';
import { illustration } from '../ModCard/illustration';
import { loadSettings, motionScale, prefersCalm, type AppSettings } from '../../settings';
import { playClick, playMove, playPageTurn, playSound } from '../../sound';
import { districtStyle } from './ArenaArt';
import { scout } from './ArenaScout';
import { roostCue, roostImpact } from './audio';
import { moves } from './battle';
import { Portrait } from './Cast';
import { attempt, explainMiss, feedback, guide, lessons, practice, type Action } from './practice';
import { lossSummary, square } from './scouting';
import { playSigils } from './SigilAudio';
import { activations } from './sigils';
import type { Battle, Goal } from './types';
import { modifiers } from './winterRules';
import s from './Trials.module.css';

export { practice } from './practice';

const Aria = lazy(() => import('./glass/Aria'));
const Arena = lazy(() => import('./Arena'));

// Keep the index and check marks for this journal visit. Only the active
// table needs to unmount when the player consults another page.
export function usePracticeIndex() {
  const [missions, switchPage] = useState(false);
  const [cleared, mark] = useState<number[]>([]);
  return { missions, switchPage, cleared, mark };
}

export function Trials({ missions, switchPage, cleared, mark }: ReturnType<typeof usePracticeIndex>) {
  const [settings] = useState(loadSettings);
  const [active, open] = useState<number>();
  const [earned, record] = useState(trail);
  const [listening, listen] = useState(false);
  const reveal = useRef(false);
  const invitation = useRef<HTMLButtonElement>(null);
  const echo = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (active !== undefined || !reveal.current) return;
    reveal.current = false;
    const item = invitation.current ?? echo.current;
    item?.scrollIntoView({ block: 'center', behavior: 'instant' });
    item?.focus({ preventScroll: true });
  }, [active]);
  const missing = keys.filter((_, i) => !(earned & (1 << i)));
  const available = lessons.flatMap(({ goal }, id) => (!!goal === missions ? [id] : []));
  return (
    <div className={s.school}>
      <div className={s.pages}>
        {[false, true].map((page) => (
          <button
            key={String(page)}
            aria-pressed={page === missions}
            onClick={() => {
              playClick();
              switchPage(page);
            }}
          >
            {page ? 'Missions' : 'Basics'}
          </button>
        ))}
      </div>
      <div className={s.indexLine}>
        <span>Try a move. Your run stays untouched.</span>
        <span>
          {available.filter((id) => cleared.includes(id)).length} / {available.length} this visit
        </span>
      </div>
      {(!missions || chords(earned)) && earned > 0 && (
        chords(earned) ? (
          <button
            ref={invitation}
            className={s.invitation}
            aria-haspopup="dialog"
            onClick={() => {
              playPageTurn();
              listen(true);
            }}
          >
            <Music2 aria-hidden size={22} />
            <span>
              <b>The Glass Aria</b>
              {windows(earned) === 6 ? 'Return to the choir' : 'A door behind the organ · ' + windows(earned) + ' / 6'}
            </span>
            <ChevronRight aria-hidden size={18} />
          </button>
        ) : (
          <p ref={echo} tabIndex={-1} className={s.echo}>
            <Music2 aria-hidden size={18} />
            A note rings out. Listen for the rest in{' '}
            {missing.map((key) => lessons.find((l) => l.key === key)?.title).join(' and ')}.
          </p>
        )
      )}
      {listening && (
        <Suspense fallback={<p role="status">Lighting the gallery…</p>}>
          <Aria
            settings={settings}
            close={() => {
              listen(false);
              record(trail());
            }}
            sound={sound}
          />
        </Suspense>
      )}
      <div className={s.index}>
        {available.map((id, i) => (
          <button
            key={id}
            aria-haspopup="dialog"
            data-cleared={cleared.includes(id)}
            onClick={() => {
              playPageTurn();
              open(id);
            }}
            style={districtStyle((i + (missions ? 2 : 0)) % 6)}
          >
            <span>
              {cleared.includes(id) ? (
                <Check aria-label="Complete" size={18} />
              ) : (
                String(i + 1).padStart(2, '0')
              )}
            </span>
            <strong>{lessons[id].title}</strong>
            <span>{lessons[id].caption}</span>
            <ChevronRight aria-hidden size={19} />
          </button>
        ))}
      </div>
      {active !== undefined && (
        <Table
          key={active}
          id={active}
          settings={settings}
          close={() => open(undefined)}
          complete={() => {
            mark((done) => (done.includes(active) ? done : [...done, active]));
            const notes = learn(lessons[active].key);
            if (notes !== earned) reveal.current = true;
            record(notes);
          }}
          next={
            active + 1 === lessons.length
              ? undefined
              : () => {
                  switchPage(!!lessons[active + 1].goal);
                  open(active + 1);
                }
          }
        />
      )}
    </div>
  );
}

export function PracticeMission({
  objective,
  goal,
  settings,
  pause,
}: {
  objective: string;
  goal: Goal;
  settings: AppSettings;
  pause: () => () => void;
}) {
  const [visit, setVisit] = useState<{ resume: () => void }>();
  return (
    <>
      <div className={s.objective} data-draft-mission="">
        <p>{objective}</p>
        <button
          aria-haspopup="dialog"
          aria-label="Practice this mission"
          onClick={() => {
            playPageTurn();
            setVisit({ resume: pause() });
          }}
        >
          <CirclePlay aria-hidden size={17} /> Practice
        </button>
      </div>
      {visit && (
        <Table
          id={lessons.findIndex((lesson) => lesson.goal === goal)}
          settings={settings}
          close={() => {
            visit.resume();
            setVisit(undefined);
          }}
        />
      )}
    </>
  );
}

function sound(b: Battle, calm: boolean) {
  const cues = Array.from(new Set(activations(b).map((f) => f.cue)));
  if (cues.length) playSigils(cues);
  roostImpact(b.fx, b.spec.hero, b.w, calm);
  if (b.fx.some((f) => f.type === 'strike' || f.type === 'boom'))
    playSound('capture', cues.length ? 0.48 : 0.68);
  else if (b.fx.some((f) => f.type === 'move')) playMove();
  else if (!cues.length) playClick();
}

interface Frame {
  b: Battle;
  step: number;
  phase: 'ready' | 'reply' | 'success' | 'retry';
}

function source(action: Action) {
  return typeof action === 'string' ? null : action[0];
}

function Table({
  id,
  settings,
  close,
  complete,
  next,
}: {
  id: number;
  settings: AppSettings;
  close: () => void;
  complete?: () => void;
  next?: () => void;
}) {
  const lesson = lessons[id];
  const modal = useRef<HTMLDialogElement>(null);
  const timer = useRef<number>();
  const previous = useRef<Frame>();
  const controls = useRef<HTMLDivElement>(null);
  const [{ b, step, phase }, set] = useState<Frame>(() => ({ b: practice(id), step: 0, phase: 'ready' }));
  const { action, prompt } = useMemo(() => guide(id, step, b), [id, step, b]);
  const [selected, pick] = useState<number | null>(() => source(action));
  const [hint, reveal] = useState(false);
  const ready = phase === 'ready';
  const success = phase === 'success';
  const retry = phase === 'retry';
  const calm = settings.reduceMotion || prefersCalm();
  const legal = ready && selected !== null ? moves(b, selected) : [];
  const forecast = useMemo(() => scout(b, ready ? selected : null), [b, ready, selected]);
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => {
      window.clearTimeout(timer.current);
      dialog.close();
    };
  }, []);

  useLayoutEffect(() => {
    const host = modal.current;
    // When an ability button is replaced, keep keyboard focus in the
    // lesson. Board navigation retains its own square while it has focus.
    if (host && !host.contains(document.activeElement))
      controls.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [phase, step]);

  function restore(frame?: Frame) {
    window.clearTimeout(timer.current);
    const start: Frame = frame ?? { b: practice(id), step: 0, phase: 'ready' };
    set(start);
    pick(source(guide(id, start.step, start.b).action));
    reveal(false);
    previous.current = undefined;
    playPageTurn();
  }

  function tryAction(input: Action) {
    if (!ready) return;
    const outcome = attempt(id, step, b, input);
    if (!outcome) return;
    previous.current = { b, step, phase };
    const { played, after, success, missed } = outcome;
    pick(null);
    reveal(false);
    sound(played, calm);
    function finish() {
      if (after !== played) sound(after, calm);
      if (!success && !missed) {
        set({ b: after, step: step + 1, phase: 'ready' });
        pick(source(guide(id, step + 1, after).action));
        return;
      }
      set({ b: after, step, phase: success ? 'success' : 'retry' });
      if (success) {
        complete?.();
        timer.current = window.setTimeout(() => playSound('achievement', 0.4), calm ? 160 : 420);
      } else if (!after.fx.length) roostCue('warning');
    }
    // Keep the action and reply in separate frames so players see whether
    // the move, the hazard, or the opponent caused a loss.
    if (played === after) finish();
    else {
      set({ b: played, step, phase: 'reply' });
      timer.current = window.setTimeout(finish, calm ? 410 : 760 * motionScale(settings.animationSpeed));
    }
  }

  function choose(at: number) {
    if (!ready) return;
    if (selected !== null && legal.includes(at)) {
      tryAction([selected, at]);
      return;
    }
    playClick();
    reveal(false);
    pick(b.units.some((p) => !p.enemy && p.at === at) && selected !== at ? at : null);
  }

  const reply = phase === 'reply';
  const turn = Math.min(b.turn, b.limit);
  const sweep = ready && b.hazard === 'sweep';
  const train = ready && b.hazard === 'train';
  const metric = train
    ? 'Train · 1 damage'
    : sweep
      ? 'Broom · c1'
      : 'Turn ' + turn + (lesson.goal ? ' / ' + b.limit : '');
  const progress = feedback(id, b);
  const destination = typeof action !== 'string' && hint ? action[1] : null;
  const canPass = ['hazard', 'shield', 'turf', 'survive', 'subway'].includes(lesson.key) && action !== 'pass';
  const headline = success
    ? 'Lesson complete'
    : retry
      ? 'Try another line'
      : reply
        ? 'Rival reply'
        : 'Step ' + (step + 1) + ' of ' + lesson.steps.length;
  const body = success
    ? lesson.takeaway
    : retry
      ? explainMiss(id, b)
      : reply
        ? b.warning || 'Watch the board as the rival answers.'
        : prompt;
  const exit = complete ? 'Lessons' : 'Back to draft';
  return (
    <dialog
      ref={modal}
      className={s.table}
      aria-label={'Practice · ' + lesson.title}
      style={districtStyle(b.spec.district)}
      data-calm={calm}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <div className={s.layout}>
        <div className={s.heading}>
          <div className={s.coach}>
            <Portrait id={0} />
          </div>
          <div>
            <small>Pip’s practice table</small>
            <h2>{lesson.title}</h2>
          </div>
          <button aria-label="Close practice" onClick={close}>
            <X aria-hidden size={22} />
          </button>
        </div>
        <div role="status" aria-atomic="true" className={s.instructions} data-stage={phase}>
          <div className={s.stage} key={phase + step}>
            {success && <CircleCheck size={18} aria-hidden />}
            {headline}
            <span aria-hidden>
              {lesson.steps.map((_, i) => (
                <i key={i} data-lit={i <= step || success} />
              ))}
            </span>
          </div>
          <p>{body}</p>
          {success && lossSummary(b) && <p className={s.casualty}>{lossSummary(b)}</p>}
        </div>
        <div
          className={s.board}
          data-sweep={sweep}
          role="group"
          aria-label="Practice board"
          aria-disabled={!ready}
        >
          <Suspense
            fallback={
              <div className={s.loading} role="status">
                Setting the table…
              </div>
            }
          >
            <Arena
              battle={b}
              selected={ready ? selected : null}
              legal={legal}
              forecasts={ready ? forecast.forecasts : undefined}
              risk={ready && selected !== null ? forecast.risk : undefined}
              preview={destination}
              onPick={choose}
              tilt={35}
              settings={settings}
            />
          </Suspense>
        </div>
        <div className={s.readout}>
          <span data-alert={sweep || train}>{metric}</span>
          <strong key={progress}>{progress}</strong>
        </div>
        <div className={s.controls} ref={controls}>
          {ready && typeof action !== 'string' && (
            <button
              className={s.main}
              aria-label={hint ? undefined : 'Show suggested move'}
              onClick={() => {
                if (hint) tryAction(action);
                else {
                  playClick();
                  pick(action[0]);
                  reveal(true);
                }
              }}
            >
              {hint ? (
                <>
                  <Play size={16} aria-hidden /> Play {square(b, action[0])} → {square(b, action[1])}
                </>
              ) : (
                <>
                  <Eye size={18} aria-hidden /> Show move
                </>
              )}
            </button>
          )}
          {ready && action === 'aegis' && (
            <button className={s.main} onClick={() => tryAction('aegis')}>
              <Shield size={18} aria-hidden /> Aegis
            </button>
          )}
          {ready && action === 'wingbeat' && (
            <button className={s.main} onClick={() => tryAction('wingbeat')}>
              <Feather size={18} aria-hidden /> Wingbeat
            </button>
          )}
          {ready && action === 'pair' && (
            <button className={s.main} onClick={() => tryAction('pair')}>
              <span className={s.card} style={illustration('MOD-' + modifiers.escort[3])} />
              <Link2 size={17} aria-hidden />
              <span className={s.card} style={illustration('MOD-' + modifiers.bunker[3])} />
              Pair the cards
            </button>
          )}
          {ready && (canPass || action === 'pass') && (
            <button className={canPass ? undefined : s.main} onClick={() => tryAction('pass')}>
              <SkipForward size={18} aria-hidden /> Pass
            </button>
          )}
          {reply && <span>Resolving the reply…</span>}
          {retry && (
            <button className={s.main} onClick={() => restore(previous.current)}>
              <Undo2 size={18} aria-hidden /> Retry step
            </button>
          )}
          {success && (
            <button
              className={s.main}
              onClick={() => {
                playPageTurn();
                (next ?? close)();
              }}
            >
              {next ? 'Next lesson' : exit} <ArrowRight size={18} aria-hidden />
            </button>
          )}
        </div>
        <div className={s.tools}>
          <button onClick={() => restore()}>
            <RotateCcw size={16} aria-hidden /> Reset
          </button>
          {(!success || next) && (
            <button onClick={close}>
              {success && complete && keys.includes(lesson.key) && <Music2 aria-hidden size={16} />}
              {exit}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
