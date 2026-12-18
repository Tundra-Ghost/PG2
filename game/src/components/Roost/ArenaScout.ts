import { favourLeft } from './royalFavour';
import { flagScore, kingRequired } from './victory';
import { act, moves, beforeRivals, volley } from './battle';
import { strikeDamage } from './material';
import { hazardSigils, titleOf } from './sigils';
import { blastOrigin, clockNotice, label, square, threats, warnings } from './scouting';
import type { Battle, Fighter } from './types';

export interface Forecast {
  summary: string;
  risk: string;
  loss: boolean;
  terminal?: boolean;
  /** A blocked strike or marked tile leaves the king exposed to a reply. */
  counter?: string;
  trigger?: number;
  /** These are source squares on the current board, never predicted AI destinations. */
  attackers: number[];
  sidestep?: number;
}

// Only extend a preview through the currently telegraphed hazard. A new
// Mayhem roll, a masked position and the rival's plans are not public.
export function project(current: Battle, action: Battle) {
  if (current.phase !== 'player' || current === action || current.units.some((u) => u.hidden)) return;
  const marked =
    action.phase === 'enemy' &&
    action.danger.length > 0 &&
    (action.hazard || action.storm) &&
    action.storm === current.storm &&
    action.hazard === current.hazard &&
    action.danger.length === current.danger.length &&
    action.danger.every((at) => current.danger.includes(at));
  return marked ? beforeRivals(action) : action;
}

function casualties(current: Battle, action: Battle, end?: Battle) {
  if (!end) return;
  const fallen = end.deaths?.filter((d) => !d.enemy && d.seq > current.seq);
  if (!fallen?.length) return;
  const kingGone = kingRequired(end) && !end.units.some((p) => p.id === end.leader);
  const decisive = (kingGone && fallen.find((d) => d.target === 'king')) || fallen[fallen.length - 1];
  const cause = blastOrigin(end, decisive);
  return {
    terminal: end.phase === 'lost',
    kingGone,
    decisive,
    cause,
    fallen,
    environmental: fallen.some((d) => d.seq > action.seq),
  };
}

export function fallout(current: Battle, action: Battle) {
  return casualties(current, action, project(current, action));
}

function shuntReady(b: Battle, target: Fighter) {
  return target.id === b.leader && b.rules?.includes('shunt') && !b.used?.includes('shunt');
}

// Rank visible, legal hits without choosing the rival's move. A shield or
// Shunt can absorb the first hit even if the rival could otherwise take us.
function materialThreat(b: Battle, target: Fighter, rivals: Fighter[]) {
  const strongest = rivals.reduce((best, u) =>
    strikeDamage(b, u, target) > strikeDamage(b, best, target) ? u : best,
  );
  const source = label(b, strongest);
  const damage = strikeDamage(b, strongest, target);
  if (shuntReady(b, target)) return source + ' could trigger Shunt';
  if (target.shield) return source + ' could break shield';
  if (damage >= target.hp) return source + ' could take your ' + target.kind + ' in one hit';
  return source + ' could deal ' + damage + ' damage';
}

function otherWounds(b: Battle, next: Battle, mover?: Fighter, victim?: Fighter) {
  const wounds = next.units.filter(
    (u) => u !== mover && u.id !== victim?.id && b.units.some((p) => p.id === u.id && p.hp > u.hp),
  );
  const hurt = wounds.find((u) => !u.enemy) ?? wounds[0];
  if (!hurt) return;
  const more = wounds.length > 1 ? ' +' + (wounds.length - 1) + ' wounded' : '';
  return (hurt.enemy ? 'Rival ' : 'Your ') + label(next, hurt) + ' → ' + hurt.hp + ' HP' + more;
}

