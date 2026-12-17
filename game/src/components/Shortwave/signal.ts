import type { Fighter, Kind } from '../Roost/types';
import { offer, parts, type Part } from './equipment';

export const SIDE = 7;
export const LAST = SIDE * (SIDE - 1);
export const TOWER = LAST + 3;
export const HEARTS = 3;
export const CAPACITY = 3;
export const FINAL = 3;
export const names = ['Open channel', 'Cross talk', 'Dead air', 'The Censor'];
export type Phase = 'draft' | 'fight' | 'caller' | 'lost' | 'clear';
export type Order =
  | { type: 'install'; part: Part }
  | { type: 'answer' | 'pass' }
  | { type: 'move'; from: number; to: number; pause: boolean }
  | { type: 'pulse'; to: number };
export type Note =
  'capture' | 'jam' | 'loss' | 'pickup' | 'block' | 'pulse' | 'pause' | 'spawn' | 'step' | 'boss';
export type News = { kind: Note; text: string; at?: number; from?: number; part?: Part };

export type Signal = {
  seed: number;
  phase: Phase;
  wave: number;
  beat: number;
  moves: number;
  hp: number;
  charge: number;
  kills: number;
  catches: number;
  loaves: number;
  leaks: number;
  firstPause: boolean;
  firstLeak: boolean;
  loops: number;
  firstPulse: boolean;
  deck: Part[];
  units: Fighter[];
  bread: number[];
  news: News[];
};
export type Turn = { played?: Signal; next: Signal };
export type Target = { id: string; from: number; to: number };
export const file = (at: number) => at % SIDE;
export const row = (at: number) => Math.floor(at / SIDE);
export const address = (at: number) => 'abcdefg'[file(at)] + (SIDE - row(at));
export const towerName = (u: Fighter) => (u.boss ? 'Censor' : u.kind);
const dist = (a: number, b: number) => Math.max(Math.abs(file(a) - file(b)), Math.abs(row(a) - row(b)));
const first = (s: Signal, a: number) => s.units.find((p) => p.at === a);
const has = (s: Signal, id: Part) => s.deck.includes(id);
export const cost = (s: Signal) => (has(s, 'valve') && s.firstPause ? 0 : 1);

export const pulseCost = (s: Signal) => (has(s, 'echo') && s.firstPulse ? 1 : 2);
export const capturesToCharge = (s: Signal) => (has(s, 'cell') ? 1 : 3 - (s.catches % 3));

export function fresh(seed: number): Signal {
  return {
    seed,
    phase: 'draft',
    wave: 0,
    beat: 0,
    moves: 0,
    hp: HEARTS,
    charge: 1,
    kills: 0,
    catches: 0,
    leaks: 0,
    loaves: 0,
    firstPause: true,
    firstLeak: true,
    loops: 0,
    firstPulse: true,
    deck: [],
    units: [],
    bread: [],
    news: [],
  };
}
function copy(s: Signal): Signal {
  return { ...s, units: s.units.map((u) => ({ ...u })), news: [...s.news], bread: [...s.bread] };
}

// A row of the schedule is an arrival, stamped in beats after the first line.
// Opening files vary by broadcast but remain identical on every retake.
type Contact = [number, Kind];
const line: Contact[][][] = [
  [
    [
      [1, 'pawn'],
      [3, 'pawn'],
      [5, 'bishop'],
    ],
    [],
    [[2, 'knight']],
    [],
    [[5, 'pawn']],
  ],
  [
    [
      [0, 'bishop'],
      [2, 'pawn'],
      [5, 'knight'],
    ],
    [],
    [
      [1, 'pawn'],
      [6, 'bishop'],
    ],
    [[3, 'knight']],
    [
      [2, 'knight'],
      [4, 'pawn'],
    ],
    [[5, 'pawn']],
  ],
  [
    [
      [0, 'bishop'],
      [2, 'knight'],
      [4, 'pawn'],
      [6, 'bishop'],
    ],
    [[3, 'pawn']],
    [[5, 'bishop']],
    [
      [0, 'knight'],
      [5, 'knight'],
    ],
    [
      [1, 'pawn'],
      [6, 'knight'],
    ],
    [
      [2, 'bishop'],
      [6, 'pawn'],
    ],
  ],
  [
    [
      [0, 'knight'],
      [3, 'queen'],
      [6, 'knight'],
    ],
    [
      [1, 'knight'],
      [4, 'pawn'],
    ],
    [
      [2, 'bishop'],
      [5, 'bishop'],
    ],
    [],
    [
      [0, 'pawn'],
      [6, 'pawn'],
    ],
  ],
];

