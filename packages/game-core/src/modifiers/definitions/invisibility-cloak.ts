import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece } from '../../engine/types';
import { cloneState, revealHiddenPieces } from '../../engine/gameLoop';
import { prngPickIndex } from '../../engine/prng';
import { MODIFIER_IDS } from '../ids';
import { activatingCovers, activatingKey, keyColor } from '../owner';
import { trinketDelta } from '../../collection/trinkets';
import { quirkChoice, quirkOf, quirkValue } from '../../collection/quirks';
import { roundNumber } from '../../engine/seats';

const ID = MODIFIER_IDS.invisibilityCloak;

/** Quirks (docs/design/modifier-upgrades.md 5.5), for the cloak's owner. */
export const CLOAK_QUIRKS = {
  tailorsChoice: 'quirk:cloak_tailors_choice',
  twoCloaks: 'quirk:cloak_two',
} as const;
/** The cloak lasts the first 10 rounds. */
export const CLOAK_PLIES = 20;
/** Pieces the cloak is picked from. Pawns, Queens and Kings are left out. */
const CLOAKABLE = new Set<Piece['type']>(['knight', 'bishop', 'rook', 'elephant', 'camel', 'nightrider', 'chancellor', 'archbishop', 'cannon', 'grasshopper', 'pigeon']);

interface Cloak {
  pieceId: string;
  /** Hidden while turnNumber is below this (normal game). */
  until?: number;
  /** 2v1: hidden while the cycle number is below this, so a friend going out does not stretch it. */
  untilRound?: number;
  /** Two Cloaks: any move of the piece shows it. */
  breaksOnMove?: boolean;
  /**
   * Tailor's Choice: the pieces the owner could pick, with their squares when the
   * cloak went on. The pick step reads them; only the owner is ever sent them.
   */
  options?: TailorOption[];
}

/** A piece Tailor's Choice can cloak: its id and its square when the cloak went on (the choice names the square). */
export interface TailorOption {
  pieceId: string;
  square: string;
}
/**
 * Cloaks by owner: the colour in a normal game, the seat in 2v1 (both friends
 * play white). Two Cloaks adds a second key, the owner's key plus `+2`.
 */
type CloakState = Partial<Record<string, Cloak>>;

/** The owner key a cloak key belongs to (Two Cloaks' second key is `<owner>+2`). */
function ownerKey(key: string): string {
  return key.split('+')[0];
}

function cloaks(state: GameState): Record<string, Cloak> {
  const raw = (state.modifierState[ID] as CloakState | undefined) ?? {};
  const out: Record<string, Cloak> = {};
  for (const [key, cloak] of Object.entries(raw)) if (cloak && typeof cloak === 'object' && !Array.isArray(cloak)) out[key] = cloak as Cloak;
  return out;
}

function withCloaks(state: GameState, next: Record<string, Cloak>): GameState {
  return { ...state, modifierState: { ...state.modifierState, [ID]: { ...next } satisfies CloakState } };
}

/** Ids of `color`'s cloaked pieces (one per owner, two with Two Cloaks; both friends may have one in 2v1). */
function cloakedOf(state: GameState, color: Color): string[] {
  return Object.entries(cloaks(state)).filter(([key]) => keyColor(ownerKey(key)) === color).map(([, cloak]) => cloak.pieceId);
}

/**
 * Tailor's Choice: the pieces `color` may pick to cloak, by square, as the pick
 * step shows them. Empty when `color` did not bring the Quirk, or once the cloak is gone.
 * Read it from a game built without the choice; the choice is the option's square.
 */
export function tailorsChoiceOptions(state: GameState, color: Color): TailorOption[] {
  if (quirkOf(state, ID, color) !== CLOAK_QUIRKS.tailorsChoice) return [];
  const own = Object.entries(cloaks(state)).find(([key]) => !key.includes('+') && keyColor(key) === color)?.[1];
  return own?.options ? [...own.options] : [];
}

/**
 * The start without `color`'s Tailor's Choice cloak, for the opponent's view while
 * `color` still chooses. A piece hidden now and shown after the choice would tell
 * the opponent which piece changed.
 */
export function withoutTailorsCloak(state: GameState, color: Color): GameState {
  if (quirkOf(state, ID, color) !== CLOAK_QUIRKS.tailorsChoice) return state;
  const rest = Object.fromEntries(Object.entries(cloaks(state)).filter(([key]) => key.includes('+') || keyColor(key) !== color));
  return withCloaks(state, rest);
}

/** Id of `color`'s cloaked piece, while it is still cloaked. In 2v1, the first of the friends'. */
export function getCloakedPiece(state: GameState, color: Color): string | null {
  return cloakedOf(state, color)[0] ?? null;
}

function dropCloaks(state: GameState, ids: string[]): GameState {
  const current = cloaks(state);
  const rest: Record<string, Cloak> = { ...current };
  for (const key of Object.keys(rest)) if (ids.includes(rest[key].pieceId)) delete rest[key];
  if (Object.keys(rest).length === Object.keys(current).length) return state;
  return withCloaks(cloneState(state), rest);
}

/**
 * MOD-D009: one of the owner's pieces is hidden from the opponent for the
 * first 10 rounds. It shows when it captures, gives check (engine), or an
 * enemy move bumps into it (engine/visibility.ts).
 */
