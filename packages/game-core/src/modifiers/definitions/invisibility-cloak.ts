import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece } from '../../engine/types';
import { cloneState, revealHiddenPieces } from '../../engine/gameLoop';
import { prngPickIndex } from '../../engine/prng';
import { MODIFIER_IDS } from '../ids';
import { activatingCovers, activatingKey, keyColor } from '../owner';
import { trinketDelta } from '../../collection/trinkets';
import { roundNumber } from '../../engine/seats';

const ID = MODIFIER_IDS.invisibilityCloak;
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
}
/** Cloaks by owner: the colour in a normal game, the seat in 2v1 (both friends play white). */
type CloakState = Partial<Record<string, Cloak>>;

function cloaks(state: GameState): CloakState {
  return (state.modifierState[ID] as CloakState | undefined) ?? {};
}

/** Ids of `color`'s cloaked pieces (one per owner; both friends may have one in 2v1). */
function cloakedOf(state: GameState, color: Color): string[] {
  return Object.entries(cloaks(state)).filter(([key, cloak]) => cloak && keyColor(key) === color).map(([, cloak]) => cloak!.pieceId);
}

/** Id of `color`'s cloaked piece, while it is still cloaked. In 2v1, the first of the friends'. */
export function getCloakedPiece(state: GameState, color: Color): string | null {
  return cloakedOf(state, color)[0] ?? null;
}

function dropCloaks(state: GameState, ids: string[]): GameState {
  const current = cloaks(state);
  const rest: CloakState = { ...current };
  for (const key of Object.keys(rest)) if (rest[key] && ids.includes(rest[key]!.pieceId)) delete rest[key];
  if (Object.keys(rest).length === Object.keys(current).length) return state;
  const next = cloneState(state);
  next.modifierState = { ...next.modifierState, [ID]: rest };
  return next;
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
      if (candidates.length === 0) continue;
      const [idx, prng] = prngPickIndex(next.prngState, candidates.length);
      next.prngState = prng;
      // Ten rounds: 20 moves in a normal game, 10 cycles in 2v1.
      const rounds = CLOAK_PLIES / 2 + trinketDelta(next, color, ID, 'cloakRounds');
      const cloak: Cloak = state.seats
        ? { pieceId: candidates[idx].id, untilRound: roundNumber(next) + rounds }
        : { pieceId: candidates[idx].id, until: next.turnNumber + rounds * 2 };
      next.modifierState = { ...next.modifierState, [ID]: { ...cloaks(next), [owner]: cloak } satisfies CloakState };
    }
    return next;
  },

  // Online: the opponent never learns which piece wears the cloak.
  redactState(state, viewer) {
    const own = Object.fromEntries(Object.entries(cloaks(state)).filter(([key]) => keyColor(key) === viewer));
    return Object.keys(own).length > 0 ? own : undefined;
  },

  getHiddenPieces(state) {
    return [...cloakedOf(state, 'white'), ...cloakedOf(state, 'black')];
  },

  revealPieces(state, pieceIds) {
    return dropCloaks(state, pieceIds);
  },

  onTurnStart(state) {
    const expired = Object.values(cloaks(state)).filter(cloak => cloak && (cloak.untilRound !== undefined ? roundNumber(state) >= cloak.untilRound : state.turnNumber >= (cloak.until ?? 0))).map(cloak => cloak!.pieceId);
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
