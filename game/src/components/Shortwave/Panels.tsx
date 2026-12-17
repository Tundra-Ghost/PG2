import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { ArrowRight, Check, Heart, Radio, RadioTower, RotateCcw, X } from 'lucide-react';
import { offer, parts, type Part } from './equipment';
import {
  address,
  arrival,
  cost,
  pulseCost,
  FINAL,
  forecast,
  fresh,
  HEARTS,
  LAST,
  names,
  play,
  report,
  towerName,
  type Signal,
} from './signal';
import type { Tape } from './storage';
import { Print, Skyline } from './Art';
import s from './Shortwave.module.css';

export function Integrity({ hp }: { hp: number }) {
  return (
    <span className={s.hearts} role="img" aria-label={'Tower · ' + hp + ' of ' + HEARTS + ' hearts'}>
      {[1, 2, 3].map((n) => (
        <Heart key={n} size={18} fill={n <= hp ? 'currentColor' : 'none'} opacity={n <= hp ? 1 : 0.4} />
      ))}
    </span>
  );
}

const briefs = [
  'Guard the rooftop radio for three waves. Each enemy that reaches rank 1 costs a heart. Lose all three hearts or all your guards and the signal dies.',
  'The guards are back. Watch the knights jump two ranks at a time. They can leap over your front line.',
  'Last scheduled wave. The clock keeps skipping a second. Somebody’s trying to get through.',
];

