import type { ModifierDefinition } from '../modifiers/types';
import type { Color, GameState, Move, Piece, Square } from './types';
import { appendGameEvent, buildMove, cloneState, passTurn } from './gameLoop';
import { validateMove } from './moveValidator';
import { capturedIds } from '../modifiers/captures';
import { getLegalMovesForPiece, isInCheck, pieceAttackSquares } from './moveGenerator';
import { boardShape, fileIndex, lastRankIndex, pawnStartRankIndex, rankIndex, squareAt } from './board';
import { pendingBossChoice } from './bossChoice';
import { clearBarrier } from './barriers';
import { getHiddenPieceIds, getVisibleSquares } from './visibility';
import { isFrozen } from './team';
import { getShownType } from '../modifiers/definitions/sus';

/**
 * Story Match Napkins (docs/design/story-run-shop.md section 3): one-use tricks
 * Viktor plays during a match, on his turn, before his move. A match only has
 * them when the Story setup turns them on (`withNapkins`), so no other mode can
 * meet one. A played Napkin is the replay action `{ t: 'napkin', id, targets }`.
 *
 * Rules for all: one per match; not while in check; never touches a King; never
 * gives check by itself; does not use the move unless its rule says so.
 */

export const MATCH_NAPKINS = {
  pepTalk: 'napkin:pep-talk',
  shoelaceTie: 'napkin:shoelace-tie',
  umbrella: 'napkin:umbrella',
  fogLifter: 'napkin:fog-lifter',
  stageWhisper: 'napkin:stage-whisper',
  sidestep: 'napkin:sidestep',
  pogoStick: 'napkin:pogo-stick',
  quickSwap: 'napkin:quick-swap',
  pocketPawn: 'napkin:pocket-pawn',
  freshInk: 'napkin:fresh-ink',
  doubleEspresso: 'napkin:double-espresso',
  backFromLunch: 'napkin:back-from-lunch',
  promotionSlip: 'napkin:promotion-slip',
  tidyUp: 'napkin:tidy-up',
} as const;

/** The knight and bishop families (as for the Boons): Back From Lunch returns any of them. */
const KNIGHTS: readonly Piece['type'][] = ['knight', 'nightrider', 'camel'];
const BISHOPS: readonly Piece['type'][] = ['bishop', 'elephant', 'archbishop'];
/** Moneyball (MOD-E008), read here without importing the card. */
const MONEYBALL = 'MOD-E008';

/** Napkins that use Viktor's move: the board changes, then the turn passes. */
const USES_MOVE: ReadonlySet<string> = new Set([MATCH_NAPKINS.sidestep, MATCH_NAPKINS.pogoStick, MATCH_NAPKINS.quickSwap, MATCH_NAPKINS.pocketPawn, MATCH_NAPKINS.backFromLunch, MATCH_NAPKINS.promotionSlip]);
/** Board Napkins that keep the move: the board changes and Viktor still moves. */
const KEEPS_MOVE: ReadonlySet<string> = new Set([MATCH_NAPKINS.doubleEspresso]);

/**
 * A Napkin effect in play. `at` is the turn number it was played on. Pep Talk
 * ends when the next turn starts (Viktor's move is made); the others when
 * Viktor's next turn starts after the enemy has had its turn. Counting turns,
 * not colours, keeps a tempo-token extra turn or a skipped turn right.
 */
export interface NapkinEffect {
  id: string;
  /** The piece it acts on, by id. */
  pieceId?: string;
  at: number;
}

function effectEnded(e: NapkinEffect, state: GameState, side: Color): boolean {
  if (e.id === MATCH_NAPKINS.pepTalk || e.id === MATCH_NAPKINS.stageWhisper) return state.turnNumber > e.at;
  return state.turn === side && state.turnNumber >= e.at + 2;
}

export interface MatchNapkins {
  /** The side that may play Napkins (Viktor). */
  side: Color;
  /** A boss fight: no Napkin may change a boss effect, so Fog Lifter stays in the pocket. */
  boss?: boolean;
  /** The Napkin played this match, if any. One per match. */
  played: string | null;
  effects: NapkinEffect[];
}

