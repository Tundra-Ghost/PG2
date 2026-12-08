import { chessEngine } from '../engine/ChessEngine';
import { botView, listBotMoves } from '../engine/bot';
import { seededRandom } from '../engine/prng';
import { getWinner } from '../engine/result';
import { seatToMove } from '../engine/seats';
import type { GameState, Move, Seat } from '../engine/types';
import { TWO_VS_ONE_BOT_DEPTH, evaluateTwoVsOne, getTwoVsOneBotMove, twoVsOneBotTimeMs } from '../modes/twoVsOneBot';
import { iterativeSearch } from '../engine/search';
import { botPieceValue as pieceValue } from '../engine/pieceValue';
import { startTwoVsOneGame } from '../modes/twoVsOneSetup';
import { STANDARD_LIMITS, TWO_VS_ONE_BOT_LIMITS, TWO_VS_ONE_READY, pickTwoVsOneBotCard, type DraftLimits } from '../draft/rules';
import { cardCost } from './harness';
import { createTeamDraft, teamDraftFinish, teamDraftOptions, teamDraftPick, teamDraftSeat } from '../draft/twoVsOne';

/**
 * 2v1 balance (#256, docs/modes/2v1.md, Balance): two copies of the same
 * friend bot against the 2v1 bot. Both sides search the same depth with the
 * same evaluation (the 2v1 bot's, from each side), so the only edges are the
 * mode's own: the bot's bigger army and its two turns per cycle.
 */

export interface TwoVsOneBalanceOptions {
  games?: number;
  /** Moves before a game is called a draw (all seats count). */
  maxPlies?: number;
  /** Search depth for both sides. 1 is a greedy one-move look. */
  depth?: number;
  seed?: number;
  /** Tuning (harness only): the bot's search depth, if not `depth`. */
  botDepth?: number;
  /** The bot plays as it does live: its time budget (twoVsOneBotTimeMs), searching as deep as that allows. Ignores botDepth. */
  botLive?: boolean;
  /** Tuning (harness only): the bot's capture plies past its depth. */
  botQuiet?: number;
  /** The bot's slip rate (getTwoVsOneBotMove slip). Default 0. */
  botSlip?: number;
  /** Friends use the same search as the bot (from their side), not the plain lookahead: on the live time budget with botLive, else at `depth`. */
  friendSearch?: boolean;
  /** Tuning (harness only): start rows to replace, e.g. a smaller bot army on rank 8. '.' is empty. */
  rows?: Record<number, string>;
  /**
   * Tuning (harness only): every seat drafts at random before each game, with
   * these budgets in draft points. Card counts and category caps stay as they are.
   */
  draftBudgets?: { friend: number; bot: number };
  /**
   * Single-card rows (no draftBudgets): a seat whose cards grant points (a
   * curse) spends them on random legal cards, like a player would. Friends
   * pick evenly, the bot with its live pick weights.
   */
  spendGrantedPoints?: boolean;
}

export type TwoVsOneOutcome = 'team' | 'bot' | 'draw';

export interface TwoVsOneGameResult {
  outcome: TwoVsOneOutcome;
  plies: number;
  /** The game hit maxPlies. */
  capped: boolean;
}

export interface TwoVsOneCardResult {
  /** Tuning label for the row, if any. */
  label?: string;
  /** Null for the no-card baseline. */
  cardId: string | null;
  /** Who drafted the card: a friend (A) or the bot. */
  side: 'team' | 'bot' | null;
  games: number;
  team: number;
  bot: number;
  draws: number;
  capped: number;
  avgPlies: number;
}

/** A friend's move: the move that leaves the 2v1 bot's evaluation lowest, seeded tie-break. */
export function getFriendBotMove(state: GameState, random: () => number, depth = 1): Move | null {
  const view = botView(state, 'white');
  const moves = listBotMoves(view, 'white');
  if (moves.length === 0) return null;
  let best = Infinity;
  let picks: Move[] = [];
  for (const move of moves) {
    const score = lookahead(chessEngine.applyMove(view, move), depth - 1);
    if (score < best) {
      best = score;
      picks = [move];
    } else if (score === best) {
      picks.push(move);
    }
  }
  const pick = picks[Math.floor(random() * picks.length)];
  if (pick && chessEngine.validateMove(state, pick).valid) return pick;
  const legal = listBotMoves(state, 'white');
  return legal.length ? legal[Math.floor(random() * legal.length)] : null;
}

/**
 * A friend's move from the same search the bot uses (engine/search.ts), from
 * the friends' side, on `timeMs`. A fairer stand-in for two people than the
 * plain lookahead: the friends see trades through and checks one ply further.
 */
