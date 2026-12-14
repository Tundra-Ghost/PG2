/**
 * The small, rule-free parts of game-core that the menu needs: card text, ids and the clock.
 *
 * Importing `@pigeon-chess/game-core` itself pulls in the engine and every modifier, which is
 * most of the code. Menu-side files import from here instead, so the menu can load without
 * them (#243). Everything else loads with the game, see `gameRuntime.ts`.
 *
 * The modifier registry is empty until the game part has loaded. Code here must not depend
 * on it before then.
 */
export * from '../../packages/game-core/src/modifiers/data';
export * from '../../packages/game-core/src/modifiers/favorites';
export { MODIFIER_IDS } from '../../packages/game-core/src/modifiers/ids';
export { getDraftScope, isSharedDraftModifier } from '../../packages/game-core/src/modifiers/scope';
export { getModifierSummary } from '../../packages/game-core/src/modifiers/summaries';
export * from '../../packages/game-core/src/clock/clock';
export { runCosts, withCosts, type CardCosts } from '../../packages/game-core/src/story/costs';
export { LONG_MAP_RULES, TOWERS } from '../../packages/game-core/src/story/towers';
export { FRESH_OFFER_RULES, NPC_LOADOUT_RULES, NPC_QUIRK_RULES, STALEMATE_REMATCH_RULES, TEACHING_LINKS_RULES } from '../../packages/game-core/src/story/runRules';
export * from '../../packages/game-core/src/engine/streakView';

import { ALL_MODIFIERS } from '../../packages/game-core/src/modifiers/data';

/**
 * Modifiers you can play today: the ones the engine has built. A built card has its
 * `prototypeRules` written, so the menu can count them without the engine.
 * `gameCoreLite.test.ts` checks this matches the engine's registry.
 */
export const LIVE_MODIFIER_COUNT = ALL_MODIFIERS.filter(card => card.prototypeRules).length;
export * from '../../packages/game-core/src/achievements/index';
export * from '../../packages/game-core/src/replay/record';
export * from '../../packages/game-core/src/engine/rulesVersions';
export * from '../../packages/game-core/src/cosmetics/skins';
export * from '../../packages/game-core/src/collection/index';
export * from '../../packages/game-core/src/coach/save';
export * from '../../packages/game-core/src/coach/tour';
export * from '../../packages/game-core/src/coach/rewards';
export * from '../../packages/game-core/src/stats/labels';
export type { PlayerTotals, PersonalRecordKey, FirstKey, RecordEntry, WLD } from '../../packages/game-core/src/stats/totals';
export type { StatKind } from '../../packages/game-core/src/stats/line';
export * from '../../packages/game-core/src/stats/counters';
export { NAPKIN_TABLE, BUILT_NAPKINS, napkinDef, type NapkinDef } from '../../packages/game-core/src/story/napkins';
export { RARE_NAPKIN_UNLOCKS, rareNapkinUnlocks } from '../../packages/game-core/src/story/rareNapkins';