export function arrival(s: Signal, tick = s.beat + 1): Contact[] {
  const incoming = line[s.wave]?.[tick] ?? [];
  const mirror = (s.seed >>> (s.wave + 7)) & 1;
  const shift = (s.seed >>> (s.wave * 2 + 11)) % 3;
  return incoming.map(([lane, kind]) => {
    const x = (lane + shift) % SIDE;
    return [mirror ? SIDE - 1 - x : x, kind];
  });
}
export function waiting(s: Signal) {
  return line[s.wave].slice(s.beat + 1).reduce((n, group) => n + group.length, 0);
}
function fighter(id: string, kind: Kind, at: number, enemy: boolean, shield = false): Fighter {
  const hp = kind === 'queen' ? 3 : 1;
  return { id, kind, enemy, at, hp, maxHp: hp, xp: 0, shield: shield ? 1 : 0, boss: hp > 1 };
}
function spawn(s: Signal) {
  for (const [lane, kind] of arrival(s, s.beat)) {
    const free = [
      lane,
      ...[0, 1, 2, 3, 4, 5, 6].sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane)),
    ].find((at) => !first(s, at));
    if (free === undefined) continue;
    s.units.push(fighter('jam-' + s.wave + '-' + s.beat + '-' + lane, kind, free, true));
    if (s.beat) s.news.push({ kind: 'spawn', at: free, text: 'Incoming ' + kind + ' on ' + address(free) });
  }
}

function broadcast(s: Signal) {
  s.beat = 0;
  s.firstPause = s.firstLeak = s.firstPulse = true;
  s.loops = has(s, 'delay') ? 2 : 0;
  s.phase = 'fight';
  s.units = [
    fighter('guard-r', 'rook', 36, false),
    fighter('guard-n', 'knight', 31, false),
    fighter('guard-b', 'bishop', 40, false),
  ];
  if (has(s, 'spare')) s.units.push(fighter('guard-x', 'rook', 33, false));
  if (has(s, 'cage')) s.units.forEach((p) => (p.shield = 1));
  s.charge = has(s, 'valve') ? CAPACITY : Math.max(1, s.charge);
  const left = (s.seed >>> (s.wave + 15)) & 1;
  s.bread = [left ? 26 : 22];
  if (has(s, 'loaf')) s.bread.push(left ? 14 : 20);
  spawn(s);
}

export function legal(s: Signal, at: number) {
  const actor = first(s, at);
  const out: number[] = [];
  if (!actor || actor.enemy || s.phase !== 'fight') return out;
  for (let to = 0; to < LAST; to++) {
    if (at === to || first(s, to)?.enemy === false) continue;
    const dx = file(to) - file(at),
      dy = row(to) - row(at);
    const straight = dx === 0 || dy === 0;
    const diagonal = Math.abs(dx) === Math.abs(dy);
    const step = dist(at, to) === 1;
    const kind = actor.kind;
    if (kind === 'knight' && (Math.abs(dx * dy) === 2 || (step && diagonal && has(s, 'spring'))))
      out.push(to);
    if (
      (kind === 'bishop' && straight && step && has(s, 'rail')) ||
      (kind === 'rook' && diagonal && step && has(s, 'mast'))
    )
      out.push(to);
    if ((kind === 'bishop' && diagonal) || (kind === 'rook' && straight)) {
      const direction = Math.sign(dx) + SIDE * Math.sign(dy);
      let walk = at + direction;
      while (walk !== to && !first(s, walk)) walk += direction;
      if (walk === to) out.push(to);
    }
  }
  return out;
}

// Lock in destinations before input. Removing a blocker must never create a
// surprise move. A guard can intercept an attacker or get out of its path.
export function forecast(s: Signal): Target[] {
  const enemies = s.units.filter((u) => u.enemy).sort((a, b) => b.at - a.at);
  const blocked = new Set(enemies.map((u) => u.at));
  const plan: Target[] = [];
  for (const u of enemies) {
    const x = file(u.at);
    const y = Math.min(SIDE - 1, row(u.at) + (u.kind === 'knight' ? 2 : 1));
    const dir = x === 3 ? ((s.beat + row(u.at)) % 2 ? 1 : -1) : x > 3 ? -1 : 1;
    const paths = u.kind === 'bishop' || u.kind === 'knight' ? [x + dir, x - dir] : [x];
    const dest = paths.find((n) => n >= 0 && n < SIDE && !blocked.has(n + SIDE * y));
    if (dest === undefined) continue;
    const to = dest + SIDE * y;
    blocked.add(to);
    plan.push({ from: u.at, to, id: u.id });
  }
  return plan;
}

