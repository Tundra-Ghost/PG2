import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece, PieceType, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { affectsColor } from '../owner';
import { MODIFIER_IDS } from '../ids';
import { rulesVersion } from '../../engine/rulesVersions';

const ID = MODIFIER_IDS.moneyball;
const FILES = 'abcdefgh';
/** Most Mercenary Tokens a side can hold. */
export const MAX_TOKENS = 1;
/** Most drops a side may make in a game (rules version 2). After the last one, no more Tokens. */
export const MAX_DROPS = 2;
/** Drops land only on the owner's first three ranks. */
const HOME_RANKS: Record<Color, string> = { white: '123', black: '678' };

interface Ledger {
  tokens: number;
  /** Lost pieces that can be bought back, oldest first. */
  pool: PieceType[];
  /** Drops made so far (rules version 2 counts them; missing means none). */
  drops?: number;
}

/** True when this game caps drops at MAX_DROPS. Rules version 1 (before 8 Dec 2026) had no cap. */
function capped(state: GameState): boolean {
  return rulesVersion(state, ID) >= 2;
}

/** Drops `color` has left this game, or null when there is no cap (rules version 1). */
export function moneyballDropsLeft(state: GameState, color: Color): number | null {
  if (!capped(state)) return null;
  return Math.max(0, MAX_DROPS - (getMoneyballLedger(state, color).drops ?? 0));
}

const LETTER: Partial<Record<PieceType, string>> = {
  queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P', chancellor: 'C', archbishop: 'A', elephant: 'E', camel: 'L', nightrider: 'NN', egg: 'O', royal_guard: 'G', pigeon: 'H', cannon: 'Cn', grasshopper: 'Gh', bodyguard: 'Bg',
};

function ledgers(state: GameState): Partial<Record<Color, Ledger>> {
  return (state.modifierState[ID] as Partial<Record<Color, Ledger>> | undefined) ?? {};
}

export function getMoneyballLedger(state: GameState, color: Color): Ledger {
  return ledgers(state)[color] ?? { tokens: 0, pool: [] };
}

