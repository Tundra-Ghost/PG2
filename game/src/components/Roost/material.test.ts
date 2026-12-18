import { describe, expect, it } from 'vitest';
import { act, applyDraft, beforeRivals, disaster, enemyTurn, moves, startBattle, tickTimeout } from './battle';
import { offer } from './hand';
import { encounter } from './balanceFixtures';
import { material, strikeDamage } from './material';
import { scheduled, tracksOpen, trainRoutes } from './railService';
import { type Fighter, type Kind } from './types';

function piece(kind: Kind, at: number, enemy = false): Fighter {
  return { at, id: 'u' + at, kind, hp: material[kind], maxHp: material[kind], enemy, xp: 0 };
}
function setup(...units: Fighter[]) {
  const b = startBattle({ ...encounter(1, 'clear', 19), material: true, relics: [], size: 6, level: 11 });
  const king = piece('king', 35);
  b.units = [king, ...units, piece('pawn', 0, true)];
  b.leader = king.id;
  b.holes = [];
  b.bread = [];
  b.terrain = {};
  return b;
}
describe('Material health', () => {
  it('keeps the old starting strength until the next table and adds bonuses after base health', () => {
    const spec = { ...encounter(1, 'clear', 39), relics: [] };
    const opened = startBattle(spec);
    const next = startBattle({ ...spec, material: true });
    expect(opened.units.filter((p) => p.kind !== 'king').every((p) => p.maxHp === 1)).toBe(true);
    for (const p of next.units) expect(p.hp).toBe(material[p.kind]);
    const locked = applyDraft(next, ['bulwark', 'watch', 'escort']);
    expect(locked.units.find((u) => !u.enemy && u.kind === 'rook')?.hp).toBe(6);
    expect(locked.units.find((u) => u.id === locked.leader)?.hp).toBe(4);
  });
  it('values the actual piece, preserving marks, bosses and royal hearts', () => {
    const queen = piece('queen', 13, true),
      pawn = piece('pawn', 20),
      b = setup(queen, pawn);
    const values: Record<Kind, number> = { king: 6, pawn: 5, bishop: 6, knight: 6, rook: 7, queen: 9 };
    for (const [kind, n] of Object.entries(values)) {
      const p = piece(kind as Kind, 20);
      expect(strikeDamage(b, p, queen)).toBe(n);
      expect(strikeDamage(b, p, b.units[0])).toBe(1);
    }
    expect(strikeDamage(b, { ...pawn, movement: 'queen' }, queen)).toBe(5);
    expect(strikeDamage(b, pawn, { ...queen, boss: true })).toBe(1);
    expect(strikeDamage({ ...b, mark: queen.id }, pawn, queen)).toBe(1);
    expect(strikeDamage(b, pawn, piece('knight', 13, true))).toBe(3);
    delete b.spec.material;
    expect(strikeDamage(b, pawn, queen)).toBe(1);
  });
  it('wounds in place, then captures for the remaining HP, including on a saved position', () => {
    const knight = piece('knight', 21),
      queen = piece('queen', 13, true);
    const b = setup(knight, queen);
    b.bonus = 1;
    const hit = act(b, 21, 13);
    expect(hit.units.find((p) => p.id === queen.id)).toMatchObject({ hp: 3, maxHp: 9, at: 13 });
    expect(hit.units.find((p) => p.id === knight.id)?.at).toBe(21);
    expect(hit.fx).toContainEqual(expect.objectContaining({ type: 'strike', at: 13, impact: 6 }));
    const finish = act(JSON.parse(JSON.stringify(hit)), 21, 13);
    expect(finish.units.find((p) => p.id === knight.id)?.at).toBe(13);
    expect(finish.fx).toContainEqual(expect.objectContaining({ type: 'strike', at: 13, impact: 3 }));
    expect(queen.hp).toBe(9);
    queen.shield = 1;
    const held = act(b, 21, 13);
    expect(held.fx.every((f) => !f.impact)).toBe(true);
    expect(held.units.find((p) => p.id === queen.id)?.hp).toBe(9);
  });
  it('grants a new body on true promotions', () => {
    const b = setup(piece('pawn', 9));
    const promoted = act(b, 9, 3);
    expect(promoted.units.find((p) => p.at === 3)).toMatchObject({ kind: 'queen', hp: 9, maxHp: 9 });
  });
  it('hits ordinary neighbours for two, then rivals for three on a chain without that bonus on allies', () => {
    const b = setup(
      { ...piece('pawn', 7), evo: 'bomb' },
      piece('pawn', 8, true),
      piece('rook', 9, true),
      piece('rook', 15),
      piece('rook', 13),
    );
    b.spec.relics = ['chain'];
    b.phase = 'enemy';
    b.hazard = 'train';
    b.danger = [7];
    const event = beforeRivals(b);
    const remaining = (at: number) => event.units.find((p) => p.at === at)?.hp;
    expect(remaining(7)).toBeUndefined();
    expect(remaining(8)).toBeUndefined();
    expect(remaining(9)).toBe(2);
    expect(remaining(15)).toBe(3);
    expect(remaining(13)).toBe(1);
  });
});

