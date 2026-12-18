import { expect, it } from 'vitest';
import { startBattle, enemyTurn, tickTimeout } from './battle';
import { warnings, threats, lossSummary, defeatReason, finalBlow, decisiveLoss } from './scouting';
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

function swept() {
  const b = setup();
  b.hazard = 'sweep';
  b.charged = true;
  b.units[0].hp = 1;
  b.units[1].kind = 'pawn';
  b.units[1].at = 34;
  b.units.push({ ...b.units[1], id: 'other', at: 31 }, { ...b.units[1], id: 'survivor', at: 12 });
  b.danger = [34, 31];
  return enemyTurn(tickTimeout(b));
}

it('starts the review on the fatal blast and traces it to the pawn swept off the board', () => {
  const b = swept();
  expect(b.phase).toBe('lost');
  expect(b.deaths?.at(-1)?.at).toBe(31);
  expect(decisiveLoss(b)).toMatchObject({ target: 'king', at: 35, enemy: false });
  expect(finalBlow(b)?.cause).toBe(
    'The Groundskeeper’s broom sweep hit e1. The pawn exploded and took your king on f1.',
  );
  expect(finalBlow(b)?.trigger?.at).toBe(34);
});

it('does not blame the previous occupant of a square or invent a missing death on an old save', () => {
  const b = swept();
  b.deaths = b.deaths?.map((d) => (d.at === 34 ? { ...d, seq: d.seq - 1 } : d));
  expect(finalBlow(b)?.cause).toBe('Explosive pawns at e1 took your king on f1.');
  expect(finalBlow(b)?.trigger).toBeUndefined();
  expect(finalBlow({ ...b, deaths: undefined })).toBeUndefined();
});

it('reviews the last piece in survival and the actual objective on a timeout or concession', () => {
  const b = swept();
  for (const goal of ['survive', 'frenzy'] as const) {
    b.spec.goal = goal;
    expect(decisiveLoss(b)).toBeUndefined();
    expect(defeatReason({ ...b, turn: b.limit + 1 })).toContain('turn limit');
    const wiped = { ...b, units: b.units.filter((u) => u.enemy) };
    expect(decisiveLoss(wiped)?.at).toBe(31);
    expect(finalBlow(wiped)?.cause).toContain('your last piece on b1');
  }
  const c = setup();
  c.phase = 'lost';
  c.deaths = b.deaths;
  expect(decisiveLoss(c)).toBeUndefined();
  expect(defeatReason(c)).toContain('conceded');
});
