import {
  chessEngine as engine,
  type GameState,
  type Move,
  type PieceType,
  type Square,
} from '@pigeon-chess/game-core';
export const goals = {
  hunt: ['Feather raid', 'Take two enemy pieces', 5],
  siege: ['Double alarm', 'Give check twice', 6],
  breach: ['Skyline dash', 'Land on rank 8', 6],
  tower: ['Break the watch', 'Capture the black rook', 7],
  bounty: ['High stakes', 'Take three pieces', 6],
  boss: ['Black Crown', 'Take three pieces and give check', 8],
} as const;
export const gifts = {
  wing: ['Pegasus', 'A pigeon replaces your knight. It moves like a knight or rook.'],
  clock: ['Borrowed time', 'Two extra moves every fight.'],
  queen: ['Royal escort', 'Start with a queen.'],
  life: ['Second wind', 'Gain one life.'],
  tide: ['Rising tide', 'Start with another rook.'],
  storm: ['Aftershock', 'Your first capture refunds a move.'],
} as const;
export type Gift = keyof typeof gifts;
export type Goal = keyof typeof goals;
export type Run = {
  seed: number;
  stage: number;
  lives: number;
  loot: Gift[];
  phase: 'intro' | 'path' | 'fight' | 'loot' | 'lost' | 'won' | 'failed';
  goal: Goal;
  board: GameState;
  remaining: number;
  taken: number;
  checks: number;
  burst: boolean;
  landed: boolean;
  rook: boolean;
};
export function fresh(seed = Math.floor(Math.random() * 2147483647)): Run {
  return {
    seed,
    stage: 1,
    lives: 3,
    loot: [],
    phase: 'intro',
    goal: 'hunt',
    board: engine.getInitialState(),
    remaining: 0,
    taken: 0,
    checks: 0,
    burst: true,
    landed: false,
    rook: false,
  };
}
function roll(n: number) {
  let x = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
function draw<T>(items: T[], seed: number, n: number) {
  const choices: T[] = [];
  while (items.length && choices.length < n)
    choices.push(...items.splice(Math.floor(roll(seed++) * items.length), 1));
  return choices;
}
export function paths(r: Run): Goal[] {
  if (r.stage === 5) return ['boss'];
  if (r.stage === 1) return ['hunt', 'breach'];
  return draw(
    (['hunt', 'tower', 'siege', 'breach', 'bounty'] as Goal[]).filter((x) => x !== r.goal),
    r.seed + 17 * r.stage,
    2,
  );
}
export function offers(r: Run) {
  return draw(
    (Object.keys(gifts) as Gift[]).filter((g) => !r.loot.includes(g)),
    r.seed + 91 * r.stage + goals[r.goal][0].length,
    3,
  );
}
export function claim(r: Run, g: Gift): Run {
  return { ...r, stage: r.stage + 1, lives: r.lives + Number(g === 'life'), loot: [...r.loot, g], phase: 'path' };
}
export function launch(r: Run, goal: Goal): Run {
  const board = engine.getInitialState();
  board.pieces.clear();
  board.positionHistory = {};
  board.prngState = board.prngSeed = r.seed;
  const mirror = roll(r.seed + r.stage) < 0.5;
  function add(color: 'white' | 'black', type: PieceType, at: string) {
    const square = (mirror ? 'hgfedcba'[at.charCodeAt(0) - 97] + at[1] : at) as Square;
    board.pieces.set(square, {
      square,
      id: color + at,
      color,
      type,
      cooldowns: {},
      isFlying: color === 'white' && type === 'pigeon' && r.loot.includes('wing'),
    });
  }
  for (const color of ['white', 'black'] as const)
    board.flags.castlingRights[color] = { kingSide: false, queenSide: false };
  add('white', 'king', 'e1');
  const sprint = goal === 'breach';
  const alarm = goal === 'siege';
  add('white', 'rook', sprint ? 'a2' : alarm ? 'h3' : 'b1');
  add(
    'white',
    r.loot.includes('wing') ? 'pigeon' : 'knight',
    r.stage < 2 ? 'd3' : alarm ? 'b4' : sprint ? 'd4' : 'd3',
  );
  add('white', 'bishop', goal === 'tower' ? 'c2' : 'f2');
  add('white', 'pawn', 'c3');
  add('white', 'pawn', sprint ? 'g5' : 'g3');
  if (r.loot.includes('queen')) add('white', 'queen', 'd1');
  if (r.loot.includes('tide')) add('white', 'rook', 'h1');
  add('black', 'king', 'e8');
  add('black', 'knight', goal === 'bounty' ? 'a4' : 'f6');
  add('black', 'rook', goal === 'tower' ? 'a6' : sprint ? 'a7' : 'd7');
  for (const sq of ['b6', 'g6', 'c5', roll(r.seed + 22 * r.stage) < 0.5 ? 'e5' : 'f5']) add('black', 'pawn', sq);
  if (r.stage >= 3) add('black', 'bishop', 'g7');
  if (r.stage >= 4) add('black', 'pawn', 'a5');
  if (r.stage === 5) add('black', 'queen', 'c8');
  return {
    ...r,
    board,
    phase: 'fight',
    goal,
    remaining: goals[goal][2] + Number(r.loot.includes('clock')) * 2,
    taken: 0,
    checks: 0,
    burst: true,
    rook: false,
    landed: false,
  };
}
export function achieved(r: Run) {
  switch (r.goal) {
    case 'hunt':
      return r.taken >= 2;
    case 'bounty':
      return r.taken >= 3;
    case 'tower':
      return r.rook;
    case 'siege':
      return r.checks >= 2;
    case 'breach':
      return r.landed;
    case 'boss':
      return r.taken >= 3 && r.checks > 0;
  }
}
export function lose(r: Run): Run {
  return { ...r, lives: r.lives - 1, phase: r.lives <= 1 ? 'failed' : 'lost' };
}
export function advance(r: Run, m: Move): Run {
  if (r.phase !== 'fight' || r.board.turn !== m.playerColor) return r;
  const board = engine.applyMove(r.board, m);
  const next = { ...r, board };
  if (m.playerColor === 'white') {
    const victim = board.moveHistory[board.moveHistory.length - 1]?.pieceCaptured;
    next.remaining--;
    if (victim) {
      if (!r.taken && r.loot.includes('storm')) next.remaining++;
      next.taken++;
      if (victim.type === 'rook') next.rook = true;
    }
    if (m.to[1] === '8') next.landed = true;
    if (engine.isInCheck(board, 'black')) next.checks++;
    if (achieved(next) || board.status === 'checkmate') return { ...next, phase: r.stage === 5 ? 'won' : 'loot' };
  }
  if (next.remaining <= 0 || board.status !== 'active') return lose(next);
  return next;
}
// A single interrupt per battle. A check must always receive a legal reply.
export function canBurst(r: Run) {
  return r.phase === 'fight' && r.board.turn === 'black' && r.burst && !engine.isInCheck(r.board, 'black');
}
export function interrupt(r: Run): Run {
  if (!canBurst(r)) return r;
  return {
    ...r,
    burst: false,
    board: { ...r.board, turn: 'white', flags: { ...r.board.flags, enPassantSquare: null } },
  };
}
export function reply(r: Run) {
  const moves: { move: Move; score: number }[] = [];
  const g = r.board;
  for (const p of g.pieces.values()) {
    if (p.color !== 'black') continue;
    for (const to of engine.getLegalMoves(g, p.square)) {
      const victim = g.pieces.get(to);
      const move: Move = { from: p.square, to, playerColor: 'black' };
      if (p.type === 'pawn' && to[1] === '1') move.promotion = 'queen';
      if (p.type === 'pawn' && to === g.flags.enPassantSquare) move.isEnPassant = true;
      const score =
        roll(r.seed + g.moveHistory.length * 73 + moves.length) * (8 - r.stage) +
        (victim ? (victim.type === 'pawn' ? 2 : 5) : 0) +
        (Number(p.square[1]) - Number(to[1])) * 0.35;
      moves.push({ move, score });
    }
  }
  const best = moves.sort((a, b) => b.score - a.score)[0];
  return best ? advance(r, best.move) : lose(r);
}
export function serialize(r: Run) {
  return JSON.stringify(r, (_, v) => (v instanceof Map ? { entriesMap: [...v] } : v));
}
export function restore(raw: string): Run {
  const r = JSON.parse(raw, (_, v) => (v?.entriesMap ? new Map(v.entriesMap) : v));
  if (!(r?.board?.pieces instanceof Map) || !goals[r.goal as Goal] || !Array.isArray(r.loot))
    throw Error('Invalid run');
  return r;
}
