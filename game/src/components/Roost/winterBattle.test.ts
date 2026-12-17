import { it, expect, describe } from 'vitest';
import {
  startBattle,
  applyDraft,
  act,
  enemyTurn,
  powerTargets,
  powerHint,
  tickTimeout,
  usePower,
  useCard,
  moves,
} from './battle';
import { combinations, combos, modifiers, offer, type Rule, type Combo } from './hand';
import { goals as goalNames, bossPhases, mutations, evolutions, relics, cursed, traits } from './lore';
import type { Battle, Kind, Fighter, Spec, Relic, Goal } from './types';
import { activations } from './sigils';

const base: Spec = {
  goal: 'clear',
  size: 6,
  seed: 42,
  level: 1,
  difficulty: 0,
  district: 0,
  hero: 0,
  elite: false,
  relics: [],
  units: (['king', 'rook', 'pawn', 'bishop', 'knight'] as Kind[]).map((kind, i) => ({
    kind,
    id: 'a' + i,
    xp: 0,
  })),
};
function put(b: Battle, at: number, kind: Kind, extra: Partial<Fighter> = {}) {
  const u = { id: 'p' + at, at, kind, hp: 1, maxHp: 1, enemy: false, xp: 0, ...extra };
  b.units.push(u);
  return u;
}
function setup() {
  const b = startBattle(base);
  b.spec = { ...base };
  b.units = [];
  b.holes = [];
  b.bread = [];
  b.terrain = {};
  b.fx = [];
  b.leader = put(b, 35, 'king', { hp: 3, maxHp: 3 }).id;
  put(b, 0, 'pawn', { enemy: true });
  return b;
}
function at(b: Battle, at: number) {
  return b.units.find((u) => u.at === at);
}
function hero(b: Battle) {
  return b.units.find((u) => u.id === b.leader)!;
}
function cues(b: Battle) {
  return activations(b).map((f) => f.cue);
}
function equip(b: Battle, id: Combo) {
  return applyDraft(b, [...combinations.find((c) => c.id === id)!.pair]);
}
function pass(b: Battle) {
  return enemyTurn(tickTimeout(b));
}
function cast(b: Battle) {
  return usePower(b, powerTargets(b)[0]);
}
function lose(b: Battle, at: number) {
  return enemyTurn({ ...b, phase: 'enemy', hazard: 'train', danger: [at], warning: 'Test train' });
}
describe('Winter Crown draft', () => {
  it('offers every pair and four roles across the eight schools, preserving pre-draft state', () => {
    const available = new Set<string>();
    expect(new Set(Object.values(modifiers).map((v) => v[4])).size).toBe(8);
    expect(new Set(combinations.flatMap((c) => c.pair)).size).toBe(48);
    expect(combinations.length).toBe(24);
    for (let seed = 0; seed < 400; seed++) {
      const b = startBattle({ ...base, seed });
      const before = JSON.stringify(b);
      const ids = offer(b);
      expect(new Set(ids).size).toEqual(5);
      expect(new Set(ids.map((id) => modifiers[id][1])).size).toEqual(4);
      expect(combos(ids).length).toBeGreaterThan(0);
      for (const c of combos(ids)) {
        const rules = [...c.pair, ids.find((id) => !c.pair.some((k) => id === k))!];
        const next = applyDraft(b, rules);
        expect(cues(next)).toContain(c.id);
        expect(next.seq).toBe(0);
        expect(next.rng).toBe(b.rng);
        available.add(c.name);
      }
      expect(JSON.stringify(b)).toBe(before);
    }
    expect(available.size).toBe(24);
  });
  it('changes the table with all four opening synergies', () => {
    expect(equip(setup(), 'detonator').charged).toBe(true);
    expect(hero(equip(setup(), 'citadel')).shield).toBe(1);
    expect(equip(setup(), 'sprint').bonus).toBe(1);
    expect(equip(setup(), 'nimbus').power).toBe(2);
  });
  it('makes major sacrifices change the available army', () => {
    for (const id of ['requiem', 'revenant', 'afterlife'] as const) {
      const b = setup();
      const victim = put(b, 21, 'rook');
      const result = lose(equip(b, id), 21);
      if (id === 'afterlife') {
        expect(result.units.find((u) => u.id === victim.id)?.hp).toBe(2);
        expect(result.casualties).toEqual([]);
      } else expect(result.units.find((u) => u.temp)?.kind).toBe(id === 'requiem' ? 'pawn' : 'knight');
      expect(cues(result)).toContain(id);
    }
  });
  it('makes captures, shields, kills and movement choices matter independently', () => {
    const ids: Combo[] = [
      'fireline',
      'backstab',
      'markshot',
      'cutthroat',
      'parade',
      'wings',
      'patrol',
      'highwall',
      'cyclone',
      'solstice',
      'hoarders',
    ];
    for (const id of ids) {
      const b = setup();
      const from = id === 'backstab' || id === 'patrol' ? 35 : id === 'cyclone' ? 28 : id === 'parade' ? 19 : 20;
      const to = from === 35 ? 28 : 14;
      if (from !== 35) put(b, from, id === 'cyclone' ? 'bishop' : id === 'parade' ? 'pawn' : 'rook');
      put(b, to, 'pawn', { enemy: true, hp: id === 'markshot' || id === 'backstab' ? 2 : 1, maxHp: 2 });
      if (id === 'patrol') put(b, 27, 'pawn');
      if (id === 'fireline' || id === 'cyclone') put(b, 15, 'pawn', { enemy: true });
      const after = act(equip(b, id), from, to);
      expect(cues(after), id).toContain(id);
      switch (id) {
        case 'fireline':
          expect(after.bread).toContain(15);
          break;
        case 'backstab':
        case 'markshot':
          expect(at(after, to)?.enemy).toBe(false);
          break;
        case 'cutthroat':
          expect(at(after, to)?.shield).toBe(1);
          break;
        case 'parade':
        case 'wings':
          expect(after.units.filter((p) => p.temp)).toHaveLength(id === 'parade' ? 1 : 2);
          break;
        case 'patrol':
          expect(at(after, 27)?.shield).toBe(1);
          break;
        case 'highwall':
          expect(after.phase).toBe('player');
          break;
        case 'cyclone':
          expect(after.kills).toBe(2);
          break;
        case 'solstice':
          expect(after.limit).toBe(b.limit + 2);
          break;
        case 'hoarders':
          expect(after.collected).toBe(1);
          break;
      }
    }
  });
  it('resolves remaining combos on bread, power, hazard and round triggers', () => {
    for (const id of ['convoy', 'picnic', 'raid'] as const) {
      const b = setup();
      put(b, 19, 'pawn');
      b.bread = [13];
      const after = act(equip(b, id), 19, 13);
      expect(cues(after)).toContain(id);
      if (id === 'raid') expect(after.phase).toBe('player');
      if (id === 'picnic') expect(hero(after).hp).toBe(4);
      if (id === 'convoy') expect(after.units.filter((u) => u.temp)).toHaveLength(3);
    }
    const b = setup();
    put(b, 29, 'knight', { enemy: true });
    expect(cast(equip(b, 'salvo')).kills).toBe(1);
    expect(hero(lose(equip(setup(), 'tempest'), 21)).shield).toBe(1);
    const clock = setup();
    clock.spec.district = 2;
    const third = pass(pass(equip(clock, 'pendulum')));
    expect(third.power).toBe(2);
    expect(third.bonus).toBe(1);
  });
});
describe('Winter district mechanics', () => {
  it('previews and enters all ten boss phases even when a strike would skip the threshold', () => {
    expect(bossPhases).toHaveLength(10);
    for (let district = 0; district < 10; district++) {
      const b = startBattle({ ...base, goal: 'boss', district, relics: ['fang'] });
      expect(b.bossPhase).toBe(1);
      expect(b.bossPreview).toContain(bossPhases[district]);
      const target = b.units.find((u) => u.boss)!;
      const rook = b.units.find((u) => !u.enemy && u.kind === 'rook')!;
      target.at = 12;
      rook.at = 18;
      b.units = [target, rook, hero(b)];
      b.terrain = {};
      b.holes = [];
      b.ban = undefined;
      b.danger = [];
      target.hp = (district === 5 ? 2 : Math.floor(target.maxHp / 2)) + 1;
      const after = act(b, 18, 12);
      expect(after.bossPhase).toBe(2);
      expect(after.bossPreview).toContain('Phase II');
      expect(cues(after)).toContain('bossPhase');
      expect(after.units.find((u) => u.boss)?.hp).toBe(target.hp - 1);
      if (district === 5) expect(at(after, 12)?.movement).toBe('queen');
    }
  });
  it('grows roots, advances the waterline, wakes abandoned guards, and replays old positions', () => {
    const battle = (district: number) => startBattle({ ...base, district, goal: 'boss', relics: ['armor'] });
    const greenhouse = battle(6);
    expect(greenhouse.hazard).toBe('roots');
    const next = pass(greenhouse);
    expect(next.danger).toEqual(expect.arrayContaining(greenhouse.danger));
    expect(next.danger.length).toBeGreaterThan(greenhouse.danger.length);
    const ferry = battle(7);
    expect(ferry.hazard).toBe('flood');
    expect(Math.floor(pass(ferry).danger[0] / ferry.w)).toBe(Math.floor(ferry.danger[0] / ferry.w) - 1);
    const aviary = battle(8);
    expect(aviary.hazard).toBe('abandoned');
    expect(pass(aviary).units.filter((u) => u.temp && u.enemy)).toHaveLength(1);
    const clock = battle(9);
    expect(clock.danger).toHaveLength(0);
    const tick = pass(clock);
    expect(tick.danger).toEqual(clock.delayed);
    expect(tick.hazard).toBe('rewind');
  });
});

