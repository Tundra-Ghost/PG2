import type { GameState } from './types';
import { MODIFIER_IDS } from '../modifiers/ids';

/**
 * Card rules versions (docs/replays.md). A replay is a seed and a list of
 * actions, played again through the engine. When a card's rules change, an
 * old game no longer replays under the new rules. So:
 *
 * 1. Each change that alters play is listed in RULE_CHANGES with the new version.
 * 2. The card keeps the old rule, behind `rulesVersion(state, card) < version`.
 * 3. A finished game's record keeps the versions it was played under
 *    (`MatchRecord.rules`, `StoryMatchProof.rules`, saved games), from `currentRules`.
 * 4. A replay passes them back in; `startReplayState` sets `state.rules` for any older one.
 *
 * Records from before versions existed have no `rules`: `rulesAt` works them out
 * from the time the game finished.
 */

export interface RuleChange {
  card: string;
  /** The version this change brings in. The first rules of every card are version 1. */
  version: number;
  /** When the change went live (ISO). Games finished before it used the older rules. */
  since: string;
  /** What changed, in plain words. */
  what: string;
}

export const RULE_CHANGES: readonly RuleChange[] = [
  {
    card: MODIFIER_IDS.youDied,
    version: 2,
    since: '2026-12-04T17:58:08Z',
    what: 'The random move comes every 12th move (was every 7th) and never leaves a piece to be taken for free when it can avoid it.',
  },
];

/** Card rules versions, by card id. Missing cards are on version 1. */
export type RulesVersions = Record<string, number>;

/** A card's current rules version. */
export function latestRulesVersion(card: string): number {
  let version = 1;
  for (const change of RULE_CHANGES) if (change.card === card && change.version > version) version = change.version;
  return version;
}

/** The rules version this game plays a card under. */
export function rulesVersion(state: Pick<GameState, 'rules'>, card: string): number {
  return state.rules?.[card] ?? latestRulesVersion(card);
}

/** The versions to record for a game with these cards: every card that has changed at least once. */
export function currentRules(cards: Iterable<string>): RulesVersions | undefined {
  const out: RulesVersions = {};
  for (const card of new Set(cards)) {
    const version = latestRulesVersion(card);
    if (version > 1) out[card] = version;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The versions a game with these cards plays under: today's, or the older ones a replayed game carries. */
export function gameRules(state: Pick<GameState, 'rules'>, cards: Iterable<string>): RulesVersions | undefined {
  const out = { ...(currentRules(cards) ?? {}), ...(state.rules ?? {}) };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The versions in force when a game with these cards finished, for a record with no versions. */
export function rulesAt(cards: Iterable<string>, finishedAt: string): RulesVersions | undefined {
  const at = Date.parse(finishedAt);
  if (!Number.isFinite(at)) return currentRules(cards);
  const out: RulesVersions = {};
  for (const card of new Set(cards)) {
    let version = 1;
    for (const change of RULE_CHANGES) if (change.card === card && Date.parse(change.since) <= at && change.version > version) version = change.version;
    if (version > 1 || latestRulesVersion(card) > 1) out[card] = version;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Only the versions older than the current ones: what a replayed state needs to carry. */
export function olderRules(rules: RulesVersions | undefined): RulesVersions | undefined {
  if (!rules) return undefined;
  const out: RulesVersions = {};
  for (const [card, version] of Object.entries(rules)) if (version < latestRulesVersion(card)) out[card] = version;
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * True for a well-formed versions map from a save or the network. A version newer
 * than this build knows is still well formed (a record from a newer build); pass
 * `known` to refuse it, as the server does for a Story proof.
 */
export function isRulesVersions(value: unknown, known = false): value is RulesVersions {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 40) return false;
  return entries.every(([card, version]) =>
    card.length <= 40 && typeof version === 'number' && Number.isInteger(version) && version >= 1 && version <= (known ? latestRulesVersion(card) : 1000));
}

/** True when this build knows every version in the map, so it can play the game. */
export function rulesKnown(rules: RulesVersions | undefined): boolean {
  return !rules || Object.entries(rules).every(([card, version]) => version <= latestRulesVersion(card));
}

/** The changes a game misses: cards it played under older rules, for a "played under older rules" note. */
export function olderRuleChanges(rules: RulesVersions | undefined): RuleChange[] {
  if (!rules) return [];
  return RULE_CHANGES.filter(change => (rules[change.card] ?? latestRulesVersion(change.card)) < change.version);
}
