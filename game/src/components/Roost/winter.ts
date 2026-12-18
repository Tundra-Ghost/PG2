import type { Battle, Goal, Relic } from './types';
import type { Meta } from './campaign';

// Absent on old saves: those runs finish on the original six-district shuffle.
export type Winter = {
  itineraryVersion?: 2;
  marketVersion?: 2;
  servicesVersion?: 2;
  /** Lit neighborhoods for this run. Absent on earlier campaigns. */
  lights?: number[];
  /** Bandstand laundry. The ticket is free and can only be punched in its chapter. */
  laundry?: { ticket: number; punches: number[] };
  /** Purchased boss retry deals. A district can unlock its alternate packet once. */
  encores?: number[];
  bossVersion?: 2;
  chargeReserved?: boolean;
  chargedDistricts?: number[];
  route: number[];
  detour?: 8 | 9;
  returnPath?: number[];
  secrets: number[];
  thief: boolean;
  council?: boolean;
  elites: number[];
  allies: number[];
  foes: number[];
  cleansedAt?: number;
  vault: Relic[];
};

export const rivals = [
  { name: 'Vesper', title: 'Keeper of the east gate', gift: 'armor' },
  { name: 'Rook', title: 'Courier of the black rail', gift: 'haste' },
  { name: 'Finch', title: 'Bellmaker of the north', gift: 'clock' },
] as const;

export const vault: { id: Relic; needs: string; unlocked: (meta: Meta) => boolean }[] = [
  { id: 'medallion', needs: '18 feathers', unlocked: (m) => m.feathers >= 18 },
  { id: 'falcon', needs: 'Catch the silver thief', unlocked: (m) => !!m.secrets },
  { id: 'hourglass', needs: 'Free the Clockwork Belfry', unlocked: (m) => !!m.detours?.includes(9) },
];

export const destinies = [
  ['Free Flock', 'Share every sack among the city’s tables. No bird owns the supply.'],
  ['New Crown', 'Keep the keys. The winter store belongs to your flock.'],
  ['Winter Pact', 'Sign a ration treaty with the rival flocks. Each holds one key.'],
  ['Empty Sky', 'Burn the reserve so no crown can use it again. Lead the survivors south.'],
  ['Last Timeline', 'Wind the great clock back to the first theft. Let the forgotten flock stop it.'],
] as const;

type Challenge = {
  title: string;
  goal: Goal;
  task: string;
  crumbs: number;
  success: (b: Battle) => boolean;
};
const unhurt = (b: Battle) => !b.casualties.length;
const noCards = (b: Battle) => !b.usedCards?.length;
// Two optional right-lane encounters per chapter. The extra condition never
// invalidates a normal win or costs a life.
export const challenges: Challenge[] = [
  { title: 'Bare Talons', goal: 'hunt', task: 'Use no consumables.', crumbs: 24, success: noCards },
  { title: 'Clean Sweep', goal: 'heist', task: 'Finish without a casualty.', crumbs: 32, success: unhurt },
  {
    title: 'Night Watch',
    goal: 'hold',
    task: 'Capture at least two enemies.',
    crumbs: 26,
    success: (b) => b.kills >= 2,
  },
  {
    title: 'Express',
    goal: 'escort',
    task: 'Arrive with at least two rounds left.',
    crumbs: 35,
    success: (b) => b.limit - b.turn >= 2,
  },
  {
    title: 'Bull Market',
    goal: 'frenzy',
    task: 'Get two captures in one turn.',
    crumbs: 28,
    success: (b) => b.combo >= 2,
  },
  {
    title: 'Last Bid',
    goal: 'clear',
    task: 'Lose at most one bird.',
    crumbs: 36,
    success: (b) => b.casualties.length <= 1,
  },
  {
    title: 'Silent Run',
    goal: 'heist',
    task: 'Carry out the heist without consumables.',
    crumbs: 30,
    success: noCards,
  },
  {
    title: 'Cold Blood',
    goal: 'survive',
    task: 'Keep the king alive.',
    crumbs: 40,
    success: (b) => b.units.some((p) => p.id === b.leader && !p.enemy),
  },
  {
    title: 'Bell Guard',
    goal: 'turf',
    task: 'Hold the territory with no casualties.',
    crumbs: 42,
    success: unhurt,
  },
  {
    title: 'Requiem',
    goal: 'clear',
    task: 'Finish early without consumables.',
    crumbs: 44,
    success: (b) => noCards(b) && b.turn < b.limit,
  },
  {
    title: 'Red Dawn',
    goal: 'frenzy',
    task: 'Take three enemies in one turn.',
    crumbs: 46,
    success: (b) => b.combo >= 3,
  },
  {
    title: 'High Wire',
    goal: 'escort',
    task: 'Deliver the king with no casualties or consumables.',
    crumbs: 52,
    success: (b) => noCards(b) && unhurt(b),
  },
];