function destroy(s: Signal, unit: Fighter, by: string, hand: boolean, part?: Part) {
  s.units = s.units.filter((u) => u !== unit);
  s.kills++;
  let charged = '';
  if (hand && capturesToCharge(s) === 1 && s.charge < CAPACITY) {
    if (has(s, 'cell')) part = 'cell';
    s.charge++;
    charged = ' · +1 charge';
  }
  if (hand) s.catches++;
  s.news.push({
    kind: 'capture',
    at: unit.at,
    part,
    text: by + ' took ' + towerName(unit) + ' on ' + address(unit.at) + charged,
  });
}
function chain(s: Signal, at: number, part: 'coil' | 'echo') {
  const candidates = s.units.filter((u) => u.enemy && !u.boss && dist(at, u.at) <= (part === 'echo' ? 2 : 1));
  const victim = candidates.sort((a, b) => b.at - a.at)[0];
  if (victim) destroy(s, victim, parts[part].name, false, part);
}

function snack(s: Signal, at: number) {
  if (!s.bread.includes(at)) return;
  s.bread = s.bread.filter((p) => p !== at);
  s.loaves++;
  const gain = Math.min(2, CAPACITY - s.charge);
  s.charge += gain;
  const heal = has(s, 'loaf') && s.hp < HEARTS;
  if (heal) s.hp++;
  s.news.push({
    kind: 'pickup',
    at,
    part: heal ? 'loaf' : undefined,
    text:
      'Bread on ' +
      address(at) +
      ' · ' +
      (gain ? '+' + gain + ' charge' : 'fully charged') +
      (heal ? ' · +1 heart' : ''),
  });
}

function breach(s: Signal, u: Fighter, to: number) {
  const position = address(to);
  s.units = s.units.filter((unit) => unit !== u);
  if (has(s, 'fuse') && s.firstLeak && !u.boss) {
    s.firstLeak = false;
    s.news.push({
      kind: 'block',
      part: 'fuse',
      at: to,
      text: 'Circuit breaker stopped ' + u.kind + ' on ' + position,
    });
  } else {
    s.hp = u.boss ? 0 : Math.max(0, s.hp - 1);
    s.leaks++;
    s.news.push({
      kind: 'jam',
      at: to,
      text: u.boss
        ? 'The Censor reached ' + position + ' and cut the power.'
        : u.kind + ' reached ' + position + ' · tower lost 1 heart',
    });
  }
}

function reply(s: Signal, targets: Target[], skip?: string) {
  for (const { id, from, to } of targets) {
    const enemy = s.units.find((u) => u.id === id);
    if (!enemy || id === skip) continue;
    if (to >= LAST) {
      breach(s, enemy, to);
      if (!s.hp) return;
      continue;
    }
    const guard = first(s, to);
    if (guard?.shield) {
      guard.shield = 0;
      s.news.push({
        kind: 'block',
        at: to,
        part: 'cage',
        text: 'Mesh saved ' + guard.kind + ' on ' + address(to),
      });
      continue;
    }
    if (guard) {
      s.units = s.units.filter((u) => u !== guard);
      s.news.push({
        kind: 'loss',
        at: to,
        from,
        text:
          'Lost ' + guard.kind + ' on ' + address(to) + ' to ' + towerName(enemy) + ' from ' + address(from),
      });
    }
    enemy.at = to;
  }
  s.beat++;
  spawn(s);
}

function finish(s: Signal) {
  if (!s.hp || !s.units.some((u) => !u.enemy)) {
    s.phase = 'lost';
    return;
  }
  if (s.wave === FINAL) {
    if (!s.units.some((u) => u.boss)) s.phase = 'clear';
  } else if (!s.units.some((u) => u.enemy) && !waiting(s)) {
    s.wave++;
    s.phase = s.wave === FINAL ? 'caller' : 'draft';
  }
}

function corner(s: Signal, boss: Fighter, targets: Target[]) {
  boss.hp--;
  const at = boss.at;
  // An injured boss sacrifices her forward step. Never dodge into another
  // piece's forecast or overwrite a friendly guard.
  const dir = file(at) < 3 ? 1 : -1;
  const delta = [2, -2, 1, -1, 3, -3]
    .map((n) => n * dir)
    .find((n) => row(at + n) === row(at) && !first(s, at + n) && !targets.some((step) => step.to === at + n));
  if (delta) boss.at += delta;
  s.news.push({
    kind: 'boss',
    at,
    text:
      'Censor hit · ' +
      boss.hp +
      (boss.hp === 1 ? ' life · ' : ' lives · ') +
      (delta ? 'jumped to ' : 'held at ') +
      address(boss.at),
  });
}

