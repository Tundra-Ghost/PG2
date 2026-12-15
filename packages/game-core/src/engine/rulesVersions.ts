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
  /**
   * When the change went live (ISO): its merge time, never later. Games finished before it
   * used the older rules. A time still ahead makes a game with no recorded versions replay
   * on the old rule first, so a test checks none is in the future.
   */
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
  {
    card: MODIFIER_IDS.ventTiles,
    version: 2,
    since: '2026-12-06T23:00:00Z',
    what: 'A used vent stays open and shown instead of becoming a shaft that blocks moves. Every non-king piece that moves onto it jumps.',
  },
  {
    card: MODIFIER_IDS.bandersnatch,
    version: 2,
    since: '2026-12-08T06:00:00Z',
    what: 'A move and its mirrored move count as one move for the 50-move rule. Before, the clock ran twice as fast, and games were drawn after about 45 moves in all.',
  },
  {
    card: MODIFIER_IDS.hopscotch,
    version: 2,
    since: '2026-12-08T06:00:00Z',
    what: 'The Grasshopper keeps its rook moves and can also hop.',
  },
  {
    card: MODIFIER_IDS.camouflage,
    version: 2,
    since: '2026-12-08T07:26:00Z',
    what: 'Only one of your pieces is hidden at a time, after 6 still moves, and a hidden piece shows when an enemy piece attacks it. Before, every piece that stood still for 4 moves hid, and attacks did not show it.',
  },
  {
    card: MODIFIER_IDS.threeKings,
    version: 2,
    since: '2026-12-08T07:19:00Z',
    what: 'The owner keeps their Queen and gets one Royal Guard on their third rank. Before, the Queen became a Guard and a second Guard was added.',
  },
  {
    card: MODIFIER_IDS.smallCouncil,
    version: 2,
    since: '2026-12-08T07:19:00Z',
    what: 'The owner keeps their bishops; only the knights go. 10 pawns: a full line on the third rank and 2 behind it on b and g. Before, knights and bishops went, for 12 pawns.',
  },
  {
    card: MODIFIER_IDS.slayQueen,
    version: 2,
    since: '2026-12-08T07:19:00Z',
    what: 'The Amazon\'s knight jump can no longer capture (or give check), and under fog she jumps only to squares she can see. Her queen moves capture as before.',
  },
  {
    card: MODIFIER_IDS.holyKnight,
    version: 2,
    since: '2026-12-08T07:19:00Z',
    what: 'The Archbishop\'s knight move lands only on an empty square: it never captures or gives check, and under fog it jumps only to squares it can see. Its bishop moves capture as before.',
  },
  {
    card: MODIFIER_IDS.berserker,
    version: 2,
    since: '2026-12-08T07:19:00Z',
    what: 'The extra capture never takes a King the rules protect, even when the first capture gave check. Before, it could take the enemy King.',
  },
  {
    card: MODIFIER_IDS.rubberBanding,
    version: 2,
    since: '2026-12-08T08:35:00Z',
    what: 'The lag comes every 12th move (was every 7th), and the piece never snaps back if that would leave one of the owner\'s pieces free to take when it would not be if the move stood; that lag is then skipped.',
  },
  {
    card: MODIFIER_IDS.moneyball,
    version: 2,
    since: '2026-12-08T08:35:00Z',
    what: 'At most 2 drops a game. After the second drop, no more Mercenary Tokens.',
  },
  {
    card: MODIFIER_IDS.didIDoThat,
    version: 2,
    since: '2026-12-08T08:35:00Z',
    what: 'The rook move lands only on an empty square: it can no longer capture.',
  },
  {
    card: MODIFIER_IDS.lunchBreak,
    version: 2,
    since: '2026-12-08T11:18:00Z',
    what: 'Only the rooks (and a Chancellor, Cannon or Grasshopper) go to lunch. The Queen keeps working. Before, the Queen went to lunch too.',
  },
  {
    card: MODIFIER_IDS.traitor,
    version: 2,
    since: '2026-12-08T11:18:00Z',
    what: 'The traitor is a knight, bishop or other light piece (never the Queen, a rook or the Bodyguard); a pawn only if none is left. Before, any non-king, non-pawn piece could be picked.',
  },
  {
    card: MODIFIER_IDS.mainCharacterSyndrome,
    version: 2,
    since: '2026-12-08T11:18:00Z',
    what: 'The Queen must move at least once every 3 of your moves (was every 4).',
  },
  {
    card: MODIFIER_IDS.chancellor,
    version: 2,
    since: '2026-12-08T10:43:00Z',
    what: 'The Chancellor\'s knight move lands only on an empty square: it never captures or gives check, and under fog it jumps only to squares it can see. Its rook moves capture as before.',
  },
  {
    card: MODIFIER_IDS.bulletTime,
    version: 2,
    since: '2026-12-08T10:43:00Z',
    what: '1 use a game (was 2). The Slow Motion Trinket still adds one.',
  },
  {
    card: MODIFIER_IDS.recalculating,
    version: 2,
    since: '2026-12-14T09:05:00Z',
    what: 'Picking a fake dot costs the turn (it passes). Before, the player chose again. In check the player still chooses again.',
  },
  {
    card: MODIFIER_IDS.cropCircles,
    version: 2,
    since: '2026-12-14T20:50:00Z',
    what: 'A Vent or portal jump never captures a piece inside an active circle: the jump jams instead. Before, a jump could take a piece in a circle.',
  },
  {
    card: MODIFIER_IDS.bandersnatch,
    version: 3,
    since: '2026-12-14T20:50:00Z',
    what: 'The mirrored move must be legal under every other card (Winter, the Swamp, Tide, Crop Circles and the rest). If not, there is no echo and the feed says so. Before, only normal piece movement was checked.',
  },
  {
    card: MODIFIER_IDS.noFlyZone,
    version: 2,
    since: '2026-12-14T20:50:00Z',
    what: 'An enemy ability is refused only when a piece it moves (its own, or one it pulls) lands on or crosses the line. Ranged shots, Sacrifice and other abilities that move nothing pass. Before, any enemy ability aimed at or across the line was refused.',
  },
  {
    card: MODIFIER_IDS.thisIsMySwamp,
    version: 2,
    since: '2026-12-14T20:50:00Z',
    what: 'Abilities that leave the piece where it is (FOR THE EMPEROR, Forgive Me, GET OVER HERE!) work from the Swamp at any range. Before, the 1-square rule counted the distance to the target.',
  },
  {
    card: MODIFIER_IDS.conscientiousObjector,
    version: 2,
    since: '2026-12-14T20:50:00Z',
    what: 'The pacifist attacks nothing: it never gives check and guards no square. Before, only its captures were blocked, so it could still check, mate and keep the enemy King away.',
  },
  {
    card: MODIFIER_IDS.traitor,
    version: 3,
    since: '2026-12-14T20:50:00Z',
    what: 'A traitor never defects into a check on the King it served: such a piece is not picked, and a warned one that would give check stays loyal while the search starts again. Before, a defection could check or mate the owner at the start of their turn.',
  },
  {
    card: MODIFIER_IDS.hatofulGambit,
    version: 2,
    since: '2026-12-14T20:50:00Z',
    what: 'A Pigeon hop never gives check. The Pigeon picks another square, or stays put if its announced square would give check. Before, a hop could check or even mate the side about to move.',
  },
  {
    card: MODIFIER_IDS.deathAndTaxes,
    version: 2,
    since: '2026-12-14T18:01:00Z',
    what: 'The tax ends en passant only when it takes the pawn that just stepped two squares. Before, any tax ended en passant, even when another pawn had made the double step.',
  },
  {
    card: MODIFIER_IDS.mine,
    version: 2,
    since: '2026-12-14T18:01:00Z',
    what: 'The seagull ends en passant only when it carries the pawn that just stepped two squares. Before, any carry ended en passant, even when another pawn had made the double step.',
  },
  {
    card: MODIFIER_IDS.smokeCloud,
    version: 2,
    since: '2026-12-14T18:26:00Z',
    what: 'Timed clouds take turns: the 1st, 3rd, 5th... is Black\'s, the 2nd, 4th... White\'s. Before, each timed cloud went to the side that had just moved, nearly always Black.',
  },
  {
    card: MODIFIER_IDS.knownUnknowns,
    version: 2,
    since: '2026-12-14T18:38:00Z',
    what: 'At a shift both Blind Spots move to a new place (a spot may still overlap where it was). Before, only Black\'s had to move; White\'s could land where it already was.',
  },
  {
    card: MODIFIER_IDS.moneyball,
    version: 3,
    since: '2026-12-14T18:51:00Z',
    what: 'Each of your pieces an enemy takes earns a Token, however it is taken: a Berserker or Reject Queen extra capture, a Pigeon hop and a vent jump now count. A piece your own side takes (your own cannon shot) earns nothing. Before, only the move\'s own capture counted, whoever made it.',
  },
  {
    card: MODIFIER_IDS.spoilerAlert,
    version: 2,
    since: '2026-12-14T21:03:00Z',
    what: 'A mark is owed only when your Spoiler fires. Each side rolls at the start of its turn: the chance starts at 10% and grows by 5 points after each roll that does not fire, and resets to 10% when it does. A mark binds the next move only. Before, every move marked the next piece.',
  },
  {
    card: MODIFIER_IDS.traitor,
    version: 4,
    since: '2026-12-14T22:45:00Z',
    what: 'The search for a traitor starts again only once: a second piece that would defect into check stays loyal and the curse ends. Before (version 3), it started again every time.',
  },
  {
    card: MODIFIER_IDS.ctrlZ,
    version: 2,
    since: '2026-12-14T22:52:00Z',
    what: 'After an undo the move list matches the board. Before, the opponent\'s reply before the undone round dropped out of the list (the board kept it), so cards that count moves could count one short.',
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
export function rulesAt(cards: Iterable<string>, finishedAt: string | number): RulesVersions | undefined {
  const at = typeof finishedAt === 'number' ? finishedAt : Date.parse(finishedAt);
  if (!Number.isFinite(at)) return currentRules(cards);
  const out: RulesVersions = {};
  for (const card of new Set(cards)) {
    let version = 1;
    for (const change of RULE_CHANGES) if (change.card === card && Date.parse(change.since) <= at && change.version > version) version = change.version;
    if (version > 1 || latestRulesVersion(card) > 1) out[card] = version;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Every changed card in the game on its first rules: the oldest rules a game could have used. */
export function oldestRules(cards: Iterable<string>): RulesVersions | undefined {
  const out: RulesVersions = {};
  for (const card of new Set(cards)) if (latestRulesVersion(card) > 1) out[card] = 1;
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * A recorded versions map, filled in for the game's cards. A map lists every card
 * above version 1 when it was written, so a changed card missing from it was still
 * on version 1 then. Missing map: undefined (today's rules).
 */
export function completeRules(rules: RulesVersions | undefined, cards: Iterable<string>): RulesVersions | undefined {
  if (!rules) return undefined;
  return { ...(oldestRules(cards) ?? {}), ...rules };
}

/**
 * The versions to try for a game that did not record its own, best guess first:
 * the ones in force at each known time (when it finished, when it started), then
 * today's, then the oldest. A game played on an old copy of the game after a
 * change still used the old rules, so the oldest are always tried in the end.
 */
export function ruleCandidates(cards: Iterable<string>, times: readonly (string | number | undefined)[] = []): (RulesVersions | undefined)[] {
  const list = [...cards];
  const out: (RulesVersions | undefined)[] = [];
  const seen = new Set<string>();
  for (const rules of [...times.filter(t => t !== undefined).map(t => rulesAt(list, t!)), currentRules(list), oldestRules(list)]) {
    const key = JSON.stringify(rules ?? {});
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(rules);
  }
  return out;
}

/** True when these versions are older than the ones in force at `at` (ms): a run cannot claim rules from before it started. */
export function rulesOlderThanAt(rules: RulesVersions | undefined, at: number): boolean {
  if (!rules) return false;
  return RULE_CHANGES.some(change => rules[change.card] !== undefined && rules[change.card] < change.version && Date.parse(change.since) <= at);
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
