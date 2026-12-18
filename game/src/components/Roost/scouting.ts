import { act, legal, moves } from './battle';
import type { Battle, Fighter } from './types';
import { kingRequired } from './victory';
import { squareName } from './ArenaProjection';

export const square = (b: Battle, at: number) => squareName(at, b.w, b.h);
export const label = (b: Battle, u: Fighter) => (u.hidden ? 'masked rival' : u.kind) + ' ' + square(b, u.at);

export function threats(b: Battle, at: number) {
  return b.units.filter((p) => p.enemy && !p.hidden && legal(b, p).includes(at));
}
// The same square can be due now and marked again for next round.
export function clockNotice(b: Battle, at: number) {
  if (!b.delayed?.includes(at)) return '';
  if (b.meter >= 100 && b.hazard === 'rewind' && b.danger.includes(at)) return 'Rewind now and after Mayhem';
  if (b.hazard === 'rewind' && b.danger.includes(at)) return 'Rewind now and next round';
  return b.storm || b.meter >= 100 ? 'Rewind queued after Mayhem' : 'Rewind next round';
}
export function danger(b: Battle, at: number) {
  if (b.danger.includes(at)) {
    if (b.hazard === 'rewind' && b.delayed?.includes(at)) return clockNotice(b, at);
    return b.warning || 'District hazard';
  }
  const rival = threats(b, at)[0];
  return rival ? 'In reach of ' + label(b, rival) : clockNotice(b, at);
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
// An entire hazard resolves before the table is scored. The last
// casualty can be several squares away from the hit that cost the game.
export function decisiveLoss(b: Battle) {
  if (b.phase !== 'lost') return;
  const needsKing = kingRequired(b) && !b.units.some((u) => u.id === b.leader);
  if (needsKing) return b.deaths?.filter((d) => !d.enemy && d.target === 'king').at(-1);
  if (!b.units.some((u) => !u.enemy)) return lastLoss(b);
}

export function defeatReason(b: Battle) {
  if (!b.units.some((u) => !u.enemy)) return 'Your last piece fell.';
  if (!b.units.some((u) => u.id === b.leader) && kingRequired(b))
    return 'Your king fell. Keep the king alive to finish this mission.';
  if (b.turn > b.limit) return 'The turn limit expired. ' + b.objective + '.';
  return 'You conceded this table.';
}

// Each blast in a cascade names its own square. Look backwards within
// that resolution only, skipping unrelated hits in the same sweep.
export function blastOrigin(b: Battle, event: NonNullable<Battle['deaths']>[number]) {
  if (!event.reason.startsWith('Exploding pawns')) return;
  const deaths = b.deaths ?? [];
  for (let i = deaths.indexOf(event) - 1; i >= 0; i--) {
    const d = deaths[i];
    if (d.turn !== event.turn || d.seq !== event.seq) break;
    if (event.source.endsWith(' at ' + square(b, d.at))) return d;
  }
}
function subject(source: string) {
  return source === 'Groundskeeper’s broom sweep' ? 'The ' + source : source;
}

/** Point to the actual cause and, when available, to what lit the fuse. */
export function finalBlow(b: Battle) {
  const event = decisiveLoss(b);
  if (!event) return;
  const tile = square(b, event.at);
  const target =
    (kingRequired(b) && event.target === 'king' ? 'your king' : 'your last piece') + ' on ' + tile;
  const trigger = blastOrigin(b, event);
  if (trigger) {
    const location = square(b, trigger.at);
    const piece = trigger.target.endsWith('pawn') ? 'pawn' : 'piece';
    return {
      event,
      cause:
        subject(trigger.source) +
        ' hit ' +
        location +
        '. The ' +
        piece +
        ' exploded and took ' +
        target +
        '.',
      trigger,
    };
  }
  return { event, cause: subject(event.source) + ' took ' + target + '.' };
}