function opponent(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

function dropState(state: GameState, color: Color, type: PieceType, to: Square): GameState {
  const next = cloneState(state);
  next.pieces.set(to, {
    id: `moneyball-${color}-${type}-${state.moveHistory.length + 1}`,
    type,
    color,
    square: to,
    cooldowns: {},
  });
  return next;
}

/** Pool types that may land on `to`: empty, on the owner's first three ranks, no pawn on rank 1 or 8, no check. */
function dropChoices(state: GameState, color: Color, to: Square): PieceType[] {
  const ledger = getMoneyballLedger(state, color);
  if (ledger.tokens < 1 || !HOME_RANKS[color].includes(to[1]) || state.pieces.has(to) || state.tiles.get(to)?.isVoid) return [];
  const types = [...new Set(ledger.pool)];
  return types.filter(type => {
    if (type === 'pawn' && (to[1] === '1' || to[1] === '8')) return false;
    return !isInCheck(dropState(state, color, type, to), opponent(color));
  });
}

function allSquares(): Square[] {
  const result: Square[] = [];
  for (const f of FILES) for (let r = 1; r <= 8; r++) result.push(`${f}${r}` as Square);
  return result;
}

/**
 * MOD-E008: lost pieces earn Mercenary Tokens. The owner's King spends one
 * (it costs the turn) to drop a lost piece back onto an empty square in
 * its first three ranks. At most 2 drops a game; after the second, no more
 * Tokens (rules version 2; version 1 had no cap).
 */
export const moneyballDef: ModifierDefinition = {
  id: ID,
  name: 'Moneyball',
  category: 'E',
  pointCost: 6,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  ability: {
    label: 'Buy back',
    hint: 'Spend your Mercenary Token to drop a lost piece on an empty square in your first three ranks. It cannot give check. Costs your turn. 2 drops a game.',
    pieceTypes: ['king'],
    cooldown: 0,
    getTargets(state, king) {
      return allSquares().filter(sq => dropChoices(state, king.color, sq).length > 0);
    },
    getChoices(state, king, to) {
      return dropChoices(state, king.color, to);
    },
    status(state, king) {
      const left = moneyballDropsLeft(state, king.color);
      if (left === 0) return 'no drops left';
      const tokens = getMoneyballLedger(state, king.color).tokens;
      const text = `${tokens} token${tokens === 1 ? '' : 's'}`;
      return left === null ? text : `${text}, ${left} drop${left === 1 ? '' : 's'} left`;
    },
    apply(state, move) {
      const color = move.playerColor;
      const type = move.dropType ?? dropChoices(state, color, move.to)[0];
      const ledger = getMoneyballLedger(state, color);
      const pool = [...ledger.pool];
      pool.splice(pool.indexOf(type), 1);
      const next = dropState(state, color, type, move.to);
      const drops = (ledger.drops ?? 0) + 1;
      const last = capped(state) && drops >= MAX_DROPS;
      next.modifierState = {
        ...next.modifierState,
        [ID]: { ...ledgers(state), [color]: capped(state) ? { tokens: ledger.tokens - 1, pool, drops } : { tokens: ledger.tokens - 1, pool } },
      };
      return {
        state: appendGameEvent(next, {
          ply: state.moveHistory.length + 1,
          type: 'modifier',
          modifierId: ID,
          title: 'Moneyball',
          squares: [move.to],
          message: `The ${color} side buys back a ${type.replace('_', ' ')} on ${move.to}.${last ? ' That was its last drop: no more Mercenary Tokens this game.' : ''}`,
        }),
      };
    },
    notation(_state, move) {
      return `${LETTER[move.dropType ?? 'pawn'] ?? ''}@${move.to}`;
    },
  },

  onPreMoveValidate(state, move) {
    if (move.ability !== ID) return { blocked: false };
    const choices = dropChoices(state, move.playerColor, move.to);
    if (move.dropType ? choices.includes(move.dropType) : choices.length > 0) return { blocked: false };
    return { blocked: true, reason: 'That piece cannot be dropped there. Drops land in your first three ranks and may not give check.' };
  },

  onCapture(state, move, captured) {
    // Rules version 3: only a piece the enemy takes counts. A side that takes its own
    // piece (FOR THE EMPEROR's cannon) earns nothing.
    if (rulesVersion(state, ID) >= 3 && captured.color === move.playerColor) return state;
    return creditLostPiece(state, captured);
  },
};

/**
 * A lost piece for Moneyball: it goes on the buy-back list and earns its side a
 * Mercenary Token. Runs on every capture, and from the cards that take a piece
 * outside the move's own capture (a Berserker or Reject Queen extra capture, a
 * Pigeon hop), which count from rules version 3.
 */
export function creditLostPiece(state: GameState, captured: Piece): GameState {
  if (captured.type === 'king' || !affectsColor(state, ID, captured.color)) return state;
  const ledger = getMoneyballLedger(state, captured.color);
  // Both drops spent: no more Tokens (rules version 2). The lost piece still goes on the list,
  // which Napkins (Back From Lunch) read.
  const tokens = moneyballDropsLeft(state, captured.color) === 0 ? ledger.tokens : Math.min(MAX_TOKENS, ledger.tokens + 1);
  const next = cloneState(state);
  next.modifierState = {
    ...next.modifierState,
    [ID]: { ...ledgers(state), [captured.color]: { ...ledger, tokens, pool: [...ledger.pool, captured.type] } },
  };
  if (tokens === ledger.tokens) return next;
  return appendGameEvent(next, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: ID,
    title: 'Moneyball',
    // The token is the captured side's: its card fired, not the capturer's.
    color: captured.color,
    message: `A Mercenary Token for ${captured.color} (${tokens}/${MAX_TOKENS}).`,
  });
}

/**
 * Credits a piece another card took (a Berserker or Reject Queen extra capture, a Pigeon hop,
 * a vent jump), when `by`, the side whose piece took it, is the enemy. Rules versions 1 and 2
 * did not count these.
 */
export function creditExtraCapture(state: GameState, captured: Piece | undefined, by: Color): GameState {
  if (!captured || captured.color === by || rulesVersion(state, ID) < 3) return state;
  return creditLostPiece(state, captured);
}
