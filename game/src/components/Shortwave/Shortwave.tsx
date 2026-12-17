import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Disc3,
  FastForward,
  Focus,
  ListMusic,
  Pause,
  Radio,
  RadioTower,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { loadSettings, motionScale, prefersCalm } from '../../settings';
import { chime } from './chimes';
import { loadTape, rewind, saveTape, tune, type Tape } from './storage';
import { parts, type Part } from './equipment';
import {
  address,
  arrival,
  capturesToCharge,
  cost,
  pulseCost,
  FINAL,
  forecast,
  LAST,
  legal,
  lossText,
  names,
  play,
  report,
  towerName,
  TOWER,
  waiting,
  type Order,
  type Signal,
} from './signal';
import { useBack } from './useBack';
import { Caller, Draft, Feature, Integrity, Rules, Scanner, Sheet, TapeLog, Victory } from './Panels';
import { Skyline } from './Art';
import Board from './Board';
import s from './Shortwave.module.css';

interface Props {
  exit: () => void;
  reward: () => void;
}
type Panel = 'guide' | 'log' | 'scanner' | 'exit' | 'risk' | 'abandon';
type Tool = 'pause' | 'pulse' | null;
const labels = {
  guide: 'How to defend',
  log: 'Transmission log',
  scanner: 'Signal forecast',
  exit: 'Leave the rooftop?',
  risk: 'Risk a guard?',
  abandon: 'Retune the set?',
};

function lookout(a: Signal, tool: Tool, inspected: number | null) {
  const plan = forecast(a);
  if (tool === 'pause') return 'Reply held · your next move is safe';
  if (inspected !== null) {
    const u = a.units.find((x) => x.at === inspected);
    const target = plan.find((x) => x.from === inspected);
    if (u?.enemy)
      return (
        towerName(u) +
        ' ' +
        address(inspected) +
        (target ? ' → ' + address(target.to) + (target.to >= LAST ? ' · tower hit' : '') : ' · waits')
      );
  }
  const breaches = plan.filter((t) => t.to >= LAST);
  if (breaches.length) {
    if (breaches.some((t) => a.units.find((u) => u.at === t.from)?.boss))
      return 'Censor at the tower · hit her now';
    const fuse = a.deck.includes('fuse') && a.firstLeak;
    return (
      (fuse ? 'Breaker saves one' : 'Tower in danger') +
      ' · ' +
      breaches.map((t) => address(t.from) + ' → ' + address(t.to)).join(' · ')
    );
  }
  const hits = plan.filter((t) => a.units.some((u) => !u.enemy && u.at === t.to));
  if (hits.length)
    return hits
      .map(
        (t) =>
          (a.units.find((u) => u.at === t.to)?.shield ? 'Shield hit' : 'Guard at risk') +
          ' · ' +
          address(t.to),
      )
      .join(' / ');
  if (a.wave === FINAL) return 'Hit the queen · keep her off rank 1';
  if (!plan.length) return 'Next group approaching · move or pass';
  return 'Red marks show the next attacks';
}

function guidance(a: Signal, selected: number | null, tool: Tool, note: string, hints: boolean) {
  if (note) return note;
  if (tool === 'pulse') return 'Tap a jammer to remove it. Survivors advance.';
  if (selected !== null) {
    const actor = a.units.find((u) => u.at === selected);
    if (actor) {
      const boss = a.units.find((u) => u.boss);
      if (boss && boss.hp > 1 && legal(a, actor.at).includes(boss.at)) {
        const next = play(a, { type: 'move', from: actor.at, to: boss.at, pause: tool === 'pause' });
        const dodge = next?.next.units.find((u) => u.boss)?.at;
        if (dodge !== undefined)
          return (
            'Hit the queen · she ' +
            (boss.at === dodge ? 'stays on ' : 'jumps to ') +
            address(dodge) +
            '. Your ' +
            actor.kind +
            ' stays put.'
          );
      }
      return (
        actor.kind +
        ' ' +
        address(actor.at) +
        (hints ? ' · tap a marked square' : ' · pick a destination') +
        ' or tap again to cancel.'
      );
    }
  }
  if (tool === 'pause') return 'Move a light piece. Tap Pause again to cancel.';
  const items = report(a);
  if (!items.length)
    return a.wave === FINAL
      ? 'Strike the queen with a guard. Each hit stops her next step.'
      : 'Tap a light piece, then ' +
          (hints ? 'a marked square' : 'a destination') +
          '. Take dark pieces before they reach rank 1.';
  const lead = items[0];
  const part = items.find((n) => n.part)?.part;
  const second =
    (lead.kind === 'jam' && items.find((n) => n.kind === 'loss')) ||
    items.find((n) => n !== lead && ['loss', 'jam', 'pickup', 'block', 'boss'].includes(n.kind));
  return (
    lead.text +
    (second
      ? ' · ' + second.text
      : part && !lead.text.includes(parts[part].name)
        ? ' · ' + parts[part].name
        : '')
  );
}