describe('Veteran mutations', () => {
  const all = Object.values(mutations).flat();
  it('maps two unique choices to each evolution', () => {
    expect(Object.values(evolutions).flat().sort()).toEqual(Object.keys(mutations).sort());
    expect(Object.values(mutations).every((row) => row.length === 2)).toBe(true);
    expect(new Set(all).size).toEqual(32);
    expect(all.every((id) => traits[id]?.[1])).toBe(true);
  });
  it.each(all)('applies %s only when its trigger resolves', (mutation) => {
    const evo = Object.keys(mutations).find((id) => mutations[id].includes(mutation))!;
    const kind = (Object.keys(evolutions) as Kind[]).find((id) => evolutions[id]?.includes(evo))!;
    const b = setup();
    const from = kind === 'rook' ? 20 : kind === 'bishop' && evo !== 'oracle' ? 28 : kind === 'pawn' ? 19 : 27;
    const u = put(b, from, kind, { evo, mutation });
    let to = 14;

    switch (mutation) {
      case 'rampart':
      case 'hide': {
        const opening = startBattle({
          ...base,
          units: [base.units[0], { kind, id: 'fighter', xp: 14, evo, mutation }],
        });
        expect(opening.units.find((p) => p.id === 'fighter')?.hp).toBe(2);
        expect(cues(opening)).toContain(mutation);
        return;
      }
      case 'martyr':
      case 'shrapnel':
      case 'fireproof': {
        if (mutation === 'shrapnel') put(b, from + 2, 'pawn', { enemy: true });
        else put(b, from + 1, 'pawn', { enemy: mutation === 'martyr' });
        const after = lose(b, from);
        if (mutation === 'fireproof') expect(at(after, from + 1)?.hp).toBe(1);
        else expect(after.kills).toBe(1);
        expect(cues(after)).toContain(mutation);
        return;
      }
      case 'march':
        to = 20;
        break;
      case 'talons':
        to = 8;
        break;
      case 'flight':
        to = 13;
        break;
      case 'vision':
        to = 15;
        break;
      case 'breach':
        to = 13;
        break;
      case 'banner':
        put(b, 20, 'pawn');
        to = 13;
        break;
      case 'trample':
        put(b, 15, 'rook', { enemy: true, hp: 2, maxHp: 2 });
        break;
      case 'cache':
        b.bread = [14];
        break;
      case 'brake':
      case 'ram':
        put(b, 8, 'bishop', { enemy: true, hp: 2, maxHp: 2 });
        b.terrain[2] = 'wall';
        break;
      case 'wraith':
        b.terrain[21] = 'wall';
        break;
      case 'salvage':
        b.terrain[14] = 'wall';
        break;
      case 'hymn':
      case 'bastion':
        put(b, 16, 'pawn');
        break;
      case 'lance':
        to = 21;
        break;
    }
    if (mutation !== 'banner' && mutation !== 'salvage')
      put(b, to, 'bishop', { enemy: true, shield: ['lance', 'scope', 'sunfire'].includes(mutation) ? 1 : 0 });
    expect(moves(b, from)).toContain(to);
    const result = act(b, from, to);
    expect(cues(result)).toContain(mutation);
    const actor = result.units.find((p) => p.id === u.id)!;
    switch (mutation) {
      case 'banner':
        expect(at(result, 14)?.shield).toBe(1);
        break;
      case 'tip':
        expect(result.earned).toBe(8);
        break;
      case 'wake':
        expect(result.bread).toContain(to);
        break;
      case 'cache':
      case 'veil':
      case 'mask':
      case 'salve':
      case 'brake':
        expect(actor.shield).toBe(1);
        break;
      case 'hymn':
      case 'bastion':
        expect(at(result, 16)?.shield).toBe(1);
        break;
      case 'reload':
        expect(actor.cooldown).toBe(2);
        break;
      case 'reap':
        expect(result.units.some((p) => p.temp && p.kind === 'pawn')).toBe(true);
        break;
      case 'portent':
        expect(result.phase).toBe('player');
        break;
      case 'lance':
      case 'scope':
      case 'sunfire':
        expect(result.kills).toBe(1);
        break;
      case 'trample':
      case 'ram':
        expect(result.kills).toBe(2);
        break;
      case 'salvage':
        expect(result.earned).toBe(5);
        break;
      case 'hoard':
        expect(result.earned).toBe(4);
        break;
      case 'fury':
        expect(result.power).toBe(2);
        break;
      default:
        expect(actor.at).toBe(to);
    }
  });
});
describe('Relics and curses', () => {
  it('keeps all forty relics and the ten curses discoverable', () => {
    expect(Object.keys(relics)).toHaveLength(40);
    const b = setup();
    b.spec.relics = ['laurel'];
    put(b, 7, 'pawn');
    expect(at(act(b, 7, 1), 1)?.shield).toBe(1);
    expect(new Set(cursed).size).toBe(10);
    expect(cursed.every((id) => relics[id]?.[1])).toBe(true);
  });
  it('applies curse costs and starting benefits even after reload', () => {
    const open = (...relics: Relic[]) => startBattle({ ...base, relics });
    const normal = open();
    const red = open('redline');
    expect(red.meter).toBe(38);
    expect(red.power).toBe(2);
    expect(open('static').power).toBe(0);
    expect(open('prison').units.some((u) => u.enemy && u.shield)).toBe(true);
    expect(open('prison').power).toBe(2);
    expect(open('grudge').units.some((u) => u.enemy && u.hp === 2)).toBe(true);
    expect(open('winter').limit).toBe(normal.limit - 1);
    expect(open('curse').limit).toBe(normal.limit - 2);
    expect(hero(open('hollow')).hp).toBe(2);
    expect(open('hollow').units.some((u) => u.temp && u.kind === 'knight' && !u.enemy)).toBe(true);
    expect(hero(open('mirror')).hp).toBe(4);
    expect(open('mirror').units.some((u) => u.temp && u.enemy && u.kind === 'knight')).toBe(true);
    expect(open('egg').units.some((u) => u.temp && u.kind === 'pawn')).toBe(true);
    const b = setup();
    b.spec.relics = ['wax', 'static', 'ransom', 'grudge', 'winter'];
    put(b, 19, 'pawn');
    put(b, 13, 'rook', { enemy: true });
    const first = act(b, 19, 13);
    expect(first.meter).toBe(26);
    expect(first.earned).toBe(4);
    expect(first.power).toBe(2);
    const win = useCard(b, 'blast');
    expect(win.earned).toBe(34);
    expect(useCard(JSON.parse(JSON.stringify(b)), 'blast')).toEqual(win);
  });
  it('rewards bread collection, active power, and the first capture', () => {
    const b = setup();
    b.spec.relics = [
      'lantern',
      'codex',
      'falcon',
      'tea',
      'quiver',
      'lens',
      'vault',
      'saddle',
      'whistle',
      'mitre',
      'medallion',
    ];
    put(b, 20, 'rook');
    put(b, 22, 'pawn');
    put(b, 27, 'knight');
    put(b, 13, 'pawn', { enemy: true, shield: 1 });
    b.bread = [13];
    expect(moves(b, 27)).toContain(32);
    expect(hero(cast(b)).shield).toBe(1);
    const next = act(b, 20, 13);
    expect(next.kills).toBe(1);
    expect(next.power).toBe(2);
    expect(next.xp.p20).toBe(3);
    expect(at(next, 22)?.kind).toBe('knight');
    expect(hero(next).hp).toBe(4);
    expect(hero(next).shield).toBe(1);
    expect(cues(next)).toEqual(
      expect.arrayContaining(['vault', 'codex', 'lens', 'falcon', 'lantern', 'tea', 'quiver']),
    );
    b.collected = 2;
    expect(cues(act(b, 20, 13))).toContain('medallion');
    b.units.find((p) => p.at === 20)!.kind = 'bishop';
    expect(at(act(b, 20, 13), 13)?.shield).toBe(1);
  });
  it('limits repeated time bonuses and protects against friendly fire', () => {
    const b = setup();
    b.spec.relics = ['hourglass', 'backpay'];
    for (let i = 1; i < 9; i++) put(b, i, 'pawn', { enemy: true });
    const result = useCard(b, 'blast');
    expect(result.limit).toBe(b.limit + 2);
    expect(result.earned).toBe(21);
    const table = setup();
    table.spec.relics = ['pin'];
    put(table, 19, 'pawn', { evo: 'bomb' });
    put(table, 20, 'rook');
    const next = lose(table, 19);
    expect(cues(next)).toContain('pin');
    expect(at(next, 20)?.kind).toBe('rook');
  });
});