/** Event ids in the feed: `NAPKIN-<id>`. */
export const napkinEventId = (id: string) => `NAPKIN-${id}`;

const NAMES: Record<string, string> = {
  [MATCH_NAPKINS.pepTalk]: 'Pep Talk',
  [MATCH_NAPKINS.shoelaceTie]: 'Shoelace Tie',
  [MATCH_NAPKINS.umbrella]: 'Umbrella',
  [MATCH_NAPKINS.fogLifter]: 'Fog Lifter',
  [MATCH_NAPKINS.stageWhisper]: 'Stage Whisper',
  [MATCH_NAPKINS.sidestep]: 'Sidestep',
  [MATCH_NAPKINS.pogoStick]: 'Pogo Stick',
  [MATCH_NAPKINS.quickSwap]: 'Quick Swap',
  [MATCH_NAPKINS.pocketPawn]: 'Pocket Pawn',
  [MATCH_NAPKINS.freshInk]: 'Fresh Ink',
  [MATCH_NAPKINS.doubleEspresso]: 'Double Espresso',
  [MATCH_NAPKINS.backFromLunch]: 'Back From Lunch',
  [MATCH_NAPKINS.promotionSlip]: 'Promotion Slip',
  [MATCH_NAPKINS.tidyUp]: 'Tidy Up',
};

/** Match Napkins the engine can play. */
export const ENGINE_NAPKINS: ReadonlySet<string> = new Set(Object.values(MATCH_NAPKINS));

const isKing = (p: Piece) => p.type === 'king' || Boolean(p.isRealKing);

/** Turns Napkins on for `side` in a Story match. */
export function withNapkins(state: GameState, side: Color | undefined, options: { boss?: boolean } = {}): GameState {
  if (!side) return state;
  return { ...state, napkins: { side, played: null, effects: [], ...(options.boss ? { boss: true } : {}) } };
}

function effectOf(state: GameState, id: string): NapkinEffect | undefined {
  return state.napkins?.effects.find(e => e.id === id);
}

/** Extra blockers that bosses and House Rules add (No Tricks). Each returns a reason, or null. */
const ruleBlockers: ((state: GameState, side: Color) => string | null)[] = [];

export function registerNapkinBlocker(blocker: (state: GameState, side: Color) => string | null): void {
  ruleBlockers.push(blocker);
}

/** Why `side` may not play a match Napkin because of a boss or House Rule, or null. */
export function napkinRuleBlocker(state: GameState, side: Color): string | null {
  for (const blocker of ruleBlockers) {
    const reason = blocker(state, side);
    if (reason) return reason;
  }
  return null;
}

/** Why `side` cannot play a Napkin now, or null. */
export function napkinBlocker(state: GameState): string | null {
  const n = state.napkins;
  if (!n) return 'No Napkins in this match.';
  if (state.status !== 'active') return 'The match is over.';
  if (state.turn !== n.side) return 'Play a Napkin on your turn.';
  if (n.played) return 'One Napkin per match.';
  if (pendingBossChoice(state)) return 'Not now.';
  if (isInCheck(state, n.side)) return 'Not while in check.';
  return napkinRuleBlocker(state, n.side);
}

