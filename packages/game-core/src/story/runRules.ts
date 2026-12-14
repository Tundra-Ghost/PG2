/**
 * Rule versions a Story run carries (npcQuirks, npcLoadouts, offerRules, stalemateRematch).
 * Kept apart from `session.ts` so the menu can read them without the Story code.
 */

/** RunRecord.npcQuirks values (see there). */
export type NpcQuirkRules = 1 | 2;

/** RunRecord.npcQuirks for new runs: today's named-opponent Quirks. */
export const NPC_QUIRK_RULES: NpcQuirkRules = 2;

/** True for an npcQuirks value this build knows. */
export function isNpcQuirkRules(value: unknown): value is NpcQuirkRules {
  return value === 1 || value === 2;
}

/** RunRecord.npcLoadouts values: 1 is the 8 Dec 2026 loadouts, 2 the loadouts after the Phase 2 costs, 3 the loadouts without Ctrl+Z. */
export type NpcLoadoutRules = 1 | 2 | 3;

/** RunRecord.npcLoadouts for new runs: named opponents bring today's loadouts. */
export const NPC_LOADOUT_RULES = 3;

/** True for an RunRecord.npcLoadouts value a run may carry. */
export function isNpcLoadoutRules(value: unknown): value is NpcLoadoutRules {
  return value === 1 || value === 2 || value === 3;
}

/** RunRecord.offerRules for runs whose offers avoid repeats. */
export const FRESH_OFFER_RULES = 2;
/** RunRecord.offerRules for runs whose Roost card shelf avoids repeats as well (#812). */
export const FRESH_ROOST_RULES = 3;
export type OfferRules = typeof FRESH_OFFER_RULES | typeof FRESH_ROOST_RULES;
/** The offer rules a new run gets. */
export const OFFER_RULES: OfferRules = FRESH_ROOST_RULES;
/** True for an offerRules value this game-core knows. */
export function isOfferRules(value: unknown): value is OfferRules {
  return value === FRESH_OFFER_RULES || value === FRESH_ROOST_RULES;
}

/** RunRecord.stalemateRematch for runs whose stalemates are played again. */
export const STALEMATE_REMATCH_RULES = 1;

/** RunRecord.teachingLinks for Tower 1 teaching maps whose paths never cross (#1064). */
export const TEACHING_LINKS_RULES = 2;

/** Rematches after a stalemate, per match; the next stalemate counts as a draw. */
export const STALEMATE_REMATCHES = 2;