// Use the same pure action as the real turn. The alternate state is never
// committed. A future threat is different from a guaranteed casualty.
export function scout(b: Battle, selected: number | null, puzzleMiss?: (after: Battle) => string) {
  const forecasts: Record<number, Forecast> = {};
  if (selected === null || b.phase !== 'player') return { forecasts, risk: warnings(b, selected) };
  const risk: Record<number, string> = {};
  const ally = b.units.find((u) => u.at === selected && !u.enemy);
  if (!ally) return { forecasts, risk };
  const king = kingRequired(b) && b.units.find((u) => u.id === b.leader);
  const previous = king ? threats(b, king.at).map((p) => p.id) : [];
  const masks = b.spec.material && b.units.filter((u) => u.hidden);
  for (const to of moves(b, selected)) {
    const victim = b.units.find((u) => u.at === to && u.enemy);
    const next: Battle | undefined = victim?.hidden ? undefined : act(b, selected, to);
    // Splash can expose a masked rival too. Don't reveal whether it would
    // survive, set off another blast or complete the objective.
    if (
      !next ||
      masks?.some((u) =>
        next.fx.some((f) => f.at === u.at && (f.type === 'strike' || f.type === 'block')),
      )
    ) {
      forecasts[to] = { summary: 'Masked rival', risk: 'Outcome concealed', loss: false, attackers: [] };
      risk[to] = 'Outcome concealed';
      continue;
    }
    const mover: Fighter | undefined = next.units.find((u) => u.id === ally.id);
    const resolved = project(b, next);
    const outcome = casualties(b, next, resolved);
    const losses = outcome?.fallen ?? [];
    // The marked hazard can wound either side or move them out of reach.
    const board: Battle = b.spec.material && resolved ? resolved : next;
    const exposed = board === next ? mover : board.units.find((u) => u.id === ally.id);
    const reachable = exposed && board.phase !== 'won' ? threats(board, exposed.at) : [];
    const rivals = b.spec.material
      ? reachable.filter((r) => r.wokeOn !== board.turn && b.units.some((u) => u.id === r.id && !u.hidden))
      : reachable;
    const attackers = rivals.flatMap((r) => {
      const original = b.units.find((u) => u.id === r.id && !u.hidden);
      return original ? [original.at] : [];
    });
    const summary: string[] = [];
    if (victim) {
      const after = next.units.find((u) => u.id === victim.id);
      if (b.spec.material) {
        // Include follow-up damage, shield piercing and phase limits. The
        // nominal strike value alone cannot tell us whether we advance.
        const blocked = next.fx.some((f) => f.at === to && f.type === 'block');
        if (blocked) summary.push('Break shield');
        if (!after) summary.push('Take ' + victim.kind + ' (' + victim.hp + ' HP)');
        else if (after.hp < victim.hp) summary.push(victim.kind + ' ' + victim.hp + ' → ' + after.hp + ' HP');
        else if (!blocked) summary.push('Strike ' + victim.kind);
      } else if (!after) summary.push('Take ' + victim.kind);
      else if (after.hp < victim.hp) summary.push(victim.kind + ' → ' + after.hp + ' HP');
      else if ((after.shield ?? 0) < (victim.shield ?? 0)) summary.push('Break shield');
      else summary.push('Strike ' + victim.kind);
    }
    const sidestep = next.fx.find((f) => f.cue === 'sidestepBoss')?.at;
    if (sidestep !== undefined) summary.push('Boss sidesteps to ' + square(b, sidestep));
    if (mover && (mover.at !== to || (b.spec.material && victim)))
      summary.push((mover.at === selected ? 'Stay ' : 'Land ') + square(b, mover.at));
    // Use the actual blast centre, including blocked strikes and portal exits.
    const trample = next.fx.find((f) => f.cue === 'trample');
    if (trample)
      summary.push(
        b.spec.material
          ? 'Spend Trample · Blast near ' + square(b, trample.at)
          : 'Spend Trample · Hit rivals near ' + square(b, trample.at) + ' for 2',
      );
    else if (
      next.fx.some((f) => f.at === selected && (f.cue === 'stampede' || f.cue === 'shock' || f.cue === 'zealot'))
    )
      summary.push('Blast adjacent rivals');
    if (mover && mover.hp < ally.hp)
      summary.push(b.spec.material ? 'Your ' + mover.kind + ' → ' + mover.hp + ' HP' : 'Down to ' + mover.hp + ' HP');
    else if (mover && (mover.shield ?? 0) < (ally.shield ?? 0)) summary.push('Shield spent');
    if (b.spec.material && resolved) {
      const wound = otherWounds(b, next, mover, victim);
      if (wound) summary.push(wound);
    }
    if (b.spec.goal === 'heist' && next.phase !== 'won' && next.phase !== 'lost') {
      if (next.collected > b.collected && b.collected < 3)
        summary.push(next.collected >= 3 ? 'Bread secured · return home' : next.collected + ' / 3 bread');
      else if (b.collected >= 3 && b.targets.includes(selected) && !next.units.some((p) => p.at === selected))
        summary.push('Opens ' + square(b, selected) + ' for escape');
    }
    if (board.phase === 'won') summary.push(board === next ? 'Objective met' : 'Objective met before reply');
    else if (next.phase === 'lost') summary.push('Battle lost');
    else if (next.phase === 'player') summary.push('Extra action');
    if (!summary.length) summary.push('Move ' + ally.kind);
    let alert = '';
    if (losses.length) {
      const first = outcome?.terminal ? outcome.decisive : losses[0];
      alert =
        'Lose ' +
        first.target +
        ' on ' +
        square(b, first.at) +
        (losses.length > 1 ? ' + ' + (losses.length - 1) + ' more' : '') +
        ' · ' +
        first.source;
      if (outcome?.terminal) {
        summary.splice(0, summary.length, 'Loses the fight');
        const cause = outcome.cause;
        alert =
          (cause ? cause.source + ' → ' : '') +
          first.source +
          ' → ' +
          first.target +
          ' ' +
          square(b, first.at);
      } else if (outcome?.environmental) {
        const timing = clockNotice(next, first.at);
        if (timing && next.hazard === 'rewind') {
          summary.push('Lose ' + first.target + ' on ' + square(b, first.at));
          alert = timing;
        } else alert = 'Before reply · ' + alert;
      }
    } else if (mover && board.phase !== 'won') {
      const now = next.danger.includes(mover.at);
      const later = clockNotice(next, mover.at);
      if (now && next.hazard === 'rewind' && later) alert = later;
      else if (now) alert = next.warning || 'District hazard';
      else if (rivals.length && !b.spec.material)
        alert =
          'In reach of ' + label(next, rivals[0]) + (rivals.length > 1 ? ' + ' + (rivals.length - 1) : '');
      if (later && !(now && next.hazard === 'rewind')) alert = [alert, later].filter(Boolean).join(' · ');
    }
    if (!outcome?.terminal && board.phase !== 'won' && board.phase !== 'lost') {
      if (b.spec.material && mover && exposed) {
        if (board !== next && (!king || ally.id !== king.id)) {
          const change = exposed.hp < mover.hp
            ? exposed.hp + ' HP left'
            : mover.shield && !exposed.shield ? 'Shield lost' : '';
          if (change || exposed.at !== mover.at)
            summary.push(['Before reply', label(board, exposed), change].filter(Boolean).join(' · '));
        }
        if (rivals.length)
          alert = [alert, materialThreat(board, exposed, rivals)].filter(Boolean).join(' · ');
      }
      if (favourLeft(next, mover) === 1 && !losses.length) {
        summary.push(next.phase === 'player' ? 'Last turn as ally' : 'Charm ends after reply');
      }
      if (b.spec.goal === 'turf') {
        const { ours, rivals } = flagScore(next);
        summary.push(b.spec.flagRush && ours === 3 && b.turn < b.limit
          ? 'Hold all 3 through the reply to win'
          : 'Flags ' + ours + ' to ' + rivals + ' before reply');
      }
      if (b.spec.goal === 'hold' && b.held && !flagScore(next).ours) {
        const warning =
          next.phase === 'player' ? 'Reoccupy before the reply' : 'Empty perch risks your streak';
        alert = [alert, warning].filter(Boolean).join(' · ');
      }
      const leader = king && ally.id !== king.id && board.units.find((u) => u.id === king.id);
      if (leader) {
        const line = threats(board, leader.at).filter((p) => !previous.includes(p.id));
        const source = line.find((p) => b.units.some((u) => u.id === p.id && !u.hidden));
        if (source) {
          const from = b.units.find((u) => u.id === source.id)!;
          if (!attackers.includes(from.at)) attackers.push(from.at);
          alert = [alert, 'Exposes king to ' + label(b, from)].filter(Boolean).join(' · ');
        }
      }
    }
    // A surviving target leaves the king on its starting square. Identify
    // the opportunity, never predict who the rival will move or roll a reply.
    let counter: string | undefined;
    if (
      king && ally.id === king.id && mover?.at === selected &&
      victim && next.units.some((p) => p.id === victim.id && p.enemy) &&
      mover.hp === 1 && !mover.shield && attackers.length &&
      !(b.spec.material && shuntReady(board, mover)) &&
      next.phase === 'enemy' && !losses.length && !next.danger.includes(selected) &&
      !b.units.some((p) => p.hidden)
    ) {
      const target = victim.boss ? 'Boss' : 'Rival';
      counter = square(b, to) + ' · ' + target + ' survives. King stays exposed on ' + square(b, selected) + '.';
      alert = 'King at 1 HP · ' + alert;
    }
    // A casualty elsewhere shouldn't hide the cost of walking the king
    // into a hex. Compare with the *same* marked-tile projection used above.
    if (
      king && ally.id === king.id && mover && resolved && resolved !== next &&
      resolved.phase === 'enemy' && next.danger.includes(mover.at)
    ) {
      const end = resolved.units.find((u) => u.id === king.id);
      if (end && (end.hp < mover.hp || (mover.shield && !end.shield))) {
        const cause = next.hazard ? titleOf(hazardSigils[next.hazard]) : 'Mayhem';
        const hit = mover.shield && !end.shield ? 'shield lost' : end.hp + ' HP left';
        const reachable = threats(resolved, end.at).flatMap((rival) => {
          const start = b.units.find((u) => u.id === rival.id && !u.hidden);
          return start ? [start.at] : [];
        });
        attackers.splice(0, attackers.length, ...reachable);
        const line = [cause + ' · King ' + square(b, end.at) + ' · ' + hit];
        if (reachable.length) {
          const danger = reachable.length === 1 ? '1 threat' : reachable.length + ' threats';
          line.push(danger + (volley(next) ? ' · Double reply' : ''));
          counter = square(b, to) + ' · ' + cause + ' · ' + hit + ' · ' + danger;
        }
        if (losses.length || clockNotice(next, mover.at)) line.push(alert);
        alert = line.filter(Boolean).join(' · ');
      }
    }
    if (alert) risk[to] = alert;
    // An optional puzzle can forbid even a single wound or require a
    // faster win. Its objective takes precedence over the campaign result.
    const miss = puzzleMiss?.(next);
    if (miss) {
      forecasts[to] = { summary: miss, risk: 'Puzzle fails', terminal: true, loss: !!losses.length, attackers: [] };
      continue;
    }
    forecasts[to] = {
      summary: summary.join(' · '),
      risk: alert,
      attackers,
      loss: !!losses.length,
      terminal: outcome?.terminal,
      trigger: outcome?.cause?.at,
      counter,
      sidestep,
    };
  }
  return { forecasts, risk };
}

export function lesson(reason: string) {
  if (/explod|blast|neighbour/i.test(reason))
    return 'Leave a square between your flock and the blast. Diagonal neighbours get hit too.';
  if (/marked|spreading root|red square/i.test(reason))
    return 'Move off the marked squares before your last action ends. Hazards resolve before the rival moves.';
  if (/double reply/i.test(reason))
    return 'The rival took two actions. The first move can open a new attack line.';
  if (/collision|shoved|pushed|blocked/i.test(reason))
    return 'Leave space behind a piece so a push has somewhere to land.';
  if (/captured/i.test(reason))
    return 'Tap a rival before selecting a piece to see its reach. A shield absorbs a hit.';
  return 'Inspect the threatened piece and check the table warning before you commit.';
}