export default function Shortwave({ exit, reward }: Props) {
  const [tape, record] = useState(loadTape);
  const a = tape.state;
  const [settings] = useState(loadSettings);
  const calm = settings.reduceMotion || prefersCalm();
  const [tilted, tilt] = useState(true);
  const [panel, show] = useState<Panel | null>(null);
  const [pick, select] = useState<Part>();
  const [tool, arm] = useState<Tool>(null);
  const [selected, choose] = useState<number | null>(null);
  const [inspect, examine] = useState<number | null>(null);
  const [note, explain] = useState('');
  const [temporary, warn] = useState(false);
  const [acting, animate] = useState<Signal>();
  const [playedEffects, skipEffects] = useState(0);
  const [pending, hold] = useState<Order>();
  const timer = useRef<number>();
  const locked = useRef(false);
  const [hidden, hide] = useState(false);
  const board = acting ?? a;
  const phase = board.phase;
  const fight = phase === 'fight';
  const done = phase === 'lost' || phase === 'clear';
  const caller = board.wave === FINAL;
  const display = caller ? 'Last call' : 'Wave ' + (board.wave + 1) + ' / 3';
  const plan = forecast(board);
  const marked =
    tool === 'pulse'
      ? board.units.filter((u) => u.enemy && !u.boss).map((u) => u.at)
      : selected === null
        ? []
        : legal(board, selected);
  const danger =
    tool !== 'pause' &&
    plan.some((t) => t.to >= LAST || board.units.some((u) => u.at === t.to && !u.enemy && !u.shield));
  const enemies = board.units.filter((u) => u.enemy).length;
  const incoming = arrival(board).length;

  function resetPick() {
    arm(null);
    choose(null);
    examine(null);
    explain('');
    hold(undefined);
  }
  function requestExit() {
    if (done) leave();
    else show('exit');
  }
  function dismiss() {
    if (panel) {
      show(null);
      hold(undefined);
      return;
    }
    if (tool || selected !== null || inspect !== null) {
      resetPick();
      return;
    }
    requestExit();
  }
  const { dialog, leave } = useBack(exit, dismiss);

  useEffect(() => {
    const visibility = () => hide(document.hidden);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    if (phase === 'caller') chime('carrier');
    if (phase === 'lost') chime('lost');
    if (phase === 'clear') chime('clear');
    const focus = dialog.current?.querySelector<HTMLElement>('[data-landing]');
    if (focus) focus.scrollTop = 0;
    focus?.focus({ preventScroll: true });
  }, [phase, dialog]);

  function update(next: Tape) {
    record(next);
    warn(!saveTape(next));
  }
  function newTape(next: Tape) {
    window.clearTimeout(timer.current);
    animate(undefined);
    skipEffects(0);
    locked.current = false;
    resetPick();
    select(undefined);
    show(null);
    update(next);
    chime('undo');
  }

  function send(order: Order, confirmed = false) {
    if (locked.current) return;
    const turn = play(a, order);
    if (!turn) return;
    const { next, played } = turn;
    if (
      !confirmed &&
      order.type === 'move' &&
      next.news.some((n) => n.kind === 'loss' && n.at === order.to)
    ) {
      hold(order);
      show('risk');
      chime('warning');
      return;
    }
    if (!confirmed && next.phase === 'lost') {
      hold(order);
      show('risk');
      chime('warning');
      return;
    }
    locked.current = true;
    const win = next.phase === 'clear';
    const current: Tape = {
      state: next,
      history: [...tape.history, order],
      best: win ? Math.min(tape.best || Infinity, next.moves) : tape.best,
      clears: tape.clears + Number(win),
    };
    // Save the full exchange before playing the animation. Returning from
    // Android's app switcher cannot let a jammer move twice.
    update(current);
    resetPick();
    select(undefined);
    show(null);
    skipEffects(0);
    if (win) reward();
    if (!played) {
      chime(
        order.type === 'install' ? 'install' : 'carrier',
        order.type === 'install' ? order.part : undefined,
      );
      locked.current = false;
      return;
    }
    const lead = report(played)[0];
    if (lead)
      chime(
        order.type === 'pulse' ? 'pulse' : lead.kind,
        played.news.flatMap((n) => (n.part ? [n.part] : [])),
      );
    const finish = () => {
      animate(undefined);
      locked.current = false;
      if (!calm) skipEffects(played.news.length);
      const response = next.news.slice(played.news.length);
      const reply = report({ ...next, news: response })[0];
      if (reply && next.phase === 'fight')
        chime(
          reply.kind,
          response.flatMap((n) => (n.part ? [n.part] : [])),
        );
    };
    if (calm) {
      finish();
      return;
    }
    animate(played);
    timer.current = window.setTimeout(finish, 320 * motionScale(settings.animationSpeed));
  }

  function target(at: number) {
    if (locked.current || panel) return;
    const unit = a.units.find((p) => p.at === at);
    if (tool === 'pulse') {
      if (marked.includes(at)) send({ type: 'pulse', to: at });
      else
        explain(
          unit?.boss
            ? 'Her crown blocks Pulse. Attack her with a guard.'
            : 'Choose a dark piece or tap Pulse again to cancel.',
        );
      return;
    }
    if (selected !== null && marked.includes(at)) {
      send({ type: 'move', from: selected, to: at, pause: tool === 'pause' });
      return;
    }
    if (at >= LAST) {
      explain(
        at === TOWER
          ? 'Your king runs the tower. It stays on d1.'
          : 'Rank 1 is the tower line. Only jammers can enter it.',
      );
      return;
    }
    explain('');
    if (unit?.enemy) {
      examine(inspect === at ? null : at);
      if (inspect !== at)
        explain(
          unit.boss
            ? 'The Censor dodges after a hit. Keep her away from the tower.'
            : !plan.some((t) => t.from === at)
              ? 'Blocked jammers wait. This ' + unit.kind + ' will hold still.'
              : 'Trace the arrow. Capture this ' + unit.kind + ' to erase its attack.',
        );
      chime('dial');
    } else if (unit) {
      examine(null);
      choose(selected === at ? null : at);
      chime('select');
      if (!legal(a, at).length) explain('This guard is boxed in. Try another piece or use Pulse.');
    } else {
      examine(null);
      if (selected !== null) explain('That square is out of reach. Try another destination.');
      else
        explain(
          a.bread.includes(at)
            ? 'Land on bread to gain 2 charges.'
            : 'Select your rook, knight or bishop first.',
        );
    }
  }
  function power(next: Exclude<Tool, null>) {
    if (locked.current) return;
    chime(next === 'pause' ? 'pause' : 'dial');
    if (next === 'pulse') choose(null);
    examine(null);
    explain('');
    arm(tool === next ? null : next);
  }
  const rewindAttempt = () => newTape(rewind(tape));
  const restart = () => newTape(tune(tape));
  const same = () => newTape(tune(tape, a.seed));
  const captures = capturesToCharge(board);
  const message = guidance(board, selected, tool, note, settings.showLegalMoves);
  const risk = pending && play(a, pending)?.next;
  const content = panel && (
    <Sheet
      title={panel === 'risk' && risk?.phase === 'lost' ? 'Last transmission?' : labels[panel]}
      close={() => show(null)}
    >
      {panel === 'guide' ? (
        <Rules signal={board} />
      ) : panel === 'scanner' ? (
        <Scanner signal={board} />
      ) : panel === 'log' ? (
        <TapeLog tape={tape} />
      ) : panel === 'risk' && pending && risk ? (
        <>
          <p>{risk.phase === 'lost' ? lossText(risk) : 'That move puts your guard on an incoming attack.'}</p>
          {report(risk)
            .filter((n) => n.kind === 'loss' || n.kind === 'jam')
            .map((n, i) => (
              <p key={i}>{n.text}</p>
            ))}
          <button className={s.primary} onClick={() => show(null)}>
            Choose another move
          </button>
          <button onClick={() => send(pending, true)}>
            {risk.phase === 'lost' ? 'End this attempt' : 'Sacrifice the guard'}
          </button>
        </>
      ) : panel === 'abandon' ? (
        <>
          <p>Replace this attempt with a new signal? Your campaign and best clear stay safe.</p>
          <button className={s.primary} onClick={() => show(null)}>
            Keep playing
          </button>
          <button onClick={restart}>Start over</button>
        </>
      ) : (
        <>
          <p>
            {temporary
              ? 'Storage is blocked. You can resume while this tab stays open.'
              : 'This frequency remembers your last move on this device.'}{' '}
            Your campaign is untouched.
          </p>
          <button className={s.primary} onClick={() => show(null)}>
            Keep playing
          </button>
          <button onClick={leave}>Return to receiver</button>
          {tape.history.length > 0 && <button onClick={() => show('abandon')}>Retune and restart</button>}
        </>
      )}
    </Sheet>
  );

  return (
    <dialog
      ref={dialog}
      aria-label="Pirate Radio"
      className={s.root}
      data-shortwave=""
      data-phase={phase}
      data-calm={calm || undefined}
    >
      <div className={s.frame}>
        <header className={s.header}>
          <button aria-label="Back to receiver" onClick={requestExit}>
            <ArrowLeft size={21} />
          </button>
          <div className={s.station}>
            <small>
              <RadioTower size={14} /> {done ? 'Station report' : display}
            </small>
            <strong>{fight ? names[board.wave] : 'Rooftop radio'}</strong>
          </div>
          <Integrity key={board.hp} hp={board.hp} />
          {fight && settings.board3d && (
            <button
              className={s.angle}
              aria-label="Change board angle"
              aria-pressed={tilted}
              onClick={() => tilt(!tilted)}
            >
              <Focus size={19} />
            </button>
          )}
          <button aria-label="How to defend" onClick={() => show('guide')}>
            <CircleHelp size={20} />
          </button>
        </header>
        {fight ? (
          <main className={s.stage} aria-label="Rooftop defense" data-landing="" tabIndex={-1}>
            <aside className={s.left}>
              <div className={s.scenery}>
                <Skyline red={caller} />
                <small>
                  <Radio size={16} /> 07.07 · Live
                </small>
              </div>
              <button className={s.forecast} data-alert={danger || undefined} onClick={() => show('scanner')}>
                <small>
                  Beat {board.beat + 1} · {enemies} on air ·{' '}
                  {incoming ? '+' + incoming + ' next' : waiting(board) + ' waiting'}
                </small>
                <strong>{acting ? 'Broadcasting…' : lookout(board, tool, inspect)}</strong>
                <ChevronRight size={15} />
              </button>
              <div className={s.legend}>
                <h2>{caller ? 'Silence the queen' : 'Protect rank 1'}</h2>
                <p>
                  {caller
                    ? 'Each hit stops her advance and forces a dodge. She cuts the power if she gets through.'
                    : 'Stop the dark pieces. Each breach costs a heart. Keep at least one guard alive.'}
                </p>
                <span>
                  <i /> Next attack
                </span>
                <span>
                  <i /> Tower line
                </span>
              </div>
            </aside>
            <div className={s.board}>
              <Board
                settings={settings}
                signal={board}
                tilted={tilted}
                disabled={!!acting}
                paused={hidden || !!panel}
                playedEffects={playedEffects}
                selected={selected}
                legal={marked}
                inspect={inspect}
                frozen={tool === 'pause'}
                onPick={target}
              />
            </div>
            <aside className={s.right}>
              <button
                className={s.readout}
                onClick={() => show('log')}
                aria-live="polite"
                aria-label={'Transmission log · ' + message}
              >
                <ListMusic size={18} />
                <span key={board.moves + '-' + board.news.length} data-event={report(board)[0]?.kind}>
                  {message}
                </span>
              </button>
              <button className={s.installed} onClick={() => show('guide')} aria-label="Installed upgrades">
                <BookOpen size={14} />
                {board.deck.map((id) => (
                  <span key={id} data-part-active={board.news.some((n) => n.part === id) || undefined}>
                    {parts[id].name}
                    {id === 'delay'
                      ? ' ×' + board.loops
                      : id === 'fuse' && !board.firstLeak
                        ? ' · spent'
                        : ''}
                  </span>
                ))}
              </button>
              <div className={s.battery}>
                <span>
                  <Zap size={15} /> Charge
                </span>
                <strong role="img" aria-label={board.charge + ' of 3 charge'}>
                  {[1, 2, 3].map((n) => (
                    <i key={n} data-lit={board.charge >= n || undefined} />
                  ))}
                </strong>
                <span>
                  Bread +2 · {captures} capture{captures > 1 ? 's' : ''} +1
                </span>
              </div>
              <div className={s.actions}>
                <button
                  aria-pressed={tool === 'pause'}
                  onClick={() => power('pause')}
                  disabled={!!acting || board.charge < cost(board)}
                >
                  <Pause size={17} />
                  Pause <b>{cost(board) || 'Free'}</b>
                  <small>Move unanswered</small>
                </button>
                <button
                  aria-pressed={tool === 'pulse'}
                  onClick={() => power('pulse')}
                  disabled={
                    !!acting ||
                    board.charge < pulseCost(board) ||
                    !board.units.some((u) => u.enemy && !u.boss)
                  }
                >
                  <Disc3 size={17} />
                  Pulse <b>{pulseCost(board)}</b>
                  <small>Hit one jammer</small>
                </button>
                <button disabled={!!acting || !!tool} onClick={() => send({ type: 'pass' })}>
                  <FastForward size={17} />
                  Pass<small>Let them move</small>
                </button>
              </div>
            </aside>
          </main>
        ) : (
          <main className={s.interlude} data-landing="" tabIndex={-1}>
            {phase === 'draft' ? (
              <Draft
                state={a}
                pick={pick}
                select={(id) => {
                  chime('dial', id);
                  select(id);
                }}
                temporary={temporary}
                install={() => pick && send({ type: 'install', part: pick })}
              />
            ) : phase === 'caller' ? (
              <Caller answer={() => send({ type: 'answer' })} />
            ) : phase === 'clear' ? (
              <Victory tape={tape} leave={leave} restart={restart} same={same} />
            ) : (
              <Feature red>
                <small>
                  <Radio size={18} /> Signal lost · {names[board.wave]}
                </small>
                <h1>Off the air</h1>
                <p>{lossText(a)}</p>
                <button className={s.readout} onClick={() => show('log')}>
                  <ListMusic size={17} />
                  {report(a)[0]?.text}
                  <ChevronRight size={16} />
                </button>
                <p>Try this {caller ? 'call' : 'wave'} again with your original hearts and charge.</p>
                <button className={s.primary} onClick={rewindAttempt}>
                  Retry {caller ? 'the call' : 'wave ' + (a.wave + 1)}
                  <RotateCcw size={18} />
                </button>
                <div className={s.links}>
                  <button onClick={same}>From wave 1</button>
                  <button onClick={restart}>
                    New signal <ArrowRight size={16} />
                  </button>
                </div>
              </Feature>
            )}
          </main>
        )}
      </div>
      {content}
    </dialog>
  );
}
