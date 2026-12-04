import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece } from '../../engine/types';
import { cloneState, revealHiddenPieces } from '../../engine/gameLoop';
import { prngPickIndex } from '../../engine/prng';
import { MODIFIER_IDS } from '../ids';
import { activatingCovers, activatingKey, keyColor } from '../owner';
import { trinketDelta } from '../../collection/trinkets';
import { quirkOf, quirkValue } from '../../collection/quirks';
import { roundNumber } from '../../engine/seats';
import { ownMovesMade } from '../../engine/ownMoves';

const ID = MODIFIER_IDS.invisibilityCloak;

/** Quirks (docs/design/modifier-upgrades.md 5.5), for the cloak's owner. */
export const CLOAK_QUIRKS = {
  tailorsChoice: 'quirk:cloak_tailors_choice',
  shortCloak: 'quirk:cloak_short',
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
  /** Short Cloak, Long Shadow: its first move is not named in the opponent's log. Cleared once it has moved. */
  quietFirst?: boolean;
  /** Tailor's Choice: ids the owner may move the cloak to before their first move. Only the owner is sent this. */
  choices?: string[];
}
/**
 * Cloaks by owner: the colour in a normal game, the seat in 2v1 (both friends
 * play white). Two Cloaks adds a second key, the owner's key plus `+2`.
 * `quiet` lists moves (by index in moveHistory) the opponent's log does not name.
 */
type CloakState = Partial<Record<string, Cloak | number[]>>;

/** The owner key a cloak key belongs to (Two Cloaks' second key is `<owner>+2`). */
function ownerKey(key: string): string {
  return key.split('+')[0];
}

function cloaks(state: GameState): Record<string, Cloak> {
  const raw = (state.modifierState[ID] as CloakState | undefined) ?? {};
  const out: Record<string, Cloak> = {};
  for (const [key, cloak] of Object.entries(raw)) if (key !== 'quiet' && cloak && typeof cloak === 'object' && !Array.isArray(cloak)) out[key] = cloak as Cloak;
  return out;
}

function quietMoves(state: GameState): number[] {
  const quiet = (state.modifierState[ID] as CloakState | undefined)?.quiet;
  return Array.isArray(quiet) ? quiet.filter(n => typeof n === 'number') : [];
}

function withCloaks(state: GameState, next: Record<string, Cloak>, quiet = quietMoves(state)): GameState {
  return { ...state, modifierState: { ...state.modifierState, [ID]: { ...next, ...(quiet.length ? { quiet } : {}) } satisfies CloakState } };
}

/**
 * Short Cloak, Long Shadow: true when the move at this index in moveHistory is
 * a cloaked piece's first move, so `viewer`'s log leaves out "moves in the dark".
 */
export function isQuietCloakMove(state: GameState, index: number, viewer: Color): boolean {
  const record = state.moveHistory[index];
  return !!record && record.pieceMoved.color !== viewer && quietMoves(state).includes(index);
}

/** Ids of `color`'s cloaked pieces (one per owner, two with Two Cloaks; both friends may have one in 2v1). */
function cloakedOf(state: GameState, color: Color): string[] {
  return Object.entries(cloaks(state)).filter(([key]) => keyColor(ownerKey(key)) === color).map(([, cloak]) => cloak.pieceId);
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
      // The pool the owner may pick from with Tailor's Choice: the same pieces the seeded pick uses.
      const choices = tailor ? candidates.map(p => p.id) : [];
      // Ten rounds: 20 moves in a normal game, 10 cycles in 2v1. Two Cloaks: 5. Tailor's Choice: 8. Trinkets and Short Cloak share one clamp.
      const rounds = (two || tailor ? quirkValue(quirk!, 'rounds') : CLOAK_PLIES / 2) + trinketDelta(next, color, ID, 'cloakRounds');
      const count = two ? quirkValue(quirk, 'pieces') : 1;
      for (let n = 0; n < count && candidates.length > 0; n++) {
        const [idx, prng] = prngPickIndex(next.prngState, candidates.length);
        next.prngState = prng;
        const pieceId = candidates.splice(idx, 1)[0].id;
        const cloak: Cloak = {
          pieceId,
          ...(state.seats ? { untilRound: roundNumber(next) + rounds } : { until: next.turnNumber + rounds * 2 }),
          ...(two ? { breaksOnMove: true } : {}),
          ...(quirk === CLOAK_QUIRKS.shortCloak ? { quietFirst: true } : {}),
          // Tailor's Choice: the seeded pick stands unless the owner moves the cloak before their first move.
          ...(tailor ? { choices } : {}),
        };
        next = withCloaks(next, { ...cloaks(next), [n === 0 ? owner : `${owner}+${n + 1}`]: cloak });
      }
    }
    return next;
  },

  /**
   * Tailor's Choice (Quirk): before their first move, the owner may move the
   * cloak to another of the pieces the base card picks from. It does not use
   * the move and leaves no line in the feed, so the opponent learns nothing.
   * The seeded pick stands if the owner does not choose.
   */
  quirkAbility: {
    quirk: CLOAK_QUIRKS.tailorsChoice,
    label: "Tailor's Choice",
    hint: 'Before your first move: cloak this piece instead. Does not use your move.',
    pieceTypes: [...CLOAKABLE],
    cooldown: 0,
    startsCooldown: () => false,
    entersTarget: false,
    free: true,
    getTargets(state, piece) {
      const own = cloaks(state)[piece.color];
      if (!own?.choices || state.seats || ownMovesMade(state)[piece.color] > 0) return [];
      if (own.pieceId === piece.id || !own.choices.includes(piece.id)) return [];
      return [piece.square];
    },
    apply(state, move) {
      const piece = state.pieces.get(move.from)!;
      const all = cloaks(state);
      const own = all[move.playerColor];
      return { state: withCloaks(cloneState(state), { ...all, [move.playerColor]: { ...own, pieceId: piece.id } }) };
    },
    notation: () => "Tailor's Choice",
    confirmText: (state, move) => `Cloak the ${state.pieces.get(move.from)?.type.replace('_', ' ') ?? 'piece'} on ${move.from}?`,
  },

  // Online: the opponent never learns which piece wears the cloak.
  redactState(state, viewer) {
    const own: CloakState = Object.fromEntries(Object.entries(cloaks(state)).filter(([key]) => keyColor(ownerKey(key)) === viewer));
    // Quiet moves only say which move to leave unnamed: the opponent already saw a move happen there.
    const quiet = quietMoves(state);
    if (quiet.length) own.quiet = quiet;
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
    const [key, cloak] = entry;
    const piece = movers.find(p => p?.id === cloak.pieceId)!;
    // Two Cloaks: any move of a cloaked piece shows it.
    if (cloak.breaksOnMove) return dropCloaks(revealHiddenPieces(state, [piece.id], 'Two Cloaks: it moves, and the cloak drops.'), [piece.id]);
    // Short Cloak, Long Shadow: its first move is left out of the opponent's log.
    if (cloak.quietFirst) {
      const { quietFirst: _quiet, ...rest } = cloak;
      return withCloaks(cloneState(state), { ...cloaks(state), [key]: rest }, [...quietMoves(state), state.moveHistory.length]);
    }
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
