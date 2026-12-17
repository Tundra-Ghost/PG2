import { act, legal, moves } from './battle';
import type { Battle, Fighter } from './types';
import { squareName } from './ArenaProjection';

export const square = (b: Battle, at: number) => squareName(at, b.w, b.h);
export const label = (b: Battle, u: Fighter) => (u.hidden ? 'masked rival' : u.kind) + ' ' + square(b, u.at);

export function threats(b: Battle, at: number) {
  return b.units.filter((p) => p.enemy && !p.hidden && legal(b, p).includes(at));
}
export function danger(b: Battle, at: number) {
  if (b.danger.includes(at)) return b.warning || 'District hazard';
  const rival = threats(b, at)[0];
  return rival ? 'In reach of ' + label(b, rival) : '';
}

// Show risk after the player's strike resolves, not an oracle for the AI's reply.
// This accounts for discovered lines, shields, portal exits and strikes that don't move.
export function warnings(b: Battle, selected: number | null) {
  const risk: Record<number, string> = {};
  if (b.phase !== 'player') return risk;
  const ally = b.units.find((p) => !p.enemy && p.at === selected);
  if (!ally) {
    for (const u of b.units) if (!u.enemy) risk[u.at] = danger(b, u.at);
    return risk;
  }
  for (const to of moves(b, ally.at)) {
    const next = act(b, ally.at, to);
    const loss = next.deaths?.find((d) => !d.enemy && d.seq === next.seq);
    if (loss) risk[to] = loss.target + ' hit by ' + loss.source;
    else if (next.phase !== 'won') {
      const landing = next.units.find((u) => u.id === ally.id);
      if (landing) risk[to] = danger(next, landing.at);
    }
  }
  return risk;
}

export function lastLoss(b: Battle) {
  return b.deaths?.filter((d) => !d.enemy).slice(-1)[0];
}
export function lossSummary(b: Battle) {
  const loss = lastLoss(b);
  return loss ? 'Lost ' + loss.target + ' on ' + square(b, loss.at) + ' · ' + loss.source : '';
}
export function defeatReason(b: Battle) {
  if (!b.units.some((u) => !u.enemy)) return 'Your last piece fell.';
  if (!b.units.some((u) => u.id === b.leader) && !['frenzy', 'survive'].includes(b.spec.goal))
    return 'Your king fell. Keep the king alive to finish this mission.';
  if (b.turn > b.limit) return 'The turn limit expired. ' + b.objective + '.';
  return 'You conceded this table.';
}