export type Payment = 'meal' | 'field' | 'train' | 'wind' | 'card' | 'curse' | 'coin' | 'tithe' | 'map';
type Event = {
  title: string;
  scene: string;
  offer: [string, Payment];
  betray: [string, Payment];
};

// Each run deals eighteen of these without replacement. Each encounter brings
// back a rival who may be an ally, a foe, or neutral when the letter arrives.
export const events: Event[] = [
  {
    title: 'Bread line',
    scene: 'The soup cart has one wheel in a drain. The crowd is already pushing.',
    offer: ['Lift the cart together', 'field'],
    betray: ['Take the till', 'coin'],
  },
  {
    title: 'Ink & frost',
    scene: 'A list of safe houses is turning to pulp in the snow.',
    offer: ['Copy the addresses', 'map'],
    betray: ['Sell the last dry page', 'tithe'],
  },
  {
    title: 'A brass egg',
    scene: 'Something inside the egg ticks in time with the cathedral bell.',
    offer: ['Return it to the nest', 'wind'],
    betray: ['Crack the lock', 'curse'],
  },
  {
    title: 'Cold snap',
    scene: 'A gutter froze around a courier’s leg. The sun sets in five minutes.',
    offer: ['Bring boiling water', 'meal'],
    betray: ['Fly off with the mail', 'card'],
  },
  {
    title: 'Black sails',
    scene: 'A barge full of grain slips its mooring. The towline is just within reach.',
    offer: ['Gather a towing crew', 'train'],
    betray: ['Claim salvage rights', 'coin'],
  },
  {
    title: 'Stray match',
    scene: 'A fire inches towards the flour sacks. There is only one bucket.',
    offer: ['Douse the flames', 'field'],
    betray: ['Save the contraband', 'curse'],
  },
  {
    title: 'The courier',
    scene: 'A young messenger is asleep on a pile of unsigned passes.',
    offer: ['Finish the route', 'map'],
    betray: ['Forge three stamps', 'tithe'],
  },
  {
    title: 'Lost signal',
    scene: 'The night train is coming. Both lanterns shine the same red.',
    offer: ['Fly a warning', 'card'],
    betray: ['Strip the copper wire', 'coin'],
  },
  {
    title: 'First light',
    scene: 'Morning reveals a trail of frozen crumbs leading straight to a trap.',
    offer: ['Teach the hatchlings', 'train'],
    betray: ['Collect the bait', 'curse'],
  },
  {
    title: 'Wax seal',
    scene: 'A grain warrant bears two signatures. One belongs to a dead bird.',
    offer: ['Expose the clerk', 'field'],
    betray: ['Demand a cut', 'tithe'],
  },
  {
    title: 'Thin ice',
    scene: 'An ice skater dropped a parcel through a crack in the lake.',
    offer: ['Buy a diving line', 'meal'],
    betray: ['Keep the parcel', 'card'],
  },
  {
    title: 'Last loaf',
    scene: 'Two families have a claim on the very last loaf of rye.',
    offer: ['Cut six equal slices', 'wind'],
    betray: ['Auction it whole', 'coin'],
  },
  {
    title: 'Bell rope',
    scene: 'A toll will warn the patrols. Silence will leave the gate undefended.',
    offer: ['Stand a double watch', 'train'],
    betray: ['Sell the guard rota', 'tithe'],
  },
  {
    title: 'Pale coin',
    scene: 'The dead ferryman left a cold silver penny under his tongue.',
    offer: ['Leave a second coin', 'meal'],
    betray: ['Make a wish', 'curse'],
  },
  {
    title: 'Ripped tent',
    scene: 'Three gusts have split the canvas. A fourth will scatter the medicine.',
    offer: ['Lash down the poles', 'wind'],
    betray: ['Pocket a vial', 'card'],
  },
  {
    title: 'Wind tunnel',
    scene: 'An air shaft carries a whisper from a sealed platform below.',
    offer: ['Guide the rescue', 'map'],
    betray: ['Charge a passage fee', 'coin'],
  },
  {
    title: 'Broken oath',
    scene: 'A witness offers to testify against the Crown for safe passage.',
    offer: ['Escort the witness', 'field'],
    betray: ['Collect the bounty', 'tithe'],
  },
  {
    title: 'Dead drop',
    scene: 'A single black glove hangs from a rail. Inside it is a warm stone.',
    offer: ['Share the heat', 'wind'],
    betray: ['Swallow the stone', 'curse'],
  },
  {
    title: 'Open cage',
    scene: 'A decoy bird begs for a way past the wire and out of the market.',
    offer: ['Draw the guards away', 'train'],
    betray: ['Hand over the key', 'coin'],
  },
  {
    title: 'The squall',
    scene: 'A white wall of snow hides the bridge and its last three passengers.',
    offer: ['Light a landing flare', 'card'],
    betray: ['Keep the relief box', 'tithe'],
  },
  {
    title: 'Back door',
    scene: 'Someone left the bakery unlocked. A list of debtors lies by the oven.',
    offer: ['Settle the smallest debts', 'meal'],
    betray: ['Sell the ledger', 'coin'],
  },
  {
    title: 'Night class',
    scene: 'A retired spy offers to teach the roost how to spot a tail.',
    offer: ['Open the lesson to all', 'train'],
    betray: ['Trade the spy’s name', 'card'],
  },
  {
    title: 'High water',
    scene: 'The river has swallowed the old path. A light still burns on the pier.',
    offer: ['Mark a safer route', 'map'],
    betray: ['Loot the empty boats', 'curse'],
  },
  {
    title: 'Ash garden',
    scene: 'A warm vent feeds a garden of winter wheat. The owner is nowhere in sight.',
    offer: ['Leave seed for spring', 'field'],
    betray: ['Cut every stalk', 'coin'],
  },
];

