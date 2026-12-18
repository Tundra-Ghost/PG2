import { favourDetails, favourLeft, favourPrompt } from './royalFavour';
import { activations, titleOf, heroSigils, mayhemSigils, hazardSigils } from './sigils';
import { disaster } from './battle';
import { describe, it, expect } from 'vitest';
import { startBattle, moves, act, enemyTurn, powerTargets, usePower, tickTimeout, useCard } from './battle';
import type { Spec, Kind, Fighter, Battle, Goal } from './types';

const base: Spec = {
  seed: 372,
  level: 1,
  difficulty: 0,
  hero: 0,
  goal: 'clear',
  district: 0,
  elite: false,
  relics: [],
  units: (['king', 'pawn', 'pawn', 'bishop', 'knight'] as Kind[]).map((kind, i) => ({
    kind,
    id: 'ally' + i,
    xp: 0,
  })),
};
function fixture(goal: Goal = 'clear'): Battle {
  const b = startBattle({ ...base, size: 6, goal });
  b.units = [];
  b.holes = [];
  b.bread = [];
  b.targets = [];
  b.terrain = {};
  b.leader = 'captain';
  add(b, 35, 'king', { id: b.leader, hp: 3, maxHp: 3 });
  add(b, 0, 'pawn', { enemy: true });
  return b;
}
function add(b: Battle, at: number, kind: Kind, overrides: Partial<Fighter> = {}) {
  const u = { at, kind, id: String(at), enemy: false, hp: 1, maxHp: 1, xp: 0, ...overrides };
  b.units.push(u);
  return u;
}
function legal(b: Battle) {
  return b.units.filter((u) => !u.enemy).flatMap((p) => moves(b, p.at).map((to) => [p.at, to]));
}
function pass(b: Battle) {
  return enemyTurn(tickTimeout(b));
}
function at(b: Battle, i: number) {
  return b.units.find((p) => p.at === i);
}
function assertInvariants(b: Battle) {
  const spots = b.units.map((u) => u.at);
  expect(new Set(spots).size).toBe(spots.length);
  expect(new Set(b.units.map((u) => u.id)).size).toBe(b.units.length);
  expect(b.units.every((p) => p.hp > 0 && p.hp <= p.maxHp)).toBe(true);
  expect(
    [...spots, ...b.bread].every(
      (i) => i >= 0 && i < b.w * b.h && !b.holes.includes(i) && b.terrain[i] !== 'wall',
    ),
  ).toBe(true);
  expect(b.casualties.some((id) => b.units.some((u) => u.id === id))).toBe(false);
  expect(b.meter).toBeGreaterThanOrEqual(0);
  expect(b.meter).toBeLessThanOrEqual(100);
}

