import { ALL_MODIFIERS, type ModifierCard } from '../modifiers/data';
import { isSharedDraftModifier } from '../modifiers/scope';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { TIMED_EVENT_CARDS } from '../modifiers/definitions/crystal-ball';
import type { Seat } from '../engine/types';

/** Cards with a view range. Cat Mode only does something with one of them, so it waits for one. */
const DARK_CARDS: readonly string[] = [MODIFIER_IDS.darkAndScared, MODIFIER_IDS.nightShift];

function needsDarkFirst(cardId: string, ownIds: string[], otherIds: string[]): boolean {
  return cardId === MODIFIER_IDS.catMode
    && ![...ownIds, ...otherIds].some(id => DARK_CARDS.includes(id));
}

/** Cards that hide squares. Footprints and Flashlight wait for one of them. */
export const FOG_CARDS: readonly string[] = [MODIFIER_IDS.darkAndScared, MODIFIER_IDS.knownUnknowns, MODIFIER_IDS.smokeCloud, MODIFIER_IDS.nightShift];

/**
 * Support cards that do nothing alone, like Cat Mode: why one is not offered
 * yet, in player words, or null when it is. Tells waits for an ability card
 * on the other side.
 */
function needsPartner(cardId: string, ownIds: string[], otherIds: string[], opponentIds = otherIds): string | null {
  const all = [...ownIds, ...otherIds];
  if (cardId === MODIFIER_IDS.footprints || cardId === MODIFIER_IDS.flashlight) {
    return all.some(id => FOG_CARDS.includes(id)) ? null : 'Needs a fog card in the match first.';
  }
  if (cardId === MODIFIER_IDS.crystalBall) {
    return all.some(id => TIMED_EVENT_CARDS.includes(id)) ? null : 'Needs a card with timed board events in the match first.';
  }
  if (cardId === MODIFIER_IDS.tells) {
    return opponentIds.some(id => modifierRegistry.get(id)?.ability) ? null : 'Needs an ability card on the other side first.';
  }
  return null;
}

/**
 * Cards one side cannot hold together, because one removes the piece the
 * other upgrades. Three Of Them (Queen) and The Small Council (bishops) pairs
 * date from their rules version 1, when they took those pieces; since
 * 2026-12-08 they keep them, and the pairs are kept until reviewed. Elephant In The Room turns every bishop
 * into an Elephant, so Holy Knight and Forgive Me would have no bishop.
 * Lawrence Of Arabia, Knight Rider and Hatoful Gambit all replace the knights.
 * Stonks and The Small Council both rebuild the pawns.
 * The Small Council fills the third rank, so Hatchery has no nest and Three Of Them no square for its Guard.
 * Run, Forrest, Run would let a Heavy Is The Crown King skip its order.
 * Peer Pressure and Main Character Syndrome demand different pieces on the
 * same move, and so does Roll For Initiative with either. Yeah, There Are Three Of Them had no Queen in its rules version 1, so Main Character Syndrome would have been free (kept until reviewed).
 * Overseas Hire, Hopscotch and The Chancellor could each pick the same rook.
 * The Bodyguard replaces the g-pawn, which The Small Council moves, and its
 * swap would let a Heavy Is The Crown King skip its order.
 * Everyone Has A Price needs a Queen, which Yeah, There Are Three Of Them does not have.
 * Bullet Time needs knights: Lawrence Of Arabia, Knight Rider and Hatoful Gambit replace them, and The Small Council has none.
 * Leap Of Faith needs a bishop: The Small Council has none, and Elephant In The Room turns them into Elephants.
 * MINE! and Death And Taxes are priced for 8 pawns; The Small Council's 12 would make them cheap curses.
 * Invisibility Cloak and Camouflage both hide your pieces, so one player may not draft both.
 * Shell Game disguises your Queen: Sus could disguise the same piece, Yeah, There Are Three Of Them had no Queen in its rules version 1 (kept until reviewed), and
 * Main Character Syndrome, Imposter Syndrome and Berserker mark the Queen in plain sight.
 */
