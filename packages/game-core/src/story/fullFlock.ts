import type { Color, GameState, Square } from '../engine/types';
import type { ModifierDefinition } from '../modifiers/types';
import { appendGameEvent, cloneState } from '../engine/gameLoop';
import { canHoldBarrier, cutsOffAKing, liftExpiredBarriers, placeBarriers } from '../engine/barriers';
import { getLegalMovesForPiece } from '../engine/moveGenerator';
import { prngPickIndex } from '../engine/prng';
import { getFlockPreview } from '../modifiers/definitions/the-birds';
import { moveRuleHooks, registerMoveRule } from '../modifiers/move-rules';
import { modifierRegistry } from '../modifiers/registry';

/**
 * Full Flock, the secret card (tower-5.md section 9). While Viktor's Madness
 * is 100, every Story match but a boss fight adds it to his side, outside his
 * loadout (StoryMatchSetup.viktorExtra). Every 8 rounds the flock descends: it
 * is announced one round ahead; then for 1 round it lands on a 2×2 block of
 * empty squares on ranks 3 to 6 (The Birds' rules: it never cuts a King off),
 * and a pigeon sits on one of Viktor's pieces, never the King, for his next
 * move. That piece still gives check, and core rule 4 applies (move rules).
 * Winning a match with it pays 10 extra Feathers (session.ts).
 */

export const FULL_FLOCK_ID = 'STORY-full-flock';
/** Extra Feathers for a match won while Full Flock is active. */
export const FULL_FLOCK_FEATHERS = 10;
/** Rounds between descents: announced on round 8, 16, ...; lands on 9, 17, ... */
export const FULL_FLOCK_EVERY = 8;

export interface FullFlockState {
  /** The block announced for the next landing. */
  preview: Square[];
  /** The piece a pigeon will sit on, or sits on now. */
  heldId: string | null;
  /** The pigeon sits now, until the owner's next move. */
  holding: boolean;
  tick: number;
}

const FILES = 'abcdefgh';
const BLOCKS: Square[][] = (() => {
  const out: Square[][] = [];
  for (let f = 0; f < 7; f++) for (let r = 3; r <= 5; r++) out.push([`${FILES[f]}${r}`, `${FILES[f + 1]}${r}`, `${FILES[f]}${r + 1}`, `${FILES[f + 1]}${r + 1}`] as Square[]);
  return out;
})();

export function getFullFlockState(state: GameState): FullFlockState | null {
  return (state.modifierState[FULL_FLOCK_ID] as FullFlockState | undefined) ?? null;
}

function owner(state: GameState): Color | null {
  return state.activeModifiers.find(m => m.id === FULL_FLOCK_ID)?.sourceColor ?? null;
}

const open = (state: GameState, block: Square[]) => block.every(sq => canHoldBarrier(state, sq) && !getFlockPreview(state).includes(sq)) && !cutsOffAKing(state, block);

function turnStart(state: GameState): GameState {
  const color = owner(state);
  const prev = getFullFlockState(state) ?? { preview: [], heldId: null, holding: false, tick: 0 };
  if (!color || state.status !== 'active' || state.turn !== color || prev.tick === state.turnNumber) return state;
  const ply = state.moveHistory.length + 1;
  let next = cloneState(state);
  const s: FullFlockState = { ...prev, tick: state.turnNumber };
  const lifted = liftExpiredBarriers(next, 'flock');
  next = lifted.state;
  const round = next.flags.fullMoveNumber;
  if (round % FULL_FLOCK_EVERY === 0) {
    const blocks = BLOCKS.filter(b => open(next, b));
    const pieces = [...next.pieces.values()].filter(p => p.color === color && p.type !== 'king' && !p.isRealKing && getLegalMovesForPiece(next, p).length > 0);
    let block: Square[] = [];
    if (blocks.length) {
      const [i, prng] = prngPickIndex(next.prngState, blocks.length);
      next.prngState = prng;
      block = blocks[i];
    }
    let heldId: string | null = null;
    // Never the owner's only mover.
    if (pieces.length > 1) {
      const [j, prng] = prngPickIndex(next.prngState, pieces.length);
      next.prngState = prng;
      heldId = pieces[j].id;
    }
    s.preview = block;
    s.heldId = heldId;
    const held = heldId ? pieces.find(p => p.id === heldId) : undefined;
    next = appendGameEvent(next, {
      ply, type: 'modifier', modifierId: FULL_FLOCK_ID, title: 'Full Flock',
      message: `The flock gathers. Next round it lands${block.length ? ` on ${block[0]} to ${block[3]}` : ''}${held ? `, and a pigeon sits on your ${held.type} on ${held.square}` : ''}.`,
      squares: [...block, ...(held ? [held.square] : [])],
    });
  } else if (round % FULL_FLOCK_EVERY === 1 && round > 1 && (s.preview.length || s.heldId)) {
    const block = s.preview.length && open(next, s.preview) ? s.preview : [];
    if (block.length) placeBarriers(next, block, { kind: 'flock', until: next.turnNumber + 2 });
    const held = s.heldId ? [...next.pieces.values()].find(p => p.id === s.heldId) : undefined;
    s.preview = [];
    s.holding = Boolean(held);
    if (!held) s.heldId = null;
    next = appendGameEvent(next, {
      ply, type: 'modifier', modifierId: FULL_FLOCK_ID, title: 'Full Flock',
      message: `${block.length ? `The flock lands on ${block[0]} to ${block[3]} for 1 round.` : 'The flock finds nowhere to land.'}${held ? ` A pigeon sits on your ${held.type} on ${held.square}: it waits this move.` : ''}`,
      squares: [...block, ...(held ? [held.square] : [])],
    });
  }
  next.modifierState = { ...next.modifierState, [FULL_FLOCK_ID]: s };
  return next;
}

registerMoveRule(FULL_FLOCK_ID, (state, color) => {
  const s = getFullFlockState(state);
  if (!s?.holding || !s.heldId || color !== owner(state)) return null;
  const held = s.heldId;
  return { allows: (st, move) => st.pieces.get(move.from)?.id !== held, reason: 'Full Flock: a pigeon is sitting on that piece.', demand: false };
});

const rules = moveRuleHooks(FULL_FLOCK_ID);

export const fullFlockDef: ModifierDefinition = {
  id: FULL_FLOCK_ID,
  name: 'Full Flock',
  category: 'B',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',
  onTurnStart: turnStart,
  onPreMoveValidate: rules.onPreMoveValidate,
  blocksPass: rules.blocksPass,
  onPostMove(state, move) {
    const s = getFullFlockState(state);
    if (!s?.holding || move.playerColor !== owner(state)) return state;
    return { ...state, modifierState: { ...state.modifierState, [FULL_FLOCK_ID]: { ...s, holding: false, heldId: null } } };
  },
};

modifierRegistry.registerHidden(fullFlockDef);
