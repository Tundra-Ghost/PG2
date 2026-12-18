import { scheduled, tracksOpen, trainRoutes } from './railService';
import { blastDamage, material, strikeDamage } from './material';
import { stormWide, strikeZone, thunderAimed } from './thunder';
import { flagRush, flagScore, kingRequired } from './victory';
import { combinations, combos, type Rule, type Combo } from './winterRules';
import type { Sigil } from './sigils';
import { districts, bossPhases } from './lore';
import { titleOf, mark, heroSigils, mayhemSigils, hazardSigils } from './sigils';
import type { Battle, Fighter, Goal, Kind, Spec, Unit } from './types';

// All randomness is part of the snapshot. Previewing moves must never advance it.
function roll(b: Battle) {
  let v = (b.rng = (Math.imul(b.rng, 1664525) + 1013904223) >>> 0);
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
  v = Math.imul(v ^ (v >>> 15), 0x846ca68b);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
function pick<T>(b: Battle, x: T[]): T {
  return x[Math.floor(roll(b) * x.length)];
}
function shuffle<T>(b: Battle, x: T[]) {
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(roll(b) * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}
// Copy all mutable leaves touched by an action. Fallen units are snapshots, restored by spreading them.
function begin(b: Battle): Battle {
  return {
    ...b,
    // The reaction's coordinates belong to the previous action's overlay.
    // Keep the move in the log but restore the persistent phase description.
    ...(activeBoss(b) && b.bossPhase === 2
      ? { bossPreview: 'Phase II · ' + bossPhases[b.spec.district] }
      : {}),
    units: b.units.map((p) => ({ ...p })),
    holes: [...b.holes],
    bread: [...b.bread],
    danger: [...b.danger],
    targets: [...b.targets],
    terrain: { ...b.terrain },
    xp: { ...b.xp },
    log: [...b.log],
    casualties: [...b.casualties],
    fallen: [...b.fallen],
    fx: [],
    seq: b.seq + 1,
  };
}
function note(b: Battle, text: string) {
  b.log = [...b.log.slice(-17), text];
}
function fx(b: Battle, type: string, at: number, from?: number) {
  b.fx.push({ type, at, from });
}
function col(b: Battle, p: number) {
  return p % b.w;
}
function row(b: Battle, p: number) {
  return Math.floor(p / b.w);
}
function name(b: Battle, p: number) {
  return 'abcdefgh'[col(b, p)] + (b.h - row(b, p));
}
function dist(b: Battle, a: number, c: number) {
  return Math.max(Math.abs(col(b, a) - col(b, c)), Math.abs(row(b, a) - row(b, c)));
}
function cells(b: Battle) {
  return Array.from({ length: b.w * b.h }, (_, i) => i).filter((i) => !b.holes.includes(i));
}
function piece(b: Battle, i: number) {
  return b.units.find((p) => p.at === i);
}
function leader(b: Battle) {
  return b.units.find((p) => p.id === b.leader);
}
function boss(b: Battle, d: number) {
  return b.spec.goal === 'boss' && b.spec.district === d;
}
function activeBoss(b: Battle) {
  return b.spec.goal === 'boss' && b.spec.bossVersion === 2;
}
export function bossStepHint(b: Battle): string {
  return activeBoss(b) && b.bossPhase === 1
    ? 'If you can strike again on a bonus move, the boss may sidestep at phase II. Cover its escape with another bird.'
    : '';
}
function bossThreshold(b: Battle, p: Fighter) {
  return boss(b, 5) ? 2 : Math.floor(p.maxHp / 2);
}
function vacant(b: Battle, at: number) {
  return !piece(b, at) && b.terrain[at] !== 'wall' && !b.holes.includes(at);
}
function free(b: Battle) {
  return cells(b).filter((i) => vacant(b, i));
}
function nearby(b: Battle, at: number) {
  return free(b).sort((i, j) => dist(b, at, i) - dist(b, at, j));
}
function step(b: Battle, at: number, x: number, y: number) {
  const a = col(b, at) + x,
    c = row(b, at) + y;
  if (a < 0 || a >= b.w || c < 0 || c >= b.h) return -1;
  return c * b.w + a;
}
function has(b: Battle, id: Spec['relics'][number]) {
  return b.spec.relics.includes(id);
}
// Trigger budgets live on the snapshot rather than the UI. Simulating a
// threat, reloading, and choosing the same move must all produce the same result.
function spend(b: Battle, key: string, limit = 1) {
  const used = b.used ?? [];
  if (used.filter((x) => x === key).length >= limit) return false;
  b.used = [...used, key];
  return true;
}
function hasPair(b: Battle, id: Combo) {
  return b.handVersion === 2 && !!b.rules && pairs[id].every((k) => b.rules!.includes(k));
}
const pairs = Object.fromEntries(combinations.map((c) => [c.id, c.pair] as const));
function round(b: Battle, delta: number) {
  // Extra time in a survival mission means one less wave to defend.
  b.limit = Math.max(3, b.turn - 1, b.limit + (b.spec.goal === 'survive' ? -delta : delta));
}
function health(p: Fighter, delta = 1) {
  p.hp = Math.max(1, p.hp + delta);
  p.maxHp = Math.max(p.hp, p.maxHp + delta);
}
function drop(b: Battle, at: number) {
  if (!b.bread.includes(at) && b.terrain[at] !== 'wall' && !b.holes.includes(at)) {
    b.bread.push(at);
    return true;
  }
  return false;
}
// Do not steal the pending attacker's destination or a mission pickup.
// Each call leaves room for a move on even the smallest boards.
function reinforcement(b: Battle, id: Sigil, kind: Kind, origin: number, enemy = false) {
  const locations = nearby(b, origin).filter(
    (i) =>
      i !== origin &&
      i !== b.ban?.[1] &&
      !b.targets.includes(i) &&
      !b.bread.includes(i) &&
      !b.terrain[i] &&
      row(b, i) !== (enemy ? b.h - 1 : 0),
  );
  // Relics and the hand may deploy several pieces before the first
  // action. Keep the last forward step open, even for a full squad.
  if (!b.seq && b.spec.material && b.spec.goal === 'escort') {
    const king = leader(b);
    if (king) {
      const exits = [-1, 0, 1].map((dx) => step(b, king.at, dx, -1)).filter((i) => i >= 0 && vacant(b, i));
      if (exits.length === 1) {
        const last = locations.indexOf(exits[0]);
        if (last >= 0) locations.splice(last, 1);
      }
    }
  }
  const location = locations.find((i) => !b.danger.includes(i)) ?? locations[0];
  const placed = spawn(b, kind, location, enemy);
  if (placed) mark(b, id, placed.at, origin);
  return placed;
}
function openingRelics(b: Battle) {
  const hero = leader(b),
    guard = b.units.find((u) => u.enemy && !u.boss);
  if (!hero) return;
  for (const u of b.units)
    if (!u.enemy && (u.mutation === 'hide' || u.mutation === 'rampart')) {
      health(u);
      mark(b, u.mutation, u.at);
    }
  for (const key of b.spec.relics) {
    switch (key) {
      case 'egg':
        reinforcement(b, key, 'pawn', hero.at);
        continue;
      case 'redline':
        b.meter = 38;
        b.power++;
        break;
      case 'hollow':
        health(hero, -1);
        reinforcement(b, key, 'knight', hero.at);
        break;
      case 'prison': {
        const target = b.units.find((u) => u.enemy && !u.boss && !u.shield) ?? guard;
        if (target) shield(b, target);
        b.power++;
        break;
      }
      case 'winter':
        round(b, -1);
        break;
      case 'static':
        b.power = Math.max(0, b.power - 1);
        break;
      case 'grudge':
        if (guard) health(guard);
        break;
      case 'mirror':
        health(hero);
        if (guard) reinforcement(b, key, 'knight', guard.at, true);
        break;
      case 'wax':
      case 'clock':
      case 'curse':
      case 'haste':
      case 'armor':
        break;
      default:
        continue;
    }
    mark(b, key, hero.at);
  }
}
// Called only after lockHand verifies all three picks. Preserve any initial
// hazard and opening relic effects without advancing the turn or the RNG.
export function applyDraft(current: Battle, rules: Rule[]): Battle {
  const b: Battle = { ...begin(current), rules: [...rules], fx: [...current.fx], seq: current.seq };
  const hero = leader(b);
  if (!hero) return current;
  for (const id of rules) {
    switch (id) {
      case 'escort':
      case 'contract':
        health(hero, id === 'escort' ? 1 : -1);
        break;
      case 'overtime':
      case 'rush':
        round(b, id === 'overtime' ? 1 : -2);
        break;
      case 'pressure':
        b.meter = Math.max(b.meter, 24);
        break;
      case 'watch':
        for (const u of b.units)
          if (!u.enemy && u.kind === 'pawn') {
            shield(b, u);
            mark(b, id, u.at);
          }
        continue;
      case 'bulwark':
        for (const u of b.units)
          if (!u.enemy && u.kind === 'rook') {
            health(u);
            mark(b, id, u.at);
          }
        continue;
      case 'hatch':
        for (let i = 0; i < 2; i++) reinforcement(b, id, 'pawn', hero.at);
        continue;
      case 'parcel':
        for (const at of nearby(b, hero.at)
          .filter((i) => !b.targets.includes(i) && !b.bread.includes(i) && !b.terrain[i])
          .slice(0, 2)) {
          drop(b, at);
          mark(b, id, at);
        }
        continue;
      default:
        continue;
    }
    mark(b, id, hero.at);
  }
  for (const { id, name } of combos(b.handVersion === 2 ? rules : [])) {
    if (id === 'detonator') b.charged = true;
    if (id === 'citadel') shield(b, hero);
    if (id === 'nimbus') b.power++;
    if (id === 'sprint') extra(b);
    mark(b, id, hero.at);
    note(b, 'Combination · ' + name);
  }
  if (b.spec.goal === 'survive') b.progress = b.limit + ' waves left';
  return b;
}
function unit(b: Battle, kind: Kind, at: number, enemy: boolean, hp = 1, base?: Unit) {
  if (b.spec.material && hp === 1 && kind !== 'king') hp = material[kind];
  const p: Fighter = { ...(base ?? { id: '@' + b.nextId++, kind, xp: 0 }), enemy, at, hp, maxHp: hp };
  b.units.push(p);
  return p;
}
function spawn(b: Battle, kind: Kind, at: number | undefined, enemy = false) {
  if (at === undefined || !vacant(b, at) || free(b).length <= 1) return;
  const p = unit(b, kind, at, enemy);
  p.temp = true;
  collect(b, p);
  fx(b, 'spawn', at);
  return p;
}
function addXp(b: Battle, p: Fighter, n = 1) {
  if (!p.temp && !p.enemy) {
    if (has(b, 'codex') && !b.xp[p.id]) {
      n++;
      mark(b, 'codex', p.at);
    }
    b.xp[p.id] = (b.xp[p.id] || 0) + n;
  }
}
function shield(b: Battle, p: Fighter) {
  p.shield = 1;
  fx(b, 'heal', p.at);
}
function travel(b: Battle, p: Fighter, to: number, type = 'move') {
  fx(b, type, to, p.at);
  p.at = to;
}
function extra(b: Battle) {
  // Chains can never grant more than two extra actions per enemy reply.
  if (b.volley < 2) b.bonus = Math.min(2 - b.volley, b.bonus + 1);
}
const diagonals = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];
const straight = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const jumps = diagonals.flatMap(([x, y]) => [
  [x, y * 2],
  [x * 2, y],
]);
export function mobility(b: Battle, p: Fighter): Kind {
  return p.kind === 'pawn' && (b.royalUntil ?? 0) >= b.turn ? 'queen' : p.movement || p.kind;
}
// Pilfer grants a second gait to Magpie's king. Other leaders and
// Mimic still replace their ordinary moves, including during Frenzy.
export function keepsSteps(b: Battle, p: Fighter) {
  return b.spec.hero === 5 && p.id === b.leader && !p.enemy && p.kind === 'king';
}
export function legal(b: Battle, p: Fighter): number[] {
  const kind = mobility(b, p);
  const result: number[] = [];
  function ray(delta: number[], range = 1, pawn?: 'push' | 'take') {
    for (let n = 1; n <= range; n++) {
      const i = step(b, p.at, n * delta[0], n * delta[1]);
      if (i === -1 || b.holes.includes(i)) break;
      if (b.terrain[i] === 'wall') {
        if (p.mutation === 'wraith') continue;
        if (p.evo === 'wrecking') result.push(i);
        break;
      }
      const u = piece(b, i);
      if (u) {
        if (u.enemy !== p.enemy && pawn !== 'push') result.push(i);
        if (
          p.evo !== 'ghost' &&
          !(!p.enemy && b.rules?.includes('haunt') && (p.kind === 'bishop' || p.kind === 'rook'))
        )
          break;
      } else if (pawn !== 'take') result.push(i);
    }
  }
  if (kind === 'pawn') {
    const f = p.enemy ? 1 : -1;
    ray([0, f], !p.enemy && b.rules?.includes('sprintstep') ? 2 : 1, 'push');
    if (!p.enemy && (has(b, 'wax') || b.rules?.includes('pounce'))) ray([0, f], 1, 'take');
    if (!p.enemy && b.rules?.includes('smuggle')) {
      ray([-1, 1]);
      ray([1, 1]);
    }
    ray([1, f], 1, 'take');
    ray([-1, f], 1, 'take');
  }
  if (!p.enemy) {
    if (p.mutation === 'march') {
      ray([1, 0]);
      ray([-1, 0]);
    }
    if (p.mutation === 'talons') for (const d of jumps) ray(d);
    if (p.mutation === 'vision') for (const d of straight) ray(d, 2);
    if (p.mutation === 'flight') for (const d of diagonals) ray(d, 2);
    if (
      p.mutation === 'breach' ||
      (p.kind === 'rook' && has(b, 'vault')) ||
      (p.kind === 'knight' && has(b, 'saddle'))
    )
      for (const d of diagonals) ray(d);
  }
  if (!p.enemy && b.rules) {
    if (p.id === b.leader && b.rules.includes('rocket')) for (const [x, y] of straight) ray([x * 2, y * 2]);
    if (p.id === b.leader && b.rules.includes('gust')) for (const d of diagonals) ray(d, 2);
    if (p.kind === 'rook' && b.rules.includes('portcullis')) for (const d of diagonals) ray(d);
    if (p.kind === 'knight' && b.rules.includes('dagger')) for (const d of straight) ray(d);
    if (p.id === b.leader && b.rules.includes('sidestep')) for (const d of jumps) ray(d);
    if (p.id === b.leader && b.rules.includes('lane')) for (const d of straight) ray(d, 2);
    if (p.kind === 'pawn' && b.rules.includes('courier')) {
      ray([1, 0]);
      ray([-1, 0]);
    }
    if (p.kind === 'bishop' && b.rules.includes('glide')) for (const d of straight) ray(d);
  }
  if (kind === 'knight' || p.evo === 'oracle' || (p.boss && boss(b, 2) && b.bossPhase === 2))
    for (const d of jumps) ray(d);
  if (kind === 'king' || keepsSteps(b, p)) for (const d of [...diagonals, ...straight]) ray(d);
  if (kind === 'rook' || kind === 'queen' || p.evo === 'pegasus') for (const d of straight) ray(d, 8);
  if (kind === 'bishop' || kind === 'queen') for (const d of diagonals) ray(d, 8);
  return [...new Set(result)].filter((i) => b.ban?.[0] !== p.at || b.ban[1] !== i);
}
export function moves(b: Battle, from: number) {
  const p = piece(b, from);
  return b.phase === 'player' && p && !p.enemy ? legal(b, p) : [];
}
const goals: Record<Goal, [string, number]> = {
  heist: ['Take 3 bread, then reach the home rank', 17],
  hunt: ['Eliminate the marked captain', 12],
  hold: ['Hold the perch for 3 rival replies in a row', 14],
  survive: ['Survive every enemy wave', 9],
  escort: ['Escort your king to the far rank', 15],
  frenzy: ['Take at least 2 before time runs out', 6],
  turf: ['Control more flags after the final reply', 9],
  clear: ['Clear the board of enemies', 18],
  boss: ['Defeat the district boss', 23],
};
export function startBattle(spec: Spec): Battle {
  const { seed, district, level, difficulty, goal, elite, hero, units } = spec;
  const small = units.length <= 6 && goal !== 'boss' && goal !== 'escort' && goal !== 'heist';
  const w = spec.size ?? (goal === 'boss' ? 8 : small && seed % 7 === 0 ? 4 : seed % 3 === 0 ? 8 : 6);
  const h =
    spec.size ??
    (w === 4 ? 4 : goal === 'escort' || goal === 'heist' ? 8 : w === 8 && seed % 2 === 0 ? 6 : w);
  const b: Battle = {
    handVersion: 2,
    spec,
    w,
    h,
    units: [],
    holes: [],
    bread: [],
    targets: [],
    danger: [],
    terrain: {},
    turn: 1,
    limit: goals[goal][1],
    meter: 0,
    mayhem: 0,
    power: hero === 6 ? 3 : hero === 7 ? 2 : 1,
    phase: 'player',
    objective: goal === 'turf' && spec.flagRush
      ? 'Lead at the end or hold all 3 flags through a reply'
      : goals[goal][0],
    progress: '',
    warning: '',
    log: [],
    kills: 0,
    casualties: [],
    earned: 0,
    xp: {},
    combo: 0,
    fx: [],
    seq: 0,
    rng: seed,
    nextId: 1,
    roundKills: 0,
    collected: 0,
    held: 0,
    bonus: 0,
    revived: false,
    fallen: [],
    leader: '',
    volley: 0,
  };
  b.bonus = has(b, 'haste') ? 1 : 0;
  const shift = Number(has(b, 'clock')) * 2 - Number(has(b, 'curse')) * 2;
  b.limit += goal === 'survive' ? -shift : shift;
  if (goal === 'boss') b.limit += difficulty;
  if (w > 4 && h >= 6 && seed % 4 !== 1) {
    // Keep a connected centre and break the outer files into terraces.
    for (let j = 2; j < h - 2; j++) if (roll(b) < 0.55) b.holes.push(j * w + (roll(b) < 0.5 ? 0 : w - 1));
  }
  const home = w * (h - 1);
  const king = units.find((p) => p.kind === 'king') ?? units[0];
  const roster =
    goal === 'frenzy' && units.length > 2
      ? units.filter((p) => p.kind !== 'king')
      : [king, ...units.filter((p) => p !== king)];
  const own = [
    home + w / 2,
    ...shuffle(
      b,
      cells(b).filter((i) => i >= home && i !== home + w / 2),
    ),
    ...shuffle(
      b,
      cells(b).filter((i) => i < home && i >= home - w),
    ),
  ];
  if (spec.material && goal === 'escort' && roster.length < own.length) {
    // When the opening would box in the king, keep its file covered
    // and free a diagonal by relocating one bird along the same rank.
    // Use the existing seed so neither the rivals nor the deal change.
    const centre = own[0] - w;
    const drawn = own.slice(0, roster.length);
    if ([centre - 1, centre, centre + 1].every((at) => drawn.includes(at))) {
      const blocked = drawn.indexOf(centre + (seed % 2 ? 1 : -1));
      [own[blocked], own[roster.length]] = [own[roster.length], own[blocked]];
    }
  }
  for (const [k, u] of roster.slice(0, own.length).entries()) {
    const p = unit(b, u.kind, own[k], false, u.kind === 'king' ? 3 : 1, u);
    if (k === 0) b.leader = p.id;
    if (has(b, 'armor')) p.shield = 1;
  }
  const rivalCount = Math.min(
    w === 4 ? 4 : w * 2 - 1,
    3 + Math.floor((level - 1) / 10) + difficulty + Number(elite) * 2 + Number(goal === 'boss') * 2,
  );
  const veteranGuards = level >= 31 ? Math.min(6, Math.floor(level / 12) + Number(elite)) : 0;
  const enemy = shuffle(
    b,
    cells(b).filter((i) => i < w * 2),
  );
  const pool: Kind[] =
    level < 9 ? ['pawn', 'pawn', 'knight', 'bishop'] : ['pawn', 'pawn', 'knight', 'bishop', 'rook'];
  for (let i = 0; i < rivalCount; i++) {
    const commander = i === 0 && (goal === 'boss' || goal === 'hunt');
    const hp = commander
      ? goal === 'boss'
        ? (district === 5 ? 5 : 3) + difficulty + Number(level >= 31)
        : level >= 31
          ? 3
          : 2
      : 1;
    const p = unit(
      b,
      commander ? 'king' : i === 1 && (elite || (level >= 41 && goal !== 'frenzy')) ? 'queen' : pick(b, pool),
      enemy[i],
      true,
      hp,
    );
    if (commander) {
      p.boss = goal === 'boss';
      b.mark = p.id;
    } else if (i > 0 && i <= veteranGuards && goal !== 'frenzy') p.shield = 1;
  }
  const mid = w * Math.floor(h / 2 - 1) + w / 2;
  if (goal === 'hold' || goal === 'turf') {
    b.targets = goal === 'hold' ? [mid] : [mid, mid + w + 1, mid + w - 2];
    if (w === 4) b.targets = b.targets.map((t, i) => [5, 6, 10][i]);
  }
  if (goal === 'escort') b.targets = Array.from({ length: w }, (_, i) => i);
  if (goal === 'heist') {
    b.targets = Array.from({ length: w }, (_, i) => home + i);
    // On a tightly packed 4x4, rivals can guard pickups.
    const middle = cells(b).filter((i) => i < home && piece(b, i)?.enemy);
    const loose = shuffle(
      b,
      free(b).filter((i) => i < home),
    );
    b.bread = [...loose, ...shuffle(b, middle)].slice(0, w === 4 ? 4 : 6);
  }
  const empty = () =>
    shuffle(
      b,
      free(b).filter((i) => !b.targets.includes(i) && !b.bread.includes(i) && !b.terrain[i]),
    );
  if (district === 0 && goal !== 'heist') b.bread = empty().slice(0, 2);
  if (district === 3) for (const i of empty().slice(0, 2)) b.terrain[i] = 'portal';
  if (boss(b, 1))
    for (const i of empty()
      .filter((i) => i < w * (h / 2))
      .slice(0, 2))
      b.terrain[i] = 'grate';
  if (boss(b, 3))
    for (const p of b.units.filter((p) => p.enemy)) {
      p.hidden = true;
    }
  if (boss(b, 4))
    for (const i of empty()
      .filter((i) => i < w * (h / 2))
      .slice(0, 2))
      b.terrain[i] = 'grave';
  if (w >= 6 && goal !== 'escort' && seed % 5 === 2)
    for (const i of empty()
      .filter((i) => row(b, i) === h / 2 - 1)
      .slice(0, 1))
      b.terrain[i] = 'wall';
  if (spec.fugitive && b.mark) {
    const thief = b.units.find((p) => p.id === b.mark)!;
    thief.kind = 'knight';
    thief.hp = thief.maxHp = 3;
    b.objective = 'Corner the silver thief. Each hit makes the thief teleport.';
  }
  if (goal === 'boss') {
    const target = b.units.find((p) => p.boss)!;
    b.bossPhase = 1;
    b.bossPreview = 'At ' + bossThreshold(b, target) + ' HP · ' + bossPhases[district];
    if (activeBoss(b)) b.bossPreview += ' · May sidestep';
  }
  openingRelics(b);
  if (spec.courierCharge && goal === 'boss') {
    b.power++;
    mark(b, 'recharge', leader(b)?.at ?? 0);
    note(b, 'Bell courier · +1 power charge for this fight');
  }
  forecast(b);
  assess(b);
  return b;
}

function quota(b: Battle) {
  return b.spec.level >= 41 ? 4 : b.spec.level >= 21 ? 3 : 2;
}
function assess(b: Battle, afterReply = false) {
  const enemies = b.units.filter((p) => p.enemy || p.charmedUntil);
  const hero = leader(b);
  const captain = b.units.find((p) => p.id === b.mark);
  const done = b.turn > b.limit;
  let won = false;
  let lost = !b.units.some((p) => !p.enemy) || (!hero && kingRequired(b));
  const remaining = Math.max(0, b.limit - b.turn + 1);
  switch (b.spec.goal) {
    case 'heist':
      won =
        b.collected >= 3 &&
        b.fx.some((f) => f.type === 'move' && b.targets.includes(f.at) && piece(b, f.at)?.enemy === false);
      b.progress = b.collected >= 3 ? 'Return to your home rank' : Math.min(3, b.collected) + ' / 3 bread';
      break;
    case 'hunt':
    case 'boss':
      won = !captain;
      b.targets = captain && !captain.hidden ? [captain.at] : [];
      b.progress = captain
        ? (captain.hidden ? 'Find the real boss · ' : '') + captain.hp + ' / ' + captain.maxHp + ' HP'
        : 'Target down';
      break;
    case 'hold':
      won = b.held >= 3;
      b.progress = b.held + ' / 3 replies';
      break;
    case 'survive':
      won = done;
      b.progress = remaining + ' waves left';
      break;
    case 'escort':
      won = !!hero && row(b, hero.at) === 0;
      b.progress = hero ? row(b, hero.at) + ' ranks to go' : 'King lost';
      break;
    case 'frenzy':
      b.objective = 'Take at least ' + quota(b) + ' before time runs out';
      won = b.kills >= quota(b) && (done || !enemies.length);
      b.progress = b.kills + ' taken · ' + remaining + ' turns';
      break;
    case 'turf': {
      const { ours, rivals } = flagScore(b);
      won = done ? ours > rivals : afterReply && flagRush(b);
      b.progress = ours + ' yours · ' + rivals + ' rival';
      break;
    }
    case 'clear':
      won = !enemies.length;
      b.progress = enemies.length + ' remaining';
      break;
  }
  if (lost || (done && !won)) b.phase = 'lost';
  else if (won) b.phase = 'won';
  if (b.phase === 'won') {
    winBonus(b);
    for (const id of b.rules ?? []) {
      const pay = id === 'rush' ? 10 : id === 'contract' ? 12 : id === 'payday' && b.turn <= 6 ? 8 : 0;
      if (pay) {
        b.earned += pay;
        mark(b, id, hero?.at ?? 0);
        note(b, titleOf(id) + ' · +' + pay + ' crumbs');
      }
    }
  }
  if (b.phase === 'lost') note(b, lost ? 'Your flock fell' : 'Out of moves');
  if (b.phase === 'won') note(b, 'Table claimed');
}
function onBread(b: Battle, p: Fighter) {
  const hero = leader(b);
  if (p.mutation === 'cache') {
    shield(b, p);
    mark(b, 'cache', p.at);
  }
  if (b.collected === 1) {
    if (has(b, 'lantern')) {
      b.power++;
      mark(b, 'lantern', p.at);
    }
    if (hero && has(b, 'tea')) {
      health(hero);
      mark(b, 'tea', hero.at, p.at);
    }
    if (hero && hasPair(b, 'picnic')) {
      health(hero);
      mark(b, 'picnic', hero.at, p.at);
    }
    if (hasPair(b, 'convoy')) reinforcement(b, 'convoy', 'pawn', p.at);
    if (hasPair(b, 'raid')) {
      extra(b);
      mark(b, 'raid', p.at);
    }
  }
  if (b.collected % 3 === 0 && has(b, 'medallion')) {
    b.power++;
    mark(b, 'medallion', p.at);
  }
}
function onKill(b: Battle, p: Fighter, blast: boolean) {
  const hero = leader(b),
    rules = b.rules ?? [];
  if (has(b, 'grudge')) {
    b.earned += 3;
    mark(b, 'grudge', p.at);
  }
  if (rules.includes('tithe') && b.deaths?.some((d) => !d.enemy)) {
    b.earned += 2;
    mark(b, 'tithe', p.at);
  }
  if (blast && rules.includes('scorch')) {
    b.earned += 5;
    mark(b, 'scorch', p.at);
  }
  if (blast && hasPair(b, 'fireline') && drop(b, p.at)) mark(b, 'fireline', p.at);
  if (b.kills === 1) {
    if (has(b, 'winter')) {
      b.power++;
      mark(b, 'winter', p.at);
    }
    if (has(b, 'lens') && hero) {
      shield(b, hero);
      mark(b, 'lens', hero.at, p.at);
    }
    if (has(b, 'falcon')) {
      const candidate = b.units.find((u) => !u.enemy && u.kind === 'pawn');
      if (candidate) {
        promote(b, candidate, 'knight');
        mark(b, 'falcon', candidate.at, p.at);
      }
    }
    if (hasPair(b, 'solstice')) {
      round(b, 1);
      mark(b, 'solstice', p.at);
    }
    if (hasPair(b, 'hoarders') && drop(b, p.at)) mark(b, 'hoarders', p.at);
    if (hasPair(b, 'wings')) for (let j = 0; j < 2; j++) reinforcement(b, 'wings', 'pawn', p.at);
  }
  if (b.kills % 3 === 0) {
    if (has(b, 'hourglass') && spend(b, 'hourglass', 2)) {
      round(b, 1);
      mark(b, 'hourglass', p.at);
    }
    if (has(b, 'backpay')) {
      b.earned += 4;
      mark(b, 'backpay', p.at);
    }
  }
}
function onLoss(b: Battle, p: Fighter) {
  const hero = leader(b);
  if (b.rules?.includes('undertaker') && spend(b, 'undertaker', 3)) {
    b.earned += 4;
    mark(b, 'undertaker', p.at);
  }
  if (has(b, 'ransom')) mark(b, 'ransom', p.at);
  if (!spend(b, 'first-loss')) return;
  if (hero && b.rules?.includes('mourning')) {
    shield(b, hero);
    mark(b, 'mourning', hero.at, p.at);
  }
  if (hasPair(b, 'requiem')) reinforcement(b, 'requiem', 'pawn', p.at);
  if (hasPair(b, 'revenant')) reinforcement(b, 'revenant', 'knight', p.at);
}
function afterStrike(b: Battle, p: Fighter, start: number, kind: Kind) {
  const rules = b.rules ?? [];
  if (hasPair(b, 'patrol') && p.id === b.leader && spend(b, 'patrol')) {
    for (const friend of b.units)
      if (!friend.enemy && dist(b, p.at, friend.at) === 1) {
        shield(b, friend);
        mark(b, 'patrol', friend.at, p.at);
      }
  }
  if (hasPair(b, 'highwall') && kind === 'rook' && spend(b, 'highwall')) {
    extra(b);
    mark(b, 'highwall', p.at);
  }
  if (hasPair(b, 'cyclone') && kind === 'bishop' && spend(b, 'cyclone')) {
    mark(b, 'cyclone', p.at);
    burst(b, p.at, true, titleOf('cyclone'));
  }
  if (b.kills > start && rules.includes('flare') && spend(b, 'flare')) {
    mark(b, 'flare', p.at);
    burst(b, p.at, true, titleOf('flare'));
  }
  // Exploding neighbouring pawns may have removed the attacker.
  if (!b.units.includes(p) || b.kills === start) return;
  if (start === 0 && hasPair(b, 'cutthroat')) {
    shield(b, p);
    mark(b, 'cutthroat', p.at);
  }
  if (start < 2 && b.kills >= 2 && rules.includes('lockbox')) {
    shield(b, p);
    mark(b, 'lockbox', p.at);
  }
  if (kind === 'pawn') {
    if (rules.includes('rowdy') && spend(b, 'rowdy')) {
      extra(b);
      mark(b, 'rowdy', p.at);
    }
    if (hasPair(b, 'parade') && spend(b, 'parade')) reinforcement(b, 'parade', 'pawn', p.at);
  }
  if (kind === 'bishop' && has(b, 'mitre') && spend(b, 'mitre' + p.id)) {
    shield(b, p);
    mark(b, 'mitre', p.at);
  }
  switch (p.mutation) {
    case 'mask':
    case 'salve':
      shield(b, p);
      mark(b, p.mutation, p.at);
      break;
    case 'tip':
    case 'hoard':
      b.earned += (p.mutation === 'tip' ? 4 : 3) * (b.kills - start);
      mark(b, p.mutation, p.at);
      break;
    case 'fury':
      if (spend(b, 'fury' + p.id)) {
        b.power++;
        mark(b, 'fury', p.at);
      }
      break;
    case 'reap':
      if (spend(b, 'reap' + p.id)) reinforcement(b, 'reap', 'pawn', p.at);
      break;
  }
}
function onPower(b: Battle, at: number) {
  const hero = leader(b);
  if (hero && has(b, 'whistle')) {
    shield(b, hero);
    mark(b, 'whistle', hero.at, at);
  }
  if (b.rules?.includes('rain') && spend(b, 'rain', 2)) {
    b.earned += 4;
    mark(b, 'rain', at);
  }
  if (b.rules?.includes('lightning') && spend(b, 'lightning')) {
    extra(b);
    mark(b, 'lightning', at);
  }
  const ally = b.fallen[b.fallen.length - 1];
  if (ally && b.rules?.includes('gravecall')) {
    const spot = nearby(b, at)[0];
    if (spot !== undefined && spend(b, 'gravecall')) {
      revive(b, ally, spot);
      mark(b, 'gravecall', spot, at);
    }
  }
  if (hero && hasPair(b, 'salvo') && spend(b, 'salvo')) {
    mark(b, 'salvo', hero.at, at);
    burst(b, hero.at, true, titleOf('salvo'));
  }
}
function winBonus(b: Battle) {
  const hero = leader(b);
  const loss = b.deaths?.filter((x) => !x.enemy).length ?? 0;
  const award = (id: Sigil, n: number) => {
    if (!n) return;
    b.earned = Math.max(0, b.earned + n);
    mark(b, id, hero?.at ?? 0);
    note(b, titleOf(id) + ' · ' + (n > 0 ? '+' : '') + n + ' crumbs');
  };
  if (has(b, 'ransom')) award('ransom', 12 - 2 * loss);
  if (has(b, 'static')) award('static', 14);
  if (b.rules?.includes('iron') && !loss) award('iron', 12);
  if (b.rules?.includes('census')) award('census', Math.min(12, 2 * b.units.filter((u) => !u.enemy).length));
}
function revive(b: Battle, p: Fighter, at: number) {
  const u = { ...p, at, hp: 1, shield: 1 };
  b.units.push(u);
  b.casualties = b.casualties.filter((i) => i !== p.id);
  b.fallen = b.fallen.filter((f) => f.id !== p.id);
  fx(b, 'spawn', at);
  note(b, 'Returned · ' + name(b, at));
}
// Power drops are distinct from loose bread, including through a save
// or a rewind. The normal trigger ledger is copied on write.
export function guardedLoaf(b: Battle, at: number) {
  return b.spec.hero === 7 && !b.used?.includes('diceGuard') && !!b.used?.includes('diceAt' + at);
}
function promote(b: Battle, p: Fighter, kind: 'knight' | 'queen') {
  // A promotion is permanent for this battle. Borrowed movement never
  // changes the piece's body. Keep any extra HP granted by the draft.
  if (b.spec.material) health(p, material[kind] - material[p.kind]);
  p.kind = kind;
}
function collect(b: Battle, p: Fighter) {
  if (p.kind === 'pawn' && row(b, p.at) === (p.enemy ? b.h - 1 : 0)) {
    promote(b, p, 'queen');
    p.movement = undefined;
    mark(b, 'promote', p.at);
    if (!p.enemy && has(b, 'laurel')) {
      shield(b, p);
      mark(b, 'laurel', p.at);
    }
    note(b, 'Promoted · ' + name(b, p.at));
    fx(b, 'power', p.at);
  }
  if (p.enemy) return;
  const tile = b.terrain[p.at];
  if (tile === 'grate' || tile === 'grave') {
    delete b.terrain[p.at];
    b.earned += 2;
    note(b, (tile === 'grave' ? 'Grave' : 'Grate') + ' sealed · +2');
  }
  if (!b.bread.includes(p.at)) return;
  b.bread = b.bread.filter((i) => i !== p.at);
  b.collected++;
  if (guardedLoaf(b, p.at) && spend(b, 'diceGuard')) {
    shield(b, p);
    mark(b, heroSigils[7], p.at);
    note(b, 'Loaded dice · first dropped loaf shields ' + p.kind);
  }
  onBread(b, p);
  if (b.rules?.includes('harvest')) {
    b.earned += 3;
    mark(b, 'harvest', p.at);
  }
  if (b.rules?.includes('refuge') && b.collected === 1) {
    shield(b, p);
    mark(b, 'refuge', p.at);
  }
  b.earned += 2;
  fx(b, 'heal', p.at);
  note(b, 'Bread collected · +2');
  if (b.collected % 3 === 0 && has(b, 'recruit')) {
    const recruited = spawn(b, 'pawn', nearby(b, p.at)[0]);
    if (recruited) mark(b, 'recruit', recruited.at, p.at);
  }
}
type Cause = { source: string; reason: string };
function label(b: Battle, p: Fighter) {
  if (p.boss) return districts[b.spec.district][1];
  return (p.charmedUntil ? 'Charmed ' : p.temp ? 'Summoned ' : '') + p.kind;
}
function burst(b: Battle, at: number, enemyOnly: boolean, source: string, damage = 1, reach = 1, chained = false) {
  fx(b, 'boom', at);
  // Snapshot victims before resolving nested detonations so recruits survive the blast that created them.
  for (const u of [...b.units])
    if (dist(b, u.at, at) > 0 && dist(b, u.at, at) <= (u.enemy ? reach : 1) && (!enemyOnly || u.enemy))
      hit(
        b,
        u,
        {
          source: source + ' at ' + name(b, at),
          reason:
            dist(b, u.at, at) > 1
              ? 'Black powder reaches rivals two squares away'
              : enemyOnly
                ? 'Blast hits adjacent rivals'
                : 'Exploding pawns hit all neighbours, including allies',
        },
        blastDamage(b, u, chained) + damage - 1,
        true,
      );
}
function hit(b: Battle, p: Fighter, cause: Cause, n = 1, blast = false) {
  if (!b.units.includes(p)) return;
  if (!p.enemy && blast && has(b, 'pin') && spend(b, 'pin')) {
    mark(b, 'pin', p.at);
    return;
  }
  if (!p.enemy && blast && b.rules?.includes('apron') && spend(b, 'apron', 2)) {
    mark(b, 'apron', p.at);
    return;
  }
  if (!p.enemy && p.id === b.leader && b.rules?.includes('shunt') && spend(b, 'shunt')) {
    mark(b, 'shunt', p.at);
    return;
  }
  if (p.shield) {
    p.shield--;
    fx(b, 'block', p.at);
    return;
  }
  if (
    !p.enemy &&
    b.rules?.includes('bunker') &&
    !b.sheltered &&
    b.danger.includes(p.at) &&
    (b.storm || b.hazard) &&
    !blast &&
    b.phase === 'enemy'
  ) {
    b.sheltered = true;
    mark(b, 'bunker', p.at);
    note(b, 'Air raid shelter · blocked the hazard on ' + name(b, p.at));
    return;
  }
  const before = p.hp;
  fx(b, 'strike', p.at);
  // A high-damage build can force phase II immediately, but must answer
  // its new mechanic before bypassing the rest of the boss's health.
  const threshold = bossThreshold(b, p);
  const enters = p.boss && b.bossPhase === 1 && p.hp > threshold && p.hp - n <= threshold;
  p.hp = enters ? threshold : p.hp - n;
  if (b.spec.material) {
    const impact = before - Math.max(0, p.hp);
    b.fx[b.fx.length - 1].impact = impact;
    if (p.hp > 0)
      note(b, cause.source + ' · ' + label(b, p) + ' on ' + name(b, p.at) + ' −' + impact + ' · ' + p.hp + ' HP left');
  }
  if (enters) {
    b.bossPhase = 2;
    b.bossPreview = 'Phase II · ' + bossPhases[b.spec.district];
    note(b, b.bossPreview);
    mark(b, 'bossPhase', p.at);
  }
  if (p.hp > 0) {
    if (p.hidden) p.hidden = false;
    if (b.spec.fugitive && p.id === b.mark) {
      const candidates = free(b).filter((i) => dist(b, i, p.at) >= 2 && !b.danger.includes(i));
      if (candidates.length) {
        const dest = pick(b, candidates);
        mark(b, 'vanish', dest, p.at);
        travel(b, p, dest, 'shift');
        fx(b, 'power', p.at);
        note(b, 'Silver thief vanished · reappeared on ' + name(b, p.at));
      }
    }
    if (p.boss && boss(b, 5)) {
      b.power = Math.max(0, b.power - 1);
      mark(b, 'theft', p.at, leader(b)?.at);
      fx(b, 'power', p.at);
      const allied = b.units
        .filter((u) => !u.enemy && mobility(b, u) !== 'king')
        .sort((a, c) => value(c) - value(a));
      p.movement = b.bossPhase === 2 || p.hp <= 2 ? 'queen' : allied[0] ? mobility(b, allied[0]) : 'knight';
      const targets = shuffle(
        b,
        free(b).filter((i) => !b.terrain[i] && !b.targets.includes(i) && !b.bread.includes(i)),
      ).slice(0, 2);
      for (const i of targets) {
        b.holes.push(i);
        fx(b, 'boom', i);
      }
      note(b, 'Crown stole ' + p.movement + ' movement · tiles shattered');
    }
    return;
  }
  // Capture the cause before a revive, promotion or chain reaction moves
  // the source. Keep the full ledger even after the short move log rolls off.
  const target = label(b, p);
  const reason = cause.reason + ' · ' + n + ' damage';
  b.deaths = [
    ...(b.deaths ?? []),
    { turn: b.turn, seq: b.seq, target, enemy: p.enemy, at: p.at, source: cause.source, reason },
  ];
  note(
    b,
    (p.enemy ? 'Defeated ' : 'Lost ') +
      target +
      ' on ' +
      name(b, p.at) +
      ' · ' +
      cause.source +
      ' · ' +
      reason,
  );
  if (!p.enemy && b.rules?.includes('spark') && b.deaths.filter((d) => !d.enemy).length === 1) {
    b.power++;
    mark(b, 'spark', p.at);
  }
  b.units.splice(b.units.indexOf(p), 1);
  if (p.enemy || p.charmedUntil) {
    if (boss(b, 4) && !p.boss) b.crypt = [...(b.crypt ?? []), p];
    b.kills++;
    onKill(b, p, blast);
    b.roundKills++;
    b.combo = Math.max(b.combo, b.roundKills);
    if (has(b, 'tax')) mark(b, 'tax', p.at);
    if (has(b, 'curse')) mark(b, 'curse', p.at);
    if (has(b, 'jackpot') && b.roundKills > 1) mark(b, 'jackpot', p.at);
    b.earned +=
      (has(b, 'tax') ? 2 : 1) + (has(b, 'curse') ? 1 : 0) + (has(b, 'jackpot') ? b.roundKills - 1 : 0);
    if (has(b, 'clone') && b.kills % 3 === 0) {
      const clone = spawn(
        b,
        'knight',
        nearby(b, b.w * (b.h - 1)).find((i) => i !== p.at),
      );
      if (clone) mark(b, 'clone', clone.at, p.at);
    }
  } else {
    onLoss(b, p);
    if (!p.temp) {
      b.casualties.push(p.id);
      b.fallen.push(p);
      const afterlife = hasPair(b, 'afterlife') && spend(b, 'afterlife');
      if (afterlife || (has(b, 'crown') && !b.revived)) {
        const at = nearby(b, b.w * (b.h - 1)).find((i) => i !== p.at);
        if (at !== undefined) {
          if (!afterlife) b.revived = true;
          mark(b, afterlife ? 'afterlife' : 'crown', at, p.at);
          revive(b, p, at);
          if (afterlife) {
            const u = piece(b, at)!;
            u.hp = 2;
            u.maxHp = Math.max(2, u.maxHp);
          }
        }
      }
    }
    if (has(b, 'insurance')) {
      mark(b, 'insurance', p.at);
      b.earned += 3;
    }
  }
  if (p.kind === 'pawn' && !b.holes.includes(p.at) && has(b, 'trail') && !b.bread.includes(p.at)) {
    mark(b, 'trail', p.at);
    b.bread.push(p.at);
  }
  const fuse = p.kind === 'pawn' && b.rules?.includes('fuse') && spend(b, 'fuse');
  if (fuse) mark(b, 'fuse', p.at);
  if (p.mutation === 'martyr') {
    mark(b, 'martyr', p.at);
    burst(b, p.at, true, titleOf('martyr'));
  }
  if (
    fuse ||
    p.evo === 'bomb' ||
    (b.charged && p.kind === 'pawn') ||
    (blast && has(b, 'chain') && p.kind === 'pawn')
  ) {
    if (p.evo === 'bomb') mark(b, 'bomb', p.at);
    if (blast && has(b, 'chain') && p.kind === 'pawn') mark(b, 'chain', p.at);
    if (p.mutation === 'fireproof' || p.mutation === 'shrapnel') mark(b, p.mutation, p.at);
    burst(
      b,
      p.at,
      p.mutation === 'fireproof',
      titleOf(p.evo === 'bomb' ? 'bomb' : fuse ? 'fuse' : b.charged ? 'powder' : 'chain'),
      1,
      p.mutation === 'shrapnel' ? 2 : 1,
      blast,
    );
  }
}
function force(b: Battle, p: Fighter, dx: number, dy: number, source: string, damage = 1) {
  const to = step(b, p.at, dx, dy);
  if (to >= 0 && vacant(b, to)) {
    travel(b, p, to, 'shift');
    collect(b, p);
  } else
    hit(
      b,
      p,
      {
        source,
        reason:
          'Shoved into ' +
          (to < 0
            ? 'the edge'
            : b.holes.includes(to)
              ? 'a gap'
              : b.terrain[to] === 'wall'
                ? 'a wall'
                : 'another piece'),
      },
      damage,
    );
}
function resolve(b: Battle, p: Fighter, to: number, second = false) {
  const from = p.at;
  const start = b.kills;
  const victim = piece(b, to);
  if (!p.enemy && b.rules && !legal({ ...b, rules: undefined }, p).includes(to)) {
    const rule = b.rules.find((id) => legal({ ...b, rules: [id] }, p).includes(to));
    if (rule) mark(b, rule, to, from);
  }
  if (!p.enemy) {
    const dx = Math.abs(col(b, from) - col(b, to)),
      dy = Math.abs(row(b, from) - row(b, to));
    const diagonal = dx === dy;
    const knight = dx * dy === 2;
    const m = p.mutation;
    if (
      (m === 'talons' && knight) ||
      (m === 'flight' && diagonal) ||
      (m === 'breach' && diagonal) ||
      (m === 'march' && !dy) ||
      (m === 'vision' && (!dx || !dy))
    )
      mark(b, m, to, from);
    if (
      m === 'wraith' &&
      Object.entries(b.terrain).some(
        ([k, t]) => t === 'wall' && dist(b, +k, from) + dist(b, +k, to) === dist(b, from, to),
      )
    )
      mark(b, m, to, from);
    if (m === 'portent' && knight && spend(b, 'portent' + p.id)) {
      extra(b);
      mark(b, m, to, from);
    }
    if (p.kind === 'knight' && diagonal && has(b, 'saddle')) mark(b, 'saddle', to, from);
    if (p.kind === 'rook' && diagonal && has(b, 'vault')) mark(b, 'vault', to, from);
    if (p.kind === 'pawn' && victim && !dx && has(b, 'wax')) mark(b, 'wax', to, from);
  }
  const shot = p.evo === 'sniper' && victim && !(p.cooldown ?? 0);
  const unpick = p.evo === 'phantom' && victim;
  const nearbyPawns =
    p.evo === 'union'
      ? b.units.filter((u) => u !== p && !u.enemy && u.kind === 'pawn' && dist(b, u.at, from) === 1)
      : [];
  const kind = keepsSteps(b, p) && dist(b, from, to) === 1 ? 'king' : mobility(b, p);
  // The record follows the physical piece. A stolen gait doesn't turn
  // Magpie's king into a rook or pass the escort objective to a new bird.
  const title = p.hidden ? 'Illusion' : kind === p.kind ? kind : p.kind + ' as ' + kind;
  note(b, (p.enemy ? 'Rival · ' : '') + title + ' ' + name(b, from) + (victim ? ' × ' : ' → ') + name(b, to));
  addXp(b, p);
  // Mark only special movement, never a normal knight leap or bishop slide.
  if (p.evo === 'oracle' && Math.abs(row(b, to) - row(b, from)) !== Math.abs(col(b, to) - col(b, from)))
    mark(b, 'oracle', to, from);
  if (p.evo === 'pegasus' && (row(b, to) === row(b, from) || col(b, to) === col(b, from)))
    mark(b, 'pegasus', to, from);
  if (
    p.evo === 'ghost' &&
    b.units.some(
      (u) => u !== p && u.at !== to && dist(b, u.at, from) + dist(b, u.at, to) === dist(b, from, to),
    )
  )
    mark(b, 'ghost', to, from);
  if (shot) mark(b, 'sniper', to, from);
  if (p.evo === 'wrecking') {
    for (const [key, t] of Object.entries(b.terrain))
      if (t === 'wall' && dist(b, +key, to) <= 1) {
        if (p.mutation === 'salvage') {
          b.earned += 5;
          mark(b, 'salvage', +key, from);
        }
        delete b.terrain[+key];
        mark(b, 'wrecking', +key, from);
        fx(b, 'boom', +key);
      }
  }
  if (victim) {
    const fang = !!victim.boss && has(b, 'fang');
    let damage = strikeDamage(b, p, victim) + Number(fang);
    const bonuses: string[] = [];
    if (!p.enemy) {
      const straight = col(b, from) === col(b, to) || row(b, from) === row(b, to);
      const m = p.mutation;
      if (b.rules?.includes('poison') && spend(b, 'poison')) {
        if (victim.shield) victim.shield = 0;
        else b.power++;
        mark(b, 'poison', to, from);
      }
      if (victim.shield && (m === 'sunfire' || (m === 'lance' && straight) || (m === 'scope' && shot))) {
        mark(b, m, to, from);
        victim.shield = 0;
      }
      if (victim.shield && has(b, 'quiver') && spend(b, 'quiver')) {
        victim.shield = 0;
        mark(b, 'quiver', to, from);
      }
      if (p.id === b.leader && hasPair(b, 'backstab')) {
        damage++;
        bonuses.push(titleOf('backstab'));
        mark(b, 'backstab', to, from);
      }
      if (hasPair(b, 'markshot') && spend(b, 'markshot')) {
        damage++;
        bonuses.push(titleOf('markshot'));
        mark(b, 'markshot', to, from);
      }
    }
    // Iron quill and the other piercing effects resolve before the hit.
    if (fang && !victim.shield) mark(b, 'fang', to, from);
    const source = (p.boss ? '' : p.enemy ? 'Rival ' : 'Your ') + label(b, p) + ' from ' + name(b, from);
    const attack = shot
      ? titleOf('sniper')
      : kind !== p.kind
        ? 'Captured with ' + kind + ' movement'
        : 'Captured';
    hit(
      b,
      victim,
      {
        source,
        reason:
          (second ? 'Double reply · second attack · ' : '') +
          attack +
          (fang ? ' + ' + titleOf('fang') : '') +
          bonuses.map((n) => ' + ' + n).join(''),
      },
      damage,
    );
    if (p.id === b.leader && b.rules?.includes('gilt') && !b.units.includes(victim)) {
      b.earned += 3;
      mark(b, 'gilt', to, from);
    }
    if (shot) {
      p.cooldown = p.mutation === 'reload' ? 2 : 3;
      if (p.mutation === 'reload') mark(b, 'reload', to, from);
    }
  }
  if (!b.units.includes(p)) return;
  if (vacant(b, to) && !shot) {
    travel(b, p, to);
    collect(b, p);
    if (unpick && vacant(b, from)) {
      mark(b, 'phantom', from, to);
      travel(b, p, from, 'shift');
      if (p.mutation === 'veil') {
        shield(b, p);
        mark(b, 'veil', from, to);
      }
      if (p.mutation === 'wake' && drop(b, to)) mark(b, 'wake', to, from);
    } else if (b.terrain[to] === 'portal') {
      const exit = free(b).find((i) => b.terrain[i] === 'portal');
      if (exit !== undefined) {
        mark(b, 'portal', exit, to);
        travel(b, p, exit, 'shift');
        collect(b, p);
      }
    }
    for (const other of nearbyPawns) {
      if (!b.units.includes(other)) continue;
      const landing = step(b, other.at, 0, -1);
      if (landing >= 0 && vacant(b, landing)) {
        mark(b, 'union', landing, other.at);
        travel(b, other, landing, 'shift');
        collect(b, other);
        if (p.mutation === 'banner') {
          shield(b, other);
          mark(b, 'banner', landing, p.at);
        }
      }
    }
  }
  if (p.enemy) return;
  if (p.evo === 'freight') {
    const dx = Math.sign(col(b, to) - col(b, from)),
      dy = Math.sign(row(b, to) - row(b, from));
    let next = step(b, p.at, dx, dy);
    const line: Fighter[] = [];
    while (next >= 0) {
      const u = piece(b, next);
      if (!u || !u.enemy) break;
      line.push(u);
      next = step(b, next, dx, dy);
    }
    if (line.length) mark(b, 'freight', line[line.length - 1].at, from);
    if (line.length && p.mutation === 'brake') {
      shield(b, p);
      mark(b, 'brake', p.at);
    }
    if (line.length && p.mutation === 'ram') mark(b, 'ram', line[line.length - 1].at, p.at);
    for (const target of line.reverse())
      if (b.units.includes(target))
        force(b, target, dx, dy, titleOf('freight'), p.mutation === 'ram' ? 2 : 1);
  }
  if (p.evo === 'stampede' || (kind === 'knight' && has(b, 'shock')) || (p.evo === 'zealot' && victim)) {
    if (p.evo === 'stampede') mark(b, 'stampede', p.at, from);
    if (p.evo === 'zealot' && victim) mark(b, 'zealot', p.at, from);
    if (kind === 'knight' && has(b, 'shock')) mark(b, 'shock', p.at, from);
    const trample = p.mutation === 'trample' && spend(b, 'trample' + p.id);
    if (trample) mark(b, 'trample', p.at);
    burst(
      b,
      p.at,
      true,
      titleOf(p.evo === 'stampede' ? 'stampede' : p.evo === 'zealot' ? 'zealot' : 'shock'),
      trample ? 2 : 1,
    );
  }
  if (!b.units.includes(p)) return;
  afterStrike(b, p, start, kind);
  if (!b.units.includes(p)) return;
  if (b.kills > start) {
    addXp(b, p, b.kills - start);
    if (p.evo === 'pickpocket') {
      mark(b, 'pickpocket', p.at);
      b.earned += 3;
    }
    if (p.evo === 'mimic' && victim) {
      mark(b, 'mimic', p.at);
      p.movement = mobility(b, victim);
    }
    if (b.volley < 2 && !b.bonus && (p.evo === 'berserker' || (kind === 'knight' && has(b, 'echo')))) {
      if (p.evo === 'berserker') mark(b, 'berserker', p.at);
      if (kind === 'knight' && has(b, 'echo')) mark(b, 'echo', p.at);
      extra(b);
    }
    if (p.evo === 'healer')
      for (const u of b.units)
        if (!u.enemy && u !== p && dist(b, u.at, p.at) <= (p.mutation === 'hymn' ? 2 : 1)) {
          if (dist(b, u.at, p.at) > 1) mark(b, 'hymn', u.at, p.at);
          mark(b, 'healer', u.at, p.at);
          shield(b, u);
        }
  }
  if (p.evo === 'fortress')
    for (const u of b.units)
      if (!u.enemy && u !== p && dist(b, u.at, p.at) <= (p.mutation === 'bastion' ? 2 : 1)) {
        if (dist(b, u.at, p.at) > 1) mark(b, 'bastion', u.at, p.at);
        mark(b, 'fortress', u.at, p.at);
        shield(b, u);
      }
}
function value(p: Fighter) {
  return (
    { king: 9, queen: 7, rook: 5, bishop: 4, knight: 4, pawn: 2 }[
      p.kind === 'king' ? 'king' : (p.movement ?? p.kind)
    ] + Number(!!p.evo)
  );
}
function score(b: Battle, p: Fighter, to: number, threats?: Set<number>, noise = 0) {
  const t = piece(b, to);
  let score = t ? (t.shield ? 1 : value(t)) : 0;
  // A wound is worth pressure, but it cannot claim a flag, open a
  // promotion or move a threatened attacker out of reach. Estimate
  // only the direct hit, without resolving effects or rolling ahead.
  if (b.spec.material && t && p.enemy) {
    const shunt = t.id === b.leader && b.rules?.includes('shunt') && !b.used?.includes('shunt');
    if (t.shield || shunt || strikeDamage(b, p, t) < t.hp) {
      if (t.kind !== 'king' && !t.shield) score *= 0.7;
      to = p.at;
    }
  }
  // Share the usual reply budget. A phase-II boss can still defer to a better guard move.
  if (p.boss && activeBoss(b) && b.bossPhase === 2) score += 2;
  else if (p.boss || p.id === b.mark) score -= 2;
  if (p.kind === 'pawn' && row(b, to) === b.h - 1) score += 4;
  if (b.spec.goal === 'turf' || b.spec.goal === 'hold') {
    if (b.targets.includes(to)) score += 6;
    if (b.targets.includes(p.at)) score -= 4;
  }
  if (b.danger.includes(to)) score -= 5;
  if (b.danger.includes(p.at)) score += 1;
  const target = leader(b)?.at ?? b.w * (b.h - 1);
  score += 0.37 * (dist(b, p.at, target) - dist(b, to, target));
  const risk = threats?.has(to) ? Math.min(value(p), 5) : 0;
  return score + noise - risk * (0.12 + b.spec.difficulty * 0.15);
}
function ai(b: Battle, second = false) {
  let best = -Infinity,
    move: { actor: Fighter; to: number } | undefined;
  const threats = new Set(b.units.filter((p) => !p.enemy).flatMap((p) => legal(b, p)));
  for (const p of b.units) {
    if (!p.enemy || p.wokeOn === b.turn) continue;
    for (const to of legal(b, p)) {
      const noise = roll(b) * Math.max(0.8, 4 - b.spec.level * 0.04 - b.spec.difficulty * 0.46);
      const rating = score(b, p, to, threats, noise);
      if (rating > best) {
        best = rating;
        move = { actor: p, to };
      }
    }
  }
  if (move) resolve(b, move.actor, move.to, second);
}

export const disaster = [
  'Full flock · reinforcements',
  'Express train · 1 damage',
  'Reverse gravity · rise one rank',
  'Coronation · royal pawns for 2 turns',
  'Fault line · shattered tiles',
  'Bird thief · one piece snatched',
  'Powder keg · pawns explode',
];
function gain(b: Battle, amount: number) {
  if (b.rules?.includes('frost')) {
    amount -= 5;
    mark(b, 'frost', leader(b)?.at ?? 0);
  }
  if (has(b, 'wax')) {
    amount += 7;
    mark(b, 'wax', leader(b)?.at ?? 0);
  }
  const before = b.meter;
  b.meter = Math.min(100, b.meter + amount);
  if (before < 25 && b.meter >= 25) {
    const a = pick(
      b,
      free(b).filter((i) => !b.bread.includes(i)),
    );
    if (a !== undefined) {
      mark(b, 'bread', a);
      b.bread.push(a);
    }
    note(b, '25% · Bread drop');
  }
  if (before < 50 && b.meter >= 50) {
    b.charged = true;
    if (b.rules?.includes('thunder'))
      for (const rival of [...b.units]) {
        if (rival.enemy && b.danger.includes(rival.at)) {
          mark(b, 'thunder', rival.at);
          hit(b, rival, { source: titleOf('thunder'), reason: 'Red square during the 50% chaos surge' });
        }
      }
    mark(b, 'powder', b.units.find((u) => u.kind === 'pawn')?.at ?? leader(b)?.at ?? 0);
    note(b, '50% · Explosive pawns');
  }
  if (before < 75 && b.meter >= 75) {
    b.power++;
    mark(b, 'recharge', leader(b)?.at ?? 0);
    note(b, '75% · Power restored');
  }
}
// Elites telegraph double replies on even rounds in the second half of the route.
export function volley(b: Battle) {
  return b.spec.level >= 31 && (b.spec.elite || b.spec.goal === 'boss') && b.turn % 2 === 0;
}
// Commit next hazards before the player chooses. Extreme events override ordinary district hazards.
function forecast(b: Battle, reroll = false) {
  // A cast changes the draw, never the clock. Rewind has a separate
  // next-turn warning. Promote that warning only at the normal turn boundary.
  const dueThisTurn = reroll ? (b.hazard === 'rewind' ? b.danger : []) : b.delayed;
  b.warning = '';
  b.hazard = undefined;
  b.awakening = undefined;
  b.danger = [];
  b.ban = undefined;
  const d = b.spec.district;
  const vulnerable = () => b.units.filter((u) => !u.boss && u.id !== b.mark && u.id !== b.leader);
  const floor = () => cells(b).filter((i) => !b.targets.includes(i) && !b.terrain[i] && !b.bread.includes(i));
  const lane = () => {
    const r = pick(
      b,
      b.units.filter((p) => !p.enemy).map((p) => row(b, p.at)),
    );
    return cells(b).filter((i) => row(b, i) === r);
  };
  function warn(tag: string, msg: string, indices: number[]) {
    b.hazard = tag;
    b.warning = msg;
    b.danger = indices;
  }
  // A bonus action may fill the meter in the middle of a turn. That
  // schedules Mayhem for the next forecast, never for this cast.
  if (reroll ? b.storm : b.meter >= 100) {
    const event = pick(b, tracksOpen(b) ? disaster : disaster.filter((id) => id !== disaster[1]));
    b.storm = event;
    b.warning = 'Flocking Mayhem · ' + event;
    switch (event) {
      case disaster[1]:
        b.danger = b.spec.material ? pick(b, trainRoutes(b)) ?? [] : lane();
        break;
      case disaster[2]:
        b.danger = b.units.filter((p) => row(b, p.at) > 0).map((p) => p.at);
        break;
      case disaster[4]:
        b.danger = shuffle(b, floor()).slice(0, 2);
        break;
      case disaster[5]:
        b.danger = shuffle(b, vulnerable())
          .slice(0, 1)
          .map((p) => p.at);
        break;
      case disaster[6]:
        b.danger = b.units.filter((p) => p.kind === 'pawn').map((p) => p.at);
        break;
    }
  } else if (b.spec.rail === 2) {
    // Two services run in opposite directions, one rank per reply.
    const up = b.turn % b.h;
    const down = b.h - up - 1;
    warn(
      'train',
      'Crossing trains · 1 damage on both red ranks',
      cells(b).filter((i) => row(b, i) === up || row(b, i) === down),
    );
  } else if (b.spec.rail && d === 8) {
    // Keep at least one warning within the current flock's reach. An
    // occupied station protects its rescuer. An empty one wakes a guard.
    const destinations = new Set(b.units.filter((p) => !p.enemy).flatMap((p) => legal(b, p)));
    const stops = shuffle(
      b,
      free(b).filter(
        (i) => row(b, i) < b.h - 1 && !b.targets.includes(i) && !b.bread.includes(i) && !b.terrain[i],
      ),
    );
    const late = b.bossPhase === 2;
    const reserve = Math.max(0, 10 - b.units.filter((p) => p.enemy).length);
    const sites = stops
      .sort((a, c) => Number(destinations.has(c)) - Number(destinations.has(a)))
      .slice(0, Math.min(reserve, late ? 2 : 1));
    if (sites.length) {
      b.awakening = late ? 'knight' : 'pawn';
      warn('abandoned', 'Red stop · stand here for a shield or wake a ' + b.awakening, sites);
    }
  } else if (d === 6) {
    // The roots advance one connected layer. Once a patch fills up the
    // greenhouse, a fresh cutting starts in another part of the board.
    const soil = cells(b).filter((i) => !b.terrain[i]);
    let roots = reroll ? [] : (b.roots?.filter((i) => soil.includes(i)) ?? []);
    const wild = b.bossPhase === 2;
    if (roots.length >= Math.min(Math.floor(soil.length * 0.4), wild ? 13 : 8)) roots = [];
    if (!roots.length && soil.length) {
      const prey = pick(
        b,
        b.units.filter((p) => !p.enemy),
      );
      const adjacent = prey ? soil.filter((i) => dist(b, prey.at, i) === 1) : [];
      roots = [pick(b, adjacent.length ? adjacent : soil)];
    }
    const edge = shuffle(
      b,
      soil.filter((i) => !roots.includes(i) && roots.some((r) => dist(b, r, i) === 1)),
    );
    b.roots = roots.concat(edge.slice(0, wild ? 4 : 2));
    if (b.roots.length) warn('roots', 'Spreading roots · leave red tiles or take 1 damage', b.roots.slice());
  } else if (d === 7 && (boss(b, 7) || b.turn % 2 === 0 || b.spec.blitz)) {
    // A rising waterline moves from the central ranks towards the back. A
    // second rank follows after the admiral changes phase.
    const wave = boss(b, 7) || b.spec.blitz ? b.turn : Math.floor(b.turn / 2);
    const r = (b.h + Math.floor(b.h / 2) - ((wave - 1) % b.h)) % b.h;
    const flood = cells(b).filter(
      (i) => row(b, i) === r || (b.bossPhase === 2 && row(b, i) === (r + 1) % b.h),
    );
    warn('flood', 'High water · 1 damage on flooded ranks', flood);
  } else if (d === 8 && (b.turn % 3 === 1 || b.bossPhase === 2 || b.spec.blitz)) {
    // These are dormant pieces. Occupation seals a cell without spending a
    // capture. A finite reserve keeps clear missions finishable.
    const graveyard = free(b).filter(
      (i) => !b.targets.includes(i) && !b.terrain[i] && !b.bread.includes(i) && row(b, i) < b.h - 1,
    );
    const count = Math.min(b.bossPhase === 2 ? 2 : 1, 12 - b.units.filter((p) => p.enemy).length);
    if (count > 0 && graveyard.length && (boss(b, 8) || b.turn < 8)) {
      // Freeze the warning. A mid-turn phase change should not upgrade a
      // promised pawn to a knight after the player has committed a move.
      b.awakening = b.bossPhase === 2 ? 'knight' : 'pawn';
      const sites = shuffle(b, graveyard).slice(0, count);
      warn(
        'abandoned',
        'Occupy red to stop ' + (sites.length > 1 ? 'two knights' : 'a ' + b.awakening),
        sites,
      );
    }
  } else if (d === 9) {
    const due = (dueThisTurn ?? []).filter((i) => !b.holes.includes(i));
    const allies = shuffle(
      b,
      b.units.filter((p) => !p.enemy),
    );
    b.delayed = allies.slice(0, b.bossPhase === 2 ? 2 : 1).map((u) => u.at);
    const pending = b.delayed.map((i) => name(b, i)).join(', ');
    if (due.length) warn('rewind', 'Rewind · 1 damage on red. Next · ' + pending, due);
    else b.warning = 'Clock winding · ' + pending + ' targeted next round';
  } else if (boss(b, 0) && (b.turn % 2 === 0 || b.bossPhase === 2))
    warn('sweep', 'Broom sweep · 1 damage on red', lane());
  else if (scheduled(b) || (boss(b, 2) && b.bossPhase === 2)) {
    switch (d) {
      case 0:
        warn(
          'squirrel',
          'Squirrel raid · 1 damage on red',
          shuffle(b, vulnerable())
            .slice(0, 2)
            .map((p) => p.at),
        );
        break;
      case 1: {
        if (b.spec.material) {
          const route = pick(b, trainRoutes(b));
          if (route) warn('train', 'Subway express · 1 damage on red after your turn', route);
          break;
        }
        const line = lane();
        warn(
          'train',
          'Subway express · clear the red tiles',
          line.length > 4 ? line.slice(Math.floor(roll(b) * (line.length - 3))).slice(0, 4) : line,
        );
        break;
      }
      case 2:
        warn(
          'tax',
          'Toll · pay 2 per ally or earn 2 per rival',
          shuffle(b, b.units.slice())
            .slice(0, 3)
            .map((p) => p.at),
        );
        break;
      case 3:
        warn(
          'arc',
          'Short circuit · 1 damage on red',
          shuffle(b, vulnerable())
            .slice(0, 3)
            .map((p) => p.at),
        );
        break;
      case 4:
        warn(
          'hex',
          'Hex · lose a shield or take 1 damage',
          shuffle(b, vulnerable())
            .slice(0, 2)
            .map((p) => p.at),
        );
        break;
      case 5:
        warn('wind', 'Gale · push right or take 1 damage', lane());
        break;
    }
  }
  if (boss(b, 2)) {
    const choices = b.units
      .filter((p) => !p.enemy)
      .flatMap((p) => legal(b, p).map((to) => ({ from: p.at, to, v: score(b, p, to) })))
      .sort((a, c) => c.v - a.v);
    if (choices.length > 1) {
      const { from, to } = choices[0];
      b.ban = [from, to];
      mark(b, 'ban', to, from);
      b.warning = 'Banned ' + name(b, from) + ' → ' + name(b, to) + (b.warning ? ' · ' + b.warning : '');
    }
  }
  if (volley(b)) b.warning = 'Double reply' + (b.warning ? ' · ' + b.warning : '');
}
function environment(b: Battle) {
  if (b.spec.material && (b.storm === disaster[1] || b.hazard === 'train')) b.lastTrain = b.turn;
  const endangered = b.units.filter((u) => b.danger.includes(u.at));
  if (b.storm) {
    note(b, b.warning);
    b.mayhem++;
    const sigil = mayhemSigils[disaster.indexOf(b.storm)];
    if (sigil)
      mark(
        b,
        sigil,
        b.danger[0] ?? Math.floor(b.h / 2) * b.w + Math.floor(b.w / 2),
        b.danger[b.danger.length - 1],
      );
    b.meter = 0;
    b.charged = false;
    fx(b, 'mayhem', Math.floor(b.h / 2) * b.w + Math.floor(b.w / 2));
    switch (b.storm) {
      case disaster[0]:
        for (let i = 0; i < 4; i++) spawn(b, 'pawn', pick(b, free(b)), i % 2 === 0);
        break;
      case disaster[1]:
        for (const p of endangered)
          hit(b, p, {
            source: titleOf('express'),
            reason: b.spec.material ? 'Mayhem struck the red track' : 'Mayhem struck the marked rank',
          });
        break;
      case disaster[2]:
        for (const p of [...b.units].sort((u, v) => u.at - v.at))
          if (p.at >= b.w && vacant(b, p.at - b.w)) {
            travel(b, p, p.at - b.w, 'shift');
            collect(b, p);
          }
        break;
      case disaster[3]:
        b.royalUntil = b.turn + 2;
        break;
      case disaster[4]:
        for (const i of b.danger) {
          const u = piece(b, i);
          if (u) hit(b, u, { source: titleOf('fault'), reason: 'Mayhem cracked the marked tile' });
          if (
            vacant(b, i) &&
            !b.terrain[i] &&
            !b.bread.includes(i) &&
            !b.targets.includes(i) &&
            b.holes.length < b.w
          ) {
            b.holes.push(i);
            fx(b, 'boom', i);
          }
        }
        break;
      case disaster[5]:
        for (const p of endangered)
          if (!p.boss && p.id !== b.mark && p.id !== b.leader)
            hit(b, p, { source: titleOf('snatch'), reason: 'Mayhem targeted this square' });
        break;
      case disaster[6]:
        b.charged = true;
        break;
    }
    b.storm = undefined;
  } else if (b.hazard) {
    const sigil = hazardSigils[b.hazard];
    if (sigil) mark(b, sigil, b.danger[0] ?? leader(b)?.at ?? 0, b.danger[b.danger.length - 1]);
    note(b, b.warning);
    if (hasPair(b, 'tempest') && spend(b, 'tempest')) {
      const ally = leader(b);
      if (ally) {
        shield(b, ally);
        mark(b, 'tempest', ally.at);
      }
    }
    if (b.hazard === 'abandoned') {
      for (const at of b.danger) {
        const occupant = piece(b, at);
        if (occupant && !occupant.enemy) {
          if (b.spec.rail) {
            shield(b, occupant);
            mark(b, 'ward', at);
            note(b, 'Passenger rescued on ' + name(b, at) + ' · shield');
          } else {
            b.earned += 2;
            note(b, 'Sealed abandoned guard on ' + name(b, at) + ' · +2');
          }
        } else if (!occupant) {
          const guard = spawn(b, b.awakening ?? 'pawn', at, true);
          if (guard) {
            // A warning promises a wake-up, not an immediate extra attack
            // or a promotion from the penultimate rank.
            guard.wokeOn = b.turn;
            mark(b, 'abandoned', at);
            note(b, 'Abandoned ' + guard.kind + ' woke on ' + name(b, at) + ' · moves next round');
          }
        }
      }
    } else if (b.hazard === 'wind')
      for (const u of endangered.sort((p, q) => q.at - p.at)) {
        if (b.units.includes(u)) force(b, u, 1, 0, titleOf('wind'));
      }
    else if (b.hazard === 'tax')
      b.earned = Math.max(0, b.earned + endangered.reduce((s, p) => s + (p.enemy ? 2 : -2), 0));
    else
      for (const u of endangered)
        hit(b, u, {
          source: b.hazard === 'sweep' ? 'Groundskeeper’s broom sweep' : (titleOf(sigil) ?? b.hazard),
          reason:
            b.hazard === 'rewind'
              ? 'Caught on a position marked one round earlier'
              : b.hazard === 'flood'
                ? 'High water hit the marked rank'
                : b.hazard === 'roots'
                  ? 'Still on a spreading root'
                  : 'On a red square at the end of your turn',
        });
  }
  b.danger = [];
  b.warning = '';
  b.hazard = undefined;
  b.awakening = undefined;
  b.ban = undefined;
}
function rivals(b: Battle) {
  if (b.spec.goal === 'survive' || (b.spec.goal === 'frenzy' && b.kills < quota(b))) {
    const spots = free(b).filter((i) => i < b.w * 2);
    if (spots.length) spawn(b, pick(b, ['pawn', 'pawn', 'knight', 'bishop'] as Kind[]), pick(b, spots), true);
  }
  if (boss(b, 1) || (boss(b, 4) && (b.turn % 2 === 0 || b.bossPhase === 2))) {
    const vent = pick(
      b,
      free(b).filter((i) => b.terrain[i] === 'grate' || b.terrain[i] === 'grave'),
    );
    if (vent !== undefined && b.units.filter((u) => u.enemy).length < 12) {
      if (boss(b, 1)) {
        if (spawn(b, b.bossPhase === 2 ? 'knight' : 'pawn', vent, true)) mark(b, 'rats', vent);
      } else if (b.crypt?.length) {
        const guard = b.crypt[0];
        b.crypt = b.crypt.slice(1);
        b.units.push({ ...guard, at: vent, hp: 1, enemy: true, charmedUntil: undefined });
        mark(b, 'bell', vent);
        fx(b, 'spawn', vent);
        note(b, 'Grave bell · ' + guard.kind + ' returned');
      }
    }
  }
  if (boss(b, 3) && (b.turn % 2 === 0 || b.bossPhase === 2)) {
    const magician = b.units.find((p) => p.boss);
    const decoy = pick(
      b,
      b.units.filter((u) => u.enemy && !u.boss),
    );
    if (magician && decoy) {
      const at = magician.at;
      mark(b, 'trick', decoy.at, at);
      travel(b, magician, decoy.at, 'shift');
      travel(b, decoy, at, 'shift');
      for (const p of b.units) if (p.enemy) p.hidden = true;
      note(b, 'Cups shuffled');
    }
  }
}
// A direct threshold strike has already landed. Keep its damage, the player's
// bonus move and any other attackers. Only break the original bird's line.
// Board order is deterministic and the reaction consumes no random numbers.
function sidestepBoss(b: Battle, attackerId: string, to: number) {
  const target = piece(b, to);
  if (!target?.boss) return;
  const attacker = b.units.find((p) => p.id === attackerId);
  if (!attacker || !moves(b, attacker.at).includes(to)) return;
  for (const at of free(b)) {
    if (dist(b, at, to) !== 1 || b.terrain[at] || b.bread.includes(at) || b.danger.includes(at)) continue;
    // Vacating the old square can open a rook or bishop ray through it.
    const units = b.units.map((p) => (p === target ? { ...p, at } : p));
    if (moves({ ...b, units }, attacker.at).includes(at)) continue;
    mark(b, 'sidestepBoss', at, to);
    travel(b, target, at, 'shift');
    b.targets = target.hidden ? [] : [at];
    const step = 'Sidestep · ' + name(b, to) + ' → ' + name(b, at);
    b.bossPreview += ' · ' + step;
    note(b, step + ' · Bonus move ready');
    return;
  }
}
export function act(current: Battle, from: number, to: number): Battle {
  if (!moves(current, from).includes(to)) return current;
  const b = begin(current);
  const attacker = piece(b, from)!;
  resolve(b, attacker, to);
  if (!current.kills && b.kills && b.rules?.includes('ambrosia') && b.volley < 2) {
    extra(b);
    mark(b, 'ambrosia', to);
  }
  gain(
    b,
    (b.spec.blitz ? 30 : 11) +
      8 * (b.kills - current.kills) +
      4 * (b.casualties.length - current.casualties.length),
  );
  if (b.bonus > 0 && b.volley < 2) {
    b.bonus--;
    b.volley++;
    note(b, 'Bonus action');
  } else b.phase = 'enemy';
  assess(b);
  if (activeBoss(b) && current.bossPhase === 1 && b.bossPhase === 2 && b.phase === 'player')
    sidestepBoss(b, attacker.id, to);
  return b;
}
export function tickTimeout(current: Battle): Battle {
  if (current.phase !== 'player') return current;
  const b = begin(current);
  b.phase = 'enemy';
  b.bonus = 0;
  gain(b, b.spec.blitz ? 30 : 11);
  note(b, 'Passed');
  return b;
}
// Preview and play resolve exactly the same marked squares. This boundary
// is intentionally before the rivals' own abilities, spawns and AI decisions.
export function beforeRivals(current: Battle): Battle {
  if (current.phase !== 'enemy') return current;
  const b = begin(current);
  environment(b);
  assess(b);
  return b;
}

export function enemyTurn(current: Battle): Battle {
  const b = beforeRivals(current);
  if (b.phase !== 'enemy') return b;
  rivals(b);
  ai(b);
  if (volley(b)) {
    assess(b);
    if (b.phase !== 'enemy') return b;
    mark(b, 'ambush', b.units.find((u) => u.enemy)?.at ?? 0);
    note(b, 'Double reply');
    ai(b, true);
  }
  if (b.spec.goal === 'hold')
    b.held = b.targets.some((i) => b.units.some((u) => u.at === i && !u.enemy)) ? b.held + 1 : 0;
  b.turn++;
  if (b.turn === 3 && b.turn <= b.limit) {
    const hero = leader(b);
    if (b.rules?.includes('alarm')) {
      b.bonus = Math.min(2, b.bonus + 1);
      mark(b, 'alarm', hero?.at ?? 0);
    }
    if (hero && b.rules?.includes('ward')) {
      shield(b, hero);
      mark(b, 'ward', hero.at);
    }
    if (hasPair(b, 'pendulum')) {
      b.power++;
      mark(b, 'pendulum', hero?.at ?? 0);
    }
  }
  b.volley = 0;
  b.roundKills = 0;
  for (const p of b.units) {
    if (p.cooldown) p.cooldown--;
    if (p.charmedUntil && p.charmedUntil <= b.turn) {
      p.enemy = true;
      delete p.charmedUntil;
      mark(b, 'release', p.at);
      note(b, 'Royal favour ended · ' + p.kind + ' on ' + name(b, p.at) + ' is a rival again');
    }
  }
  b.phase = 'player';
  assess(b, true);
  if (b.phase === 'player') {
    // A trapped pawn fleet must still get a turn, even on a packed 4x4.
    if (!b.units.some((u) => !u.enemy && legal(b, u).length)) {
      const pawn = b.units.find((p) => !p.enemy && p.kind === 'pawn');
      if (pawn) {
        promote(b, pawn, 'queen');
        pawn.movement = undefined;
        mark(b, 'promote', pawn.at);
        if (has(b, 'laurel')) {
          shield(b, pawn);
          mark(b, 'laurel', pawn.at);
        }
        fx(b, 'power', pawn.at);
        note(b, 'Last stand · queen');
      }
    }
    forecast(b);
  }
  return b;
}

// Leave the final open cell free, as spawn() does. Rank zero would
// immediately promote a new arrival. Ties break in reading order.
function ratSites(b: Battle) {
  const open = free(b);
  if (open.length < 3) return [];
  const spots = open.filter((i) => i >= b.w);
  return spots.length >= 2 ? spots : [];
}
export function partner(b: Battle, at: number) {
  return ratSites(b)
    .filter((i) => i !== at)
    .sort((i, j) => dist(b, at, i) - dist(b, at, j))[0];
}
const hints = [
  'Tap an ally to gain one extra move.',
  'Charm an ordinary rival for this turn and next.',
  'Choose an empty square to return your last casualty with a shield.',
  'Summon two pawns together below the far rank.',
  'Bless an ally and shield the adjacent flock.',
  'Copy a rival’s moves for your leader and steal 3 crumbs.',
  'Raise a wall on a free tile or remove a wall.',
  'Choose a tile to reroll the forecast and drop bread there.',
];
export function powerHint(b: Battle) {
  if (!b.power) return b.meter >= 75 ? 'Recharge at 75% next cycle.' : 'Recharge at 75% chaos.';
  if (b.phase === 'player' && !powerTargets(b).length) {
    switch (b.spec.hero) {
      case 0:
        return b.volley >= 2 ? 'Bonus limit reached this turn.' : 'Use your extra move first.';
      case 1:
        return 'No ordinary rivals to charm.';
      case 2:
        return !b.fallen.length ? 'Ready after an ally falls.' : 'Free a square to revive an ally.';
      case 3:
        return 'Need three open tiles, two below the far rank.';
      case 5:
        return !leader(b) ? 'Your leader has fallen.' : 'No rival to copy.';
      case 6:
        return 'No wall or clear building site.';
      case 7:
        return 'No empty square for bread.';
    }
  }
  if (b.spec.hero === 1 && b.units.some((u) => u.enemy && u.hidden))
    return 'Charm a masked rival. Finding the boss reveals it and shields your leader instead.';
  if (b.spec.hero === 5 && leader(b)?.kind === 'king')
    return 'Add a rival’s moves to king steps. Replaces the previous copy. +3 crumbs.';
  if (b.spec.hero === 7) {
    if (b.storm) return 'Drop bread and reroll the current Mayhem event.';
    if (b.spec.district === 9)
      return b.meter >= 100
        ? 'Reroll the targets after Mayhem. Current red squares stay.'
        : 'Drop bread and reroll next round’s targets. Current red squares stay.';
    if (b.spec.district === 6) return 'Drop bread and replant the roots in one new patch.';
    if (b.spec.district === 7) return 'Drop bread. The tide follows a fixed route.';
  }
  return hints[b.spec.hero] ?? hints[0];
}
export function powerTargets(b: Battle): number[] {
  if (b.phase !== 'player' || !b.power) return [];
  switch (b.spec.hero) {
    case 0:
      return b.volley < 2 && !b.bonus ? b.units.filter((p) => !p.enemy).map((p) => p.at) : [];
    case 1:
      return b.units.filter((p) => p.enemy && (p.hidden || (!p.boss && p.id !== b.mark))).map((p) => p.at);
    case 2:
      return b.fallen.length ? free(b) : [];
    case 3:
      return ratSites(b);
    case 4:
      return b.units.filter((p) => !p.enemy).map((p) => p.at);
    case 5:
      return leader(b) ? b.units.filter((p) => p.enemy).map((p) => p.at) : [];
    case 6:
      return cells(b).filter(
        (i) =>
          b.terrain[i] === 'wall' ||
          (vacant(b, i) && !b.targets.includes(i) && !b.terrain[i] && !b.bread.includes(i)),
      );
    case 7:
      return free(b).filter((i) => !b.bread.includes(i));
    default:
      return [];
  }
}
export function usePower(current: Battle, at: number): Battle {
  if (!powerTargets(current).includes(at)) return current;
  const b = begin(current);
  b.power--;
  mark(b, heroSigils[b.spec.hero], at, leader(b)?.at);
  fx(b, 'power', at);
  switch (b.spec.hero) {
    case 0:
      extra(b);
      note(b, 'Wingbeat · bonus action');
      break;
    case 1: {
      const p = piece(b, at)!;
      // All masks light up identically. A successful read earns cover
      // without stealing the boss or disclosing it during aiming.
      if (p.boss || p.id === b.mark) {
        p.hidden = false;
        const captain = leader(b);
        if (captain) shield(b, captain);
        note(b, 'Charm · exposed ' + name(b, at) + (captain ? ' · leader shielded' : ''));
        break;
      }
      p.enemy = false;
      p.charmedUntil = b.turn + 2;
      p.hidden = false;
      note(b, 'Charmed ' + p.kind + ' on ' + name(b, at) + ' · yours through turn ' + (b.turn + 1));
      break;
    }
    case 2:
      revive(b, b.fallen[b.fallen.length - 1], at);
      break;
    case 3: {
      const second = partner(b, at);
      // Reserve both before a bread pickup can recruit another unit.
      const pair = [at, second].map((i) => unit(b, 'pawn', i, false));
      for (const rat of pair) rat.temp = true;
      for (const rat of pair) {
        fx(b, 'spawn', rat.at);
        collect(b, rat);
      }
      note(b, 'Rat pack · ' + name(b, at) + ' + ' + name(b, second));
      break;
    }
    case 4:
      for (const p of b.units) if (!p.enemy && dist(b, p.at, at) <= 1) shield(b, p);
      note(b, 'Blessing');
      break;
    case 5: {
      const p = piece(b, at)!;
      const captain = leader(b)!;
      captain.movement = mobility(b, p);
      b.earned += 3;
      const steal = !!p.shield;
      if ((steal || p.kind === 'pawn') && spend(b, 'pilferGuard')) {
        if (steal) p.shield = 0;
        shield(b, captain);
        note(b, steal ? 'Pilfer · stole a shield' : 'Pilfer · pawn copy shields leader');
      }
      note(
        b,
        'Copied ' + captain.movement + (keepsSteps(b, captain) ? ' + king steps' : ' movement') + ' · +3 crumbs',
      );
      break;
    }
    case 6:
      if (b.terrain[at] === 'wall') delete b.terrain[at];
      else b.terrain[at] = 'wall';
      note(b, 'Rebuilt · ' + name(b, at));
      break;
    case 7:
      b.bread.push(at);
      if (!b.used?.includes('diceGuard')) spend(b, 'diceAt' + at);
      forecast(b, true);
      note(
        b,
        b.storm
          ? 'Mayhem rerolled'
          : b.spec.district === 9
            ? 'Blue clocks rerolled'
            : b.spec.district === 7
              ? 'Bread dropped · tide unchanged'
              : b.spec.district === 6
                ? 'Roots replanted'
                : 'New forecast',
      );
      break;
  }
  onPower(b, at);
  assess(b);
  return b;
}
// A duplicate travels to the next table. Don't burn a finite supply on
// an empty board or overwrite a shield with another identical shield.
export function cardBlock(b: Battle, id: 'heal' | 'time' | 'blast'): string {
  if (b.usedCards?.includes(id)) return 'Next battle';
  if (id === 'blast' && !b.units.some((p) => p.enemy && !p.boss)) return 'No grunts';
  if (id === 'heal' && !b.units.some((p) => !p.enemy && !p.shield)) return 'All shielded';
  return '';
}
export function useCard(current: Battle, id: 'heal' | 'time' | 'blast', at?: number): Battle {
  if (current.phase !== 'player' || cardBlock(current, id)) return current;
  const aimed = id === 'blast' && thunderAimed(current);
  const sites = aimed ? strikeZone(current, at ?? -1) : undefined;
  if (sites && !sites.length) return current;
  const b = begin(current);
  b.usedCards = [...(current.usedCards ?? []), id];
  const target = aimed ? at : b.units.find((p) => p.enemy && !p.boss)?.at;
  mark(b, id, (id === 'blast' ? target : leader(b)?.at) ?? 0);
  if (id === 'time') {
    if (b.spec.goal === 'survive') {
      b.limit = Math.max(b.turn - 1, b.limit - 3);
      note(b, 'Borrowed time · skip three waves');
    } else {
      b.limit += 3;
      note(b, 'Borrowed time · +3 turns');
    }
  }
  if (id === 'heal') {
    for (const p of b.units) if (!p.enemy) shield(b, p);
    note(b, 'Flock shield');
  }
  if (id === 'blast') {
    // Lock the original targets before wearers teleport, explode or summon.
    const victims = b.units.filter((p) => p.enemy && !p.boss && (!sites || sites.includes(p.at)));
    if (aimed) {
      for (const p of victims) if (p.at !== at) mark(b, 'blast', p.at, at);
    }
    const reason = stormWide(b) ? 'Card hits every non-boss rival' : 'Lightning strikes the chosen row and column';
    for (const p of victims) hit(b, p, { source: titleOf('blast'), reason });
    note(b, aimed ? 'Thunderclap · ' + name(b, at!) + ' · ' + victims.length + ' targeted' : 'Shockwave');
  }
  assess(b);
  return b;
}
