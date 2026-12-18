import { act, moves } from '../battle';
import { material } from '../material';
import type { Battle, Fighter, Kind } from '../types';

type Etude = { title: string; objective: string; hint: string };
type Score = Etude & {
  ranks: string[];
  actions: 1 | 2 | 3;
  chaos: number;
  overrides?: Record<string, Partial<Pick<Fighter, 'hp' | 'shield' | 'evo'>>>;
  unharmed?: true;
  miss: string;
};

// Read from the far rank down. Capitals are allies, lowercase letters are rivals.
const scores: Score[] = [
  {
    title: 'Echo Chamber',
    objective: 'Clear both wings in 1 move.',
    hint: 'The first pawn hits for 2. Pawns caught in its blast hit rivals for 3, enough to finish either wing.',
    miss: 'A pawn you take explodes for 2. Each wing needs 3 from a second blast.',
    actions: 1,
    chaos: 75,
    ranks: [
      '.....',
      'n...b',
      'RpppR',
      '.....',
      'K.R..',
    ],
  },
  {
    title: 'High C',
    objective: 'Take both rivals in 2 moves.',
    hint: 'A pawn that captures on the far rank becomes a queen on the same move.',
    miss: 'The rook leaves the queen on 2 HP. A queen of your own can take her in one hit.',
    actions: 2,
    chaos: 0,
    ranks: [
      '..b..',
      '.P...',
      '...Nq',
      '.....',
      'K...R',
    ],
  },
  {
    title: 'A Measure of Silence',
    objective: 'Clear in 2 moves without taking any damage.',
    hint: 'Count diagonals too. Find the one knight landing outside every blast.',
    miss: 'Leave the rightmost pawn for a chain blast. Its neighbour on d5 needs all 3 damage.',
    actions: 2,
    chaos: 75,
    unharmed: true,
    ranks: [
      '...n.',
      'ppp..',
      '.N...',
      '.....',
      'R.K..',
    ],
  },
  {
    title: 'Broken Chord',
    objective: '2 moves. Your bishop blasts adjacent rivals after each attack.',
    hint: 'A shield stops the bishop from moving. Where will the blast come from?',
    miss: 'The shield stops your bishop on c3. Its blast still hits both neighbours.',
    actions: 2,
    chaos: 0,
    ranks: [
      'r....',
      '.n.b.',
      '..B..',
      '.....',
      '....K',
    ],
    overrides: { a5: { hp: 2 }, d4: { hp: 2, shield: 1 }, c3: { evo: 'zealot' } },
  },
  {
    title: 'Crescendo',
    objective: 'Clear in 3 moves. At 50% chaos, pawns turn explosive.',
    hint: 'One capture takes chaos from 31% to 50%. A rook can survive two blasts. A bishop cannot.',
    miss: 'A chain blast takes 3 HP off the queen. Leave your bishop a clear diagonal for the last 6.',
    actions: 3,
    chaos: 31,
    ranks: [
      '....q',
      '..pp.',
      '..b..',
      '.....',
      'B.R.K',
    ],
  },
  {
    title: 'The Glass Aria',
    objective: 'Clear the roof in 3 moves.',
    hint: 'Spend one shield to break another. Can your pawn survive the blast and reach the far rank?',
    miss: 'The pawn needs a rival to capture on the far rank. The explosions happen before it advances.',
    actions: 3,
    chaos: 75,
    ranks: [
      '..pppq',
      '.P....',
      '.N....',
      '......',
      '.....n',
      'K..R..',
    ],
    overrides: { b5: { shield: 1 }, f6: { shield: 1 } },
  },
];

export const etudes: readonly Etude[] = scores.map(({ title, objective, hint }) => ({ title, objective, hint }));

const kinds: Record<string, Kind> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

function square(size: number, at: number) {
  return String.fromCharCode(97 + (at % size)) + (size - Math.floor(at / size));
}