export function getFriendSearchMove(state: GameState, random: () => number, timeMs: number, depth = TWO_VS_ONE_BOT_DEPTH): Move | null {
  const view = botView(state, 'white');
  const moves = listBotMoves(view, 'white');
  if (moves.length === 0) return null;
  const result = iterativeSearch(view, moves, {
    evaluate: (s, ply) => -evaluateTwoVsOne(s, ply),
    maximizing: s => s.turn === 'white',
    value: piece => (piece.type === 'king' ? 1000 : pieceValue(piece)),
    maxDepth: depth,
    quietPlies: 3,
    checkExtension: true,
    deadline: Date.now() + timeMs,
    now: Date.now,
    tableLimit: 15_000,
  });
  const pick = result.best[Math.floor(random() * result.best.length)];
  if (pick && chessEngine.validateMove(state, pick).valid) return pick;
  const legal = listBotMoves(state, 'white');
  return legal.length ? legal[Math.floor(random() * legal.length)] : null;
}

/** Plain minimax on the 2v1 evaluation: the bot maximises, the friends minimise. */
function lookahead(state: GameState, depth: number): number {
  if (depth <= 0 || state.status !== 'active') return evaluateTwoVsOne(state);
  const moves = listBotMoves(state, state.turn);
  if (moves.length === 0) return evaluateTwoVsOne(state);
  const scores = moves.map(move => lookahead(chessEngine.applyMove(state, move), depth - 1));
  return state.turn === 'black' ? Math.max(...scores) : Math.min(...scores);
}

/**
 * The 2v1 bot's move for the harness: the full `depth` search with no time
 * limit, so it plays as deep as the friend bots do.
 */
export function harnessBotMove(state: GameState, random: () => number, depth: number, quietPlies?: number, slip = 0): Move | null {
  return getTwoVsOneBotMove(state, { depth, timeBudgetMs: Infinity, random, slip, ...(quietPlies !== undefined ? { quietPlies } : {}) });
}

/** Runs `fn` with other draft budgets, then puts the real ones back. `fn` must stay synchronous. */
function withBudgets<T>(budgets: { friend: number; bot: number }, fn: () => T): T {
  const friend = STANDARD_LIMITS as DraftLimits;
  const bot = TWO_VS_ONE_BOT_LIMITS as DraftLimits;
  const saved = [friend.budget, bot.budget];
  friend.budget = budgets.friend;
  bot.budget = budgets.bot;
  try {
    return fn();
  } finally {
    [friend.budget, bot.budget] = saved;
  }
}

/**
 * A full 2v1 draft with seeded random picks for every seat, in draft order,
 * starting from `picks` (a card under test stays in). A seat with no legal
 * card is done.
 */
export function randomTeamDraft(picks: Record<Seat, string[]>, budgets: { friend: number; bot: number }, random: () => number): Record<Seat, string[]> {
  return withBudgets(budgets, () => {
    const ready = [...TWO_VS_ONE_READY];
    let draft = createTeamDraft(ready);
    // Seed the card under test first, as if picked in the seat's first slot.
    const seeded = { A: [...picks.A], B: [...picks.B], bot: [...picks.bot] };
    draft = { ...draft, picks: seeded };
    for (let guard = 0; guard < 64; guard++) {
      const seat = teamDraftSeat(draft);
      if (!seat) break;
      const options = teamDraftOptions(draft, seat, ready);
      // A seat with no legal card (the seeded card can use its whole budget) is done; the others go on.
      // The bot picks as live (TWO_VS_ONE_BOT_PICK_WEIGHTS); friends pick evenly.
      const card = seat === 'bot' ? pickTwoVsOneBotCard(options, random) : options[Math.floor(random() * options.length)];
      const next = card
        ? teamDraftPick(draft, seat, card.id, ready)
        : teamDraftFinish(draft, seat, ready);
      if (!next.ok) break;
      draft = next.draft;
    }
    return draft.picks;
  });
}

/**
 * Spends the points a seat's curse grants: random legal cards with a cost
 * above 0 that fit what is left, within the seat's 2v1 draft rules. Shared
 * cards count like any other here: in 2v1 every card is paid from the same
 * budget. Returns the picks with the bought cards added.
 */