const OWN_CONFLICTS: ReadonlyArray<readonly [string, string]> = [
  [MODIFIER_IDS.slayQueen, MODIFIER_IDS.threeKings],
  [MODIFIER_IDS.holyKnight, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.elephantInTheRoom, MODIFIER_IDS.holyKnight],
  [MODIFIER_IDS.elephantInTheRoom, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.elephantInTheRoom, MODIFIER_IDS.forgiveMe],
  [MODIFIER_IDS.lawrenceOfArabia, MODIFIER_IDS.hatofulGambit],
  [MODIFIER_IDS.lawrenceOfArabia, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.knightRider, MODIFIER_IDS.hatofulGambit],
  [MODIFIER_IDS.knightRider, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.knightRider, MODIFIER_IDS.lawrenceOfArabia],
  [MODIFIER_IDS.stonks, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.hatchery, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.runForrestRun, MODIFIER_IDS.heavyIsTheCrown],
  [MODIFIER_IDS.peerPressure, MODIFIER_IDS.mainCharacterSyndrome],
  [MODIFIER_IDS.mainCharacterSyndrome, MODIFIER_IDS.threeKings],
  [MODIFIER_IDS.rollForInitiative, MODIFIER_IDS.peerPressure],
  [MODIFIER_IDS.rollForInitiative, MODIFIER_IDS.mainCharacterSyndrome],
  [MODIFIER_IDS.overseasHire, MODIFIER_IDS.chancellor],
  [MODIFIER_IDS.hopscotch, MODIFIER_IDS.chancellor],
  [MODIFIER_IDS.hopscotch, MODIFIER_IDS.overseasHire],
  [MODIFIER_IDS.leapOfFaith, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.bulletTime, MODIFIER_IDS.lawrenceOfArabia],
  [MODIFIER_IDS.bulletTime, MODIFIER_IDS.knightRider],
  [MODIFIER_IDS.bulletTime, MODIFIER_IDS.hatofulGambit],
  [MODIFIER_IDS.bulletTime, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.leapOfFaith, MODIFIER_IDS.elephantInTheRoom],
  [MODIFIER_IDS.theBodyguard, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.theBodyguard, MODIFIER_IDS.heavyIsTheCrown],
  [MODIFIER_IDS.getOverHere, MODIFIER_IDS.threeKings],
  [MODIFIER_IDS.everyoneHasAPrice, MODIFIER_IDS.threeKings],
  [MODIFIER_IDS.imposterSyndrome, MODIFIER_IDS.threeKings],
  [MODIFIER_IDS.mine, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.deathAndTaxes, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.invisibilityCloak, MODIFIER_IDS.camouflage],
  [MODIFIER_IDS.shellGame, MODIFIER_IDS.sus],
  [MODIFIER_IDS.shellGame, MODIFIER_IDS.threeKings],
  [MODIFIER_IDS.threeKings, MODIFIER_IDS.smallCouncil],
  [MODIFIER_IDS.shellGame, MODIFIER_IDS.mainCharacterSyndrome],
  [MODIFIER_IDS.shellGame, MODIFIER_IDS.imposterSyndrome],
  [MODIFIER_IDS.shellGame, MODIFIER_IDS.berserker],
];

/**
 * Shared cards whose squares overlap, so only one may be in a match, whoever
 * drafts it. Checked against both drafts.
 * Thinking With Portals sits on c4 and f5: a Vent Tile or a flock could land on a portal.
 * Tide Goes In floods ranks 4 and 5: the Swamp, the roundabout, the portals and
 * flocks would sit in the water.
 * Crop Circles appear on ranks 3 to 6, over the Swamp, the roundabout, flocks
 * or the tide.
 * The Magic Roundabout turns d4, e4, e5 and d5: the Swamp and Gerald's statue
 * sit there, and the belts move the same squares at the same time.
 * Let It Go makes c3 to f6 ice: the Swamp, the portals and the tide sit on it
 * and change how far a piece may go there.
 * Shake It Off and Gravitational Anomaly both shove the whole board on a timer.
 * Minesweeper and Vent Tiles both hide squares on ranks 3 to 6. Ice and portals
 * move a piece on after it stops, so the square a mine checks would depend on draft order.
 * Night Shift: It's Dark And I'm Scared is already always night.
 * Masquerade masks every piece: Sus and Shell Game disguise pieces too, and Main
 * Character Syndrome, Imposter Syndrome and Berserker mark a piece type in plain sight.
 * A bribe (Everyone Has A Price) refused by a masked non-pawn would name its type.
 * One Way Street: Bandersnatch mirrors the c-file onto the f-file, so every
 * copied move along them would go against the arrow.
 * Respawn would hand back the pawns Death And Taxes takes, which would make the curse cheap.
 */
