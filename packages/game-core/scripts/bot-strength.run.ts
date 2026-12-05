import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import { chessEngine } from '../src/engine/ChessEngine';
import { getMagnusBotMove, magnusEvaluate } from '../src/engine/magnus';
import { seededRandom } from '../src/engine/prng';
import { getWinner } from '../src/engine/result';
import { seatToMove } from '../src/engine/seats';
import { modifierRegistry } from '../src/modifiers/registry';
import { getDraftScope } from '../src/modifiers/scope';
import { getFriendBotMove, randomTeamDraft } from '../src/balance/twoVsOne';
import { startTwoVsOneGame } from '../src/modes/twoVsOneSetup';
import { evaluateTwoVsOne, getTwoVsOneBotMove } from '../src/modes/twoVsOneBot';
import type { Color, GameState, Move, Seat } from '../src/engine/types';
import { getMagnusBotMove as getOldMagnusBotMove } from './baseline/magnusOld';
import { getMagnusBotMove as getClassicMagnusBotMove } from './baseline/magnusClassic';
import { getTwoVsOneBotMove as getOldTwoVsOneBotMove } from './baseline/twoVsOneBotOld';

/**
 * Strength match: the bot as it is now against a frozen copy of an earlier
 * version (scripts/baseline). Offline only.
 *
 * 1v1 (STRENGTH_BOT=magnus): new against old (STRENGTH_BASE=classic: against
 * Magnus with the shared search and the hand-set score), same time per move, colours
 * alternate, each game from a seeded random 4-ply opening. STRENGTH_CARDS=1
 * gives each side one random owner card. A game still going at the move cap
 * is scored by the evaluation: a lead over 3 pawns wins, else a draw.
 *
 * 2v1 (STRENGTH_BOT=2v1): the same seeded games twice, once with the new bot
 * and once with the old one, both against the same friend bots (depth
 * STRENGTH_FRIEND_DEPTH). STRENGTH_CARDS=1 drafts every seat at random.
 *
 * Run: STRENGTH_BOT=magnus STRENGTH_GAMES=40 STRENGTH_MS=300 STRENGTH_OUT=/tmp/s.jsonl \
 *   pnpm --filter @pigeon-chess/game-core exec vitest run --config vitest.bot.config.ts scripts/bot-strength.run.ts
 * Summary: node scripts/bot-strength-summary.cjs /tmp/s.jsonl
 */
const env = process.env;
const ADJUDICATE = 300;

function ownerCards(): string[] {
  return [...modifierRegistry.getAll()].map(d => d.id).filter(id => getDraftScope(id) !== 'shared').sort();
}

function randomOpening(state: GameState, random: () => number, plies: number): GameState {
  for (let i = 0; i < plies && state.status === 'active'; i++) {
    const moves: Move[] = [...state.pieces.values()].filter(p => p.color === state.turn).flatMap(p => chessEngine.getLegalMoves(state, p.square).map(to => ({ from: p.square, to, playerColor: state.turn })));
    const legal = moves.filter(m => chessEngine.validateMove(state, m).valid);
    if (!legal.length) break;
    state = chessEngine.applyMove(state, legal[Math.floor(random() * legal.length)]);
  }
  return state;
}

