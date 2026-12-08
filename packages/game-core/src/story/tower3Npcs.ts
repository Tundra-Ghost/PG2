import { MODIFIER_IDS } from '../modifiers/ids';
import type { MapNode } from './map';
import type { StoryLine, StoryNpc } from './tower1Npcs';
import { groundskeeperCards } from './boss/groundskeeper';

/** The Groundskeeper's seeded slips (tower-3.md section 9; tuned by the balance run). */
export const GROUNDSKEEPER_SLIP = 0.05;

/**
 * Tower 3's opponents (docs/story/tower-3.md sections 4 and 10). Each plays a
 * Pigeon bot with a seeded slip rate and a fixed loadout. The Groundskeeper's
 * entry comes with the boss.
 */

const line = (id: string, speaker: string | null, text: string): StoryLine => ({ id, speaker, text });

export const TOWER_3_NPCS: readonly StoryNpc[] = [
  {
    id: 'npc:rowan-thistle', name: 'Rowan Thistle', short: 'Rowan', who: 'Age 12. Junior gardener. Waters everything, the board included.', bot: 'pigeon', depth: 1, slip: 0.15,
    cards: [MODIFIER_IDS.thisIsMySwamp], gimmick: 'The middle of the board is a swamp.',
    intro: [
      line('rowan.1', 'Rowan', "Careful in the middle. It's boggy."),
      line('rowan.2', 'Viktor', 'It is a chessboard.'),
      line('rowan.3', 'Rowan', "It's a boggy chessboard."),
    ],
    onLose: [line('rowan.lose', 'Rowan', "Fair enough. I'll water it more next time.")],
    onWin: [line('rowan.win', 'Rowan', 'Told you it was boggy.')],
  },
  {
    id: 'npc:allotment-committee', name: 'The Allotment Committee', short: 'The Committee', who: 'Three retirees in one chair. They vote on every move and it takes a while.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.cropCircles], gimmick: 'Now and then a crop circle keeps pieces safe.',
    intro: [
      line('committee.1', 'Chair', 'Motion to move the knight.'),
      line('committee.2', 'Second', 'Seconded.'),
      line('committee.3', 'Third', 'Can we discuss the knight first?'),
      line('committee.4', 'Viktor', 'It is your move.'),
      line('committee.5', 'Chair', 'Noted. Motion to discuss the knight.'),
    ],
    onLose: [line('committee.lose.1', 'Chair', 'Motion to request a rematch.'), line('committee.lose.2', 'Second', 'Seconded.'), line('committee.lose.3', 'Third', 'Can we discuss it first?')],
    onWin: [line('committee.win', 'Chair', 'Carried unanimously.')],
  },
  {
    id: 'npc:petunia-pottage', name: 'Petunia Pottage', short: 'Petunia', who: 'Grows the prize marrow. Talks about it.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.stonks, MODIFIER_IDS.blessYou], gimmick: 'Two pawns traded for a knight. Someone keeps sneezing.',
    intro: [
      line('petunia.1', 'Petunia', 'Have you seen my marrow?'),
      line('petunia.2', 'Viktor', 'Yes.'),
      line('petunia.3', 'Petunia', 'Have you seen it properly?'),
    ],
    onLose: [line('petunia.lose', 'Petunia', "Marrow's still bigger than your rook.")],
    onWin: [line('petunia.win', 'Petunia', 'Fourteen and a half pounds of victory.')],
  },
  {
    id: 'npc:ferdinand-fungus', name: 'Ferdinand Fungus', short: 'Ferdinand', who: 'Mushroom forager. Will eat anything once.', bot: 'pigeon', depth: 1, slip: 0.05,
    cards: [MODIFIER_IDS.cordycepticSpread], gimmick: 'An infection spreads across the board.',
    intro: [
      line('ferdinand.1', 'Ferdinand', 'Found this on the board. (eats it)'),
      line('ferdinand.2', 'Viktor', 'That was a pawn.'),
      line('ferdinand.3', 'Ferdinand', 'Bit chewy.'),
    ],
    onLose: [line('ferdinand.lose', 'Ferdinand', "I've had worse. I've eaten worse.")],
    onWin: [line('ferdinand.win', 'Ferdinand', "Spreads, doesn't it. The good stuff spreads.")],
  },
  {
    id: 'npc:barry-the-beekeeper', name: 'Barry the Beekeeper', short: 'Barry', who: "In a full bee suit. Can't see the board well. Doesn't need to.", bot: 'pigeon', depth: 2, slip: 0.15,
    cards: [MODIFIER_IDS.theBirds, MODIFIER_IDS.holdMyBread], gimmick: 'A flock lands on the board. His pawns guard a neighbour.',
    intro: [
      line('barry.1', 'Barry', "(muffled, through the veil) \"Don't mind the bees.\""),
      line('barry.2', 'Viktor', 'Those are pigeons.'),
      line('barry.3', 'Barry', "\"Are they?\" (lifts the veil, looks, puts it back down) \"Don't mind the bees.\""),
    ],
    onLose: [line('barry.lose', 'Barry', "They're very calm today. Must be you.")],
    onWin: [line('barry.win', 'Barry', 'The bees did most of it.')],
  },
  {
    id: 'npc:dr-lichen', name: 'Dr. Lichen', short: 'Lichen', who: 'Botanist. Speaks very slowly. Plays very fast.', bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.factoryMustGrow, MODIFIER_IDS.getOffMyLawn], gimmick: 'Ranks 4 and 5 are conveyor belts. Her King shoves your pawns back.',
    intro: [
      line('lichen.1', 'Dr. Lichen', 'Some... things... take... time.'),
      line('lichen.2', null, 'Her move is instant.'),
      line('lichen.3', 'Viktor', 'That did not.'),
    ],
    onLose: [line('lichen.lose', 'Dr. Lichen', 'Slow... and... steady.')],
    onWin: [line('lichen.win', 'Dr. Lichen', 'Mate. (fast)')],
  },
  {
    id: 'npc:mortimer-mole', name: 'Mortimer Mole', short: 'Mortimer', who: 'The mole-catcher. Has never caught a mole. Has dug a great many holes.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.minesweeper, MODIFIER_IDS.dirtHut], quirk: 'quirk:mines_big_board', quirkRules: 2, gimmick: 'Hidden mines on the middle ranks. His rooks build walls.',
    intro: [
      line('mortimer.1', 'Mortimer', "Watch your step. I've been busy."),
      line('mortimer.2', 'Viktor', 'Where are the holes?'),
      line('mortimer.3', 'Mortimer', "If I told you, they wouldn't be holes. They'd be directions."),
    ],
    onLose: [line('mortimer.lose', 'Mortimer', 'Fell in my own one. Happens.')],
    onWin: [line('mortimer.win', 'Mortimer', 'Mind the gap.')],
  },
  {
    id: 'npc:mycelia-spore', name: 'Professor Mycelia Spore', short: 'Spore', who: 'Mycologist. Believes the fungus is the real player.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.cordycepticSpread, MODIFIER_IDS.leapOfFaith], gimmick: 'The infection spreads. Her bishops jump.',
    intro: [
      line('spore.1', 'Spore', "You think you're playing me. You're playing the network."),
      line('spore.2', 'Viktor', 'I am playing chess.'),
      line('spore.3', 'Spore', "The network plays chess too. It's very patient."),
    ],
    onLose: [line('spore.lose', 'Spore', 'The network will remember this.')],
    onWin: [line('spore.win', 'Spore', 'The network thanks you for your contribution.')],
  },
  {
    id: 'npc:hedge-maze-pigeon', name: 'Pigeon, Street Theory Grandmaster', short: 'Pigeon', who: 'Gatekeeper of the Hedge Maze. He followed Viktor from the bell tower. Nobody knows how.', bot: 'pigeon', depth: 2, slip: 0.08,
    cards: [MODIFIER_IDS.theBirds, MODIFIER_IDS.hopscotch, MODIFIER_IDS.yeet], gimmick: 'The gatekeeper. Pigeons everywhere. Pays 2 extra Prestige.',
    // 8 Dec 2026: Lawrence Of Arabia left, so he fits 8 points after Hopscotch went to 3. Older runs keep it.
    // 8 Dec 2026: 8% slips (was none). Hopscotch keeping the rook made him about 24 points harder (balance-report.md).
    before: { cards: [MODIFIER_IDS.theBirds, MODIFIER_IDS.hopscotch, MODIFIER_IDS.lawrenceOfArabia, MODIFIER_IDS.yeet], gimmick: 'The gatekeeper. Pigeons everywhere. Pays 2 extra Prestige.' },
    intro: [
      line('hedgepigeon.1', null, 'The centre of the hedge maze. A stone table. Pigeon in his flat cap, setting up pieces without looking.'),
      line('hedgepigeon.2', 'Viktor', 'You were in the bell tower.'),
      line('hedgepigeon.3', 'Pigeon', 'Coo.'),
      line('hedgepigeon.4', 'Viktor', 'How did you get here before me?'),
      line('hedgepigeon.5', 'Pigeon', '(points up. There is a hole in the glass roof.)'),
    ],
    onLose: [line('hedgepigeon.lose', 'Pigeon', '(picks up his cap, nods, leaves through the roof)')],
    onWin: [line('hedgepigeon.win', 'Pigeon', '(sets up the pieces again without being asked)')],
  },
  {
    id: 'npc:groundskeeper', name: 'Hazel Moss, the Groundskeeper', short: 'Groundskeeper', who: 'Has kept the city parks for forty years, and fed every pigeon in them. Her notebook says she raised the flock that landed on your board.', bot: 'pigeon', depth: 2, slip: GROUNDSKEEPER_SLIP,
    cards: groundskeeperCards().map(pick => pick.id), gimmick: 'Pruning Season: she plants seedlings that grow into hedges a round later. Land on a seedling to trample it. Her mower circles the edge.',
    intro: [
      line('gk.1', null, 'The top of the glasshouse. A single raised bed, the size of a chessboard, because it is one. A woman in an apron and pearls kneels beside it, planting something. A pigeon sits in a flowerpot on the rim.'),
      line('gk.2', 'Groundskeeper', "Mind your feet, dear. Don't step on the bishops. They've only just come up."),
      line('gk.3', 'Viktor', 'Bishops do not come up.'),
      line('gk.4', 'Groundskeeper', "Everything comes up if you're patient."),
      line('gk.5', 'Viktor', 'Your notebook. You raised the pigeons. The ones at my championship.'),
      line('gk.6', 'Groundskeeper', "Lovely birds. Nervous. They'd never seen so many people sitting so still."),
      line('gk.7', 'Viktor', 'They cost me everything.'),
      line('gk.8', 'Groundskeeper', "(pats the soil) \"Then let's see what grows back.\""),
      line('gk.9', 'Basil', '(shifts in the flowerpot)'),
    ],
    onLose: [
      line('gk.lose.1', 'Groundskeeper', '(sits back on her heels) "Well. That came up."'),
      line('gk.lose.2', 'Viktor', 'I won.'),
      line('gk.lose.3', 'Groundskeeper', 'You did. Despite the hedges. Despite the birds. Despite yourself, a bit.'),
      line('gk.lose.4', 'Viktor', 'Why did you raise them? The pigeons.'),
      line('gk.lose.5', 'Groundskeeper', 'Nobody else was feeding them. (hands Viktor a small pot with a seedling in it) "Water that once a week. Talk to it firmly."'),
      line('gk.lose.6', 'Basil', '(climbs out of the flowerpot. Climbs into Viktor\'s coat pocket.)'),
      line('gk.lose.7', null, 'Under the pot is an envelope sealed with mirrored wax. Viktor sees his own face in the seal. It bows to him.'),
      line('gk.lose.8', 'Viktor', '...Of course it does.'),
    ],
    onWin: [
      line('gk.win.1', 'Groundskeeper', "There. Back to the soil. You'll come up again."),
      line('gk.win.2', 'Viktor', 'I am not a plant.'),
      line('gk.win.3', 'Groundskeeper', "Everyone's a bit of a plant, dear."),
      { ...line('gk.win.4', 'Viktor', '...Which bit.'), variant: '51+' },
    ],
  },
];