const MATCH_CONFLICTS: ReadonlyArray<readonly [string, string]> = [
  [MODIFIER_IDS.thinkingWithPortals, MODIFIER_IDS.ventTiles],
  [MODIFIER_IDS.thinkingWithPortals, MODIFIER_IDS.theBirds],
  [MODIFIER_IDS.tideGoesIn, MODIFIER_IDS.thisIsMySwamp],
  [MODIFIER_IDS.tideGoesIn, MODIFIER_IDS.theBirds],
  [MODIFIER_IDS.tideGoesIn, MODIFIER_IDS.thinkingWithPortals],
  [MODIFIER_IDS.tideGoesIn, MODIFIER_IDS.magicRoundabout],
  [MODIFIER_IDS.cropCircles, MODIFIER_IDS.thisIsMySwamp],
  [MODIFIER_IDS.cropCircles, MODIFIER_IDS.theBirds],
  [MODIFIER_IDS.cropCircles, MODIFIER_IDS.tideGoesIn],
  [MODIFIER_IDS.cropCircles, MODIFIER_IDS.magicRoundabout],
  [MODIFIER_IDS.magicRoundabout, MODIFIER_IDS.thisIsMySwamp],
  [MODIFIER_IDS.magicRoundabout, MODIFIER_IDS.factoryMustGrow],
  [MODIFIER_IDS.magicRoundabout, MODIFIER_IDS.monumentToGerald],
  [MODIFIER_IDS.oneWayStreet, MODIFIER_IDS.bandersnatch],
  [MODIFIER_IDS.letItGo, MODIFIER_IDS.thisIsMySwamp],
  [MODIFIER_IDS.letItGo, MODIFIER_IDS.thinkingWithPortals],
  [MODIFIER_IDS.letItGo, MODIFIER_IDS.tideGoesIn],
  [MODIFIER_IDS.shakeItOff, MODIFIER_IDS.gravitationalAnomaly],
  [MODIFIER_IDS.minesweeper, MODIFIER_IDS.ventTiles],
  [MODIFIER_IDS.minesweeper, MODIFIER_IDS.letItGo],
  [MODIFIER_IDS.minesweeper, MODIFIER_IDS.thinkingWithPortals],
  [MODIFIER_IDS.nightShift, MODIFIER_IDS.darkAndScared],
  [MODIFIER_IDS.masquerade, MODIFIER_IDS.sus],
  [MODIFIER_IDS.masquerade, MODIFIER_IDS.shellGame],
  [MODIFIER_IDS.masquerade, MODIFIER_IDS.mainCharacterSyndrome],
  [MODIFIER_IDS.masquerade, MODIFIER_IDS.imposterSyndrome],
  [MODIFIER_IDS.masquerade, MODIFIER_IDS.berserker],
  [MODIFIER_IDS.masquerade, MODIFIER_IDS.everyoneHasAPrice],
  [MODIFIER_IDS.respawn, MODIFIER_IDS.deathAndTaxes],
];

/** The card in either draft that rules this one out of the match, if any. */
function matchConflict(cardId: string, ownIds: string[], otherIds: string[]): string | null {
  const all = [...ownIds, ...otherIds];
  for (const [a, b] of MATCH_CONFLICTS) {
    if (cardId === a && all.includes(b)) return b;
    if (cardId === b && all.includes(a)) return a;
  }
  return null;
}

/** The card in your draft that rules this one out, if any. */
function ownConflict(cardId: string, ownIds: string[]): string | null {
  for (const [a, b] of OWN_CONFLICTS) {
    if (cardId === a && ownIds.includes(b)) return b;
    if (cardId === b && ownIds.includes(a)) return a;
  }
  return null;
}

export const BUDGET = 8;
export const MAX_COUNT = 5;
export const MAX_PER_CATEGORY = 2;

/** A draft's caps: points, cards and cards per category. */
export interface DraftLimits {
  budget: number;
  count: number;
  perCategory: number;
}

export const STANDARD_LIMITS: Readonly<DraftLimits> = { budget: BUDGET, count: MAX_COUNT, perCategory: MAX_PER_CATEGORY };