/** Why this Napkin cannot go on these targets, or null. */
export function napkinTargetError(state: GameState, id: string, targets: readonly Square[]): string | null {
  const side = state.napkins!.side;
  const one = targets.length === 1 ? state.pieces.get(targets[0]) : undefined;
  switch (id) {
    case MATCH_NAPKINS.pepTalk:
      return one && one.color === side && one.type === 'pawn' ? null : 'Pick one of your pawns.';
    case MATCH_NAPKINS.shoelaceTie:
      return one && one.color !== side && !isKing(one) ? null : 'Pick an enemy piece that is not the King.';
    case MATCH_NAPKINS.umbrella:
      if (!one || one.color !== side || isKing(one)) return 'Pick one of your pieces that is not the King.';
      // Only a piece under attack right now, by an enemy piece the player can see.
      return attackedInView(state, one) ? null : 'Pick one of your pieces that is under attack.';
    case MATCH_NAPKINS.fogLifter: {
      if (targets.length) return 'Fog Lifter takes no target.';
      // A boss's fog is a boss effect: no Napkin changes it.
      if (state.napkins!.boss) return 'Not in a boss fight.';
      const fogged = getVisibleSquares(state, side) !== null || getHiddenPieceIds(state, side).size > 0;
      return fogged ? null : 'Nothing is hidden.';
    }
    case MATCH_NAPKINS.stageWhisper:
      if (targets.length) return 'Stage Whisper takes no target.';
      // The bot's reply is worked out on the real board, and a boss's plan is a boss effect.
      if (state.napkins!.boss) return 'Not in a boss fight.';
      return somethingHidden(state, side) ? 'Not while something is hidden.' : null;
    case MATCH_NAPKINS.tidyUp:
      // Its check test runs on the real board, and its targets would show hazards in the fog.
      if (somethingHidden(state, side)) return 'Not while something is hidden.';
      return targets.length === 1 && onBoard(state, targets[0]) ? tidyError(state, targets[0]) : 'Pick a hazard square.';
    case MATCH_NAPKINS.freshInk:
      return one && one.color === side && coolestAbility(one) ? null : 'Pick one of your pieces with a card on cooldown.';
    default: {
      if (!USES_MOVE.has(id) && !KEEPS_MOVE.has(id)) return 'That Napkin is not played in a match.';
      const change = boardNapkin(state, id, targets);
      return typeof change === 'string' ? change : null;
    }
  }
}

