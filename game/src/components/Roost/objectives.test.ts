import { getawayTip } from './getaway';
import { it, expect } from 'vitest';
import { finishLine, mission, objectiveHint } from './objectives';
import { flagScore, kingRequired } from './victory';
import { startBattle, tickTimeout, enemyTurn, useCard } from './battle';
import { scout } from './ArenaScout';
import type { Goal } from './types';
function testBoard(goal: Goal) {
  const b = startBattle({
    goal,
    size: 6,
    district: 0,
    hero: 0,
    seed: 95,
    level: 1,
    difficulty: 0,
    elite: false,
    relics: [],
    units: [
      { id: 'a', kind: 'king', xp: 0 },
      { id: 'b', kind: 'rook', xp: 0 },
    ],
  });
  b.terrain = {};
  b.bread = [];
  b.danger = [];
  b.holes = [];
  b.hazard = undefined;
  b.warning = '';
  b.units = b.units.filter((u) => !u.enemy);
  b.units[0].at = 35;
  b.units[1].at = 31;
  return b;
}
it('marks the final reply and distinguishes turf leads from ties', () => {
  const b = testBoard('turf');
  b.targets = [1, 4, 22];
  b.turn = b.limit;
  expect(flagScore(b)).toEqual({ ours: 0, rivals: 0 });
  expect(mission(b).caption).toBe('A tie loses');
  expect(mission(b).clock).toBe('Final reply');
  expect(objectiveHint(b, 1)).toContain('Flag b6');
  expect(objectiveHint(b, 0)).toBe('');
  expect(scout(b, 31).forecasts[1].summary).toContain('Flags 1 to 0 before reply');
  expect(enemyTurn(tickTimeout(b)).phase).toBe('lost');
  b.units[1].at = 1;
  expect(mission(b).caption).toBe('Defend your lead');
  expect(enemyTurn(tickTimeout(b)).phase).toBe('won');
});
it('resets the streak when a reply passes with the perch empty', () => {
  const b = testBoard('hold');
  b.targets = [31];
  b.held = 1;
  const after = enemyTurn(tickTimeout(b));
  expect(after.held).toBe(2);
  // Isolate occupancy from the park sweep scheduled for the next reply.
  after.danger = [];
  after.hazard = undefined;
  after.warning = '';
  expect(scout(after, 31).forecasts[30].risk).toContain('streak');
  const bonus = { ...after, bonus: 1 };
  expect(scout(bonus, 31).forecasts[30].risk).toContain('Reoccupy');
  expect(enemyTurn(tickTimeout(after)).phase).toBe('won');
  after.units[1].at = 30;
  const empty = enemyTurn(tickTimeout(after));
  expect(mission(empty).status).toBe('0 / 3 held');
  empty.units[1].at = 31;
  expect(enemyTurn(tickTimeout(empty)).held).toBe(1);
});
it('briefs heist, wave skips and the two missions without a required king', () => {
  const heist = testBoard('heist');
  heist.collected = 3;
  expect(mission(heist).task).toBe('Move onto rank 1');
  expect(kingRequired(heist)).toBe(true);
  const waves = testBoard('survive');
  expect(kingRequired(waves)).toBe(false);
  expect(mission(useCard(waves, 'time')).remaining).toBe(mission(waves).remaining - 3);
  expect(kingRequired(testBoard('frenzy'))).toBe(false);
});
it('keeps the marked magician concealed', () => {
  const b = testBoard('boss');
  b.units.push({
    ...b.units[1],
    id: b.mark!,
    at: 4,
    enemy: true,
    hidden: true,
    boss: true,
    hp: 17,
    maxHp: 17,
  });
  const brief = mission(b);
  expect(brief.status).toBe('Target concealed');
  expect(JSON.stringify(brief)).not.toContain('17');
});
it('teaches an exit without committing moves when the flock fills its own home rank', () => {
  const b = testBoard('heist');
  b.collected = 3;
  for (const at of [30, 32, 33, 34]) b.units.push({ ...b.units[1], id: 'bird' + at, at });
  const before = structuredClone(b);
  expect(mission(b).task).toBe('Open a gap on rank 1');
  expect(objectiveHint(b, 31)).toContain('move out');
  expect(getawayTip(b)).toContain('rook b1 → b2');
  expect(scout(b, 31).forecasts[25].summary).toContain('Opens b1 for escape');
  expect(b).toEqual(before);
  b.turn = b.limit;
  expect(getawayTip(b)).toBe('');
  b.units[1].at = 25;
  expect(mission(b).task).toBe('Move onto rank 1');
  expect(getawayTip(b)).toContain('Escape now · rook b2 → b1');
  expect(objectiveHint(b, 31)).toContain('land here');
  b.phase = 'lost';
  expect(getawayTip(b)).toBe('');
});
it('forecasts the pickup that changes the heist objective', () => {
  const b = testBoard('heist');
  b.collected = 2;
  b.bread = [25];
  expect(scout(b, 31).forecasts[25].summary).toContain('Bread secured · return home');
  expect(getawayTip(b)).toBe('');
});

it('identifies the owner of the remaining HP after a king capture', () => {
  for (const goal of ['boss', 'hunt'] as const) {
    const b = testBoard(goal);
    b.units.push({
      ...b.units[1], id: b.mark!, at: 4, enemy: true, hp: 2, maxHp: 4, boss: goal === 'boss',
    });
    const target = mission(b).status;
    expect(target).toContain('2 / 4 HP');
    b.phase = 'lost';
    expect(mission(b).status).toBe((goal === 'boss' ? 'Boss on ' : 'Rival on ') + target);
    b.units.at(-1)!.hidden = true;
    expect(mission(b).status).toBe('Target concealed');
  }
});

it('previews the rush without banking an early win before the rival answers', () => {
  const b = testBoard('turf');
  b.spec.flagRush = true;
  b.targets = [1, 35, 22];
  b.units.push({ ...b.units[1], at: 22, id: 'c' });
  expect(finishLine(b)).toBeUndefined();
  expect(scout(b, 31).forecasts[1].summary).toContain('through the reply');
  expect(mission(b).lesson).toContain('win early');
  b.units[1].at = 1;
  const reply = tickTimeout(b);
  expect(finishLine(reply)).toBeUndefined();
  expect(finishLine(enemyTurn(reply))).toBe('Flag rush · won on reply 1');
  b.turn = b.limit;
  expect(finishLine(enemyTurn(tickTimeout(b)))).toBe('Led after the final reply');
  b.targets = [7, 8, 9];
  expect(finishLine(enemyTurn(tickTimeout(b)))).toContain('Tied flags');
});