/** The floor 8 gatekeeper (tower-3.md section 3). */
export const HEDGE_PIGEON_ID = 'npc:hedge-maze-pigeon';

/** Lines when a Tower 3 run ends before the boss. */
export const TOWER_3_RUN_END: readonly StoryLine[] = [
  line('t3.runend.1', 'Rowan', 'Same time next week? Bring boots.'),
  line('t3.runend.2', 'Viktor', 'I own boots now.'),
];

/** Lines when Viktor reaches Tower 3. */
export const TOWER_3_ARRIVAL: readonly StoryLine[] = [
  line('t3.arrive.1', null, 'A glasshouse, sixteen floors high. Every pane is fogged. A sign: THE OLD PALM HOUSE. PLEASE DO NOT TOUCH THE FUNGUS. THE FUNGUS WILL TOUCH YOU.'),
  line('t3.arrive.2', 'Viktor', 'This is a greenhouse.'),
  line('t3.arrive.3', 'Rowan', "(watering a chessboard) \"It's a chess club. The greenhouse is just where it grew.\""),
  line('t3.arrive.4', 'Viktor', 'Why are you watering the board?'),
  line('t3.arrive.5', 'Rowan', 'So it grows.'),
];

const BY_ID = new Map(TOWER_3_NPCS.map(npc => [npc.id, npc]));