export function play(s: Signal, order: Order): Turn | undefined {
  const unitMove = order.type === 'move';
  const a = copy(s);
  a.news = [];
  if (s.phase === 'draft' && order.type === 'install' && offer(s.seed, s.wave).includes(order.part)) {
    a.deck = [...s.deck, order.part];
    if (order.part === 'fuse') a.hp = Math.min(HEARTS, a.hp + 1);
    broadcast(a);
    return { next: a };
  }
  if (s.phase === 'caller' && order.type === 'answer') {
    broadcast(a);
    return { next: a };
  }
  if (s.phase !== 'fight') return;
  const targets = forecast(s);
  a.moves++;
  let skip: string | undefined;
  let freeze = false;
  if (unitMove) {
    const { from, to, pause } = order;
    const guard = first(a, from);
    if (!guard || !legal(a, from).includes(to) || (pause && a.charge < cost(a))) return;
    const target = first(a, to);
    if (target?.hp === 1 && a.loops) {
      freeze = true;
      a.loops--;
      a.news.push({
        kind: 'pause',
        at: to,
        part: 'delay',
        text: 'Tape loop paused the reply · ' + a.loops + ' left',
      });
    } else if (pause) {
      const used = cost(a);
      a.charge -= used;
      a.firstPause = false;
      freeze = true;
      a.news.push({
        kind: 'pause',
        at: to,
        text: used ? 'Paused the reply' : 'Hot tubes · free pause',
        part: used ? undefined : 'valve',
      });
    }
    if (target && target.hp > 1) {
      skip = target.id;
      corner(a, target, targets);
    } else {
      if (target) {
        destroy(a, target, guard.kind, true);
        if (guard.kind === 'rook' && has(a, 'coil')) chain(a, to, 'coil');
      }
      guard.at = to;
      const movement =
        guard.kind === 'rook' && row(from) !== row(to) && file(from) !== file(to)
          ? 'mast'
          : guard.kind === 'bishop' && (file(from) === file(to) || row(from) === row(to))
            ? 'rail'
            : guard.kind === 'knight' && dist(from, to) === 1
              ? 'spring'
              : undefined;
      a.news.push({
        kind: 'step',
        at: to,
        from,
        text: guard.kind + ' · ' + address(from) + ' → ' + address(to),
        part: movement,
      });
      snack(a, to);
    }
  } else if (order.type === 'pulse') {
    const u = first(a, order.to);
    const price = pulseCost(a);
    if (a.charge < price || !u?.enemy || u.boss) return;
    a.charge -= price;
    a.firstPulse = false;
    a.news.push({
      kind: 'pulse',
      at: u.at,
      part: price === 1 ? 'echo' : undefined,
      text: 'Pulse · −' + price + ' charge',
    });
    destroy(a, u, 'Pulse', false);
    if (has(a, 'echo')) chain(a, u.at, 'echo');
  } else if (order.type !== 'pass') return;
  else a.news.push({ kind: 'step', text: 'Passed' });
  const result = copy(a);
  if (!freeze && !(a.wave === FINAL && !a.units.some((u) => u.boss))) reply(result, targets, skip);
  finish(result);
  return { played: a, next: result };
}

export function lossText(s: Signal) {
  if (!s.hp)
    return (
      s.news.find((n) => n.kind === 'jam' && n.text.includes('Censor'))?.text ??
      'Jammers crossed the last rank and knocked the station off air.'
    );
  return 'Your last guard fell. Keep one alive until the next wave.';
}

export function report(beat: Signal) {
  const severity: Note[] = [
    'jam',
    'loss',
    'boss',
    'pickup',
    'block',
    'capture',
    'pause',
    'spawn',
    'step',
    'pulse',
  ];
  return [...beat.news].sort((a, b) => severity.indexOf(a.kind) - severity.indexOf(b.kind));
}

// Saves contain only the seed and legal input sequence. Reconstruct the
// board from these, never from stored HP, position data or victory flags.
export function replay(seed: number, orders: Order[]) {
  let state = fresh(seed);
  for (const order of orders) {
    const turn = play(state, order);
    if (!turn) return;
    state = turn.next;
  }
  return state;
}