it('preserves the original ranked five in a pre-expansion save', () => {
  const old = startBattle(base);
  delete old.handVersion;
  const ids = offer(old);
  expect(ids).toHaveLength(5);
  expect(offer(JSON.parse(JSON.stringify(old)))).toEqual(ids);
  expect(applyDraft(old, ['frost', 'overtime', 'rush']).fx.some((f) => f.cue === 'solstice')).toBe(false);
});
it('caps overlapping sources of bonus actions without leaking them into the next round', () => {
  const b = setup();
  b.bonus = 1;
  b.volley = 1;
  b.rules = ['ambrosia', 'rowdy', 'flare'];
  put(b, 19, 'pawn');
  put(b, 14, 'pawn', { enemy: true });
  const next = act(b, 19, 14);
  expect(next.volley).toBe(2);
  expect(next.bonus).toBe(0);
  const last = act(next, 14, 8);
  expect(last.phase).toBe('enemy');
  expect(enemyTurn(last).bonus).toBe(0);
});

it('keeps overloaded, mutated boards legal across all district and objective combinations', () => {
  const goals = Object.keys(goalNames) as Goal[];
  const all = Object.keys(relics) as Relic[];
  let state = 2993889;
  const random = (n: number) => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) % n;
  for (let seed = 0; seed < 180; seed++) {
    const level = 1 + random(60);
    const squad: Kind[] = [
      'king',
      'rook',
      'knight',
      'pawn',
      'bishop',
      'pawn',
      'knight',
      'bishop',
      'rook',
      'queen',
    ];
    const units = squad.map((kind, i) => {
      const picks = evolutions[kind];
      const evo = picks?.[random(4)];
      return { kind, id: 'u' + i, xp: 14, evo, mutation: evo ? mutations[evo][random(2)] : undefined };
    });
    const s: Spec = {
      level,
      goal: goals[seed % 9],
      hero: seed % 8,
      difficulty: random(5),
      district: seed % 10,
      size: [4, 6, 8][random(3)],
      seed,
      units,
      relics: all.filter(() => random(23) < 10),
      elite: random(2) === 1,
    };
    const table = startBattle(s);
    const ids = offer(table);
    const pair = combos(ids)[0].pair;
    let b = applyDraft(table, [...pair, ids.find((id) => !pair.some((k) => k === id))!]);
    for (let i = 0; i < 170; i++) {
      const coords = new Set<number>();
      for (const p of b.units) {
        if (
          !(p.hp > 0 && p.hp <= p.maxHp) ||
          coords.has(p.at) ||
          b.holes.includes(p.at) ||
          p.at < 0 ||
          p.at >= b.w * b.h ||
          b.terrain[p.at] === 'wall'
        )
          throw Error('Invalid ' + JSON.stringify(p) + ' on seed ' + seed + ', move ' + i);
        coords.add(p.at);
      }
      if (
        b.bread.some((at) => b.holes.includes(at) || b.terrain[at] === 'wall') ||
        b.volley > 2 ||
        b.bonus > 2 ||
        b.power < 0
      )
        throw Error('Illegal table on seed ' + seed + ', move ' + i);
      if (b.phase === 'lost' || b.phase === 'won') break;
      if (b.phase === 'enemy') {
        b = enemyTurn(b);
        continue;
      }
      const targets = powerTargets(b);
      if (targets.length && random(3) === 0) {
        b = usePower(b, targets[random(targets.length)]);
        continue;
      }
      if (random(5) === 0) {
        const cast = useCard(b, (['heal', 'blast', 'time'] as const)[random(3)]);
        if (cast !== b) {
          b = cast;
          continue;
        }
      }
      const actions = b.units
        .filter((u) => !u.enemy)
        .flatMap((p) => moves(b, p.at).map((to) => [p.at, to] as const));
      const hits = actions.filter(([, to]) => coords.has(to));
      const pool = hits.length && random(5) ? hits : actions;
      b = pool.length ? act(b, ...pool[random(pool.length)]) : tickTimeout(b);
    }
    expect(['won', 'lost'], String(seed)).toContain(b.phase);
  }
}, 20000);