/** Floor 1 opponents are not met again on later Match nodes. */
const MATCH_POOL = ['npc:petunia-pottage', 'npc:ferdinand-fungus', 'npc:barry-the-beekeeper', 'npc:dr-lichen'] as const;
const TOUGH_POOL = ['npc:mortimer-mole', 'npc:mycelia-spore'] as const;
/** Barry from floor 3, Dr. Lichen from floor 5 (tower-3.md section 4). */
const MIN_FLOOR: Partial<Record<string, number>> = { 'npc:barry-the-beekeeper': 3, 'npc:dr-lichen': 5 };

function hash(seed: number, text: string): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x5bd1e995) >>> 0;
  return h >>> 0;
}

export function tower3Npc(id: string): StoryNpc | undefined {
  return BY_ID.get(id as StoryNpc['id']);
}

/**
 * Who Viktor plays at a regular Tower 3 match node: a fixed node names its
 * NPC, otherwise the run seed picks one. Two nodes of one type on a floor get
 * neighbouring entries, so they never show the same opponent. Null for the
 * boss until the Groundskeeper is built.
 */
export function tower3Opponent(node: Pick<MapNode, 'id' | 'type' | 'floor' | 'content'>, seed: number, floorNodes: readonly Pick<MapNode, 'id' | 'type'>[] = []): StoryNpc | null {
  if (node.type === 'boss') return BY_ID.get('npc:groundskeeper' as StoryNpc['id']) ?? null;
  if (node.content && BY_ID.has(node.content as StoryNpc['id'])) return BY_ID.get(node.content as StoryNpc['id'])!;
  const pool: readonly string[] = node.type === 'tough' ? TOUGH_POOL : MATCH_POOL.filter(id => (MIN_FLOOR[id] ?? 0) <= node.floor);
  const index = Math.max(0, floorNodes.filter(n => n.type === node.type).findIndex(n => n.id === node.id));
  return BY_ID.get(pool[(hash(seed, `t3floor${node.floor}`) + index) % pool.length] as StoryNpc['id'])!;
}