describe('Underground dispatch', () => {
  it('avoids loaded ranks, including on full boards, without changing the original turn', () => {
    const b = setup();
    b.units = Array.from({ length: 36 }, (_, at) => piece('rook', at, at < 18));
    const all = trainRoutes(b);
    expect(all.length).toBeGreaterThan(0);
    for (const run of all) {
      expect(run.length).toBe(2);
      expect(Math.floor(run[0] / 6)).toBe(Math.floor(run[1] / 6));
    }
    expect(b.turn).toBe(1);
  });
  it('shares a cooldown with Mayhem, even when a warning missed', () => {
    const b = setup(piece('knight', 23));
    b.turn = 2;
    expect(scheduled(b)).toBe(false);
    const warned = enemyTurn(tickTimeout(b));
    expect(warned.hazard).toBe('train');
    expect(warned.danger.length).toBeLessThanOrEqual(4);
    for (const storm of [false, true]) {
      const passed = tickTimeout({
        ...warned,
        storm: storm ? disaster[1] : undefined,
        hazard: storm ? undefined : 'train',
        danger: [17],
      });
      const cleared = beforeRivals(passed);
      expect(cleared.lastTrain).toBe(3);
      for (let turn = 4; turn < 8; turn++) expect(tracksOpen({ ...cleared, turn })).toBe(false);
      expect(tracksOpen({ ...cleared, turn: 8 })).toBe(true);
      expect(scheduled({ ...cleared, turn: 8 })).toBe(true);
      expect(scheduled({ ...cleared, turn: 8, lastTrain: 6 })).toBe(false);
    }
  });
});

describe('Rival positioning', () => {
  it('prefers an open flag to a strike that leaves a rival on its original square', () => {
    // From d3, the knight can wound b4 or claim c5. Only c5 scores.
    const b = setup(piece('rook', 13), piece('knight', 21, true));
    b.units = b.units.filter((u) => u.at !== 0);
    b.spec.goal = 'turf';
    b.spec.difficulty = 2;
    b.spec.level = 59;
    b.targets = [13, 8, 35];
    const reply = enemyTurn(tickTimeout(b));
    expect(reply.units.find((u) => u.enemy)?.at).toBe(8);
    expect(reply.units.find((u) => u.id === 'u13')?.hp).toBe(5);
    // If the hit can finish the rook, taking its flag is worth more.
    b.units.find((u) => u.at === 13)!.hp = 4;
    expect(enemyTurn(tickTimeout(b)).units.find((u) => u.enemy)?.at).toBe(13);
  });
});

describe('Escort formation', () => {
  it('reserves a forward step for a full flock, opening summons and Hatchlings', () => {
    for (let seed = 0; seed < 72; seed++) {
      const spec = encounter(seed % 6, 'escort', seed);
      spec.units.push({ id: 'x', kind: 'pawn', xp: 0 }, { id: 'y', kind: 'rook', xp: 0 });
      const start = startBattle({ ...spec, material: true, relics: ['egg', 'hollow', 'prison'] });
      const drafted = applyDraft(start, ['hatch', 'watch', 'escort']);
      const king = drafted.units.find((p) => p.id === drafted.leader)!;
      expect(king.at).toBe((drafted.h - 1) * drafted.w + drafted.w / 2);
      expect(moves(drafted, king.at).some((at) => Math.floor(at / drafted.w) === drafted.h - 2)).toBe(true);
      expect(new Set(drafted.units.map((p) => p.at)).size).toBe(drafted.units.length);
      expect(drafted.units.filter((p) => !p.enemy && p.temp)).toHaveLength(4);
      expect(drafted.rng).toBe(start.rng);
    }
  });

  it('preserves the original captain, rival positions and deal when clearing a diagonal', () => {
    let moved = 0;
    for (let seed = 0; seed < 64; seed++) {
      const spec = { ...encounter(2, 'escort', seed), relics: [] };
      spec.units.push({ id: 'x', kind: 'pawn', xp: 0 }, { id: 'y', kind: 'rook', xp: 0 });
      const old = startBattle(spec);
      const next = startBattle({ ...spec, material: true });
      const changes = old.units.filter((p, i) => p.at !== next.units[i].at);
      expect(next.rng).toBe(old.rng);
      expect(offer(next)).toEqual(offer(old));
      if (!changes.length) continue;
      moved++;
      expect(changes).toHaveLength(1);
      expect(changes[0].enemy).toBe(false);
      expect(Math.abs(changes[0].at - old.units[0].at + old.w)).toBe(1);
      expect(moves(old, old.units[0].at)).toHaveLength(0);
    }
    expect(moved).toBeGreaterThan(0);
  });
});