it('honours a scheduled awakening if Keeper Moss changes phase before the reply', () => {
  const b = startBattle({ ...base, district: 8, goal: 'boss' });
  expect(b.awakening).toBe('pawn');
  const next = pass({ ...b, bossPhase: 2 });
  expect(next.units.filter((u) => u.temp).map((u) => u.kind)).toEqual(['pawn']);
  expect(next.awakening).toBe('knight');
});

describe('Draft card triggers', () => {
  const movement: [Rule, Kind, number, number][] = [
    ['glide', 'bishop', 28, 22],
    ['haunt', 'bishop', 28, 14],
    ['gust', 'king', 35, 21],
    ['rocket', 'king', 35, 23],
    ['lane', 'king', 35, 23],
    ['sidestep', 'king', 35, 22],
    ['dagger', 'knight', 27, 21],
    ['portcullis', 'rook', 20, 13],
    ['smuggle', 'pawn', 19, 26],
    ['courier', 'pawn', 19, 20],
    ['sprintstep', 'pawn', 19, 7],
    ['pounce', 'pawn', 19, 13],
  ];
  it.each(movement)('only grants the special move when %s is equipped', (id, kind, from, to) => {
    const b = setup();
    if (kind !== 'king') put(b, from, kind);
    if (id === 'haunt') put(b, 21, 'pawn');
    if (id === 'rocket') put(b, 29, 'pawn');
    if (id === 'pounce') put(b, to, 'pawn', { enemy: true });
    expect(moves(b, from)).not.toContain(to);
    const next = act(applyDraft(b, [id]), from, to);
    expect(cues(next)).toContain(id);
    expect(at(next, to)?.kind).toBe(kind);
  });
  it('limits each first-power and first-loss benefit separately', () => {
    const b = setup();
    b.spec.hero = 4;
    b.power = 3;
    put(b, 19, 'pawn');
    const loss = lose(applyDraft(b, ['gravecall', 'rain', 'lightning']), 19);
    const one = cast(loss);
    expect(one.fallen).toHaveLength(0);
    expect(one.bonus).toBe(1);
    const two = cast(one),
      three = cast(two);
    expect(two.bonus).toBe(1);
    expect(three.earned).toBe(8);
    expect(three.power).toBe(0);
  });
  it('distinguishes an explosion from a direct capture in the bounty', () => {
    const b = setup();
    put(b, 20, 'rook');
    put(b, 14, 'pawn', { enemy: true });
    put(b, 15, 'pawn', { enemy: true });
    const after = act(applyDraft(b, ['flare', 'scorch', 'lockbox']), 20, 14);
    expect(after.kills).toBe(2);
    expect(after.earned).toBe(7);
    expect(at(after, 14)?.shield).toBe(1);
  });
  it('limits the blast apron and uses the forecast for Thunderhead', () => {
    const b = setup();
    put(b, 19, 'pawn', { evo: 'bomb' });
    for (const at of [13, 14, 20]) put(b, at, 'rook');
    const after = lose(applyDraft(b, ['apron', 'undertaker', 'mourning']), 19);
    expect(after.casualties.length).toBe(2);
    expect(after.earned).toBe(8);
    expect(hero(after).shield).toBe(1);
    const storm = setup();
    storm.meter = 48;
    storm.danger = [0];
    expect(tickTimeout(applyDraft(storm, ['thunder'])).kills).toBe(1);
  });
});
describe('Loaded dice does not end the round', () => {
  const table = (district: number) =>
    startBattle({ ...base, hero: 7, district, goal: 'boss', relics: ['armor'] });
  it('replants one fresh root patch instead of advancing it per cast', () => {
    const first = table(6);
    const second = cast(first);
    const third = cast(second);
    expect([first, second, third].map((b) => b.danger.length)).toEqual([3, 3, 3]);
    expect(third.roots).toEqual(third.danger);
    expect(second.power).toBe(1);
    expect(third.turn).toBe(first.turn);
    expect(pass(third).danger.length).toBe(5);
  });
  it('keeps the first rewind a full round away and honors the last roll', () => {
    const initial = table(9);
    const first = cast(initial);
    expect(first.danger).toEqual([]);
    expect(first.warning).toContain('next round');
    const next = pass(first);
    expect(next.danger).toEqual(first.delayed);
    expect(next.hazard).toBe('rewind');
    const final = cast(next);
    expect(final.danger).toEqual(first.delayed);
    expect(final.power).toBe(0);
    expect(pass(final).danger).toEqual(final.delayed);
  });
  it('keeps a current red square distinct from a future target across multiple rolls', () => {
    const b = table(9);
    b.hazard = 'rewind';
    b.danger = [3];
    b.delayed = [22];
    const both = cast(cast(b));
    expect(both.danger).toEqual([3]);
    expect(both.warning).toContain('Rewind');
    expect(both.delayed?.length).toBe(1);
    expect(b.delayed).toEqual([22]);
  });
  it('explains which forecasts can change before spending the charge', () => {
    expect(powerHint(table(6))).toContain('replant');
    expect(powerHint(table(9))).toContain('next round');
    const tide = table(7);
    expect(powerHint(tide)).toContain('fixed');
    expect(cast(tide).danger).toEqual(tide.danger);
    tide.meter = 100;
    tide.storm = 'Mayhem';
    expect(powerHint(tide)).not.toContain('fixed');
  });
  it('keeps the current strike when chaos fills on a bonus move', () => {
    const b = table(9);
    b.meter = 98;
    b.bonus = 1;
    b.hazard = 'rewind';
    b.danger = [3];
    const ally = b.units.find((p) => !p.enemy && moves(b, p.at).length)!;
    const boosted = act(b, ally.at, moves(b, ally.at)[0]);
    expect(boosted.phase).toBe('player');
    expect(boosted.meter).toBe(100);
    expect(powerHint(boosted)).toContain('Current red');
    const rolled = cast(boosted);
    expect(rolled.storm).toBeFalsy();
    expect(rolled.danger).toEqual([3]);
    expect(pass(rolled).storm).toBeTruthy();
  });
  it('leaves a queued clock target alone when the player rerolls Mayhem instead', () => {
    const b = table(9);
    b.meter = 100;
    b.storm = 'Mayhem';
    b.delayed = [11];
    const newStorm = cast(b);
    expect(newStorm.storm).toBeTruthy();
    expect(newStorm.delayed).toEqual([11]);
  });
});
