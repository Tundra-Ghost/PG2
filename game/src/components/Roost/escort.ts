import { project } from './ArenaScout';
import { act, moves } from './battle';
import { danger, square } from './scouting';
import type { Battle, Fighter } from './types';

const distance = (b: Battle, at: number) => Math.floor(at / b.w);

export function escortPace(b: Battle) {
  if (b.spec.goal !== 'escort' || b.phase !== 'player') return;
  const king = b.units.find((u) => u.id === b.leader);
  if (!king) return;
  const ranks = distance(b, king.at);
  const steps = moves(b, king.at);
  const boxed = steps.length === 0;
  const turns = b.limit - b.turn + 1;
  const tight = ranks >= turns + b.bonus;
  const gap = ranks + (ranks === 1 ? ' rank' : ' ranks');
  const clock = turns + (turns === 1 ? ' turn' : ' turns');
  return {
    boxed,
    tight,
    score: boxed ? 'Boxed in · Hint' : tight ? gap + ' / ' + clock : gap + ' to go',
    note: [
      boxed ? 'Your king has no legal move. Clear a square beside it.' : '',
      tight ? gap + ' left in ' + clock + '. Look for extra actions or longer steps.' : '',
    ]
      .filter(Boolean)
      .join(' '),
  };
}

type Example = {
  from: number;
  to: number;
  label: string;
  reason: string;
};

// Model only a public strike and the current warning. Never choose a line
// using a rival reply, unseen unit or the outcome of the next Mayhem roll.
function attempt(b: Battle, unit: Fighter, to: number) {
  const immediate = act(b, unit.at, to);
  const after = project(b, immediate);
  if (!after || after.phase === 'lost') return;
  if (after.phase === 'won') return after;
  if (after.phase === 'enemy' && b.turn === b.limit) return;
  // Casualties excludes summons. Preview counts them, too.
  if (after.deaths?.some((d) => !d.enemy && d.seq > b.seq)) return;
  for (const id of new Set([unit.id, b.leader])) {
    const before = b.units.find((u) => u.id === id);
    if (!before) return;
    // Do not rely on the hazard removing a visible attacker.
    for (const state of immediate === after ? [after] : [immediate, after]) {
      const now = state.units.find((u) => u.id === id);
      if (!now || now.hp < before.hp || (now.shield ?? 0) < (before.shield ?? 0) || danger(state, now.at))
        return;
    }
  }
  return after;
}

function advance(b: Battle, king: Fighter) {
  let best;
  let gain = 0;
  for (const to of moves(b, king.at)) {
    const after = attempt(b, king, to);
    if (!after) continue;
    const landing = after.units.find((u) => u.id === king.id);
    if (!landing) continue;
    const ranks = distance(b, king.at) - distance(b, landing.at);
    if (ranks > gain) {
      gain = ranks;
      best = { to, ranks, won: after.phase === 'won' };
    }
  }
  return best;
}

export function escortMove(b: Battle): Example | undefined {
  if (b.spec.goal !== 'escort' || b.phase !== 'player' || b.units.some((u) => u.hidden)) return;
  const king = b.units.find((u) => u.id === b.leader);
  if (!king) return;
  const hint = (u: Fighter, to: number, reason: string) => ({
    from: u.at,
    to,
    reason,
    label:
      (u === king ? 'King' : u.kind[0].toUpperCase() + u.kind.slice(1)) +
      ' ' +
      square(b, u.at) +
      ' → ' +
      square(b, to),
  });
  const step = advance(b, king);
  if (step)
    return hint(
      king,
      step.to,
      step.won
        ? 'This reaches the far edge.'
        : 'Advance ' + step.ranks + (step.ranks === 1 ? ' rank' : ' ranks') + ' out of visible reach.',
    );
  let best;
  let score = 0;
  // Prefer an inexpensive, quiet clearance. Recheck the example after any reply.
  for (const ally of b.units) {
    if (ally.enemy || ally.id === b.leader) continue;
    const dx = Math.abs((ally.at % b.w) - (king.at % b.w));
    const dy = distance(b, king.at) - distance(b, ally.at);
    if (dx > 2 || dy < 1 || dy > 2) continue;
    for (const to of moves(b, ally.at)) {
      if (b.units.some((p) => p.at === to) || b.terrain[to] || danger(b, to)) continue;
      const after = attempt(b, ally, to);
      if (!after || after.phase === 'won' || after.units.some((u) => u.at === ally.at)) continue;
      const nextKing = after.units.find((p) => p.id === king.id);
      if (!nextKing || nextKing.at !== king.at) continue;
      const lane = advance({ ...after, phase: 'player' }, nextKing);
      if (!lane) continue;
      const value = lane.ranks * 2 + Number(ally.kind === 'pawn');
      if (value > score) {
        score = value;
        const route =
          lane.to === ally.at
            ? 'Move aside so your king can step onto ' + square(b, lane.to)
            : 'Clear ' + square(b, ally.at) + ' so your king can reach ' + square(b, lane.to);
        best = hint(
          ally,
          to,
          route +
            '. ' +
            (after.phase === 'player' ? 'Use your extra action.' : 'Check again after the reply.'),
        );
      }
    }
  }
  return best;
}

// Diagnose only what the last position shows. A chasm or a late arrival
// can close a lane that was open for most of the game.
export function escortReview(b: Battle) {
  if (b.spec.goal !== 'escort' || b.phase !== 'lost' || b.turn <= b.limit) return;
  const king = b.units.find((u) => u.id === b.leader);
  if (!king) return;
  if (moves({ ...b, phase: 'player' }, king.at).length > 0) return;
  const blockers = b.units.filter(
    (p) =>
      !p.enemy &&
      distance(b, p.at) === distance(b, king.at) - 1 &&
      Math.abs((p.at % b.w) - (king.at % b.w)) <= 1,
  );
  const where = 'Your king ended boxed in on ' + square(b, king.at) + '. ';
  if (!blockers.length) return where + 'Get ahead of closing lanes. Look for a long step in your draft.';
  const squares = blockers
    .map((p) => square(b, p.at))
    .sort()
    .join(', ');
  return where + 'Your own flock held ' + squares + '. Clear a lane early, then move the king.';
}