/** 2v1 (#256): the bot drafts with a bigger budget. Friends use the standard caps. */
export const TWO_VS_ONE_BOT_LIMITS: Readonly<DraftLimits> = { budget: 12, count: 6, perCategory: 3 };

/** 2v1 cards banned for every seat (docs/modes/2v1.md, Banned in 2v1). */
export const TWO_VS_ONE_BANNED: readonly string[] = [
  MODIFIER_IDS.stormClosesIn,
  MODIFIER_IDS.bandersnatch,
  MODIFIER_IDS.ctrlZ,
  MODIFIER_IDS.speedrun,
];

/** 2v1 cards banned for one side only: Twin Telepathy needs two bishops; a traitor has no single side to join. */
export const TWO_VS_ONE_BANNED_FOR: Readonly<Record<'friend' | 'bot', readonly string[]>> = {
  friend: [MODIFIER_IDS.twinTelepathy],
  bot: [MODIFIER_IDS.traitor],
};

/**
 * 2v1 balance holds (docs/balance-report.md, "Suggested changes (final, for the
 * owner)"; owner approved 2026-12-05). 2v1 only: these cards keep their cost
 * and stay in every other mode. `bot`: the bot seat may not draft them, as it
 * wins 65% to 100% with them; friends still may. `all`: no seat may
 * draft them until a rules check (they hurt the friends whoever drafts them,
 * or fog is not tuned for two friends yet).
 */
export const TWO_VS_ONE_BALANCE_HOLDS: Readonly<Record<'bot' | 'all', readonly string[]>> = {
  bot: [
    MODIFIER_IDS.didIDoThat,
    MODIFIER_IDS.camouflage,
    MODIFIER_IDS.crabRave,
    MODIFIER_IDS.forgiveMe,
    MODIFIER_IDS.knightRider,
    MODIFIER_IDS.holdMyBread,
    MODIFIER_IDS.lawrenceOfArabia,
    MODIFIER_IDS.leapOfFaith,
  ],
  all: [
    MODIFIER_IDS.holyKnight,
    MODIFIER_IDS.shellGame,
    MODIFIER_IDS.sus,
    MODIFIER_IDS.overseasHire,
    MODIFIER_IDS.darkAndScared,
    MODIFIER_IDS.nightShift,
    MODIFIER_IDS.masquerade,
    MODIFIER_IDS.ghosts,
    // Not judged on its own: it needs It's Dark And I'm Scared or Night Shift in the match first, and both are held.
    MODIFIER_IDS.catMode,
  ],
};

/**
 * 2v1 bot draft weights (owner decision 2026-12-07, docs/balance-report.md,
 * "Rechecks with the new bots"). A card listed here is still legal for the bot,
 * but its random pick counts for this weight instead of 1, so it comes up less
 * often. Friends' drafts are not weighted.
 * Retaliatory Swipe: the bot wins 61.5% with it (11 points over no cards), so
 * it picks it about a quarter as often instead of holding it.
 */
export const TWO_VS_ONE_BOT_PICK_WEIGHTS: Readonly<Record<string, number>> = {
  [MODIFIER_IDS.retaliatorySwipe]: 0.25,
};

/**
 * The 2v1 bot's random pick from `cards`, using TWO_VS_ONE_BOT_PICK_WEIGHTS
 * (1 for any card not listed). One `random()` call, as for an even pick, so a
 * seeded draft stays repeatable.
 */
export function pickTwoVsOneBotCard(cards: ModifierCard[], random: () => number): ModifierCard | null {
  if (cards.length === 0) return null;
  const weight = (card: ModifierCard) => TWO_VS_ONE_BOT_PICK_WEIGHTS[card.id] ?? 1;
  const total = cards.reduce((sum, card) => sum + weight(card), 0);
  let roll = random() * total;
  for (const card of cards) {
    roll -= weight(card);
    if (roll < 0) return card;
  }
  return cards[cards.length - 1];
}

/** Short reasons for the 2v1 balance holds, shown in the draft. */
export const TWO_VS_ONE_HOLD_REASONS = {
  bot: 'Too strong for the bot in 2v1. Friends may still pick it.',
  all: 'Off in 2v1 for now while it is rebalanced.',
} as const;

/**
 * Cards ported to 2v1: their code reads board size from state and uses seat
 * lookups, and they pass the 2v1 smoke test. Grows in batches (PR 8 and on).
 */