export function etude(index: number): Battle {
  const score = scores[index];
  const size = score.ranks.length;
  const units: Fighter[] = [];
  for (const [at, symbol] of [...score.ranks.join('')].entries()) {
    if (symbol === '.') continue;
    const kind = kinds[symbol.toLowerCase()];
    const id = square(size, at);
    const override = score.overrides?.[id];
    units.push({
      id,
      at,
      kind,
      enemy: symbol === symbol.toLowerCase(),
      hp: material[kind],
      maxHp: material[kind],
      xp: override?.evo ? 6 : 0,
      ...override,
    });
  }
  const flock = units.filter((u) => !u.enemy);
  const seed = 1900 + index;
  // Build only this position. A generated campaign opening would also roll
  // district hazards and place terrain before we put the pieces on the board.
  return {
    spec: {
      goal: 'clear',
      size,
      hero: 0,
      level: 1,
      seed,
      difficulty: 0,
      district: 0,
      elite: false,
      material: true,
      relics: [],
      units: flock.map(({ id, kind, xp, evo }) => ({ id, kind, xp, evo })),
    },
    leader: flock.find((u) => u.kind === 'king')!.id,
    w: size,
    h: size,
    units,
    rng: seed,
    nextId: 1,
    phase: 'player',
    turn: 1,
    limit: 1,
    volley: 0,
    bonus: score.actions - 1,
    meter: score.chaos,
    charged: score.chaos >= 50,
    mayhem: 0,
    power: 0,
    objective: score.objective,
    progress: units.length - flock.length + ' remaining',
    warning: '',
    holes: [],
    bread: [],
    targets: [],
    danger: [],
    terrain: {},
    log: [],
    kills: 0,
    casualties: [],
    earned: 0,
    xp: {},
    combo: 0,
    fx: [],
    seq: 0,
    roundKills: 0,
    collected: 0,
    held: 0,
    revived: false,
    fallen: [],
  };
}

export function result(index: number, b: Battle): 'playing' | 'won' | 'lost' {
  if (b.casualties.length || b.deaths?.some((d) => !d.enemy)) return 'lost';
  if (scores[index].unharmed && b.units.some((u) => !u.enemy && u.hp < u.maxHp)) return 'lost';
  if (b.phase === 'won') return 'won';
  return b.phase === 'player' ? 'playing' : 'lost';
}

export function failure(index: number, b: Battle): string {
  if (result(index, b) !== 'lost') return '';
  const loss = b.deaths?.find((d) => !d.enemy);
  if (loss)
    return 'A blast took your ' + loss.target + ' on ' + square(b.w, loss.at) + '. Pawns explode before you land.';
  const wounded = scores[index].unharmed && b.units.find((u) => !u.enemy && u.hp < u.maxHp);
  if (wounded)
    return 'A blast clipped your ' + wounded.kind + ' on ' + square(b.w, wounded.at) + '. Leave one square of space.';
  return scores[index].miss;
}

type Move = [from: number, to: number];

// Prefer strikes, but allow quiet moves, including a retreat or promotion.
// A final move must attack. None of these positions has a passive kill on a quiet move.
function search(index: number, b: Battle, remaining: number): Move[] | undefined {
  const state = result(index, b);
  if (state === 'won') return [];
  if (state === 'lost' || remaining === 0) return;
  const targets = new Set(b.units.filter((u) => u.enemy).map((u) => u.at));
  const strikes: Move[] = [];
  const quiet: Move[] = [];
  for (const u of b.units) {
    if (u.enemy) continue;
    for (const to of moves(b, u.at)) {
      if (targets.has(to)) strikes.push([u.at, to]);
      else if (remaining > 1) quiet.push([u.at, to]);
    }
  }
  for (const move of strikes.concat(quiet)) {
    const rest = search(index, act(b, ...move), remaining - 1);
    if (rest) return [move, ...rest];
  }
}

export function solution(index: number, b: Battle): Move[] | undefined {
  for (let depth = 1; depth <= 1 + b.bonus; depth++) {
    const line = search(index, b, depth);
    if (line) return line;
  }
}
