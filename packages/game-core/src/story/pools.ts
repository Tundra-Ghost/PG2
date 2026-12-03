import { MODIFIER_IDS } from '../modifiers/ids';
import { ALL_MODIFIERS, type ModifierTier } from '../modifiers/data';
import type { TowerId } from './towers';

/**
 * A Tower's card pool (docs/story/README.md section 4). Only built cards are
 * ever offered; the caller passes the built set.
 */
export interface TowerPool {
  /** Offered as match rewards, at the Roost and by events. */
  cards: readonly string[];
  /** Never offered as a match reward: only the Roost and events give them. */
  notReward: readonly string[];
  /** Only events give them (never the Roost or a reward). */
  eventsOnly: readonly string[];
  /** Relics the Roost may stock. */
  roostRelics: readonly string[];
  /** Relics a Tough Match may offer. */
  toughRelics: readonly string[];
  /** Offers draw a Tier by these weights first, then a card of that Tier (Tower 5). Unset: every card is equally likely. */
  tierWeights?: Readonly<Record<ModifierTier, number>>;
}

/** Core relics: any Tower (README section 5). */
export const CORE_RELICS = ['bent-pawn', 'margarets-feather', 'crumpled-draw-offer'] as const;

/** Tower 1 (tower-1.md sections 2 and 7). */
export const TOWER_1_POOL: TowerPool = {
  cards: [
    MODIFIER_IDS.monumentToGerald,
    MODIFIER_IDS.theBirds,
    MODIFIER_IDS.ventTiles,
    MODIFIER_IDS.winterIsComing,
    MODIFIER_IDS.thisIsMySwamp,
    MODIFIER_IDS.blessYou,
    MODIFIER_IDS.conscientiousObjector,
    MODIFIER_IDS.gerald, // Distracted Piece
    MODIFIER_IDS.retaliatorySwipe,
    MODIFIER_IDS.bankedEnPassant, // I've Been Waiting For This
    MODIFIER_IDS.holdMyBread,
    MODIFIER_IDS.freakyFriday,
    MODIFIER_IDS.didIDoThat,
    MODIFIER_IDS.lawrenceOfArabia,
    MODIFIER_IDS.hopscotch,
    MODIFIER_IDS.twinTelepathy,
    MODIFIER_IDS.crabRave,
    MODIFIER_IDS.hatchery,
  ],
  notReward: [MODIFIER_IDS.hatchery],
  eventsOnly: [MODIFIER_IDS.gerald], // Distracted Piece
  roostRelics: ['gold-star-sticker', 'lunchbox', 'toy-telescope', 'nap-mat', 'bottle-of-glue', ...CORE_RELICS],
  toughRelics: ['gold-star-sticker', 'lunchbox', 'toy-telescope', 'nap-mat', 'crayon-of-truth', 'bottle-of-glue', ...CORE_RELICS],
};

/** Tower 2, the Clocktower (tower-2.md sections 2 and 7). Time cards; no fog. */
export const TOWER_2_POOL: TowerPool = {
  cards: [
    MODIFIER_IDS.tideGoesIn,
    MODIFIER_IDS.magicRoundabout,
    MODIFIER_IDS.stormClosesIn,
    MODIFIER_IDS.gravitationalAnomaly,
    MODIFIER_IDS.monumentToGerald,
    MODIFIER_IDS.fiftyFirstMoves,
    MODIFIER_IDS.caseOfTheMondays,
    MODIFIER_IDS.lunchBreak,
    MODIFIER_IDS.rubberBanding,
    MODIFIER_IDS.deathAndTaxes,
    MODIFIER_IDS.heavyIsTheCrown,
    MODIFIER_IDS.ctrlZ,
    MODIFIER_IDS.bulletTime,
    MODIFIER_IDS.bankedEnPassant, // I've Been Waiting For This
    MODIFIER_IDS.theSnap, // This Is Necessary
    MODIFIER_IDS.forgiveMe,
    MODIFIER_IDS.gottaGoFast,
    MODIFIER_IDS.runForrestRun,
    MODIFIER_IDS.retaliatorySwipe,
    MODIFIER_IDS.holdMyBread,
    MODIFIER_IDS.crystalBall,
    MODIFIER_IDS.tells,
    MODIFIER_IDS.twinTelepathy,
    MODIFIER_IDS.zergRush,
    MODIFIER_IDS.lawrenceOfArabia,
  ],
  notReward: [MODIFIER_IDS.gravitationalAnomaly],
  eventsOnly: [MODIFIER_IDS.deathAndTaxes],
  roostRelics: ['library-card', 'grandfathers-key', 'early-bird-alarm', 'oil-can', ...CORE_RELICS],
  toughRelics: ['pocket-watch', 'library-card', 'grandfathers-key', 'early-bird-alarm', 'oil-can', ...CORE_RELICS],
};