export function spendTwoVsOneGrants(picks: Record<Seat, string[]>, random: () => number): Record<Seat, string[]> {
  const ready = [...TWO_VS_ONE_READY];
  const seeded = { A: [...picks.A], B: [...picks.B], bot: [...picks.bot] };
  const cost = (ids: string[]) => ids.reduce((sum, id) => sum + cardCost(id), 0);
  for (const seat of ['A', 'B', 'bot'] as Seat[]) {
    for (let guard = 0; guard < 8 && cost(seeded[seat]) < 0; guard++) {
      const left = -cost(seeded[seat]);
      const draft = { ...createTeamDraft(ready), picks: seeded };
      const options = teamDraftOptions(draft, seat, ready).filter(card => card.cost > 0 && card.cost <= left);
      const card = seat === 'bot' ? pickTwoVsOneBotCard(options, random) : options[Math.floor(random() * options.length)];
      if (!card) break;
      seeded[seat].push(card.id);
    }
  }
  return seeded;
}

export function playTwoVsOneGame(picks: Record<Seat, string[]>, seed: number, options: TwoVsOneBalanceOptions = {}): TwoVsOneGameResult {
  const { maxPlies = 400, depth = 1, botDepth = depth, rows, draftBudgets, botLive = false, botQuiet, botSlip = 0, friendSearch = false, spendGrantedPoints = false } = options;
  const random = seededRandom(seed * 7919 + 13);
  const drafted = draftBudgets
    ? randomTeamDraft(picks, draftBudgets, seededRandom(seed * 104729 + 7))
    : spendGrantedPoints ? spendTwoVsOneGrants(picks, seededRandom(seed * 104729 + 11)) : picks;
  let state = startTwoVsOneGame({ picks: drafted }, seed, rows);
  let plies = 0;
  while (state.status === 'active' && plies < maxPlies) {
    const move = seatToMove(state) === 'bot'
      ? botLive ? getTwoVsOneBotMove(state, { timeBudgetMs: twoVsOneBotTimeMs(state), random, slip: botSlip, ...(botQuiet !== undefined ? { quietPlies: botQuiet } : {}) }) : harnessBotMove(state, random, botDepth, botQuiet, botSlip)
      // With the live bot, friends search on the same time budget; with a fixed-depth bot, at the friends' fixed depth (repeatable, fast).
      : friendSearch ? (botLive ? getFriendSearchMove(state, random, twoVsOneBotTimeMs(state)) : getFriendSearchMove(state, random, Infinity, depth)) : getFriendBotMove(state, random, depth);
    state = move ? chessEngine.applyMove(state, move) : chessEngine.passTurn(state);
    plies += 1;
  }
  const winner = getWinner(state);
  const outcome: TwoVsOneOutcome = winner === 'white' ? 'team' : winner === 'black' ? 'bot' : 'draw';
  return { outcome, plies, capped: state.status === 'active' };
}

/** Plays `games` games with `cardId` drafted by Friend A (side 'team') or the bot, or none. */
export function runTwoVsOneBalance(cardId: string | null, side: 'team' | 'bot' | null, options: TwoVsOneBalanceOptions = {}): TwoVsOneCardResult {
  const { games = 20, seed = 1 } = options;
  const picks: Record<Seat, string[]> = { A: [], B: [], bot: [] };
  if (cardId && side === 'team') picks.A = [cardId];
  if (cardId && side === 'bot') picks.bot = [cardId];
  const result: TwoVsOneCardResult = { cardId, side, games, team: 0, bot: 0, draws: 0, capped: 0, avgPlies: 0 };
  let plies = 0;
  for (let i = 0; i < games; i++) {
    const game = playTwoVsOneGame(picks, seed + i, options);
    if (game.outcome === 'team') result.team += 1;
    else if (game.outcome === 'bot') result.bot += 1;
    else result.draws += 1;
    if (game.capped) result.capped += 1;
    plies += game.plies;
  }
  result.avgPlies = games ? Math.round(plies / games) : 0;
  return result;
}

const pct = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : '-');

/** Either side wins more than 60% of all games (draws count in the total). */
export function isTwoVsOneFlagged(result: TwoVsOneCardResult): boolean {
  return result.team / result.games > 0.6 || result.bot / result.games > 0.6;
}

export function formatTwoVsOneReport(results: TwoVsOneCardResult[], names: Map<string, string>): string {
  const rows = results.map(r => {
    const name = r.cardId ? `${names.get(r.cardId) ?? r.cardId} (${r.cardId})` : 'No cards (baseline)';
    const flag = isTwoVsOneFlagged(r) ? ' ⚠' : '';
    return `| ${name}${flag} | ${r.side ?? '-'} | ${r.games} | ${pct(r.team, r.games)} | ${pct(r.bot, r.games)} | ${pct(r.draws, r.games)} | ${r.capped} | ${r.avgPlies} |`;
  });
  return ['| Card | Drafted by | Games | Team wins | Bot wins | Draws | Hit move cap | Avg moves |', '|---|---|---|---|---|---|---|---|', ...rows].join('\n');
}
