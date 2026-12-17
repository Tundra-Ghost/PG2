import { flagScore, kingRequired } from './victory';
import { act, moves } from './battle';
import { clockNotice, label, square, threats, warnings } from './scouting';
import type { Battle } from './types';

export interface Forecast {
  summary: string;
  risk: string;
  loss: boolean;
  /** These are source squares on the current board, never predicted AI destinations. */
  attackers: number[];
  sidestep?: number;
}

// Use the same pure action as the real turn, stopping before environment and AI.
// The alternate state is never committed, and unknown rivals stay concealed.
export function scout(b: Battle, selected: number | null) {
  const forecasts: Record<number, Forecast> = {};
  if (selected === null || b.phase !== 'player') return { forecasts, risk: warnings(b, selected) };
  const risk: Record<number, string> = {};
  const ally = b.units.find((u) => u.at === selected && !u.enemy);
  if (!ally) return { forecasts, risk };
  const king = kingRequired(b) && b.units.find((u) => u.id === b.leader);
  const previous = king ? threats(b, king.at).map((p) => p.id) : [];
  for (const to of moves(b, selected)) {
    const victim = b.units.find((u) => u.at === to && u.enemy);
    if (victim?.hidden) {
      forecasts[to] = { summary: 'Masked rival', risk: 'Outcome concealed', loss: false, attackers: [] };
      risk[to] = 'Outcome concealed';
      continue;
    }
    const next = act(b, selected, to);
    const mover = next.units.find((u) => u.id === ally.id);
    const losses = next.deaths?.filter((d) => !d.enemy && d.seq === next.seq) ?? [];
    const rivals = mover && next.phase !== 'won' ? threats(next, mover.at) : [];
    const attackers = rivals.flatMap((r) => {
      const original = b.units.find((u) => u.id === r.id && !u.hidden);
      return original ? [original.at] : [];
    });
    const summary: string[] = [];
    if (victim) {
      const after = next.units.find((u) => u.id === victim.id);
      if (!after) summary.push('Take ' + victim.kind);
      else if (after.hp < victim.hp) summary.push(victim.kind + ' → ' + after.hp + ' HP');
      else if ((after.shield ?? 0) < (victim.shield ?? 0)) summary.push('Break shield');
      else summary.push('Strike ' + victim.kind);
    }
    const sidestep = next.fx.find((f) => f.cue === 'sidestepBoss')?.at;
    if (sidestep !== undefined) summary.push('Boss sidesteps to ' + square(b, sidestep));
    if (mover && mover.at !== to)
      summary.push((mover.at === selected ? 'Stay ' : 'Land ') + square(b, mover.at));
    if (mover && mover.hp < ally.hp) summary.push('Down to ' + mover.hp + ' HP');
    else if (mover && (mover.shield ?? 0) < (ally.shield ?? 0)) summary.push('Shield spent');
    if (b.spec.goal === 'heist' && next.phase !== 'won' && next.phase !== 'lost') {
      if (next.collected > b.collected && b.collected < 3)
        summary.push(next.collected >= 3 ? 'Bread secured · return home' : next.collected + ' / 3 bread');
      else if (b.collected >= 3 && b.targets.includes(selected) && !next.units.some((p) => p.at === selected))
        summary.push('Opens ' + square(b, selected) + ' for escape');
    }
    if (next.phase === 'won') summary.push('Objective met');
    else if (next.phase === 'lost') summary.push('Battle lost');
    else if (next.phase === 'player') summary.push('Extra action');
    if (!summary.length) summary.push('Move ' + ally.kind);
    let alert = '';
    if (losses.length) {
      const first = losses[0];
      alert =
        'Lose ' +
        first.target +
        ' on ' +
        square(b, first.at) +
        (losses.length > 1 ? ' + ' + (losses.length - 1) + ' more' : '') +
        ' · ' +
        first.source;
    } else if (mover && next.phase !== 'won') {
      const now = next.danger.includes(mover.at);
      const later = clockNotice(next, mover.at);
      if (now && next.hazard === 'rewind' && later) alert = later;
      else if (now) alert = next.warning || 'District hazard';
      else if (rivals.length)
        alert =
          'In reach of ' + label(next, rivals[0]) + (rivals.length > 1 ? ' + ' + (rivals.length - 1) : '');
      if (later && !(now && next.hazard === 'rewind')) alert = [alert, later].filter(Boolean).join(' · ');
    }
    if (next.phase !== 'won' && next.phase !== 'lost') {
      if (b.spec.goal === 'turf') {
        const { ours, rivals } = flagScore(next);
        summary.push('Flags ' + ours + ' to ' + rivals + ' before reply');
      }
      if (b.spec.goal === 'hold' && b.held && !flagScore(next).ours) {
        const warning =
          next.phase === 'player' ? 'Reoccupy before the reply' : 'Empty perch risks your streak';
        alert = [alert, warning].filter(Boolean).join(' · ');
      }
      const leader = king && ally.id !== king.id && next.units.find((u) => u.id === king.id);
      if (leader) {
        const line = threats(next, leader.at).filter((p) => !previous.includes(p.id));
        const source = line.find((p) => b.units.some((u) => u.id === p.id && !u.hidden));
        if (source) {
          const from = b.units.find((u) => u.id === source.id)!;
          if (!attackers.includes(from.at)) attackers.push(from.at);
          alert = [alert, 'Exposes king to ' + label(b, from)].filter(Boolean).join(' · ');
        }
      }
    }
    if (alert) risk[to] = alert;
    forecasts[to] = { summary: summary.join(' · '), risk: alert, attackers, loss: !!losses.length, sidestep };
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
  if (/collision|pushed|blocked/i.test(reason))
    return 'Leave space behind a piece so a push has somewhere to land.';
  if (/captured/i.test(reason))
    return 'Tap a rival before selecting a piece to see its reach. A shield absorbs a hit.';
  return 'Inspect the threatened piece and check the table warning before you commit.';
}