describe('Seeded encounters', () => {
  it('keeps read operations pure and resumes exactly from JSON', () => {
    const b = startBattle(base);
    const before = JSON.stringify(b);
    const play = (g: Battle) => {
      const [from, to] = legal(g)[0];
      return enemyTurn(act(g, from, to));
    };
    const next = play(b);
    expect(next.seq).toBe(2);
    expect(JSON.stringify(b)).toEqual(before);
    expect(JSON.stringify(next)).toEqual(JSON.stringify(play(JSON.parse(before))));
    expect(JSON.stringify(next)).toEqual(JSON.stringify(play(startBattle(base))));
    expect(act(b, -1, -1)).toBe(b);
    expect(enemyTurn(b)).toBe(b);
  });
  it('handles irregular boards, every district and every goal without collisions', () => {
    const goals: Goal[] = ['heist', 'hunt', 'hold', 'survive', 'escort', 'frenzy', 'turf', 'clear', 'boss'];
    for (let district = 0; district < 6; district++)
      for (const [i, goal] of goals.entries()) {
        let g = startBattle({
          ...base,
          district,
          goal,
          hero: i % 8,
          level: district * 10 + i + 1,
          elite: i % 2 === 0,
          seed: district * 11 + i,
          relics: ['chain', 'trail', 'armor', 'clone', 'recruit', 'shock', 'crown'],
        });
        for (let n = 0; n < 24; n++) {
          assertInvariants(g);
          if (g.phase === 'won' || g.phase === 'lost') break;
          if (g.phase === 'enemy') {
            g = enemyTurn(g);
            continue;
          }
          if (n === 0 && powerTargets(g).length) g = usePower(g, powerTargets(g)[0]);
          const actions = legal(g);
          if (actions.length === 0) {
            g = tickTimeout(g);
            continue;
          }
          const [from, to] = actions.find(([, t]) => at(g, t)?.enemy) ?? actions[n % actions.length];
          g = act(g, from, to);
        }
      }
  });
  it('leaves three bread reachable even in a crowded 4x4 heist', () => {
    const b = startBattle({
      ...base,
      size: 4,
      goal: 'heist',
      elite: true,
      units: [
        ...base.units,
        { id: '6', kind: 'rook', xp: 0 },
        { id: '7', kind: 'knight', xp: 0 },
        { id: '8', kind: 'queen', xp: 0 },
      ],
    });
    expect(b.bread.filter((i) => !at(b, i) || at(b, i)?.enemy).length).toBeGreaterThanOrEqual(3);
    assertInvariants(b);
  });
});
describe('Objectives', () => {
  it('requires an actual return for a bread heist', () => {
    const b = fixture('heist');
    b.collected = 2;
    b.targets = [30, 31, 32, 33, 34, 35];
    b.bread = [19];
    add(b, 31, 'rook');
    const loaded = act(b, 31, 19);
    expect(loaded.phase).toBe('enemy');
    expect(loaded.collected).toBe(3);
    expect(act(enemyTurn(loaded), 19, 31).phase).toBe('won');
  });
  it('requires two hits on a captain, ending immediately when the mark falls', () => {
    const b = fixture('hunt');
    b.mark = '24';
    add(b, 24, 'king', { hp: 2, maxHp: 2, enemy: true });
    add(b, 30, 'rook');
    b.bonus = 1;
    const after = act(b, 30, 24);
    expect(at(after, 24)?.hp).toBe(1);
    expect(at(after, 30)?.enemy).toBe(false);
    expect(act(after, 30, 24).phase).toBe('won');
  });
  it('counts enemy replies for hold, not extra actions', () => {
    const b = fixture('hold');
    b.targets = [34];
    b.held = 2;
    b.bonus = 1;
    const r = act(b, 35, 34);
    expect(r.held).toBe(2);
    expect(pass(r).phase).toBe('won');
  });
  it('lets the king walk off the far edge despite adjacent attackers', () => {
    const b = fixture('escort');
    at(b, 35)!.at = 7;
    expect(act(b, 7, 1).phase).toBe('won');
  });
  it('checks survival and turf after the final enemy reply', () => {
    const b = fixture('turf');
    b.targets = [35];
    b.turn = b.limit;
    expect(pass(b).phase).toBe('won');
    b.targets = [6];
    expect(pass(b).phase).toBe('lost');
    const s = fixture('survive');
    s.turn = s.limit;
    expect(pass(s).phase).toBe('won');
  });
  it('lets players keep farming until the frenzy ends', () => {
    const b = fixture('frenzy');
    b.turn = b.limit;
    expect(pass(b).phase).toBe('lost');
    b.kills = 2;
    expect(pass(b).phase).toBe('won');
  });
});
describe('Combinations', () => {
  it('chains horse splash, clones, extra moves, payout and XP without mutating the input', () => {
    const b = fixture();
    b.spec = { ...b.spec, relics: ['echo', 'clone', 'shock', 'tax', 'jackpot'] };
    add(b, 27, 'knight');
    for (const i of [14, 15, 13]) add(b, i, 'pawn', { enemy: true });
    const r = act(b, 27, 14);
    expect(r.kills).toBe(3);
    expect(r.combo).toBe(3);
    expect(r.earned).toBe(9);
    expect(r.xp['27']).toBe(4);
    expect(r.phase).toBe('player');
    expect(r.units.some((u) => u.temp && u.kind === 'knight')).toBe(true);
    expect(b.units.length).toBe(6);
  });
  it('caps chain turns at two bonus actions', () => {
    const b = fixture();
    add(b, 27, 'knight', { evo: 'berserker' });
    for (const i of [14, 6, 19]) add(b, i, 'pawn', { enemy: true });
    const r = act(act(act(b, 27, 14), 14, 6), 6, 19);
    expect(r.kills).toBe(3);
    expect(r.phase).toBe('enemy');
  });
  it('resolves exploding pawns, bread, insurance and a resurrection once each', () => {
    const b = fixture();
    b.spec = { ...b.spec, relics: ['chain', 'trail', 'insurance', 'crown'] };
    add(b, 14, 'pawn', { evo: 'bomb' });
    add(b, 15, 'pawn');
    add(b, 16, 'pawn', { enemy: true });
    add(b, 20, 'pawn', { enemy: true });
    b.danger = [14];
    b.hazard = 'train';
    const r = pass(b);
    expect(r.casualties).toEqual(['15']);
    expect(r.revived).toBe(true);
    expect(r.kills).toBeGreaterThanOrEqual(2);
    expect(r.earned).toBeGreaterThanOrEqual(8);
    expect(r.bread).toContain(14);
    assertInvariants(r);
  });
  it('copies a captured rook, takes bread and recruits a pawn', () => {
    const b = fixture();
    b.spec = { ...b.spec, relics: ['recruit'] };
    b.bread = [14];
    b.collected = 2;
    add(b, 19, 'pawn', { evo: 'mimic' });
    add(b, 14, 'rook', { enemy: true });
    b.bonus = 1;
    const r = act(b, 19, 14);
    expect(moves(r, 14)).toContain(2);
    expect(r.units.some((p) => p.temp && p.kind === 'pawn')).toBe(true);
  });
  it('only the wrecking ball can enter a wall', () => {
    const b = fixture();
    const rook = add(b, 24, 'rook');
    b.terrain[18] = 'wall';
    expect(moves(b, 24)).not.toContain(18);
    rook.evo = 'wrecking';
    expect(act(b, 24, 18).terrain[18]).toBeUndefined();
  });
  it('snipes remotely with cooldown, pushes enemies, and shields neighbors', () => {
    const b = fixture();
    const rook = add(b, 20, 'rook', { evo: 'sniper' });
    add(b, 14, 'pawn', { enemy: true });
    add(b, 8, 'rook', { enemy: true });
    add(b, 15, 'pawn');
    const shot = act(b, 20, 14);
    expect(at(shot, 20)?.cooldown).toBe(3);
    expect(at(shot, 14)).toBeUndefined();
    rook.evo = 'freight';
    expect(at(act(b, 20, 14), 2)?.kind).toBe('rook');
    rook.evo = 'fortress';
    expect(at(act(b, 20, 14), 15)?.shield).toBe(1);
  });
  it('ghosts ignore bodies, but not holes', () => {
    const b = fixture();
    add(b, 28, 'bishop', { evo: 'ghost' });
    add(b, 21, 'pawn');
    expect(moves(b, 28)).toContain(14);
    b.holes = [14];
    expect(moves(b, 28)).not.toContain(7);
  });
});
describe('Powers, districts and bosses', () => {
  it('consumes exactly one power charge for every valid hero action', () => {
    for (let hero = 0; hero < 8; hero++) {
      const b = fixture();
      b.spec = { ...b.spec, hero };
      b.fallen = [{ ...at(b, 0)!, enemy: false, id: 'fallen' }];
      b.casualties = ['fallen'];
      expect(usePower(b, -1)).toBe(b);
      const target = powerTargets(b)[0];
      expect(target).toBeDefined();
      const n = usePower(b, target);
      expect(n.power).toBe(0);
      expect(n.seq).toBe(1);
      assertInvariants(n);
    }
  });
  it('never hits a boss with a thunderclap card, and time shortens survival', () => {
    const b = startBattle({ ...base, goal: 'boss' });
    const c = useCard(b, 'blast');
    expect(c.units.filter((p) => p.enemy)).toHaveLength(1);
    expect(c.units.find((p) => p.boss)?.hp).toBe(3);
    expect(useCard(c, 'blast')).toBe(c);
    expect(useCard(fixture('survive'), 'time').limit).toBe(6);
  });
  it('telegraphs a committed mayhem event a full player turn before it lands', () => {
    const b = fixture();
    b.meter = 91;
    const warned = pass(b);
    expect(warned.warning).toContain('Mayhem');
    expect(warned.mayhem).toBe(0);
    const r = pass(warned);
    expect(r.mayhem).toBe(1);
    expect(r.fx.some((f) => f.type === 'mayhem')).toBe(true);
  });
  it('covers the first four district boss setup mechanics', () => {
    const launch = (district: number) => startBattle({ ...base, district, goal: 'boss' });
    expect(pass(launch(0)).hazard).toBe('sweep');
    expect(Object.values(launch(1).terrain)).toContain('grate');
    const grand = launch(2);
    expect(moves(grand, grand.ban![0])).not.toContain(grand.ban![1]);
    const mage = launch(3);
    expect(mage.units.filter((p) => p.enemy).every((p) => p.hidden)).toBe(true);
    expect(mage.targets).toEqual([]);
    expect(Object.values(launch(4).terrain)).toContain('grave');
  });
  it('the Black Crown steals movement and power without shattering bread', () => {
    const b = fixture('boss');
    b.spec = { ...b.spec, district: 5 };
    b.mark = '24';
    add(b, 24, 'king', { boss: true, enemy: true, hp: 5, maxHp: 5 });
    add(b, 30, 'rook');
    b.bread = [6, 7, 8, 9, 10];
    const r = act(b, 30, 24);
    expect(at(r, 24)?.movement).toBe('rook');
    expect(r.holes).toHaveLength(2);
    expect(r.power).toBe(0);
    assertInvariants(r);
  });
});

