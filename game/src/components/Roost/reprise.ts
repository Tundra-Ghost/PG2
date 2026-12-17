import type { Run } from './campaign';
import type { Battle } from './types';

export function minuteAvailable(r: Run) {
  const b = r.battle;
  return !!(
    r.mode === 'campaign' &&
    r.winter &&
    r.phase === 'fight' &&
    b &&
    !b.spec.blitz &&
    !r.draft &&
    !r.minutesSpent?.includes(b.spec.district)
  );
}

// Keep one shallow snapshot. Battle actions copy their mutable leaves.
// Casting several cards, spending a bonus action and the rival's reply
// all belong to the same turn. The next player turn gets a fresh snapshot.
export function rememberTurn(r: Run, next: Battle, conceded = false): Run['lastTurn'] {
  const b = r.battle;
  if (
    !minuteAvailable(r) ||
    conceded ||
    !b ||
    next.phase === 'won' ||
    (next.phase === 'player' && next.turn !== b.turn)
  )
    return;
  if (b.phase === 'enemy') return r.lastTurn;
  if (b.phase !== 'player') return;
  if (r.lastTurn?.battle.turn === b.turn) return r.lastTurn;
  return { battle: b, hand: r.hand };
}

export function canRewind(r: Run) {
  const b = r.battle;
  const old = r.lastTurn?.battle;
  return !!(
    minuteAvailable(r) &&
    b?.phase === 'lost' &&
    old?.phase === 'player' &&
    old.spec.seed === b.spec.seed &&
    old.spec.district === b.spec.district &&
    old.seq < b.seq &&
    old.turn <= b.turn &&
    old.turn >= b.turn - 1
  );
}
export function rewind(r: Run): Run {
  if (!canRewind(r) || !r.lastTurn) return r;
  const { battle, hand } = r.lastTurn;
  return {
    ...r,
    battle: {
      ...battle,
      fx: [],
      log: [...battle.log.slice(-17), 'Stolen minute · back to turn ' + battle.turn],
    },
    hand,
    lastTurn: undefined,
    clock: undefined,
    minutesSpent: [...(r.minutesSpent ?? []), battle.spec.district],
  };
}
