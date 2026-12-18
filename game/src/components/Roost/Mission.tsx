import { ChevronRight, Crown, Flag, Heart, Hourglass, ShieldAlert } from 'lucide-react';
import type { Battle } from './types';
import { bossStepHint } from './battle';
import { goals } from './lore';
import { escortMove, escortPace } from './escort';
import { getawayTip } from './getaway';
import { mission } from './objectives';
import { square } from './scouting';
import s from './Mission.module.css';

type Props = { b: Battle; briefing: ReturnType<typeof mission>; bonus?: string };
function Flags({ b, briefing, showOwner }: Props & { showOwner?: boolean }) {
  const targets = 'targets' in briefing && briefing.targets;
  if (!targets) return null;
  return (
    <span className={s.flags}>
      {targets.map((t) => (
        <span key={t.at} data-owner={t.owner} title={square(b, t.at) + ' · ' + t.owner}>
          <Flag aria-hidden size={12} />
          {square(b, t.at)}
          <span className={showOwner ? undefined : s.sr}> · {t.owner}</span>
        </span>
      ))}
    </span>
  );
}
export function MissionCard({ b, briefing: m, bonus, open }: Props & { open: () => void }) {
  const pace = escortPace(b);
  const urgent = (pace?.tight || m.remaining <= 2) && b.phase === 'player';
  return (
    <button className={s.card} data-urgent={urgent} onClick={open} aria-haspopup="dialog">
      <span className={s.art} aria-hidden />
      <span className={s.name}>
        {goals[b.spec.goal][0]} <ChevronRight size={15} aria-hidden />
      </span>
      <strong>{m.task}</strong>
      <span className={s.score} data-boxed={pace?.boxed}>
        {pace?.score ?? m.status}
      </span>
      <Flags b={b} briefing={m} />
      {b.bossPreview && <span className={s.phase}>{b.bossPreview}</span>}
      {bonus && <span className={s.phase}>Bonus · {bonus}</span>}
      <span className={s.guard} data-exposed={!!m.risk}>
        {m.risk ? <ShieldAlert size={15} aria-hidden /> : <Heart size={13} aria-hidden />}
        {m.health}
      </span>
    </button>
  );
}
export function MissionBrief({
  b,
  briefing: m,
  bonus,
  show,
}: Props & { show: (from: number, to: number) => void }) {
  const pace = escortPace(b);
  const route = escortMove(b);
  const tip = getawayTip(b);
  return (
    <div className={s.brief}>
      <small>Mission · {goals[b.spec.goal][0]}</small>
      <h2>{m.task}</h2>
      <strong>
        {m.status} · {m.clock}
      </strong>
      <Flags b={b} briefing={m} showOwner />
      {pace?.note && <strong className={s.alert}>{pace.note}</strong>}
      {pace && !route && (
        <p>
          {b.units.some((u) => u.hidden)
            ? 'Masked rivals hide the route. Check your landing with Preview.'
            : 'No clear advance to suggest. Check the red squares and use Preview before moving.'}
        </p>
      )}
      {route && (
        <div className={s.route}>
          <strong>{route.label}</strong>
          <p>{route.reason}</p>
          <button type="button" onClick={() => show(route.from, route.to)}>
            Preview on board
          </button>
        </div>
      )}
      <p>{m.lesson}</p>
      {tip && <strong>{tip}</strong>}
      {b.bossPreview && <p>{b.bossPreview}</p>}
      {bossStepHint(b) && <p>{bossStepHint(b)}</p>}
      <h3>
        <Crown size={19} aria-hidden /> {m.health}
      </h3>
      {m.risk && <strong className={s.alert}>{m.risk}</strong>}
      <p>{m.stakes}</p>
      <h3>
        <Hourglass size={19} aria-hidden /> Turn {Math.min(b.turn, b.limit)} of {b.limit}
      </h3>
      <p>
        After your last action, the hazard resolves and the rival replies. Passing gives up any remaining
        moves this turn.
      </p>
      {b.warning && <strong className={s.alert}>{b.warning}</strong>}
      {bonus && <p>Optional bonus · {bonus}</p>}
    </div>
  );
}