describe('Tactical rewards', () => {
  it('turns combat milestones into pickups, bombs and a power refill before Mayhem', () => {
    const b = fixture();
    b.spec = { ...b.spec, district: 2 };
    b.meter = 24;
    const a = pass(b);
    expect(a.bread.length).toBe(1);
    a.meter = 49;
    const c = pass(a);
    expect(c.charged).toBe(true);
    c.meter = 74;
    const d = pass(c);
    expect(d.power).toBe(b.power + 1);
  });
  it('graves revive the actual fallen guard and can be sealed', () => {
    const b = fixture('boss');
    b.spec = { ...b.spec, district: 4 };
    b.mark = '1';
    add(b, 1, 'king', { boss: true, enemy: true, hp: 3, maxHp: 3 });
    add(b, 12, 'rook');
    b.terrain[22] = 'grave';
    b.turn = 2;
    const strike = act(b, 12, 0);
    expect(strike.crypt?.[0].id).toBe('0');
    const response = enemyTurn(strike);
    expect(response.units.some((p) => p.id === '0')).toBe(true);
    expect(response.crypt).toEqual([]);
    expect(strike.crypt?.length).toBe(1);
    b.terrain = { 18: 'grave' };
    expect(act(b, 12, 18).terrain[18]).toBeUndefined();
  });
  it('gives a late elite a telegraphed double reply', () => {
    const b = fixture();
    b.spec = { ...b.spec, level: 45, elite: true, district: 2 };
    const warned = pass(b);
    expect(warned.warning).toContain('Double reply');
    expect(pass(warned).log).toContain('Double reply');
  });
  it('returns a phantom to its original square after a kill', () => {
    const b = fixture();
    add(b, 27, 'knight', { evo: 'phantom' });
    add(b, 14, 'rook', { enemy: true });
    const r = act(b, 27, 14);
    expect(at(r, 27)?.kind).toBe('knight');
    expect(at(r, 14)).toBeUndefined();
  });
  it('marches a pawn formation and promotes the pawns together', () => {
    const b = fixture();
    add(b, 8, 'pawn', { evo: 'union' });
    add(b, 9, 'pawn');
    const r = act(b, 8, 2);
    expect(at(r, 2)?.kind).toBe('queen');
    expect(at(r, 3)?.kind).toBe('queen');
  });
  it('releases a charmed enemy after two full rounds', () => {
    const b = fixture('hold');
    b.spec = { ...b.spec, hero: 1, district: 2 };
    b.targets = [20];
    const stolen = usePower(b, 0);
    expect(at(stolen, 0)?.enemy).toBe(false);
    expect(favourLeft(stolen, at(stolen, 0))).toBe(2);
    expect(favourDetails(stolen, at(stolen, 0)!)).toContain('start of turn 3');
    expect(favourPrompt(stolen, undefined)).toContain('through turn 2');
    const first = pass(stolen);
    expect(at(first, 0)?.enemy).toBe(false);
    expect(favourLeft(first, at(first, 0))).toBe(1);
    expect(favourPrompt(first, undefined)).toContain('Last turn');
    expect(favourLeft(first, { ...at(first, 0)!, hidden: true })).toBe(0);
    expect(favourLeft(first, { ...at(first, 0)!, enemy: true })).toBe(0);
    const second = pass(first);
    expect(at(second, 0)?.enemy).toBe(true);
    expect(favourLeft(second, at(second, 0))).toBe(0);
    expect(favourPrompt(second, undefined)).toContain('Charm ended');
    expect(activations(second)).toContainEqual(expect.objectContaining({ cue: 'release', at: 0 }));
    expect(second.log.some((line) => line.includes('pawn on a6 is a rival again'))).toBe(true);
  });
});

