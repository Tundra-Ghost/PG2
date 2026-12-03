import type { Color, GameState } from './types';

/**
 * Match relics (docs/story/README.md section 5). A Story run brings Viktor's
 * relics into a match on `state.relics`. Each rule below is a small check in
 * the code it changes, so replays rebuild it from the same record:
 *
 * - The Bent Pawn: pawns promote on the 7th rank (2nd for Black). See isPromotionMove.
 * - Margaret's Feather: once per match, cancels one pigeon interference that
 *   would hit you: a Gerald landing, a flock landing or a pigeon hop that would
 *   capture your piece.
 * - Bottle of Glue: the first time each match a piece of yours would be frozen
 *   or held (Winter, Gerald, Freeze Tag), it is not.
 * - Oil Can: your Category C cooldowns of 5 or more are one turn shorter.
 */

/** Match relic ids. These match the story relic ids (story/relicIds.ts). */
export const MATCH_RELICS = {
  bentPawn: 'bent-pawn',
  margaretsFeather: 'margarets-feather',
  bottleOfGlue: 'bottle-of-glue',
  /** Read by the story boss: effects are announced two rounds ahead. */
  crayonOfTruth: 'crayon-of-truth',
  /** Tower 2: the same hook as the Crayon (boss effects one round earlier). */
  pocketWatch: 'pocket-watch',
  /** Tower 2: Category C cooldowns of 5 or more are one turn shorter (engine/abilities.ts). */
  oilCan: 'oil-can',
  /** Tower 3: the same hook as the Crayon (boss effects one round earlier). */
  almanac: 'almanac',
  /** Tower 3: the first time a piece would be stopped or slowed by terrain, it is not (Swamp and Tide; compost with the Groundskeeper). */
  wellingtonBoots: 'wellington-boots',
  /** Tower 4: the same hook as the Crayon (boss effects one round earlier). */
  lorgnette: 'lorgnette',
  /** Tower 4: in radial fog (It's Dark, Night Shift, night Treaties) you see 1 square further, like Cat Mode. */
  operaGlasses: 'opera-glasses',
  /** Tower 5: the same hook as the Crayon (boss effects one round earlier; the Flock's Motions two rounds ahead). */
  ballotBox: 'ballot-box',
} as const;

export type MatchRelicId = (typeof MATCH_RELICS)[keyof typeof MATCH_RELICS];

/** Event id for relic messages in the event log. */
export function relicEventId(id: string): string {
  return `RELIC-${id}`;
}

export function hasRelic(state: GameState, color: Color, id: string): boolean {
  return state.relics?.[color]?.includes(id) ?? false;
}

/** True if `color` holds the relic and has not used it this match. */
export function relicReady(state: GameState, color: Color, id: string): boolean {
  return hasRelic(state, color, id) && !(state.relicsUsed ?? []).includes(`${color}:${id}`);
}

/** Marks a once-per-match relic as used. Mutates `state`: call it on a clone. */
export function markRelicUsed(state: GameState, color: Color, id: string): void {
  state.relicsUsed = [...(state.relicsUsed ?? []), `${color}:${id}`];
}

/** Puts relics on a match before it starts. Unknown ids are kept but do nothing. */
export function withRelics(state: GameState, relics: Partial<Record<Color, readonly string[]>>): GameState {
  const white = [...(relics.white ?? [])];
  const black = [...(relics.black ?? [])];
  if (white.length === 0 && black.length === 0) return state;
  return { ...state, relics: { white, black } };
}

/** Wellington Boots: `color` may ignore terrain once this match. */
export function bootsReady(state: GameState, color: Color): boolean {
  return relicReady(state, color, MATCH_RELICS.wellingtonBoots);
}