export const invisibilityCloakDef: ModifierDefinition = {
  id: ID,
  name: 'Invisibility Cloak',
  category: 'D',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    // One owner key per drafting seat (2v1) or colour; both colours with no draft source.
    const key = activatingKey(state, ID);
    const keys: string[] = key ? [key] : ['white', 'black'];
    let next = cloneState(state);
    for (const owner of keys) {
      const color = keyColor(owner);
      // 2v1: the drafting friend's own army only, never the partner's.
      const own = [...next.pieces.values()].filter(p => p.color === color && !p.isGhost && !p.isRealKing && p.type !== 'king' && (!key || activatingCovers(state, ID, p)));
      const pool = own.filter(p => CLOAKABLE.has(p.type));
      // Squares, not ids: ids differ each time the start position is built.
      const candidates = (pool.length > 0 ? pool : own.filter(p => p.type !== 'egg')).sort((a, b) => a.square.localeCompare(b.square));
      const quirk = quirkOf(next, ID, color);
      const two = quirk === CLOAK_QUIRKS.twoCloaks;
      const tailor = quirk === CLOAK_QUIRKS.tailorsChoice;
      // Ten rounds: 20 moves in a normal game, 10 cycles in 2v1. Two Cloaks: 5, Tailor's Choice: 8. Trinkets and Quirks share one clamp.
      const rounds = (two || tailor ? quirkValue(quirk!, 'rounds') : CLOAK_PLIES / 2) + trinketDelta(next, color, ID, 'cloakRounds');
      const count = two ? quirkValue(quirk, 'pieces') : 1;
      const options: TailorOption[] | undefined = tailor ? candidates.map(p => ({ pieceId: p.id, square: p.square })) : undefined;
      // Tailor's Choice: the square the owner picked before the board was shown. A square
      // that holds no candidate (an old or forged record) falls back to the seeded pick.
      const chosen = tailor ? candidates.find(p => p.square === quirkChoice(next, color, quirk!)) : undefined;
      for (let n = 0; n < count && candidates.length > 0; n++) {
        // The draw is made even when the owner chose, so the rest of the game's randomness never depends on the choice.
        const [idx, prng] = prngPickIndex(next.prngState, candidates.length);
        next.prngState = prng;
        const pieceId = chosen && n === 0 ? chosen.id : candidates.splice(idx, 1)[0].id;
        const cloak: Cloak = {
          pieceId,
          ...(state.seats ? { untilRound: roundNumber(next) + rounds } : { until: next.turnNumber + rounds * 2 }),
          ...(two ? { breaksOnMove: true } : {}),
          ...(options ? { options } : {}),
        };
        next = withCloaks(next, { ...cloaks(next), [n === 0 ? owner : `${owner}+${n + 1}`]: cloak });
      }
    }
    return next;
  },

  // Online: the opponent never learns which piece wears the cloak.
  redactState(state, viewer) {
    const own: CloakState = Object.fromEntries(Object.entries(cloaks(state)).filter(([key]) => keyColor(ownerKey(key)) === viewer));
    return Object.keys(own).length > 0 ? own : undefined;
  },

  getHiddenPieces(state) {
    return [...cloakedOf(state, 'white'), ...cloakedOf(state, 'black')];
  },

  revealPieces(state, pieceIds) {
    return dropCloaks(state, pieceIds);
  },

  onPostMove(state, move) {
    if (move.ability) return state;
    // The piece that moved, or the rook when it castles (it ends on the f- or d-file of its home rank).
    const movers = [state.pieces.get(move.to)];
    if (move.isCastle) movers.push(state.pieces.get(`${move.isCastle === 'kingside' ? 'f' : 'd'}${move.to.slice(1)}` as typeof move.to));
    const entry = Object.entries(cloaks(state)).find(([, cloak]) => movers.some(p => p?.id === cloak.pieceId));
    if (!entry) return state;
    const [, cloak] = entry;
    const piece = movers.find(p => p?.id === cloak.pieceId)!;
    // Two Cloaks: any move of a cloaked piece shows it.
    if (cloak.breaksOnMove) return dropCloaks(revealHiddenPieces(state, [piece.id], 'Two Cloaks: it moves, and the cloak drops.'), [piece.id]);
    return state;
  },

  onTurnStart(state) {
    const expired = Object.values(cloaks(state)).filter(cloak => cloak.untilRound !== undefined ? roundNumber(state) >= cloak.untilRound : state.turnNumber >= (cloak.until ?? 0)).map(cloak => cloak.pieceId);
    if (expired.length === 0) return state;
    const onBoard = expired.filter(id => [...state.pieces.values()].some(p => p.id === id));
    return dropCloaks(revealHiddenPieces(state, onBoard, 'The cloak wears off.'), expired);
  },

  onCapture(state, move, captured) {
    let next = dropCloaks(state, [captured.id]);
    const capturer = next.pieces.get(move.to);
    if (capturer && cloakedOf(next, capturer.color).includes(capturer.id)) {
      next = revealHiddenPieces(next, [capturer.id], 'It captures.');
    }
    return next;
  },

  onPromotion(state, move) {
    const piece = state.pieces.get(move.to);
    if (!piece || !cloakedOf(state, piece.color).includes(piece.id)) return state;
    return revealHiddenPieces(state, [piece.id], 'It promotes.');
  },
};