describe('campaign effects and death records', () => {
  const cues = (b: Battle) => activations(b).map((f) => f.cue);
  it('links each power, card, Mayhem event and district hazard to its cue', () => {
    heroSigils.forEach((key, hero) => {
      const b = fixture();
      b.spec = { ...b.spec, hero };
      b.fallen = [{ ...b.units[0], id: 'fallen', kind: 'rook' }];
      expect(cues(usePower(b, powerTargets(b)[0])), key).toContain(key);
    });
    for (const card of ['blast', 'time', 'heal'] as const) expect(cues(useCard(fixture(), card))).toContain(card);
    disaster.forEach((storm, i) =>
      expect(cues(enemyTurn({ ...fixture(), phase: 'enemy', storm, danger: [1] }))).toContain(mayhemSigils[i]),
    );
    for (const [hazard, key] of Object.entries(hazardSigils))
      expect(cues(enemyTurn({ ...fixture(), phase: 'enemy', hazard, danger: [1] }))).toContain(key);
  });
  it('anchors each death in a friendly fire cascade to its immediate cause, even after a revive', () => {
    const b = fixture();
    b.spec = { ...b.spec, relics: ['trail', 'insurance', 'crown', 'chain'] };
    b.phase = 'enemy';
    b.hazard = 'train';
    b.danger = [14];
    add(b, 14, 'pawn', { evo: 'bomb' });
    add(b, 15, 'pawn');
    add(b, 16, 'rook', { enemy: true });
    const next = enemyTurn(b);
    expect(cues(next)).toEqual(expect.arrayContaining(['trail', 'insurance', 'crown', 'chain', 'bomb', 'train']));
    expect(next.deaths?.map((d) => [d.at, d.source, d.enemy])).toEqual([
      [14, titleOf('train'), false],
      [15, titleOf('bomb') + ' at c4', false],
      [16, titleOf('chain') + ' at d4', true],
    ]);
    expect(next.log.some((x) => x.startsWith('Lost pawn on c4'))).toBe(true);
    expect(b.deaths?.length ?? 0).toBe(0);
  });
  it('attributes bonus attacks and colliding with the edge', () => {
    const b = fixture();
    b.spec = { ...b.spec, level: 32, elite: true };
    b.turn = 2;
    b.units[1].kind = 'rook';
    add(b, 12, 'bishop');
    add(b, 18, 'bishop');
    add(b, 11, 'queen');
    const after = enemyTurn({ ...b, phase: 'enemy', hazard: 'wind', danger: [11] });
    expect(after.deaths?.[0].reason).toContain('edge');
    expect(after.deaths?.slice(-1)[0]?.reason).toContain('Double reply');
    expect(after.deaths?.slice(-1)[0]?.source).toContain('rook from a4');
  });
  it('announces passive relics only on activation and separates shockwave victims from direct attacks', () => {
    expect(cues(startBattle({ ...base, relics: ['clock', 'curse', 'haste', 'armor'] }))).toEqual(
      expect.arrayContaining(['clock', 'curse', 'haste', 'armor']),
    );
    const b = fixture();
    b.spec = { ...b.spec, relics: ['shock', 'tax', 'clone', 'jackpot', 'echo', 'recruit'] };
    b.collected = 2;
    b.bread = [14];
    add(b, 27, 'knight');
    for (const at of [13, 14, 15]) add(b, at, 'pawn', { enemy: true });
    const next = act(b, 27, 14);
    expect(cues(next)).toEqual(expect.arrayContaining(b.spec.relics));
    expect(next.deaths?.[0].source).toContain('knight');
    expect(next.deaths?.[1].source).toContain(titleOf('shock'));
  });
  it('rewards the exact movement or capture specified by the evolution', () => {
    const table: [Kind, number, number, string[]][] = [
      ['pawn', 19, 14, ['pickpocket', 'mimic']],
      ['pawn', 19, 13, ['union']],
      ['knight', 27, 14, ['berserker', 'phantom', 'stampede']],
      ['knight', 27, 25, ['pegasus']],
      ['bishop', 27, 14, ['oracle']],
      ['bishop', 28, 14, ['healer', 'zealot', 'ghost']],
      ['rook', 20, 14, ['freight', 'fortress', 'sniper', 'wrecking']],
    ];
    for (const [kind, from, to, evos] of table)
      for (const evo of evos) {
        const b = fixture();
        add(b, from, kind, { evo });
        add(b, 15, 'pawn');
        if (evo === 'union') add(b, 20, 'pawn');
        else if (evo === 'wrecking') b.terrain[to] = 'wall';
        else add(b, to, 'pawn', { enemy: true });
        if (evo === 'ghost') add(b, 21, 'pawn');
        if (evo === 'freight') add(b, 8, 'pawn', { enemy: true });
        expect(cues(act(b, from, to)), evo).toContain(evo);
      }
  });
});
it('signals Kingslayer only when the direct hit gets through the boss shield', () => {
  const b = fixture('boss');
  b.spec.relics = ['fang'];
  const boss = add(b, 24, 'king', { boss: true, enemy: true, maxHp: 5, hp: 5, shield: 1 });
  b.mark = boss.id;
  add(b, 30, 'rook');
  const blocked = act(b, 30, 24);
  expect(at(blocked, 24)?.hp).toBe(5);
  expect(activations(blocked).some((f) => f.cue === 'fang')).toBe(false);

  b.spec.relics = ['fang', 'quiver'];
  const pierced = act(b, 30, 24);
  expect(at(pierced, 24)?.hp).toBe(3);
  expect(activations(pierced).map((f) => f.cue)).toEqual(['quiver', 'fang']);
  expect(activations(pierced)[1]).toMatchObject({ from: 30, at: 24 });
});