function play1v1(seed: number, newColor: Color, cards: boolean, ms: number, maxPlies: number) {
  const random = seededRandom(seed * 977 + 3);
  let state = chessEngine.getInitialState();
  state.prngSeed = seed;
  state.prngState = seed;
  const drafted: string[] = [];
  if (cards) {
    const ids = ownerCards();
    const white = ids[Math.floor(random() * ids.length)];
    const black = ids[Math.floor(random() * ids.length)];
    drafted.push(white, black);
    state = chessEngine.activateDraftModifiers(state, [{ id: white, sourceColor: 'white' }, { id: black, sourceColor: 'black' }]);
  }
  state = chessEngine.beginTurn(state);
  state = randomOpening(state, random, 4);
  const time = { new: 0, old: 0 };
  const moves = { new: 0, old: 0 };
  let steps = 0;
  while (state.status === 'active' && state.moveHistory.length < maxPlies && steps++ < maxPlies * 2) {
    const mine = state.turn === newColor;
    const t = performance.now();
    const move = mine ? getMagnusBotMove(state, state.turn, { timeBudgetMs: ms, depth: 12 }) : (env.STRENGTH_BASE === 'classic' ? getClassicMagnusBotMove : getOldMagnusBotMove)(state, state.turn, { timeBudgetMs: ms, depth: 12 });
    time[mine ? 'new' : 'old'] += performance.now() - t;
    moves[mine ? 'new' : 'old']++;
    if (move) state = chessEngine.applyMove(state, move);
    else if (chessEngine.canShooGerald(state)) state = chessEngine.shooGerald(state);
    else state = chessEngine.passTurn(state);
  }
  const final = getWinner(state);
  let winner: Color | null = final === 'draw' ? null : final;
  let adjudicated = false;
  if (!winner && state.status === 'active') {
    const score = magnusEvaluate(state, newColor);
    if (Math.abs(score) > ADJUDICATE) {
      winner = score > 0 ? newColor : newColor === 'white' ? 'black' : 'white';
      adjudicated = true;
    }
  }
  return {
    seed, newColor, cards: drafted, status: state.status, plies: state.moveHistory.length, adjudicated,
    result: winner === null ? 'draw' : winner === newColor ? 'new' : 'old',
    msPerMove: { new: Math.round(time.new / Math.max(1, moves.new)), old: Math.round(time.old / Math.max(1, moves.old)) },
  };
}

function play2v1(seed: number, bot: 'new' | 'old', cards: boolean, ms: number, friendDepth: number, maxPlies: number) {
  const random = seededRandom(seed * 7919 + 13);
  const picks: Record<Seat, string[]> = { A: [], B: [], bot: [] };
  const drafted = cards ? randomTeamDraft(picks, { friend: 10, bot: 15 }, seededRandom(seed * 104729 + 7)) : picks;
  let state = startTwoVsOneGame({ picks: drafted }, seed);
  let plies = 0;
  let time = 0;
  let botMoves = 0;
  while (state.status === 'active' && plies < maxPlies) {
    let move: Move | null;
    if (seatToMove(state) === 'bot') {
      const t = performance.now();
      move = bot === 'new' ? getTwoVsOneBotMove(state, { timeBudgetMs: ms, random }) : getOldTwoVsOneBotMove(state, { timeBudgetMs: ms, random });
      time += performance.now() - t;
      botMoves++;
    } else move = getFriendBotMove(state, random, friendDepth);
    state = move ? chessEngine.applyMove(state, move) : chessEngine.passTurn(state);
    plies++;
  }
  const winner = getWinner(state);
  let outcome = winner === 'white' ? 'team' : winner === 'black' ? 'bot' : 'draw';
  let adjudicated = false;
  if (outcome === 'draw' && state.status === 'active') {
    const score = evaluateTwoVsOne(state);
    if (Math.abs(score) > ADJUDICATE) {
      outcome = score > 0 ? 'bot' : 'team';
      adjudicated = true;
    }
  }
  return { seed, bot, cards: cards ? drafted : null, plies, outcome, adjudicated, msPerMove: Math.round(time / Math.max(1, botMoves)) };
}

(env.STRENGTH_BOT ? it : it.skip)('plays a strength match', () => {
  const games = Number(env.STRENGTH_GAMES ?? 20);
  const seed0 = Number(env.STRENGTH_SEED ?? 1);
  const ms = Number(env.STRENGTH_MS ?? 300);
  const cards = env.STRENGTH_CARDS === '1';
  const out = env.STRENGTH_OUT ?? 'bot-strength.jsonl';
  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    if (env.STRENGTH_BOT === '2v1') {
      const friendDepth = Number(env.STRENGTH_FRIEND_DEPTH ?? 1);
      for (const bot of ['new', 'old'] as const) appendFileSync(out, JSON.stringify({ mode: '2v1', ...play2v1(seed, bot, cards, ms, friendDepth, Number(env.STRENGTH_PLIES ?? 300)) }) + '\n');
    } else {
      appendFileSync(out, JSON.stringify({ mode: '1v1', ...play1v1(seed, g % 2 === 0 ? 'white' : 'black', cards, ms, Number(env.STRENGTH_PLIES ?? 200)) }) + '\n');
    }
  }
});
