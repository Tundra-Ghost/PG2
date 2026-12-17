import { ALL_MODIFIERS, MODIFIER_IDS as M } from '../../gameCoreLite';

// Each card has a movement, a jewel colour, a fundamental (MIDI) and two
// intervals above/below it. Repeated motifs share a family, never a melody.
export type Motion =
  | 'spores'
  | 'embers'
  | 'jet'
  | 'shards'
  | 'lightning'
  | 'orbit'
  | 'ripple'
  | 'mirror'
  | 'feathers'
  | 'gears'
  | 'portal'
  | 'impact'
  | 'halo'
  | 'wave'
  | 'arrows'
  | 'eclipse'
  | 'crown'
  | 'slash'
  | 'time'
  | 'coins'
  | 'dice'
  | 'guard'
  | 'cross'
  | 'bolt'
  | 'eye'
  | 'smoke'
  | 'leap'
  | 'flare';
type Signature = readonly [Motion, string, number, number, number];
type ModifierId = (typeof M)[keyof typeof M];

export const signatures = {
  [M.cordycepticSpread]: ['spores', '#b8ef63', 44, 3, -2],
  [M.floorIsLava]: ['embers', '#ff6627', 43, -7, -12],
  [M.ventTiles]: ['jet', '#ffd07e', 52, 7, 19],
  [M.winterIsComing]: ['shards', '#84deff', 83, 4, 12],
  [M.stormClosesIn]: ['lightning', '#aab5ff', 39, -1, -12],
  [M.thisIsMySwamp]: ['ripple', '#64e4aa', 42, 5, -5],
  [M.gravitationalAnomaly]: ['orbit', '#cf96ff', 49, 12, -7],
  [M.bandersnatch]: ['mirror', '#f6e7b9', 64, 7, 0],
  [M.theBirds]: ['feathers', '#e1fcff', 65, 4, -3],
  [M.factoryMustGrow]: ['gears', '#edaf69', 45, 12, 5],
  [M.thinkingWithPortals]: ['portal', '#52e6ff', 58, -7, 12],
  [M.letItGo]: ['shards', '#b9faff', 79, 9, 16],
  [M.magicRoundabout]: ['orbit', '#ff9feb', 62, 5, 12],
  [M.minesweeper]: ['impact', '#ff8b54', 47, -5, -17],
  [M.theRoomba]: ['gears', '#ffab58', 53, 3, 10],
  [M.monumentToGerald]: ['halo', '#ffe8bd', 55, 7, 12],
  [M.tideGoesIn]: ['wave', '#56cfff', 51, 5, 2],
  [M.shakeItOff]: ['impact', '#efae73', 37, 1, -7],
  [M.cropCircles]: ['ripple', '#bcff98', 69, -5, 7],
  [M.oneWayStreet]: ['arrows', '#ffd760', 65, 2, 9],

  [M.youDied]: ['eclipse', '#ff495e', 47, -1, -12],
  [M.gerald]: ['feathers', '#b3a2ff', 61, 3, -2],
  [M.noIDontThinkIWill]: ['mirror', '#ff91cc', 65, -7, 0],
  [M.heavyIsTheCrown]: ['crown', '#ffce60', 52, 3, 7],
  [M.fiftyFirstMoves]: ['smoke', '#cca2ff', 58, -3, -10],
  [M.traitor]: ['slash', '#ff5657', 50, 6, -1],
  [M.conscientiousObjector]: ['guard', '#fff0bd', 64, -2, -5],
  [M.reginaldBeak]: ['feathers', '#ecd7ff', 67, 1, -4],
  [M.speedrun]: ['time', '#ff864e', 73, 0, 12],
  [M.mainCharacterSyndrome]: ['flare', '#ffed87', 70, 7, 16],
  [M.caseOfTheMondays]: ['eclipse', '#9495ff', 51, -2, -5],
  [M.blessYou]: ['jet', '#acf1de', 58, 10, -4],
  [M.deathAndTaxes]: ['coins', '#ffce46', 80, -7, -12],
  [M.imposterSyndrome]: ['mirror', '#fc93f1', 61, -1, -6],
  [M.commitmentIssues]: ['guard', '#fba384', 60, 1, 5],
  [M.lunchBreak]: ['time', '#ffe3aa', 68, -5, -12],
  [M.mine]: ['leap', '#d7ff6b', 52, 14, 5],
  [M.rubberBanding]: ['wave', '#ff8ace', 54, 12, -2],
  [M.peerPressure]: ['arrows', '#9dccff', 59, 4, -1],
  [M.rollForInitiative]: ['dice', '#ffe797', 63, 3, 10],
  [M.whackAMole]: ['impact', '#fc9f76', 51, 7, -5],

  [M.noFlyZone]: ['guard', '#ff7553', 57, 7, 3],
  [M.forgiveMe]: ['cross', '#ffedb4', 67, 7, 12],
  [M.didIDoThat]: ['arrows', '#4cf0ec', 62, 2, 12],
  [M.retaliatorySwipe]: ['slash', '#ff547f', 58, 7, -4],
  [M.quietQuitting]: ['halo', '#ebb7f4', 64, -3, -7],
  [M.forTheEmperor]: ['bolt', '#ff6735', 45, -5, -12],
  [M.theSnap]: ['impact', '#ea9cff', 53, 8, -12],
  [M.bankedEnPassant]: ['time', '#ffcc65', 71, -2, 5],
  [M.yeet]: ['leap', '#f4ff66', 48, 19, 12],
  [M.leapOfFaith]: ['leap', '#8bf3ff', 59, 7, 16],
  [M.getOverHere]: ['bolt', '#ffc25a', 63, -7, -14],
  [M.freakyFriday]: ['mirror', '#da89ff', 59, 12, 7],
  [M.holdMyBread]: ['guard', '#ffde6a', 63, 4, 7],
  [M.runForrestRun]: ['arrows', '#7effd2', 60, 7, 14],
  [M.ctrlZ]: ['time', '#65dcff', 76, -5, -12],
  [M.bulletTime]: ['time', '#9c87ff', 65, -12, -19],
  [M.getOffMyLawn]: ['wave', '#9bf46a', 55, -2, 10],
  [M.dirtHut]: ['guard', '#efb776', 45, 5, 7],
  [M.everyoneHasAPrice]: ['coins', '#ffe076', 78, 7, 12],
  [M.gottaGoFast]: ['jet', '#64cfff', 52, 12, 24],

  [M.darkAndScared]: ['eclipse', '#9689fe', 45, 3, -9],
  [M.ghosts]: ['smoke', '#affaff', 69, 1, -7],
  [M.smokeCloud]: ['smoke', '#c6c6e7', 46, 2, -8],
  [M.knownUnknowns]: ['eclipse', '#cc95ff', 58, -7, -6],
  [M.sus]: ['eye', '#ff8074', 60, 6, 5],
  [M.catMode]: ['eye', '#a4ff81', 69, 3, 7],
  [M.recalculating]: ['gears', '#ffbe58', 71, -6, -13],
  [M.bigBeak]: ['eye', '#ffce4d', 72, 7, 14],
  [M.invisibilityCloak]: ['smoke', '#87baff', 74, -5, -17],
  [M.nightShift]: ['eclipse', '#8987ff', 50, 2, -10],
  [M.footprints]: ['ripple', '#c6d3ff', 60, 3, 0],
  [M.flashlight]: ['flare', '#fff7bc', 67, 5, 16],
  [M.pokerFace]: ['dice', '#e5e4ff', 53, 4, 3],
  [M.shellGame]: ['orbit', '#e8cc89', 64, -7, 5],
  [M.camouflage]: ['spores', '#adc96e', 54, 3, -5],
  [M.jumpScare]: ['lightning', '#d18eff', 38, 6, -5],
  [M.crystalBall]: ['portal', '#efa2ff', 75, 4, 9],
  [M.tells]: ['eye', '#73efff', 75, -2, 5],
  [M.spoilerAlert]: ['flare', '#ffae57', 66, 1, 7],
  [M.masquerade]: ['mirror', '#da94fd', 54, 7, 4],

  [M.hatofulGambit]: ['feathers', '#b7d7ff', 60, 5, -2],
  [M.smallCouncil]: ['crown', '#fed997', 66, 3, 7],
  [M.threeKings]: ['crown', '#f9e25e', 58, 4, 12],
  [M.chancellor]: ['guard', '#ebc7fc', 55, 4, 11],
  [M.twinTelepathy]: ['mirror', '#86f2ff', 70, 5, 0],
  [M.berserker]: ['slash', '#ff5457', 44, 6, -5],
  [M.rejectQueen]: ['slash', '#f14a8c', 61, -5, 7],
  [M.moneyball]: ['coins', '#ffcd57', 76, 7, 4],
  [M.slayQueen]: ['crown', '#ff9eea', 71, 7, 12],
  [M.holyKnight]: ['cross', '#fff4a4', 62, 7, 14],
  [M.lawrenceOfArabia]: ['wave', '#ffbe71', 54, 1, 7],
  [M.hopscotch]: ['leap', '#86ffc9', 67, -5, 7],
  [M.overseasHire]: ['bolt', '#ff9057', 44, 5, -7],
  [M.crabRave]: ['arrows', '#ff8857', 69, 5, -2],
  [M.stonks]: ['coins', '#bbff6c', 69, 7, 14],
  [M.hatchery]: ['shards', '#fff5b6', 73, 4, 7],
  [M.theBodyguard]: ['guard', '#86deff', 48, 7, 12],
  [M.zergRush]: ['spores', '#fbb6d7', 48, 3, 10],
  [M.knightRider]: ['jet', '#ff6960', 47, 7, 15],
  [M.elephantInTheRoom]: ['impact', '#d6a7ff', 40, 7, -2],
  [M.respawn]: ['cross', '#9bf6a1', 57, 7, 16],
} as const satisfies Record<ModifierId, Signature>;

const names = new Map(ALL_MODIFIERS.map((card) => [card.id, card.name]));
export function signature(id: string) {
  if (!Object.hasOwnProperty.call(signatures, id)) return;
  const [motion, color, pitch, second, third] = signatures[id as ModifierId];
  return { id, name: names.get(id) ?? id, motion, color, pitch, second, third };
}
export type Spell = NonNullable<ReturnType<typeof signature>>;