it('binds boss triggers and Crown phase damage to their signatures', () => {
  const cues = (b: Battle) => activations(b).map((f) => f.cue);
  expect(cues(startBattle({ ...base, district: 2, goal: 'boss' }))).toContain('ban');
  for (const [district, key] of [
    [1, 'rats'],
    [3, 'trick'],
    [4, 'bell'],
    [5, 'theft'],
  ] as const) {
    const b = fixture('boss');
    b.spec = { ...b.spec, district, relics: ['fang'] };
    b.turn = 2;
    const boss = add(b, 24, 'king', { boss: true, enemy: true, maxHp: 5, hp: 5 });
    b.mark = boss.id;
    b.terrain[11] = district === 1 ? 'grate' : 'grave';
    b.crypt = [{ ...b.units[1], id: 'spectre' }];
    if (district === 5) {
      add(b, 30, 'rook');
      expect(cues(act(b, 30, 24))).toEqual(expect.arrayContaining(['fang', key]));
    } else expect(cues(enemyTurn({ ...b, phase: 'enemy' })), key).toContain(key);
  }
});

describe('three-flag campaign finish', () => {
  function flags() {
    const b = fixture('turf');
    b.spec = { ...b.spec, flagRush: true };
    b.targets = [30, 31, 35];
    add(b, 30, 'pawn');
    add(b, 31, 'rook');
    b.danger = [];
    b.hazard = undefined;
    return b;
  }
  it('requires a full reply, including charm expiry and recapture', () => {
    const b = flags();
    at(b, 31)!.at = 25;
    const claimed = act(b, 25, 31);
    expect(claimed.phase).toBe('enemy');
    expect(enemyTurn(claimed).phase).toBe('won');
    const loan = flags();
    at(loan, 31)!.charmedUntil = loan.turn + 1;
    expect(pass(loan).phase).toBe('player');
    const rival = flags();
    add(rival, 25, 'rook', { enemy: true });
    const after = pass(rival);
    expect(at(after, 31)?.enemy).toBe(true);
    expect(after.phase).toBe('player');
  });
  it('keeps a normal lead live, honours the final score and preserves old tables', () => {
    const b = flags();
    delete b.spec.flagRush;
    expect(pass(b).phase).toBe('player');
    b.spec.flagRush = true;
    at(b, 31)!.at = 25;
    expect(pass(b).phase).toBe('player');
    b.turn = b.limit;
    expect(pass(b).phase).toBe('won');
  });
});