export const TWO_VS_ONE_READY: readonly string[] = [
  // Batch 1 (PR 8): pawn and ability cards, scoped to the drafting seat.
  MODIFIER_IDS.didIDoThat,
  MODIFIER_IDS.retaliatorySwipe,
  MODIFIER_IDS.rejectQueen,
  MODIFIER_IDS.crabRave,
  MODIFIER_IDS.zergRush,
  // Batch 2: piece swaps at the start, scoped to the drafting seat's army.
  MODIFIER_IDS.knightRider,
  MODIFIER_IDS.lawrenceOfArabia,
  MODIFIER_IDS.elephantInTheRoom,
  MODIFIER_IDS.slayQueen,
  MODIFIER_IDS.hopscotch,
  MODIFIER_IDS.overseasHire,
  // Ability batch: push and pull helpers read the board shape; swaps and shields stay in the seat.
  MODIFIER_IDS.forgiveMe,
  MODIFIER_IDS.leapOfFaith,
  MODIFIER_IDS.gottaGoFast,
  MODIFIER_IDS.yeet,
  MODIFIER_IDS.getOverHere,
  MODIFIER_IDS.getOffMyLawn,
  MODIFIER_IDS.runForrestRun,
  MODIFIER_IDS.everyoneHasAPrice,
  MODIFIER_IDS.freakyFriday,
  MODIFIER_IDS.holdMyBread,
  // Hidden and disguised pieces: state kept per seat, so both friends may hold one.
  MODIFIER_IDS.sus,
  MODIFIER_IDS.masquerade,
  MODIFIER_IDS.shellGame,
  MODIFIER_IDS.pokerFace,
  MODIFIER_IDS.invisibilityCloak,
  MODIFIER_IDS.camouflage,
  MODIFIER_IDS.ghosts,
  // Fog batch: the dark view reads the board shape; Cat Mode lights its own friend's pieces; night counts cycles.
  MODIFIER_IDS.darkAndScared,
  MODIFIER_IDS.nightShift,
  MODIFIER_IDS.catMode,
  // Piece batch: start-of-game picks and move rules scoped to the drafting seat.
  MODIFIER_IDS.holyKnight,
  MODIFIER_IDS.chancellor,
  MODIFIER_IDS.conscientiousObjector,
  MODIFIER_IDS.berserker,
  MODIFIER_IDS.imposterSyndrome,
  MODIFIER_IDS.reginaldBeak,
];

/**
 * Story wide boards (Boons Folding Leaf and Both Leaves Out): cards that read
 * their board size from the game. Frozen copy of the 2v1-ready list on
 * 2026-12-05, kept apart so a replay never changes when that list grows.
 * Adding a card here changes old Story matches: give Folding Leaf and Both
 * Leaves Out a new rules version (engine/rulesVersions.ts) in the same PR.
 */
export const WIDE_BOARD_READY: readonly string[] = [
  MODIFIER_IDS.didIDoThat,
  MODIFIER_IDS.retaliatorySwipe,
  MODIFIER_IDS.rejectQueen,
  MODIFIER_IDS.crabRave,
  MODIFIER_IDS.zergRush,
  MODIFIER_IDS.knightRider,
  MODIFIER_IDS.lawrenceOfArabia,
  MODIFIER_IDS.elephantInTheRoom,
  MODIFIER_IDS.slayQueen,
  MODIFIER_IDS.hopscotch,
  MODIFIER_IDS.overseasHire,
  MODIFIER_IDS.forgiveMe,
  MODIFIER_IDS.leapOfFaith,
  MODIFIER_IDS.gottaGoFast,
  MODIFIER_IDS.yeet,
  MODIFIER_IDS.getOverHere,
  MODIFIER_IDS.getOffMyLawn,
  MODIFIER_IDS.runForrestRun,
  MODIFIER_IDS.everyoneHasAPrice,
  MODIFIER_IDS.freakyFriday,
  MODIFIER_IDS.holdMyBread,
  MODIFIER_IDS.sus,
  MODIFIER_IDS.masquerade,
  MODIFIER_IDS.shellGame,
  MODIFIER_IDS.pokerFace,
  MODIFIER_IDS.invisibilityCloak,
  MODIFIER_IDS.camouflage,
  MODIFIER_IDS.ghosts,
  MODIFIER_IDS.darkAndScared,
  MODIFIER_IDS.nightShift,
  MODIFIER_IDS.catMode,
  MODIFIER_IDS.holyKnight,
  MODIFIER_IDS.chancellor,
  MODIFIER_IDS.conscientiousObjector,
  MODIFIER_IDS.berserker,
  MODIFIER_IDS.imposterSyndrome,
  MODIFIER_IDS.reginaldBeak,
];