/** Fresh Ink: the card on this piece with the most turns of cooldown left, or null. */
function coolestAbility(piece: Piece): string | null {
  const waiting = Object.entries(piece.abilityCooldowns ?? {}).filter(([, left]) => left > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return waiting[0]?.[0] ?? null;
}

/** True for a square of this board written the one way the engine writes it. */
function onBoard(state: GameState, sq: Square | undefined): sq is Square {
  return typeof sq === 'string' && squareAt(boardShape(state), fileIndex(sq), rankIndex(sq)) === sq;
}

/** Fog or hidden pieces in Viktor's view: board Napkins would give them away, so they wait. */
function somethingHidden(state: GameState, side: Color): boolean {
  return getVisibleSquares(state, side) !== null || getHiddenPieceIds(state, side).size > 0;
}

/**
 * A square a Napkin may put a piece on: on the board, empty, and plain, as for
 * Respawn (no void, wall, statue, portal, water, ice, vent or tile effect). A
 * pawn never lands on a back rank or its own start rank (no second double step).
 */
function canLand(state: GameState, piece: Pick<Piece, 'type' | 'color'>, sq: Square | null, startRankOk = false): sq is Square {
  if (!sq || !onBoard(state, sq) || state.pieces.has(sq)) return false;
  const tile = state.tiles.get(sq);
  if (tile && (tile.isVoid || tile.isClosed || tile.barrier || tile.statue || tile.portal || tile.tide || tile.ice || tile.isVent || tile.ventOpen || tile.effects.length > 0)) return false;
  if (piece.type === 'pawn') {
    const r = rankIndex(sq);
    const shape = boardShape(state);
    if (r === 0 || r === lastRankIndex(shape) || (!startRankOk && r === pawnStartRankIndex(shape, piece.color))) return false;
  }
  return true;
}

/** A piece a Napkin may move: one the rules let move now (not held by Gerald, frozen, swamped, a boss or a House Rule). */
function canMoveNow(state: GameState, piece: Piece): boolean {
  return getLegalMovesForPiece(state, piece).some(to => validateMove(state, { ...buildMove(state, piece.square, to), playerColor: piece.color }).valid);
}

function step(state: GameState, sq: Square, df: number, dr: number): Square | null {
  return squareAt(boardShape(state), fileIndex(sq) + df, rankIndex(sq) + dr);
}

/**
 * The board after a Napkin that uses the move (before the turn passes), or why
 * not. Never a King, never leaves Viktor in check, never gives check by itself.
 */
function boardNapkin(state: GameState, id: string, targets: readonly Square[]): GameState | string {
  const side = state.napkins!.side;
  const enemy: Color = side === 'white' ? 'black' : 'white';
  const own = (sq: Square | undefined) => {
    const p = sq ? state.pieces.get(sq) : undefined;
    return p && p.color === side && !isKing(p) ? p : undefined;
  };
  if ((id === MATCH_NAPKINS.sidestep || id === MATCH_NAPKINS.pogoStick || id === MATCH_NAPKINS.pocketPawn || id === MATCH_NAPKINS.quickSwap || id === MATCH_NAPKINS.promotionSlip || id === MATCH_NAPKINS.doubleEspresso || id === MATCH_NAPKINS.backFromLunch) && somethingHidden(state, side)) return 'Not while something is hidden.';
  if (id === MATCH_NAPKINS.backFromLunch && state.napkins!.boss) return 'Not in a boss fight.';
  // Promotion Slip names the new piece after its square: N (Knight) or B (Bishop).
  const squares = id === MATCH_NAPKINS.promotionSlip ? targets.slice(0, 1) : targets;
  if (squares.some(sq => !onBoard(state, sq))) return 'Pick squares on the board.';
  const movable = (p: Piece | undefined) => (p && canMoveNow(state, p) ? p : undefined);
  const next = cloneState(state);
  const place = (piece: Piece, to: Square) => {
    next.pieces.delete(piece.square);
    next.pieces.set(to, { ...piece, square: to });
  };
  switch (id) {
    case MATCH_NAPKINS.sidestep: {
      const piece = movable(own(targets[0]));
      if (!piece || targets.length !== 2) return 'Pick one of your pieces that can move, then the square beside it.';
      if (!attackedInView(state, piece)) return 'Only a piece under attack can sidestep.';
      const to = targets[1];
      if (rankIndex(to) !== rankIndex(piece.square) || Math.abs(fileIndex(to) - fileIndex(piece.square)) !== 1 || !canLand(state, piece, to)) return 'Step one square left or right, onto an empty square.';
      place(piece, to);
      break;
    }
    case MATCH_NAPKINS.pogoStick: {
      const piece = movable(own(targets[0]));
      if (!piece || targets.length !== 2) return 'Pick one of your pieces that can move, then where it lands.';
      const df = fileIndex(targets[1]) - fileIndex(piece.square);
      const dr = rankIndex(targets[1]) - rankIndex(piece.square);
      const straight = (Math.abs(df) === 2 || df === 0) && (Math.abs(dr) === 2 || dr === 0) && (df !== 0 || dr !== 0);
      const over = straight ? step(state, piece.square, df / 2, dr / 2) : null;
      if (!over || !state.pieces.has(over)) return 'Jump over a piece next to it, in a straight line.';
      if (!canLand(state, piece, targets[1])) return 'Land on the empty square just beyond it.';
      place(piece, targets[1]);
      break;
    }
    case MATCH_NAPKINS.quickSwap: {
      const a = movable(own(targets[0]));
      const b = movable(own(targets[1]));
      if (!a || !b || targets.length !== 2 || a === b) return 'Pick two of your pieces next to each other that can both move.';
      // Straight neighbours only: up, down, left or right, never diagonal.
      if (Math.abs(fileIndex(a.square) - fileIndex(b.square)) + Math.abs(rankIndex(a.square) - rankIndex(b.square)) !== 1) return 'Pick two of your pieces side by side or one above the other.';
      next.pieces.delete(a.square);
      next.pieces.delete(b.square);
      if (!canLand(next, a, b.square) || !canLand(next, b, a.square)) return 'A pawn cannot go to a back rank or its start rank.';
      next.pieces.set(b.square, { ...a, square: b.square });
      next.pieces.set(a.square, { ...b, square: a.square });
      break;
    }
    case MATCH_NAPKINS.pocketPawn: {
      const sq = targets[0];
      const second = side === 'white' ? 1 : lastRankIndex(boardShape(state)) - 1;
      if (targets.length !== 1 || !sq || rankIndex(sq) !== second || !canLand(state, { type: 'pawn', color: side }, sq, true)) return 'Pick an empty square on your 2nd rank.';
      next.pieces.set(sq, { id: `napkin-pawn-${state.turnNumber}`, type: 'pawn', color: side, square: sq, cooldowns: {} } as Piece);
      break;
    }
    case MATCH_NAPKINS.doubleEspresso: {
      const pawn = movable(own(targets[0]));
      if (!pawn || pawn.type !== 'pawn' || targets.length !== 2) return 'Pick one of your pawns that can move, then its square ahead.';
      // With a tempo token (This Is Necessary) it would be three moves in one turn.
      if ((state.tempoTokens[side] ?? 0) > 0) return 'Not while you hold a tempo token.';
      const shape = boardShape(state);
      const dir = side === 'white' ? 1 : -1;
      const one = step(state, pawn.square, 0, dir);
      const two = rankIndex(pawn.square) === pawnStartRankIndex(shape, side) ? step(state, pawn.square, 0, 2 * dir) : null;
      const to = targets[1];
      const clear = to === one ? canLand(state, pawn, one, true) : to === two && canLand(state, pawn, one, true) && canLand(state, pawn, two, true);
      // canLand already refuses the last rank: no promotion.
      if (!clear) return 'Move the pawn forward onto an empty square. No capture, no promotion.';
      place(pawn, to);
      next.flags = { ...next.flags, halfMoveClock: 0 };
      break;
    }
    case MATCH_NAPKINS.backFromLunch: {
      const lost = [...state.moveHistory].reverse().map(r => r.pieceCaptured).find(p => p && p.color === side && (KNIGHTS.includes(p.type) || BISHOPS.includes(p.type)));
      if (!lost) return 'No knight or bishop of yours has been captured.';
      const home = side === 'white' ? 0 : lastRankIndex(boardShape(state));
      const files = KNIGHTS.includes(lost.type) ? [1, 6] : [2, 5];
      const homes = files.map(f => squareAt(boardShape(state), f, home)).filter((sq): sq is Square => sq !== null);
      // A bishop keeps its square colour.
      const shade = (sq: Square) => (fileIndex(sq) + rankIndex(sq)) % 2;
      const fits = BISHOPS.includes(lost.type) ? homes.filter(sq => shade(sq) === shade(lost.square)) : homes;
      const sq = targets[0];
      if (targets.length !== 1 || !fits.includes(sq) || !canLand(state, lost, sq)) return `Pick an empty home square for your ${lost.type}.`;
      // Moneyball keeps its own list of lost pieces: a piece already bought back is not back twice, and one back from lunch leaves the list.
      const money = state.modifierState[MONEYBALL] as Partial<Record<Color, { tokens: number; pool: string[] }>> | undefined;
      const ledger = money?.[side];
      if (ledger) {
        const at = ledger.pool.indexOf(lost.type);
        if (at < 0) return 'That piece is already back.';
        const pool = [...ledger.pool];
        pool.splice(at, 1);
        next.modifierState = { ...next.modifierState, [MONEYBALL]: { ...money, [side]: { ...ledger, pool } } };
      }
      // A fresh piece of the same kind: none of the old piece's marks come back with it.
      next.pieces.set(sq, { id: `napkin-lunch-${state.turnNumber}`, type: lost.type, color: side, square: sq, cooldowns: {} });
      break;
    }
    case MATCH_NAPKINS.promotionSlip: {
      const pawn = own(targets[0]);
      const into = (targets[1] as string) === 'N' ? 'knight' : (targets[1] as string) === 'B' ? 'bishop' : null;
      if (!pawn || pawn.type !== 'pawn' || targets.length !== 2 || !into) return 'Pick one of your pawns, then Knight or Bishop.';
      const sixth = side === 'white' ? rankIndex(pawn.square) >= 5 : rankIndex(pawn.square) <= lastRankIndex(boardShape(state)) - 5;
      if (!sixth) return 'Only a pawn on your 6th rank or beyond.';
      next.pieces.set(pawn.square, { ...pawn, type: into });
      next.flags = { ...next.flags, halfMoveClock: -1 };
      break;
    }
    default:
      return 'That Napkin is not played in a match.';
  }
  // A rook that leaves its corner can no longer castle, as after a move.
  const home = side === 'white' ? 0 : lastRankIndex(boardShape(state));
  const rights = { ...next.flags.castlingRights[side] };
  for (const sq of squares) {
    const p = state.pieces.get(sq);
    if (p?.type !== 'rook' || p.color !== side || rankIndex(sq) !== home) continue;
    if (fileIndex(sq) === 0) rights.queenSide = false;
    if (fileIndex(sq) === 7) rights.kingSide = false;
  }
  next.flags = { ...next.flags, castlingRights: { ...next.flags.castlingRights, [side]: rights } };
  // A pawn moved or added cannot go back: the 50-move count starts again (passTurn adds 1).
  if (USES_MOVE.has(id) && (squares.some(sq => state.pieces.get(sq)?.type === 'pawn') || id === MATCH_NAPKINS.pocketPawn)) next.flags = { ...next.flags, halfMoveClock: -1 };
  if (isInCheck(next, side)) return 'That would leave your King in check.';
  if (isInCheck(next, enemy)) return 'A Napkin never gives check.';
  // Double Espresso keeps the move: Viktor must still have one.
  if (KEEPS_MOVE.has(id) && !otherMoveExists(next, side, () => false)) return 'You would have no move left.';
  return next;
}

/** Plays a Match Napkin. Null when it cannot be played now or on these targets. */
export function playMatchNapkin(state: GameState, id: string, targets: readonly Square[]): GameState | null {
  if (napkinBlocker(state) || napkinTargetError(state, id, targets)) return null;
  const side = state.napkins!.side;
  const piece = targets.length ? state.pieces.get(targets[0]) : undefined;
  const spent = (s: GameState): GameState => {
    s.napkins = { ...state.napkins!, played: id };
    return s;
  };
  const event = (s: GameState, message: string, squares: readonly Square[]) =>
    appendGameEvent(s, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: napkinEventId(id), title: NAMES[id] ?? id, message, squares: [...squares], color: side });
  if (USES_MOVE.has(id)) {
    const board = boardNapkin(state, id, targets) as GameState;
    const messages: Record<string, string> = {
      [MATCH_NAPKINS.sidestep]: `The ${piece?.type} sidesteps to ${targets[1]}.`,
      [MATCH_NAPKINS.pogoStick]: `The ${piece?.type} jumps to ${targets[1]}.`,
      [MATCH_NAPKINS.quickSwap]: `Two pieces swap places: ${targets[0]} and ${targets[1]}.`,
      [MATCH_NAPKINS.pocketPawn]: `A new pawn appears on ${targets[0]}.`,
      [MATCH_NAPKINS.backFromLunch]: `Back from lunch: a piece returns to ${targets[0]}.`,
      [MATCH_NAPKINS.promotionSlip]: `The pawn on ${targets[0]} is promoted to a ${(targets[1] as string) === 'N' ? 'Knight' : 'Bishop'}.`,
    };
    // It uses the move: the turn passes, as after any move.
    // Promotion Slip's second target is the piece letter, not a square.
    return passTurn(event(spent(board), messages[id], id === MATCH_NAPKINS.promotionSlip ? targets.slice(0, 1) : targets));
  }
  if (KEEPS_MOVE.has(id)) {
    const board = boardNapkin(state, id, targets) as GameState;
    return event(spent(board), `An extra pawn step: ${targets[0]} to ${targets[1]}. Now make your move.`, targets);
  }
  if (id === MATCH_NAPKINS.tidyUp) {
    const next = spent(tidied(state, targets[0]));
    return event(next, `${targets[0]} is tidied up.`, targets);
  }
  if (id === MATCH_NAPKINS.freshInk) {
    const next = spent(cloneState(state));
    const card = coolestAbility(piece!)!;
    next.pieces.set(piece!.square, { ...piece!, abilityCooldowns: { ...piece!.abilityCooldowns, [card]: 0 } });
    return event(next, `The ${piece!.type} on ${targets[0]} may use its card again now.`, targets);
  }
  let effect: NapkinEffect;
  let message: string;
  switch (id) {
    case MATCH_NAPKINS.pepTalk:
      effect = { id, pieceId: piece!.id, at: state.turnNumber };
      message = `The ${targets[0]} pawn may move one extra square forward this move.`;
      break;
    case MATCH_NAPKINS.shoelaceTie:
      effect = { id, pieceId: piece!.id, at: state.turnNumber };
      message = `The ${piece!.type} on ${targets[0]} cannot move on its next turn.`;
      break;
    case MATCH_NAPKINS.umbrella:
      effect = { id, pieceId: piece!.id, at: state.turnNumber };
      message = `The ${piece!.type} on ${targets[0]} cannot be captured on the next move.`;
      break;
    case MATCH_NAPKINS.stageWhisper:
      effect = { id, at: state.turnNumber };
      message = 'You can see how the enemy plans to answer each move this turn.';
      break;
    default:
      effect = { id, at: state.turnNumber };
      message = 'Everything hidden is shown until your next turn.';
  }
  const next = cloneState(state);
  next.napkins = { ...state.napkins!, played: id, effects: [...state.napkins!.effects, effect] };
  return appendGameEvent(next, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: napkinEventId(id), title: NAMES[id] ?? id, message, squares: [...targets], color: side });
}

