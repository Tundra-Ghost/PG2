/**
 * Ids for the Story run shop (docs/design/story-run-shop.md): Boons, Napkins
 * and House Rules. Every id carries its kind as a prefix, so it can never be
 * mistaken for a card id, and so the rules versions table can tell them apart
 * (section 4.2). The catalogs (boons.ts, napkins.ts, houseRules.ts) list only
 * the ones that are built; a run keeps the built ones it started with.
 */

export const BOON_IDS = {
  foldingLeaf: 'boon:folding-leaf',
  bothLeavesOut: 'boon:both-leaves-out',
  longTable: 'boon:long-table',
  picnicBlanket: 'boon:picnic-blanket',
  breadcrumbTrail: 'boon:breadcrumb-trail',
  wetPaint: 'boon:wet-paint',
  trainingWheels: 'boon:training-wheels',
  pawnHelmet: 'boon:pawn-helmet',
  knightSchool: 'boon:knight-school',
  bishopsUmbrella: 'boon:bishops-umbrella',
  movingDay: 'boon:moving-day',
  stickyFeet: 'boon:sticky-feet',
  sparePawn: 'boon:spare-pawn',
  biggerTray: 'boon:bigger-tray',
  loyaltyStampCard: 'boon:loyalty-stamp-card',
  secondHelping: 'boon:second-helping',
  luckyCrumb: 'boon:lucky-crumb',
  comfyCushion: 'boon:comfy-cushion',
  cardSleeve: 'boon:card-sleeve',
  weatherVane: 'boon:weather-vane',
  curseJar: 'boon:curse-jar',
} as const;

export const NAPKIN_IDS = {
  pepTalk: 'napkin:pep-talk',
  shoelaceTie: 'napkin:shoelace-tie',
  stageWhisper: 'napkin:stage-whisper',
  umbrella: 'napkin:umbrella',
  sidestep: 'napkin:sidestep',
  fogLifter: 'napkin:fog-lifter',
  pogoStick: 'napkin:pogo-stick',
  quickSwap: 'napkin:quick-swap',
  pocketPawn: 'napkin:pocket-pawn',
  freshInk: 'napkin:fresh-ink',
  earlyWarning: 'napkin:early-warning',
  tidyUp: 'napkin:tidy-up',
  doubleEspresso: 'napkin:double-espresso',
  backFromLunch: 'napkin:back-from-lunch',
  promotionSlip: 'napkin:promotion-slip',
  rationCard: 'napkin:ration-card',
  scoutNote: 'napkin:scout-note',
  rerollScribble: 'napkin:reroll-scribble',
  coupon: 'napkin:coupon',
  fortuneCookie: 'napkin:fortune-cookie',
  spaVoucher: 'napkin:spa-voucher',
  shortcutMap: 'napkin:shortcut-map',
  tradeIn: 'napkin:trade-in',
  eraser: 'napkin:eraser',
  rainCheck: 'napkin:rain-check',
} as const;

export const HOUSE_RULE_IDS = {
  blanketFort: 'house:blanket-fort',
  crayonWall: 'house:crayon-wall',
  imaginaryFriend: 'house:imaginary-friend',
  stopwatchFreeze: 'house:stopwatch-freeze',
  secondGuess: 'house:second-guess',
  overtime: 'house:overtime',
  graft: 'house:graft',
  mossCreep: 'house:moss-creep',
  perennial: 'house:perennial',
  diplomaticImmunity: 'house:diplomatic-immunity',
  mirrorStep: 'house:mirror-step',
  pointOfOrder: 'house:point-of-order',
  murmurationSwap: 'house:murmuration-swap',
  updraft: 'house:updraft',
  noTricks: 'house:no-tricks',
} as const;

/** Shop rarity: sets how often a Boon or Napkin is stocked or drawn (section 1.2). */
export type ShopRarity = 'common' | 'uncommon' | 'rare';

/** Stock weights by rarity: Common 60, Uncommon 30, Rare 10. */
export const RARITY_WEIGHTS: Readonly<Record<ShopRarity, number>> = { common: 60, uncommon: 30, rare: 10 };
