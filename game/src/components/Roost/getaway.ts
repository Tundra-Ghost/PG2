import type { Battle } from './types';
import { act, moves } from './battle';
import { danger, square } from './scouting';

export function packed(b: Battle) {
  return (
    b.targets.length > 0 &&
    b.targets.every(
      (at) =>
        b.holes.includes(at) || b.terrain[at] === 'wall' || b.units.some((u) => !u.enemy && u.at === at),
    )
  );
}

/** A concrete example for the on-demand mission guide. Never forecast a rival reply or expose a masked unit. */
export function getawayMove(b: Battle) {
  if (b.spec.goal !== 'heist' || b.collected < 3 || b.phase !== 'player') return;
  const allies = b.units.filter((u) => !u.enemy);
  const order = (a: (typeof allies)[number], c: (typeof allies)[number]) =>
    Number(a.id === b.leader) - Number(c.id === b.leader);
  const full = packed(b);
  for (const u of allies.sort(order)) {
    if (full && !b.targets.includes(u.at)) continue;
    for (const to of moves(b, u.at)) {
      if (b.units.some((p) => p.hidden && p.at === to)) continue;
      const example = { kind: u.kind, from: u.at, to };
      if (b.targets.includes(to)) {
        if (act(b, u.at, to).phase === 'won') return { ...example, escape: true };
        continue;
      }
      if (!full || b.terrain[to] || b.units.some((p) => p.at === to)) continue;
      const next = act(b, u.at, to);
      if (next.phase !== 'player' && (next.phase !== 'enemy' || b.turn >= b.limit)) continue;
      if (!next.units.some((p) => p.id === u.id && p.at === to) || danger(next, to)) continue;
      const king = next.units.find((p) => p.id === b.leader);
      if (!king || danger(next, king.at) || next.units.some((p) => p.at === u.at)) continue;
      // Test the return before a possible reply. Recalculate on every board change.
      const ready = { ...next, phase: 'player' as const };
      if (act(ready, to, u.at).phase !== 'won') continue;
      return { ...example, escape: false };
    }
  }
}

export function getawayTip(b: Battle) {
  const move = getawayMove(b);
  if (!move) return '';
  const from = square(b, move.from);
  const line = move.kind + ' ' + from + ' → ' + square(b, move.to);
  if (move.escape) return 'Escape now · ' + line;
  return 'Try ' + line + '. If ' + from + ' stays open, move back to escape.';
}
