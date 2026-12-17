import { expect, it } from 'vitest';
import { startBattle, enemyTurn, tickTimeout } from './battle';
import { warnings, threats, lossSummary, defeatReason } from './scouting';
function setup() {
  const b = startBattle({
    goal: 'clear',
    size: 6,
    district: 0,
    hero: 0,
    seed: 45,
    level: 1,
    difficulty: 0,
    elite: false,
    relics: [],
    units: [{ id: 'king', kind: 'king', xp: 0 }],
  });
  b.units = [
    { id: b.leader, kind: 'king', at: 35, xp: 0, hp: 3, maxHp: 3, enemy: false },
    { id: 'a', kind: 'rook', at: 31, xp: 0, hp: 1, maxHp: 1, enemy: false },
    { id: 'b', kind: 'rook', at: 1, xp: 0, hp: 1, maxHp: 1, enemy: true },
  ];
  b.terrain = {};
  b.holes = [];
  b.bread = [];
  return b;
}
it('flags dangerous destinations without modifying the saved board or revealing hidden attackers', () => {
  const b = setup();
  const save = JSON.stringify(b);
  expect(warnings(b, null)[31]).toMatch(/rook b6/);
  expect(warnings(b, 31)[25]).toMatch(/rook b6/);
  expect(warnings(b, 31)[30]).toBeFalsy();
  expect(JSON.stringify(b)).toBe(save);
  b.units[2].hidden = true;
  expect(threats(b, 31)).toEqual([]);
});
it('preserves why an ally was lost after a reply, even after the event log rolls over', () => {
  const b = setup();
  b.hazard = 'train';
  b.warning = 'Train';
  b.danger = [31];
  const reply = enemyTurn(tickTimeout(b));
  reply.log = [];
  expect(lossSummary(reply)).toMatch(/rook on b1.*train|rook on b1.*express/i);
  expect(defeatReason({ ...b, turn: b.limit + 1 })).toContain('turn limit');
});
