import {
  Award,
  BadgeCheck,
  CircleAlert,
  CircleMinus,
  ChevronRight,
  Crown,
  Flag,
  Heart,
  Hourglass,
  ShieldAlert,
} from 'lucide-react';
import type { Battle } from './types';
import { bonusProgress, type Challenge } from './bonus';
import { bossStepHint } from './battle';
import { goals } from './lore';
import { escortMove, escortPace } from './escort';
import { getawayTip } from './getaway';
import { mission } from './objectives';
import { square } from './scouting';
import s from './Mission.module.css';

type Props = { b: Battle; briefing: ReturnType<typeof mission>; bonus?: Challenge };
function Badge({ c, b }: { c: Challenge; b: Battle }) {
  const { state, label, ok } = bonusProgress(c, b);
  const result = b.phase === 'won' ? (ok ? 'Bonus earned' : 'Bonus missed') : undefined;
  const Icon =
    state === 'ready' ? BadgeCheck : state === 'spent' ? CircleMinus : state === 'risk' ? CircleAlert : Award;
  return (
    <span className={s.badge} data-bonus={state} aria-live="polite" aria-atomic="true">
      <Icon key={state} size={15} aria-hidden />
      <span>
        {result ??
          (state === 'spent'
            ? 'Bonus off'
            : state === 'ready'
              ? 'Win to claim'
              : state === 'risk'
                ? 'Bonus at risk'
                : 'Bonus')}{' '}
        · {label}
      </span>
    </span>
  );
}

function Bounty({ c, b }: { c: Challenge; b: Battle }) {
  const { state, label } = bonusProgress(c, b);
  return (
    <div className={s.bounty} data-bonus={state}>
      <small>
        Optional · {c.title} · +{c.crumbs} crumbs &amp; 3 feathers
      </small>
      <strong>{c.task}</strong>
      {state === 'spent' ? (
        <p>{label}. The bonus is off. You can still win the fight.</p>
      ) : (
        <>
          {state === 'ready' && <p>{label}. Win to claim the bonus.</p>}
          {state === 'building' && (
            <p>
              {label}.{' '}
              {c.chain
                ? b.roundKills + ' so far this turn. The count resets after the reply.'
                : 'Captures add up across turns.'}
            </p>
          )}
          {c.noItems && <p>Aegis, Overtime and Thunderclap cost the bonus. Your draft and power are safe.</p>}
          {c.losses !== undefined && (
            <p>{b.casualties.length} down. Revived birds and temporary allies don’t count as losses.</p>
          )}
          {c.spare && (
            <p>
              Finish by turn {b.limit - c.spare}.{' '}
              {c.noItems ? 'The final turn is too late.' : 'Overtime moves this deadline back three turns.'}
            </p>
          )}
          {c.king && (
            <p>
              {state === 'risk'
                ? 'Your king is down. Bring it back before the end for the bonus.'
                : 'You can win this fight without the king, but it must be standing at the end for the bonus.'}
            </p>
          )}
        </>
      )}
    </div>
  );
}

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
      {bonus && <Badge c={bonus} b={b} />}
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
      {bonus && <Bounty c={bonus} b={b} />}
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
      {b.combo > 0 && (
        <p>
          Captures this turn · {b.roundKills}. Best in one turn · {b.combo}.
        </p>
      )}
    </div>
  );
}