export type RivalHistory = {
  wins: number;
  losses: number;
  aid: number;
  feuds: number;
  last: 'win' | 'loss' | 'aid' | 'feud';
};

// Dialogue addresses the player's last encounter. These records never
// participate in the route seed, battle setup or the next run's alliances.
const remarks = [
  {
    win: 'I still see your shadow slipping through my gate.',
    loss: 'I barred the east gate once. Bring a better key.',
    aid: 'You stood beside me. The east ward remembers.',
    feud: 'I have changed every lock since you left.',
  },
  {
    win: 'My fastest train came second. Once.',
    loss: 'That last whistle was for you. Still missed it.',
    aid: 'I kept your seat by the window.',
    feud: 'Your name is on every wanted poster on the line.',
  },
  {
    win: 'I rang the bells for your victory. Never said I enjoyed it.',
    loss: 'You fell on the sixth toll. Count more carefully.',
    aid: 'The north bell has your name carved inside it.',
    feud: 'I melted down the bell we made together.',
  },
];
export function rivalMemory(meta: Meta, id: number): string {
  const record = meta.rivalHistory?.[id];
  return record ? (remarks[id]?.[record.last] ?? '') : '';
}
export function remember(meta: Meta, id: number, last: RivalHistory['last']): Meta {
  const prev = meta.rivalHistory?.[id] ?? { wins: 0, losses: 0, aid: 0, feuds: 0 };
  const field = { win: 'wins', loss: 'losses', aid: 'aid', feud: 'feuds' } as const;
  const key = field[last];
  return {
    ...meta,
    lastRival: id,
    rivalHistory: { ...meta.rivalHistory, [id]: { ...prev, [key]: prev[key] + 1, last } },
  };
}