/** The board is widened only when every card in the match is on WIDE_BOARD_READY. */
export function wideBoardReady(cards: Iterable<string>): boolean {
  for (const card of cards) if (!WIDE_BOARD_READY.includes(card)) return false;
  return true;
}

/** Why a 2v1 seat may not draft this card, or null when it may. */
export function twoVsOneBlocker(cardId: string, seat: Seat, ready: readonly string[] = TWO_VS_ONE_READY): string | null {
  if (TWO_VS_ONE_BANNED.includes(cardId)) return 'Banned in 2v1.';
  if (TWO_VS_ONE_BANNED_FOR[seat === 'bot' ? 'bot' : 'friend'].includes(cardId)) {
    return seat === 'bot' ? 'The bot cannot use this card in 2v1.' : 'Friends cannot use this card in 2v1.';
  }
  if (TWO_VS_ONE_BALANCE_HOLDS.all.includes(cardId)) return TWO_VS_ONE_HOLD_REASONS.all;
  if (seat === 'bot' && TWO_VS_ONE_BALANCE_HOLDS.bot.includes(cardId)) return TWO_VS_ONE_HOLD_REASONS.bot;
  if (!ready.includes(cardId)) return 'Not ready for 2v1 yet.';
  return null;
}

export interface DraftRuleOptions {
  /** Practice sandbox (GDD VS Bots): no budget, count or category caps. */
  unlimited?: boolean;
  /** An online room. Online games have no clock, so timed cards are left out. */
  online?: boolean;
  /** The bot's own picks: cards bots never use are left out. */
  forBot?: boolean;
  /** 2v1: the seat drafting. Applies the ban list, the 2v1-ready list and that seat's caps. */
  twoVsOneSeat?: Seat;
  /** 2v1: the other team's picks only, for cards that read the opponent's cards (Tells). Defaults to otherIds. */
  opponentIds?: string[];
  /** 2v1: override the 2v1-ready list (tests). */
  twoVsOneReady?: readonly string[];
  /** A Ranked room: cards on RANKED_BANNED are left out. */
  ranked?: boolean;
  /** The game will have the capture streak on. Cards on STREAK_ONLY need it. */
  streakOn?: boolean;
}

function limitsFor(options: DraftRuleOptions): DraftLimits {
  return options.twoVsOneSeat === 'bot' ? TWO_VS_ONE_BOT_LIMITS : STANDARD_LIMITS;
}

/**
 * Cards kept out of Ranked, as the bible's "Modes" line says ("No Ranked",
 * "All except Ranked S1", "Casual, Story"): Ranked plays a new rule for a season
 * in Casual first (bible Rule 09). rankedBanned.test.ts keeps this list and the
 * bible in step. Speedrun is offline only (OFFLINE_ONLY), so Ranked never offers it.
 */
export const RANKED_BANNED: readonly string[] = [
  MODIFIER_IDS.gravitationalAnomaly,
  MODIFIER_IDS.bandersnatch,
  MODIFIER_IDS.youDied,
  MODIFIER_IDS.fiftyFirstMoves,
  MODIFIER_IDS.traitor,
  MODIFIER_IDS.whackAMole,
  MODIFIER_IDS.recalculating,
  MODIFIER_IDS.chancellor,
  MODIFIER_IDS.moneyball,
  MODIFIER_IDS.slayQueen,
  MODIFIER_IDS.holyKnight,
  MODIFIER_IDS.respawn,
];

/** RANKED_BANNED cards the bible keeps out of Ranked for Season 1 only ("All except Ranked S1"); the rest never play Ranked. */
const RANKED_LATER: readonly string[] = [
  MODIFIER_IDS.gravitationalAnomaly,
  MODIFIER_IDS.chancellor,
  MODIFIER_IDS.moneyball,
  MODIFIER_IDS.slayQueen,
  MODIFIER_IDS.holyKnight,
  MODIFIER_IDS.respawn,
];