/** Tower 3, the Fungal Board (tower-3.md sections 2 and 7). Growing terrain and armies; no fog. */
export const TOWER_3_POOL: TowerPool = {
  cards: [
    MODIFIER_IDS.cordycepticSpread,
    MODIFIER_IDS.thisIsMySwamp,
    MODIFIER_IDS.cropCircles,
    MODIFIER_IDS.factoryMustGrow,
    MODIFIER_IDS.theRoomba,
    MODIFIER_IDS.minesweeper,
    MODIFIER_IDS.shakeItOff,
    MODIFIER_IDS.theBirds,
    MODIFIER_IDS.monumentToGerald,
    MODIFIER_IDS.blessYou,
    MODIFIER_IDS.mine,
    MODIFIER_IDS.peerPressure,
    MODIFIER_IDS.commitmentIssues,
    MODIFIER_IDS.gerald, // Distracted Piece
    MODIFIER_IDS.getOffMyLawn,
    MODIFIER_IDS.dirtHut,
    MODIFIER_IDS.yeet,
    MODIFIER_IDS.leapOfFaith,
    MODIFIER_IDS.holdMyBread,
    MODIFIER_IDS.retaliatorySwipe,
    MODIFIER_IDS.freakyFriday,
    MODIFIER_IDS.hatchery,
    MODIFIER_IDS.zergRush,
    MODIFIER_IDS.stonks,
    MODIFIER_IDS.crabRave,
    MODIFIER_IDS.elephantInTheRoom,
  ],
  notReward: [],
  eventsOnly: [MODIFIER_IDS.gerald], // Distracted Piece
  roostRelics: ['wellington-boots', 'watering-can', 'compost-bin', 'trowel', ...CORE_RELICS],
  toughRelics: ['almanac', 'wellington-boots', 'watering-can', 'compost-bin', 'garden-gnome', 'trowel', ...CORE_RELICS],
};

/**
 * Tower 4, the Mirror Palace (tower-4.md sections 2 and 7). Fog arrives: the
 * pool leans on fog cards; the per-category cap keeps Viktor to two.
 */
export const TOWER_4_POOL: TowerPool = {
  cards: [
    MODIFIER_IDS.bandersnatch,
    MODIFIER_IDS.thinkingWithPortals,
    MODIFIER_IDS.ventTiles,
    MODIFIER_IDS.oneWayStreet,
    MODIFIER_IDS.traitor, // They Were The Traitor
    MODIFIER_IDS.imposterSyndrome,
    MODIFIER_IDS.mainCharacterSyndrome,
    MODIFIER_IDS.noIDontThinkIWill,
    MODIFIER_IDS.everyoneHasAPrice,
    MODIFIER_IDS.freakyFriday,
    MODIFIER_IDS.forgiveMe,
    MODIFIER_IDS.getOverHere,
    MODIFIER_IDS.retaliatorySwipe,
    MODIFIER_IDS.holdMyBread,
    MODIFIER_IDS.darkAndScared,
    MODIFIER_IDS.nightShift,
    MODIFIER_IDS.sus,
    MODIFIER_IDS.pokerFace,
    MODIFIER_IDS.shellGame,
    MODIFIER_IDS.camouflage,
    MODIFIER_IDS.invisibilityCloak,
    MODIFIER_IDS.ghosts, // I'm Literally Right Here
    MODIFIER_IDS.smokeCloud, // What's In The Cloud, Bro
    MODIFIER_IDS.knownUnknowns,
    MODIFIER_IDS.catMode,
    MODIFIER_IDS.footprints,
    MODIFIER_IDS.flashlight,
    MODIFIER_IDS.bigBeak,
    MODIFIER_IDS.jumpScare,
    MODIFIER_IDS.spoilerAlert,
    MODIFIER_IDS.masquerade,
    MODIFIER_IDS.tells,
    MODIFIER_IDS.crystalBall,
    MODIFIER_IDS.theBodyguard,
    MODIFIER_IDS.holyKnight,
    MODIFIER_IDS.chancellor, // Equivalent Exchange
    MODIFIER_IDS.overseasHire,
    MODIFIER_IDS.twinTelepathy,
  ],
  // Masquerade and Equivalent Exchange: Roost only.
  notReward: [MODIFIER_IDS.masquerade, MODIFIER_IDS.chancellor],
  eventsOnly: [MODIFIER_IDS.traitor],
  roostRelics: ['opera-glasses', 'forged-invitation', 'calling-card', 'two-faced-coin', ...CORE_RELICS],
  toughRelics: ['lorgnette', 'opera-glasses', 'diplomatic-pouch', 'calling-card', 'two-faced-coin', ...CORE_RELICS],
};

