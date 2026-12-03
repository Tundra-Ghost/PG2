/** Relic ids (docs/story/README.md section 5, tower-1.md to tower-3.md section 7). */
export const RELIC_IDS = {
  bentPawn: 'bent-pawn',
  margaretsFeather: 'margarets-feather',
  crumpledDrawOffer: 'crumpled-draw-offer',
  goldStarSticker: 'gold-star-sticker',
  lunchbox: 'lunchbox',
  toyTelescope: 'toy-telescope',
  napMat: 'nap-mat',
  crayonOfTruth: 'crayon-of-truth',
  bottleOfGlue: 'bottle-of-glue',
  pocketWatch: 'pocket-watch',
  libraryCard: 'library-card',
  grandfathersKey: 'grandfathers-key',
  earlyBirdAlarm: 'early-bird-alarm',
  oilCan: 'oil-can',
  bookmark: 'bookmark',
  almanac: 'almanac',
  wellingtonBoots: 'wellington-boots',
  wateringCan: 'watering-can',
  compostBin: 'compost-bin',
  gardenGnome: 'garden-gnome',
  trowel: 'trowel',
} as const;

export type RelicId = (typeof RELIC_IDS)[keyof typeof RELIC_IDS];