/**
 * Cards offered only where the capture streak is on (engine/streak.ts):
 * Whack-A-Mole is priced with the streak's payoff in play (docs/design/tactical-nuke.md).
 */
export const STREAK_ONLY: readonly string[] = [MODIFIER_IDS.whackAMole];

/** Cards only a person can use: the bot never presses Ctrl+Z, so it does not draft it. */
export const HUMAN_ONLY: readonly string[] = [MODIFIER_IDS.ctrlZ];

/**
 * Cards the bot ignores, so it never drafts them (manager ruling, 2026-12-14). Its draft would
 * cost it nothing or hurt only the person: the bot is never fooled by Recalculating…'s fake dots,
 * never touches a piece under Commitment Issues, has no 15-second timer under Speedrun and never
 * sees No, I Don't Think I Will's flip or reads the move list 50 First Moves hides. It also skips the boons it never uses. A
 * person may still draft them in a bot game. Story Reflections copy Viktor's cards through
 * HUMAN_ONLY only, so old Story runs keep their opponents.
 */
export const BOT_IGNORES: readonly string[] = [
  MODIFIER_IDS.recalculating,
  MODIFIER_IDS.commitmentIssues,
  MODIFIER_IDS.speedrun,
  MODIFIER_IDS.noIDontThinkIWill, // the flip is input only: the bot never feels it
  MODIFIER_IDS.fiftyFirstMoves, // hides the move list and last-move highlight, which the bot never reads
  // Boons the bot never uses, so they would only waste its points:
  MODIFIER_IDS.footprints, // drawn on the board, never read by the bot
  MODIFIER_IDS.flashlight, // a free ability, and the bot never uses free abilities
  MODIFIER_IDS.crystalBall, // the forecast is only shown, never read by the bot
];

/** Cards that need a live clock: not offered in online rooms, which are played over days. */
export const OFFLINE_ONLY: readonly string[] = [MODIFIER_IDS.speedrun];

export function getSelectedCards(ids: string[]) {
  return ALL_MODIFIERS.filter(mod => ids.includes(mod.id));
}

function getCategoryCounts(cards: ModifierCard[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const card of cards) {
    counts[card.category] = (counts[card.category] ?? 0) + 1;
  }
  return counts;
}

export function getValidOptions(
  ownIds: string[],
  otherIds: string[],
  implementedIds: Set<string>,
  options: DraftRuleOptions = {},
): ModifierCard[] {
  const { unlimited = false, online = false, forBot = false, twoVsOneSeat, twoVsOneReady } = options;
  const limits = limitsFor(options);
  const ownCards = getSelectedCards(ownIds);
  const ownCounts = getCategoryCounts(ownCards);
  const totalCost = ownCards.reduce((sum, card) => sum + card.cost, 0);

  return ALL_MODIFIERS.filter(card => {
    if (!implementedIds.has(card.id)) return false;
    if (online && OFFLINE_ONLY.includes(card.id)) return false;
    if (options.ranked && RANKED_BANNED.includes(card.id)) return false;
    if (!options.streakOn && STREAK_ONLY.includes(card.id)) return false;
    if (forBot && (HUMAN_ONLY.includes(card.id) || BOT_IGNORES.includes(card.id))) return false;
    if (twoVsOneSeat && twoVsOneBlocker(card.id, twoVsOneSeat, twoVsOneReady)) return false;
    if (ownIds.includes(card.id)) return false;
    if (isSharedDraftModifier(card.id) && otherIds.includes(card.id)) return false;
    if (needsDarkFirst(card.id, ownIds, otherIds)) return false;
    if (needsPartner(card.id, ownIds, otherIds, options.opponentIds)) return false;
    if (ownConflict(card.id, ownIds)) return false;
    if (matchConflict(card.id, ownIds, otherIds)) return false;
    if (unlimited) return true;
    if (ownCards.length >= limits.count) return false;
    if (totalCost + card.cost > limits.budget) return false;
    if ((ownCounts[card.category] ?? 0) >= limits.perCategory) return false;
    return true;
  });
}

/** `random` should come from `seededRandom` so the draft can be replayed. */
export function pickRandomCard(cards: ModifierCard[], random: () => number): ModifierCard | null {
  if (cards.length === 0) return null;
  return cards[Math.floor(random() * cards.length)] ?? null;
}