export function Draft({
  state,
  pick,
  select,
  install,
  temporary,
}: {
  state: Signal;
  pick: Part | undefined;
  select: (part: Part) => void;
  install: () => void;
  temporary: boolean;
}) {
  const { wave } = state;
  return (
    <div className={s.draft}>
      <section className={s.headline}>
        <Skyline />
        <div className={s.caption}>
          <small>{wave ? 'Wave ' + wave + ' clear' : 'Unlicensed broadcast'} · 07.07</small>
          <h1>{wave ? names[wave] : 'Pirate Radio'}</h1>
          <p>{briefs[wave]}</p>
        </div>
      </section>
      <div className={s.cardPrompt}>
        <span>Install one upgrade</span>
        <small>Stays on air</small>
      </div>
      <div className={s.cards} role="group" aria-label="Radio upgrades">
        {offer(state.seed, wave).map((id, i) => (
          <button key={id} aria-pressed={id === pick} onClick={() => select(id)} data-part={id}>
            <span className={s.printBox}>
              <Print part={id} />
              <b>0{i + 1}</b>
            </span>
            <span className={s.description}>
              <small>{parts[id].class}</small>
              <strong>{parts[id].name}</strong>
              <span>{parts[id].rule}</span>
            </span>
            <span className={s.check}>{id === pick ? <Check size={16} /> : null}</span>
          </button>
        ))}
      </div>
      <div className={s.draftBar}>
        <span>
          {temporary
            ? 'Keep this tab open to keep progress.'
            : wave
              ? 'Tower hearts carry over between waves.'
              : 'No timer. Your main run stays untouched.'}
        </span>
        <button className={s.primary} onClick={install} disabled={!pick}>
          Start wave {wave + 1}
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

export function Sheet({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={s.sheet}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className={s.sheetHead}>
        <h2>{title}</h2>
        <button onClick={close} aria-label="Close panel">
          <X size={21} />
        </button>
      </div>
      <div className={s.paper}>{children}</div>
    </dialog>
  );
}

export function Rules({ signal: a }: { signal: Signal }) {
  return (
    <>
      <h3>Hold the turquoise line</h3>
      <p>
        Move a light piece, then every jammer follows its arrow. Capture a jammer to erase its attack. A guard
        caught on a red square is out until the next wave.
      </p>
      <p>
        The king is your transmitter. It never moves. Guards can’t enter rank 1. Each jammer that crosses the
        line costs a tower heart and disappears.
      </p>
      <p>
        Your rook slides straight, your bishop slides diagonally and your knight jumps two squares then one
        sideways. Tap a guard to see where it can move, or tap it again to cancel.
      </p>
      {a.wave === FINAL && (
        <>
          <h3>The Censor</h3>
          <p>
            Hit the queen three times to win. Before each strike, check the message for her escape square. She
            can’t advance on a hit. Get her before she reaches rank 1 or she’ll cut the power.
          </p>
        </>
      )}
      <h3>Read their next move</h3>
      <p>
        Tap a dark piece to trace its route. Pawns advance straight, bishops move diagonally and knights leap
        toward the tower. A blocked enemy waits. New arrivals can’t attack until the next beat.
      </p>
      <p>Survive all incoming groups. Lose all hearts or your last guard and the station goes silent.</p>
      <h3>Power the radio</h3>
      <p>
        Land on a loaf for 2 charges. {a.deck.includes('cell') ? 'Each' : 'Every third'} guard capture earns 1
        charge. The meter holds 3. Start each wave with at least 1.
      </p>
      <p>
        <strong>Pause</strong> spends {cost(a) === 0 ? 'no charge this time' : '1 charge'} to move once
        without a reply. <strong>Pulse</strong> spends {pulseCost(a)} to remove an ordinary jammer anywhere.
        Survivors still advance.
      </p>
      <p>
        Pass if you need the jammers closer. Tap the warning strip for a full forecast and the message with
        the list icon for a turn log.
      </p>
      {a.deck.length > 0 && (
        <>
          <h3>Installed upgrades</h3>
          {a.deck.map((id) => (
            <p key={id}>
              <strong>{parts[id].name}</strong> · {parts[id].rule}
            </p>
          ))}
        </>
      )}
    </>
  );
}

export function Scanner({ signal: a }: { signal: Signal }) {
  const route = forecast(a),
    group = arrival(a);
  return (
    <>
      <h3>Next reply · beat {a.beat + 1}</h3>
      {a.units
        .filter((u) => u.enemy)
        .map((u) => {
          const next = route.find((n) => n.id === u.id);
          const victim = a.units.find((unit) => unit.at === next?.to);
          return (
            <p key={u.id}>
              <strong>
                {towerName(u)} {address(u.at)}
              </strong>{' '}
              {next ? ' → ' + address(next.to) : ' · Blocked, waits'}
              {next && next.to >= LAST
                ? u.boss
                  ? ' · Cuts the power'
                  : ' · Tower hit'
                : victim
                  ? (victim.shield ? ' · Uses shield on ' : ' · Targets your ') + victim.kind
                  : ''}
            </p>
          );
        })}
      {a.firstLeak && a.deck.includes('fuse') && (
        <p>Your Circuit breaker is ready to cancel one ordinary breach.</p>
      )}
      {a.loops > 0 && (
        <p>
          Tape loop automatically pauses after{' '}
          {a.loops === 1 ? 'your next guard capture' : 'your next two guard captures'}. This saves your charge
          even if you’ve already armed Pause.
        </p>
      )}
      <h3>Arriving after the reply</h3>
      <p>
        {group.length
          ? group.map(([x, kind]) => kind + ' near ' + address(x)).join(' · ')
          : 'No new jammers this beat.'}
      </p>
      <p>
        Black pieces follow their marks. A shield blocks one hit without moving either piece. A Pause cancels
        movement and arrivals together.
      </p>
    </>
  );
}

export function TapeLog({ tape }: { tape: Tape }) {
  let a = fresh(tape.state.seed);
  const entries = tape.history.map((order, index) => {
    const wave = a.wave,
      beat = a.beat;
    a = play(a, order)!.next;
    return (
      <section key={index}>
        <h3>
          {names[wave]} ·{' '}
          {order.type === 'install'
            ? 'Parts installed'
            : order.type === 'answer'
              ? 'Joined the air'
              : 'Beat ' + (beat + 1)}
        </h3>
        {order.type === 'install' ? (
          <p>
            {parts[order.part].name} · {parts[order.part].rule}
          </p>
        ) : order.type === 'answer' ? (
          <p>The Censor cut in.</p>
        ) : (
          report(a).map((n, i) => (
            <p key={i} data-event={n.kind}>
              {n.text}
            </p>
          ))
        )}
      </section>
    );
  });
  return <>{entries.reverse()}</>;
}

export function Feature({ children, red = false }: { children: ReactNode; red?: boolean }) {
  return (
    <section className={s.feature} data-red={red || undefined}>
      <div className={s.cover}>
        <Skyline red={red} />
      </div>
      <div className={s.story}>{children}</div>
    </section>
  );
}

export function Caller({ answer }: { answer: () => void }) {
  return (
    <Feature red>
      <small>
        <Radio size={17} /> Unlisted carrier · live
      </small>
      <h1>The Censor</h1>
      <p>“I cut the silence out of every hour. You’d be amazed how much noise fits in a second.”</p>
      <p className={s.rule}>
        Strike the black queen three times. Each hit makes her dodge instead of advancing. Your attacker stays
        put. Pulse can’t touch her.
      </p>
      <strong>If she reaches rank 1, the broadcast ends.</strong>
      <button className={s.primary} onClick={answer}>
        Take the call <ArrowRight size={18} />
      </button>
    </Feature>
  );
}

export function Victory({
  tape,
  leave,
  restart,
  same,
}: {
  tape: Tape;
  leave: () => void;
  restart: () => void;
  same: () => void;
}) {
  return (
    <Feature>
      <small>
        <RadioTower size={18} /> Signal restored
      </small>
      <h1>One empty second</h1>
      <p>The tiny rooftop sets can only send in the silence between ticks.</p>
      <p>You stop for one second. A hundred voices answer. “We’re still here.”</p>
      <div className={s.medal}>
        <RadioTower /> Brass rooftop aerial
      </div>
      <p className={s.stats}>
        {tape.state.kills} jammers · {tape.state.moves} moves · {tape.state.hp} heart
        {tape.state.hp === 1 ? '' : 's'} left
        <br /> <span>Best clear · {tape.best} moves</span>
      </p>
      <div className={s.finalActions}>
        <button className={s.primary} onClick={leave}>
          Return to receiver <ArrowRight size={18} />
        </button>
        <div className={s.links}>
          <button onClick={same}>
            <RotateCcw size={16} />
            Replay
          </button>
          <button onClick={restart}>New signal</button>
        </div>
      </div>
    </Feature>
  );
}
