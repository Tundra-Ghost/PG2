import type { Run } from './campaign';
import type { Battle, Fighter } from './types';
import type { Rule } from './winterRules';
import { applyDraft } from './battle';

// The deal and the opening hazard belong to the original position. Store
// only two IDs, so a reload or a second preview can never stack swaps.
export function canScout(r: Run) {
  const b = r.battle;
  return !!(
    ((r.mode === 'campaign' && r.winter) || r.mode === 'sandbox') &&
    r.phase === 'fight' &&
    r.draft &&
    b &&
    !b.spec.blitz &&
    b.handVersion === 2 &&
    b.phase === 'player' &&
    b.turn === 1 &&
    !b.seq &&
    !b.rules
  );
}
export function mobileAlly(b: Battle, u: Fighter) {
  return (
    !u.enemy &&
    !u.temp &&
    u.id !== b.leader &&
    u.kind !== 'king' &&
    b.spec.units.some((start) => start.id === u.id)
  );
}
function pairFor(b: Battle, ids?: [string, string]) {
  if (!Array.isArray(ids) || ids.length !== 2 || ids[0] === ids[1]) return;
  const [a, c] = ids.map((id) => b.units.find((u) => u.id === id));
  if (a && c && mobileAlly(b, a) && mobileAlly(b, c)) return [a, c] as const;
}
export function planOpening(r: Run, ids?: [string, string]): Run {
  if (!canScout(r) || !r.battle || (ids && !pairFor(r.battle, ids))) return r;
  return { ...r, battle: { ...r.battle, openingSwap: ids } };
}
export function opening(r: Run, picks: Rule[]) {
  const b = r.battle!;
  const { openingSwap, restitch: _, ...base } = b;
  const pair = canScout(r) && pairFor(b, openingSwap);
  if (!pair) return applyDraft(base, picks);
  const [a, c] = pair;
  const swap = (at: number) => (at === a.at ? c.at : at === c.at ? a.at : at);
  return applyDraft(
    {
      ...base,
      units: b.units.map((u) => ({ ...u, at: swap(u.at) })),
      fx: b.fx.map((f) => (f.cue === 'hide' || f.cue === 'rampart' ? { ...f, at: swap(f.at) } : f)),
    },
    picks,
  );
}