/**
 * One random legal pick for a side: within budget, count and category caps,
 * own and match conflicts. Null when no pick is left. Used by the Random
 * option in online drafts.
 */
export function pickRandomLegal(
  ownIds: string[],
  otherIds: string[],
  implementedIds: Set<string>,
  random: () => number,
  options: DraftRuleOptions = {},
): ModifierCard | null {
  return pickRandomCard(getValidOptions(ownIds, otherIds, implementedIds, options), random);
}

/**
 * Plays out the rest of the alternating draft with random picks for both
 * sides, starting with the player. Used by the locked random draft.
 */
export function runRandomDraft(
  playerIds: string[],
  botIds: string[],
  implementedIds: Set<string>,
  random: () => number,
  options: Pick<DraftRuleOptions, 'streakOn'> = {},
): { playerIds: string[]; botIds: string[] } {
  let player = [...playerIds];
  let bot = [...botIds];
  const pick = (cards: ModifierCard[]) => cards[Math.floor(random() * cards.length)];
  for (;;) {
    const playerOptions = getValidOptions(player, bot, implementedIds, options);
    if (playerOptions.length > 0) player = [...player, pick(playerOptions).id];
    const botOptions = getValidOptions(bot, player, implementedIds, { ...options, forBot: true });
    if (botOptions.length > 0) bot = [...bot, pick(botOptions).id];
    if (playerOptions.length === 0 && botOptions.length === 0) return { playerIds: player, botIds: bot };
  }
}

/**
 * Why a side can't draft this card right now, in player words, or null when
 * it can. Mirrors getValidOptions so the detail sheet can explain itself.
 */
export function pickBlocker(
  card: ModifierCard,
  ownIds: string[],
  otherIds: string[],
  implementedIds: Set<string>,
  otherName = 'Your opponent',
  options: DraftRuleOptions = {},
): string | null {
  const { unlimited = false, online = false, twoVsOneSeat, twoVsOneReady } = options;
  const limits = limitsFor(options);
  const ownCards = getSelectedCards(ownIds);
  const ownCost = ownCards.reduce((sum, c) => sum + c.cost, 0);
  if (!implementedIds.has(card.id)) return 'Not in this build yet.';
  if (online && OFFLINE_ONLY.includes(card.id)) return 'Not in online games: they have no clock.';
  if (options.ranked && RANKED_BANNED.includes(card.id)) return RANKED_LATER.includes(card.id) ? 'Not in Ranked yet.' : 'Not in Ranked.';
  if (!options.streakOn && STREAK_ONLY.includes(card.id)) return 'Not offered in this mode yet.';
  if (twoVsOneSeat) {
    const blocked = twoVsOneBlocker(card.id, twoVsOneSeat, twoVsOneReady);
    if (blocked) return blocked;
  }
  if (ownIds.includes(card.id)) return 'Already in your draft.';
  if (isSharedDraftModifier(card.id) && otherIds.includes(card.id)) return `${otherName} already claimed this shared modifier.`;
  if (needsDarkFirst(card.id, ownIds, otherIds)) return 'Needs It\'s Dark And I\'m Scared or Night Shift in the match first.';
  const partner = needsPartner(card.id, ownIds, otherIds, options.opponentIds);
  if (partner) return partner;
  const conflict = ownConflict(card.id, ownIds);
  if (conflict) {
    const name = ALL_MODIFIERS.find(c => c.id === conflict)?.name ?? conflict;
    return `Does not work with ${name}.`;
  }
  const clash = matchConflict(card.id, ownIds, otherIds);
  if (clash) {
    const name = ALL_MODIFIERS.find(c => c.id === clash)?.name ?? clash;
    // Most match conflicts share squares; Respawn and Death And Taxes share pawns.
    const pawns = card.id === MODIFIER_IDS.respawn || clash === MODIFIER_IDS.respawn;
    return pawns ? `Does not work with ${name}, already in this match.` : `Shares squares with ${name}, already in this match.`;
  }
  if (unlimited) return null;
  if (ownCards.length >= limits.count) return `Your draft is full (${limits.count} modifiers).`;
  if (ownCost + card.cost > limits.budget) return `Over budget: ${limits.budget - ownCost} pts left.`;
  if ((getCategoryCounts(ownCards)[card.category] ?? 0) >= limits.perCategory) {
    return `You already have ${limits.perCategory} from this category.`;
  }
  return null;
}
