import { showBriefing } from './showBriefing';
import { useLayoutEffect, useRef } from 'react';
import { Clock3, RotateCcw } from 'lucide-react';
import { decisiveLoss, defeatReason, square } from './scouting';
import { lesson } from './ArenaScout';
import { districts, cards } from './lore';
import type { Run } from './campaign';
import s from './StolenMinute.module.css';
import common from './Roost.module.css';

export function StolenMinute({
  run,
  calm,
  onTake,
  onAccept,
}: {
  run: Run;
  calm: boolean;
  onTake: () => void;
  onAccept: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = ref.current!;
    showBriefing(modal);
    return () => modal.close();
  }, []);
  const b = run.battle!,
    before = run.lastTurn!;
  const start = before.battle;
  const refund = [...before.hand];
  for (const card of run.hand) {
    const i = refund.indexOf(card);
    if (i >= 0) refund.splice(i, 1);
  }
  const lost = (b.deaths ?? []).filter((d) => !d.enemy && d.seq > start.seq);
  const fatal = decisiveLoss(b);
  const price = run.wager ? Math.floor(run.crumbs / 2) : 0;
  const rematch = run.life > 1;
  return (
    <dialog
      ref={ref}
      className={s.minute}
      aria-labelledby="minute-title"
      aria-describedby="minute-summary"
      onCancel={(e) => e.preventDefault()}
      data-calm={calm}
    >
      <header>
        <div className={s.clock}>
          <Clock3 size={43} strokeWidth={1.25} />
        </div>
        <small>{districts[b.spec.district][0]} · Once per district</small>
        <h2 id="minute-title">A stolen minute</h2>
      </header>
      <section id="minute-summary">
        <strong>{defeatReason(b)}</strong>
        {lost.map((d, i) => (
          <p key={i}>
            {d.target} · {square(b, d.at)} · {d.source}
          </p>
        ))}
        {fatal && <p>{lesson(fatal.reason)}</p>}
      </section>
      <p>
        Steal one minute back from the Crown. Restore your flock, powers and hand to the start of turn{' '}
        {start.turn}. The same hazards await.
      </p>
      {refund.length > 0 && (
        <p className={s.refund}>Cards returned · {refund.map((c) => cards[c][0]).join(' · ')}</p>
      )}
      <button autoFocus className={common.gold} onClick={onTake}>
        <RotateCcw size={19} />
        Rewind turn {start.turn}
      </button>
      <button onClick={onAccept}>
        Accept loss · {rematch ? '−1 life' : 'End run'}
        {price > 0 ? ' · −' + price + ' crumbs' : ''}
      </button>
      {rematch && (
        <small>
          Accepting leaves {run.life - 1} {run.life === 2 ? 'life' : 'lives'} and saves the minute for later.
        </small>
      )}
    </dialog>
  );
}
