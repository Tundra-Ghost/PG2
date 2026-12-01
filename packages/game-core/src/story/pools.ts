import { MODIFIER_IDS } from '../modifiers/ids';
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

/** Towers 2 to 5 get their pools with their specs. Until then they have none. */
export function towerPool(tower: TowerId): TowerPool {
  if (tower === 1) return TOWER_1_POOL;
  throw new Error(`Tower ${tower} has no card pool yet: it needs its spec.`);
}

/** Roost prices (tower-1.md section 6). */
export interface RoostPrices {
  /** Card price by its point cost (1 to 4; higher costs use the 4-point price). */
  cardByCost: Readonly<Record<1 | 2 | 3 | 4, number>>;
  relic: number;
  curseRemoval: number;
  /** Added to curse removal for each removal already made this run. */
  curseRemovalStep: number;
  composure: number;
  sell: number;
}

export const TOWER_1_PRICES: RoostPrices = {
  cardByCost: { 1: 15, 2: 22, 3: 30, 4: 38 },
  relic: 40,
  curseRemoval: 25,
  curseRemovalStep: 10,
  composure: 30,
  sell: 10,
};

export function roostPrices(tower: TowerId): RoostPrices {
  if (tower === 1) return TOWER_1_PRICES;
  throw new Error(`Tower ${tower} has no Roost prices yet: it needs its spec.`);
}
