import { expect, it } from 'vitest';
import { attempt, explainMiss, guide, lessons, practice } from './practice';
import { goals } from './lore';
import { flagScore } from './victory';

const idOf = (key: string) => lessons.findIndex((l) => l.key === key);

it('has a rehearsal for every objective in addition to the fundamentals', () => {
  expect(lessons.filter((l) => !l.goal)).toHaveLength(11);
  expect(lessons.flatMap((l) => (l.goal ? [l.goal] : [])).sort()).toEqual(Object.keys(goals).sort());
});

it.each(lessons.map(({ key }, i) => [key, i] as const))(
  'plays %s with real replies and reversible steps',
  (_, id) => {
    let b = practice(id);
    const lesson = lessons[id];
    lesson.steps.forEach(({ action }, index) => {
      const before = structuredClone(b);
      expect(guide(id, index, b).action).toEqual(action);
      const result = attempt(id, index, b, action)!;
      expect(b).toEqual(before);
      expect(result).toBeDefined();
      b = result.after;
      expect(result.missed).toBe(false);
      expect(result.success).toBe(index === lesson.steps.length - 1);
    });
    if (lesson.goal) expect(b.phase).toBe('won');
  },
);

it('keeps the player move, the hazard reply and its explanation separate', () => {
  const id = idOf('hazard'),
    b = practice(id);
  const pass = attempt(id, 0, b, 'pass')!;
  expect(pass.played.phase).toBe('enemy');
  expect(pass.played.casualties).toEqual([]);
  expect(pass.after.casualties).toEqual(['rook']);
  expect(pass.missed).toBe(true);
  expect(explainMiss(id, pass.after)).toContain('Groundskeeper’s broom sweep');
  expect(attempt(id, 0, b, [22, 23])!.success).toBe(true);
  expect(attempt(id, 0, b, [22, 18])).toBeUndefined();
});

it('isolates the explosion from unrelated captures and plays the pair seals', () => {
  const chaos = idOf('chaos');
  const hit = attempt(chaos, 0, practice(chaos), [22, 7])!.after;
  expect(hit.casualties).toEqual(['friend']);
  expect(hit.deaths?.find((d) => !d.enemy)?.source).toContain('Explosive pawns');
  const build = idOf('build');
  const pair = attempt(build, 0, practice(build), 'pair')!.after;
  expect(pair.seq).toBe(1);
  expect(pair.fx.some((f) => f.cue === 'citadel')).toBe(true);
  expect(pair.units[0].shield).toBe(1);
});

it('finds another legal escape when a player moves a different bird off rank one', () => {
  const id = idOf('heist');
  const b = practice(id);
  expect(b.collected).toBe(3);
  expect(b.targets.every((at) => b.units.some((p) => !p.enemy && p.at === at))).toBe(true);
  for (const to of [
    [21, 16],
    [22, 2],
    [20, 15],
  ] as [number, number][]) {
    const first = attempt(id, 0, b, to)!;
    expect(first.missed).toBe(false);
    const next = guide(id, 1, first.after);
    expect(next.action[1]).toBe(to[0]);
    expect(attempt(id, 1, first.after, next.action)!.success).toBe(true);
  }
});

it('reports a tie and demonstrates how a captured flag swings the score', () => {
  const id = idOf('turf');
  const b = practice(id);
  expect(flagScore(b)).toEqual({ ours: 1, rivals: 1 });
  const pass = attempt(id, 0, b, 'pass')!;
  expect(pass.after.phase).toBe('lost');
  expect(explainMiss(id, pass.after)).toContain('tied');
  const take = attempt(id, 0, b, [7, 22])!;
  expect(flagScore(take.after)).toEqual({ ours: 2, rivals: 0 });
});

it('shows the phase II sidestep, keeps the bonus and needs a new attacker', () => {
  const id = idOf('boss');
  const b = practice(id);
  const extra = attempt(id, 0, b, 'wingbeat')!.after;
  const dodge = attempt(id, 1, extra, [22, 7])!.after;
  expect(dodge.phase).toBe('player');
  expect(dodge.bossPhase).toBe(2);
  expect(dodge.targets).toEqual([1]);
  expect(dodge.fx.some((f) => f.cue === 'sidestepBoss')).toBe(true);
  expect(attempt(id, 2, dodge, [22, 1])).toBeUndefined();
  expect(attempt(id, 2, dodge, [19, 1])!.success).toBe(true);
});

it('recognises a valid hold or shield even when the player moves a second bird instead of passing', () => {
  const hold = idOf('hold');
  const start = attempt(hold, 0, practice(hold), [22, 12])!.after;
  const second = attempt(hold, 1, start, [20, 21])!;
  expect(second.after.held).toBe(2);
  expect(second.missed).toBe(false);
  expect(attempt(hold, 2, second.after, 'pass')!.success).toBe(true);
  const shield = idOf('shield');
  const charged = attempt(shield, 0, practice(shield), 'aegis')!.after;
  expect(attempt(shield, 1, charged, [20, 21])!.success).toBe(true);
});

it('lets the king finish on either flank after the pawn makes room', () => {
  const id = idOf('escort');
  const start = practice(id);
  const cleared = attempt(id, 0, start, [7, 2])!;
  expect(cleared.success).toBe(false);
  const advanced = attempt(id, 1, cleared.after, [12, 7])!;
  for (const edge of [1, 3]) expect(attempt(id, 2, advanced.after, [7, edge])?.success).toBe(true);
});

it('teaches material strikes in either order and lets the same attacker finish the queen', () => {
  const i = idOf('material');
  for (const [from, left] of [[18, 3], [22, 2]]) {
    const strike = attempt(i, 0, practice(i), [from, 7])!;
    expect(strike.missed).toBe(false);
    expect(strike.after.units.find((u) => u.at === 7)?.hp).toBe(left);
    const next = guide(i, 1, strike.after);
    expect(next.prompt).toContain('last ' + left + ' HP');
    expect(attempt(i, 1, strike.after, next.action)!.success).toBe(true);
    expect(attempt(i, 1, strike.after, [from, 7])!.success).toBe(true);
  }
});

it('finishes a 3 HP queen with the second pawn in a real chain', () => {
  const i = idOf('chain');
  const b = attempt(i, 0, practice(i), [18, 7])!.after;
  expect(b.units.find((u) => u.at === 7)?.hp).toBe(3);
  const finish = attempt(i, 1, b, [20, 5])!.after;
  expect(finish.fx.filter((f) => f.type === 'boom').map((f) => f.at)).toEqual([5, 6]);
  expect(finish.fx.find((f) => f.type === 'strike' && f.at === 7)?.impact).toBe(3);
  expect(finish.casualties).toEqual([]);
  expect(finish.phase).toBe('won');
});

it('saves the pawn on the marked track while the knight survives a point of damage', () => {
  const i = idOf('subway');
  const b = practice(i);
  const wait = attempt(i, 0, b, 'pass')!.after;
  expect(wait.casualties).toEqual(['runner']);
  const dodge = attempt(i, 0, b, [22, 17])!.after;
  expect(dodge.casualties).toEqual([]);
  for (const end of [wait, dodge]) {
    expect(end.units.find((u) => u.at === 21)?.hp).toBe(2);
    expect(end.lastTrain).toBe(3);
  }
});