/**
 * Tower 5, the Pigeon Sanctum (tower-5.md sections 2 and 7): every card. Offers
 * never give curses (cardRewardOffer filters them); only built cards are offered.
 */
export const TOWER_5_POOL: TowerPool = {
  cards: ALL_MODIFIERS.map(card => card.id),
  notReward: [],
  eventsOnly: [],
  roostRelics: ['stale-baguette', 'birdseed-pouch', 'pigeon-whistle', ...CORE_RELICS],
  toughRelics: ['viktors-old-scoresheet', 'pigeon-whistle', 'stale-baguette', ...CORE_RELICS],
  tierWeights: { B: 45, A: 40, S: 15 },
};

export function towerPool(tower: TowerId): TowerPool {
  if (tower === 1) return TOWER_1_POOL;
  if (tower === 2) return TOWER_2_POOL;
  if (tower === 3) return TOWER_3_POOL;
  if (tower === 4) return TOWER_4_POOL;
  return TOWER_5_POOL;
}

/** Roost prices (tower-1.md section 6). */
export interface RoostPrices {
  /** Card price by its point cost (1 to 4, and 5 where a Tower sells 5-point cards; higher costs use the top price). */
  cardByCost: Readonly<Record<1 | 2 | 3 | 4, number> & { 5?: number }>;
  relic: number;
  curseRemoval: number;
  /** Added to curse removal for each removal already made this run. */
  curseRemovalStep: number;
  composure: number;
  sell: number;
  /** Repair a card (Tower 2 on): swap an owned non-curse card for a random pool card of the same cost. */
  repair?: number;
  /** The Seed Packet (Tower 3): a pool card whose cost stays hidden until bought. */
  seedPacket?: number;
  /** Change of coat (Tower 4): swap an owned non-curse card for a random pool card of the same category. */
  recoat?: number;
  /** Invite the Flock (Tower 5): take a random curse (rating 1 to 3) and gain this many Feathers. */
  invite?: number;
}

export const TOWER_1_PRICES: RoostPrices = {
  cardByCost: { 1: 15, 2: 22, 3: 30, 4: 38 },
  relic: 40,
  curseRemoval: 25,
  curseRemovalStep: 10,
  composure: 30,
  sell: 10,
};

/** The Clock Shop (tower-2.md section 6). */
export const TOWER_2_PRICES: RoostPrices = {
  cardByCost: { 1: 18, 2: 26, 3: 34, 4: 42, 5: 50 },
  relic: 45,
  curseRemoval: 30,
  curseRemovalStep: 10,
  composure: 35,
  sell: 10,
  repair: 15,
};

/** The Potting Shed (tower-3.md section 6). */
export const TOWER_3_PRICES: RoostPrices = {
  cardByCost: { 1: 18, 2: 26, 3: 34, 4: 42 },
  relic: 45,
  curseRemoval: 30,
  curseRemovalStep: 10,
  composure: 35,
  sell: 10,
  seedPacket: 22,
};

/** The Cloakroom (tower-4.md section 6). */
export const TOWER_4_PRICES: RoostPrices = {
  cardByCost: { 1: 18, 2: 26, 3: 34, 4: 42, 5: 50 },
  relic: 50,
  curseRemoval: 30,
  curseRemovalStep: 10,
  composure: 35,
  sell: 10,
  recoat: 15,
};

/** Mrs. Dumpling's Bread Stall (tower-5.md section 6). */
export const TOWER_5_PRICES: RoostPrices = {
  cardByCost: { 1: 20, 2: 28, 3: 36, 4: 44, 5: 52 },
  relic: 50,
  curseRemoval: 35,
  curseRemovalStep: 10,
  composure: 40,
  sell: 10,
  invite: 30,
};

export function roostPrices(tower: TowerId): RoostPrices {
  if (tower === 1) return TOWER_1_PRICES;
  if (tower === 2) return TOWER_2_PRICES;
  if (tower === 3) return TOWER_3_PRICES;
  if (tower === 4) return TOWER_4_PRICES;
  return TOWER_5_PRICES;
}