/**
 * Stage Whisper: true while the screen may show the enemy's planned reply to
 * each of Viktor's moves (the bot's principal line, worked out by the screen).
 */
export function stageWhisperOn(state: GameState): boolean {
  return Boolean(effectOf(state, MATCH_NAPKINS.stageWhisper)) && state.turn === state.napkins?.side;
}

/**
 * Tidy Up: why this square cannot be tidied, or null. Only a hazard a card made:
 * a Lava square (never in a boss fight, where Lava is the boss's) or a Dirt Hut
 * wall. Hidden hazards (mines, unused vents) are left alone, since picking one
 * would show where it is. Never if it would give check or leave Viktor in check.
 */
function tidyError(state: GameState, sq: Square): string | null {
  const tile = state.tiles.get(sq);
  const lava = tile?.effects.some(e => e.type === 'lava') && !state.napkins!.boss;
  const wall = tile?.barrier?.kind === 'wall' && tile.barrier.owner !== undefined;
  if (!lava && !wall) return state.napkins!.boss && tile?.effects.some(e => e.type === 'lava') ? "Not a boss's Lava." : 'Pick a Lava square or a wall a card made.';
  const after = tidied(state, sq);
  const side = state.napkins!.side;
  if (isInCheck(after, side)) return 'That would leave your King in check.';
  if (isInCheck(after, side === 'white' ? 'black' : 'white')) return 'A Napkin never gives check.';
  return null;
}

