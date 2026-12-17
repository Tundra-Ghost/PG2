import { describe, expect, it } from 'vitest';
import { fresh, spec } from './campaign';
import { act, bossStepHint, enemyTurn, moves, startBattle } from './battle';
import type { Battle, Fighter, Kind } from './types';

const route = () => ({ ...fresh('campaign', 0, 0, 4100), step: 12, wins: 9 });
const unit = (at: number, kind: Kind, more: Partial<Fighter> = {}): Fighter => ({
  id: 'u' + at,
  kind,
  at,
  enemy: false,
  hp: 1,
  maxHp: 1,
  xp: 0,
  ...more,
});
const setup = () => {
  const b = startBattle({ ...spec(route()), size: 8, relics: ['haste', 'fang'] });
  const target = unit(18, 'king', { enemy: true, boss: true, hp: 3, maxHp: 3 });
  const king = unit(60, 'king', { hp: 3, maxHp: 3 });
  b.units = [target, king, unit(42, 'rook'), unit(57, 'rook')];
  b.leader = king.id;
  b.mark = target.id;
  b.targets = [18];
  b.danger = [];
  b.terrain = {};
  b.bread = [];
  b.holes = [];
  return b;
};
const boss = (b: Battle) => b.units.find((p) => p.boss);
const hit = (b: Battle) => act(b, 42, 18);
describe('Winter boss initiative', () => {
  it('persists opt-in only on new Winter boss tables', () => {
    const r = route();
    expect(r.winter?.bossVersion).toBe(2);
    expect(spec(JSON.parse(JSON.stringify(r))).bossVersion).toBe(2);
    expect(spec({ ...r, step: 0 }).bossVersion).toBeUndefined();
    for (const mode of ['daily', 'endless', 'blitz', 'sandbox'] as const)
      expect(spec({ ...r, mode }).bossVersion).toBeUndefined();
    delete r.winter!.bossVersion;
    expect(spec(r)).not.toHaveProperty('bossVersion');
    const legacy = startBattle(spec(r));
    expect(bossStepHint(legacy)).toBe('');
    expect(legacy.bossPreview).not.toContain('sidestep');
    const b = setup();
    delete b.spec.bossVersion;
    const oldHit = hit(JSON.parse(JSON.stringify(b)));
    expect(boss(oldHit)?.at).toBe(18);
    expect(hit(oldHit).phase).toBe('won');
  });

  it('keeps damage, the extra action and the follow-up by a second attacker', () => {
    const b = setup();
    const before = JSON.stringify(b);
    expect(b.bossPreview).toContain('May sidestep');
    expect(bossStepHint(b)).toContain('bonus');
    const after = hit(b);
    expect(after.phase).toBe('player');
    expect(after.bossPhase).toBe(2);
    expect(after.turn).toBe(1);
    expect(after.volley).toBe(1);
    expect(boss(after)).toMatchObject({ hp: 1, at: 9 });
    expect(after.targets).toEqual([9]);
    expect(after.rng).toBe(b.rng);
    expect(after.xp.u42).toBeGreaterThan(0);
    expect(bossStepHint(after)).toBe('');
    expect(after.bossPreview).toContain('c6 → b7');
    expect(after.log.join(' ')).toContain('c6 → b7');
    expect(after.fx).toContainEqual({ type: 'activation', cue: 'sidestepBoss', from: 18, at: 9 });
    expect(after.fx).toContainEqual({ type: 'shift', from: 18, at: 9 });
    expect(moves(after, 42)).not.toContain(9);
    expect(moves(after, 57)).toContain(9);
    const finish = act(after, 57, 9);
    expect(finish.phase).toBe('won');
    expect(finish.bossPreview).not.toContain('Sidestep');
    expect(finish.log.join(' ')).toContain('c6 → b7');
    expect(JSON.stringify(b)).toBe(before);
    expect(hit(JSON.parse(before))).toEqual(after);
  });

  it('rejects holes, terrain, hazards, pickups, occupancy and newly opened rays in board order', () => {
    const b = setup();
    b.terrain[9] = 'grave';
    b.danger = [11];
    b.bread = [17];
    b.holes = [19];
    b.units.push(unit(25, 'pawn'));
    // c7 (10) is hidden behind c6 until the target moves. c5 (26)
    // is also on the attacking file, leaving d5 (27) as the only escape.
    expect(boss(hit(b))?.at).toBe(27);
    b.units.push(unit(27, 'pawn'));
    const pinned = hit(b);
    expect(boss(pinned)?.at).toBe(18);
    expect(pinned.fx.some((f) => f.cue === 'sidestepBoss')).toBe(false);
    expect(hit(pinned).phase).toBe('won');
  });

  it('allows a lethal chain, ordinary hits, blocked attacks and no-bonus transitions to resolve unchanged', () => {
    const b = setup();
    expect(boss(hit({ ...b, bonus: 0 }))).toMatchObject({ hp: 1, at: 18 });
    const phaseTwo = setup();
    phaseTwo.bossPhase = 2;
    boss(phaseTwo)!.hp = 3;
    expect(boss(hit(phaseTwo))?.at).toBe(18);
    const guarded = setup();
    boss(guarded)!.shield = 1;
    expect(boss(hit(guarded))).toMatchObject({ at: 18, hp: 3, shield: 0 });
    const early = setup();
    early.spec.relics = ['haste'];
    expect(boss(hit(early))).toMatchObject({ hp: 2, at: 18 });
    b.units.push(unit(27, 'bishop', { evo: 'zealot' }));
    const lethal = act(b, 27, 18);
    expect(lethal.bossPhase).toBe(2);
    expect(lethal.phase).toBe('won');
    expect(lethal.fx.some((f) => f.cue === 'sidestepBoss')).toBe(false);
  });

  it('only elevates the boss in phase II and preserves the normal reply budget', () => {
    const b = setup();
    b.spec.level = 60;
    b.spec.difficulty = 3;
    b.phase = 'enemy';
    b.units = [boss(b)!, b.units[1], unit(23, 'pawn', { enemy: true })];
    const early = enemyTurn(b);
    expect(boss(early)?.at).toBe(18);
    expect(early.units.find((p) => p.id === 'u23')?.at).toBe(31);
    b.bossPhase = 2;
    boss(b)!.hp = 1;
    const active = enemyTurn(b);
    expect(boss(active)?.at).not.toBe(18);
    expect(active.units.find((p) => p.id === 'u23')?.at).toBe(23);
    expect(active.turn).toBe(2);
    delete b.spec.bossVersion;
    expect(boss(enemyTurn(b))?.at).toBe(18);
  });
});
