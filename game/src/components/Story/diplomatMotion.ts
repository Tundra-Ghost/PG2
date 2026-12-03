import { useRef } from 'react';
import type { Color, GameState } from '@pigeon-chess/game-core';
import { avatarFor } from '../../characters';

/** A one-shot motion on a banner portrait. The key changes each time it should play again. */
export interface PortraitMotion {
  kind: 'bow' | 'unmask';
  key: string;
}

export interface DiplomatPortrait {
  src: string | null;
  motion: PortraitMotion | null;
}

/** What the portrait remembers between renders. */
export interface PortraitMemory {
  /** The match this memory belongs to. A new match starts fresh. */
  matchId: string | null;
  masks: number | null;
  unmaskedAt: string | null;
}

type Moment = Pick<GameState, 'id' | 'status' | 'turn'> & { flags: Pick<GameState['flags'], 'fullMoveNumber'> };

const forget = (memory: PortraitMemory, matchId: string | null) => {
  memory.matchId = matchId;
  memory.masks = null;
  memory.unmaskedAt = null;
};

/**
 * One render of the Diplomat's portrait: the silver mask or the gold one, a
 * bow on each of their turns, and the reveal once, on the turn the silver mask
 * came off. Pure, so it is easy to test; `memory` is updated in place.
 */
export function diplomatPortraitStep(memory: PortraitMemory, state: Moment, botSide: Color, view: { masks: 1 | 2 } | null): DiplomatPortrait | null {
  if (!view) {
    forget(memory, null);
    return null;
  }
  if (memory.matchId !== state.id) forget(memory, state.id);
  const moment = `${state.flags.fullMoveNumber}-${state.turn}`;
  if (memory.masks === 1 && view.masks === 2) memory.unmaskedAt = moment;
  if (view.masks === 1) memory.unmaskedAt = null;
  memory.masks = view.masks;
  const src = avatarFor(view.masks === 2 ? 'diplomat-unmasked' : 'diplomat');
  if (memory.unmaskedAt === moment) return { src, motion: { kind: 'unmask', key: `unmask-${moment}` } };
  if (state.status === 'active' && state.turn === botSide) return { src, motion: { kind: 'bow', key: `bow-${moment}` } };
  return { src, motion: null };
}

/**
 * The Diplomat's portrait in a match (tower-4.md section 9): a short bow
 * before each of their moves, and the silver mask coming off when the Final
 * Offer is refused (the gold mask underneath). Looks only; it never waits
 * for anything, and CSS turns the motion off with Reduce Motion.
 */
export function useDiplomatPortrait(
  state: GameState,
  botSide: Color,
  /** The Diplomat's view (`getDiplomatView`), or null outside their fight. Passed in so the menu bundle never loads game rules. */
  view: { masks: 1 | 2 } | null,
): DiplomatPortrait | null {
  const memory = useRef<PortraitMemory>({ matchId: null, masks: null, unmaskedAt: null });
  return diplomatPortraitStep(memory.current, state, botSide, view);
}