/** The board with the hazard on `sq` gone. In a boss fight Lava stays: it is the boss's. */
function tidied(state: GameState, sq: Square): GameState {
  const next = cloneState(state);
  if (next.tiles.get(sq)?.barrier?.kind === 'wall') clearBarrier(next, sq);
  const left = next.tiles.get(sq);
  if (!state.napkins?.boss && left?.effects.some(e => e.type === 'lava')) next.tiles.set(sq, { ...left, effects: left.effects.filter(e => e.type !== 'lava') });
  return next;
}

/** Fog Lifter: `viewer` sees everything right now. */
export function fogLifted(state: GameState, viewer: Color): boolean {
  return state.napkins?.side === viewer && Boolean(effectOf(state, MATCH_NAPKINS.fogLifter));
}

/**
 * Pep Talk: the chosen pawn's extra forward step. One square past its normal
 * reach (2, or 3 from its starting rank), every square on the way empty,
 * never onto its last rank.
 */
export function napkinMoves(state: GameState, piece: Piece): Square[] {
  const pep = effectOf(state, MATCH_NAPKINS.pepTalk);
  if (!pep || pep.pieceId !== piece.id || piece.type !== 'pawn') return [];
  const shape = boardShape(state);
  const dir = piece.color === 'white' ? 1 : -1;
  const reach = (rankIndex(piece.square) === pawnStartRankIndex(shape, piece.color) ? 2 : 1) + 1;
  const file = fileIndex(piece.square);
  let rank = rankIndex(piece.square);
  for (let step = 1; step <= reach; step++) {
    rank += dir;
    const sq = squareAt(shape, file, rank);
    if (!sq || state.pieces.has(sq) || state.tiles.get(sq)?.isVoid) return [];
  }
  const last = piece.color === 'white' ? lastRankIndex(shape) : 0;
  if (rank === last) return [];
  return [squareAt(shape, file, rank)!];
}

/** Whether `color` has a valid board move that `napkinStops` does not stop. Those are skipped before validating, so this never loops. */
function otherMoveExists(state: GameState, color: Color, napkinStops: (move: Move) => boolean): boolean {
  for (const piece of state.pieces.values()) {
    if (piece.color !== color) continue;
    for (const to of getLegalMovesForPiece(state, piece)) {
      const move: Move = { ...buildMove(state, piece.square, to), playerColor: color };
      if (!napkinStops(move) && validateMove(state, move).valid) return true;
    }
  }
  return false;
}

/** The hidden definition that carries Napkin effects through the move pipeline. */
export const napkinRulesDef: ModifierDefinition = {
  id: 'STORY-NAPKINS',
  name: 'Napkins',
  category: 'E',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',

  onTurnStart(state) {
    const n = state.napkins;
    if (!n || !n.effects.some(e => effectEnded(e, state, n.side))) return state;
    return { ...state, napkins: { ...n, effects: n.effects.filter(e => !effectEnded(e, state, n.side)) } };
  },

  onPreMoveValidate(state, move) {
    const n = state.napkins;
    if (!n || move.playerColor === n.side) return { blocked: false };
    // Neither ever helps make checkmate: both lapse while their side is in check.
    if (isInCheck(state, move.playerColor)) return { blocked: false };
    const tie = effectOf(state, MATCH_NAPKINS.shoelaceTie);
    // A tie never costs a whole turn: it lapses when the tied piece is the only one that can move.
    const tied = (m: Move) => Boolean(tie) && state.pieces.get(m.from)?.id === tie!.pieceId;
    const umbrella = effectOf(state, MATCH_NAPKINS.umbrella);
    // Every way a move can capture: the target square, en passant, or what an ability removes.
    const covered = (m: Move) => Boolean(umbrella) && capturedIds(state, m).includes(umbrella!.pieceId ?? '');
    if (!tied(move) && !covered(move)) return { blocked: false };
    // Neither ever costs a whole turn: they lapse when they would leave no other move.
    if (!otherMoveExists(state, move.playerColor, m => tied(m) || covered(m))) return { blocked: false };
    return { blocked: true, reason: tied(move) ? 'Its shoelaces are tied.' : 'It is under an umbrella.' };
  },
};

/**
 * True when an enemy piece attacks `piece` now, on the board as its side sees
 * it (N4 Umbrella, N5 Sidestep): hidden and fogged enemy pieces are taken off
 * (so they neither attack nor block), disguised ones count as the type they
 * show, and ghosts count as real. The answer never gives a hidden piece away.
 * Only normal moves count, not abilities that capture.
 */
export function attackedInView(state: GameState, piece: Piece): boolean {
  const side = piece.color;
  const hidden = getHiddenPieceIds(state, side);
  const visible = getVisibleSquares(state, side);
  const view = cloneState(state);
  for (const [sq, p] of state.pieces) {
    if (p.color === side) continue;
    if (hidden.has(p.id) || (visible && !visible.has(sq))) {
      view.pieces.delete(sq);
      continue;
    }
    view.pieces.set(sq, { ...p, type: getShownType(state, p, side), isGhost: false });
  }
  for (const enemy of view.pieces.values()) {
    if (enemy.color === side || isFrozen(view, enemy)) continue;
    if (pieceAttackSquares(view, enemy).includes(piece.square)) return true;
  }
  return false;
}
