import { MODIFIER_IDS } from '../modifiers/ids';
import type { MapNode } from './map';
import type { StoryLine, StoryNpc } from './tower1Npcs';

/**
 * Tower 2's opponents (docs/story/tower-2.md sections 4 and 10). Each plays a
 * Pigeon bot with a seeded slip rate and a fixed loadout. The Archivist's
 * entry is added with the boss (archivist.ts).
 */

const line = (id: string, speaker: string | null, text: string): StoryLine => ({ id, speaker, text });

export const TOWER_2_NPCS: readonly StoryNpc[] = [
  {
    id: 'npc:penny-farthing', name: 'Penny Farthing', short: 'Penny', who: "Age 15. The bell-ringer's apprentice. Always running, always late.", bot: 'pigeon', depth: 1, slip: 0.15,
    cards: [MODIFIER_IDS.gottaGoFast], gimmick: 'Her pieces are always in a hurry.',
    intro: [
      line('penny.1', 'Penny', 'Okay, quick game, I have to ring the bell at two.'),
      line('penny.2', 'Viktor', 'It is ten to two now.'),
      line('penny.3', 'Penny', "Then it'll be a VERY quick game."),
    ],
    onLose: [line('penny.lose.1', 'Penny', 'Oh no. Oh no, the bell.'), line('penny.lose.2', null, 'The bell rings anyway.')],
    onWin: [line('penny.win', 'Penny', 'Ha! And with four minutes to spare.')],
  },
  {
    id: 'npc:tick-and-tock', name: 'Mr. Tick and Mr. Tock', short: 'Tick and Tock', who: 'Two clock-winders. They have disagreed about the time since 1974.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.magicRoundabout], gimmick: 'The middle of the board turns like a clock.',
    intro: [
      line('ticktock.1', 'Mr. Tick', "Your move. It's three o'clock."),
      line('ticktock.2', 'Mr. Tock', "It's five past."),
      line('ticktock.3', 'Mr. Tick', 'Three.'),
      line('ticktock.4', 'Viktor', 'Does it matter?'),
      line('ticktock.5', 'Mr. Tick and Mr. Tock', 'YES.'),
    ],
    onLose: [line('ticktock.lose.1', 'Mr. Tick', 'Well, it was three when we started.'), line('ticktock.lose.2', 'Mr. Tock', 'Five past.')],
    onWin: [line('ticktock.win', 'Mr. Tick and Mr. Tock', 'Right on time. (they look at each other, horrified to agree)')],
  },
  {
    id: 'npc:agatha-overdue', name: 'Agatha Overdue', short: 'Agatha', who: 'Head librarian. Collects late fees. Whispers everything.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.ctrlZ, MODIFIER_IDS.lunchBreak], gimmick: 'She can take a move back. Her rooks and Queen take lunch.',
    intro: [
      line('agatha.1', 'Agatha', '(whispering) "Silence in the reading room, please."'),
      line('agatha.2', 'Viktor', '(whispering) "I have not said anything."'),
      line('agatha.3', 'Agatha', '(whispering) "And yet."'),
    ],
    onLose: [line('agatha.lose', 'Agatha', "(whispering) \"That one's overdue.\"")],
    onWin: [line('agatha.win', 'Agatha', '(stamps the score sheet) "Returned."')],
  },
  {
    id: 'npc:barnaby-snooze', name: 'Barnaby Snooze', short: 'Barnaby', who: 'Night watchman. Asleep for most of the match. Wakes up sharp.', bot: 'pigeon', depth: 1, slip: 0.05,
    cards: [MODIFIER_IDS.bulletTime, MODIFIER_IDS.fiftyFirstMoves], gimmick: 'His knights jump twice. He forgets his opening.',
    intro: [
      line('barnaby.1', null, 'Barnaby is asleep at the board.'),
      line('barnaby.2', 'Viktor', 'Excuse me.'),
      line('barnaby.3', 'Barnaby', '(without opening his eyes) "Knight to f6."'),
      line('barnaby.4', 'Viktor', 'I have not moved yet.'),
      line('barnaby.5', 'Barnaby', '"I know." (snores)'),
    ],
    onLose: [line('barnaby.lose', 'Barnaby', 'Wake me for the rematch.')],
    onWin: [line('barnaby.win', 'Barnaby', '(still asleep) "Mate."')],
  },
  {
    id: 'npc:wendell-hindsight', name: 'Dr. Wendell Hindsight', short: 'Hindsight', who: 'Historian. Predicts the past with total accuracy.', bot: 'pigeon', depth: 2, slip: 0.15,
    cards: [MODIFIER_IDS.tideGoesIn, MODIFIER_IDS.crystalBall], gimmick: 'The tide comes in on ranks 4 and 5.',
    intro: [
      line('hindsight.1', 'Hindsight', "I've studied this game very closely."),
      line('hindsight.2', 'Viktor', 'We have not played it yet.'),
      line('hindsight.3', 'Hindsight', "I'm a historian. I'll study it closely afterwards. Same thing."),
    ],
    onLose: [line('hindsight.lose', 'Hindsight', 'Ah. Of course. In hindsight.')],
    onWin: [line('hindsight.win', 'Hindsight', 'I could have told you that. I will, later.')],
  },
  {
    id: 'npc:the-carrier', name: 'The Carrier', who: "A pigeon in a postman's cap. Delivers yesterday's mail.", bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.holdMyBread, MODIFIER_IDS.runForrestRun], gimmick: 'A pawn holds your bread. One piece runs.',
    intro: [
      line('carrier.1', null, 'A pigeon in a postman\'s cap drops an envelope on the board. It is addressed to Viktor. It says "You lost."'),
      line('carrier.2', 'Viktor', 'This is dated tomorrow.'),
      line('carrier.3', 'The Carrier', '(taps the date. Taps the board.)'),
    ],
    onLose: [line('carrier.lose', 'The Carrier', '(delivers a second envelope. It says "Never mind.")')],
    onWin: [line('carrier.win', 'The Carrier', '(delivers a receipt)')],
  },
  {
    id: 'npc:madame-horologe', name: 'Madame Horologe', short: 'Horologe', who: 'Master clockmaker. Hears every tick. Hates a slow move.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.bulletTime, MODIFIER_IDS.gottaGoFast, MODIFIER_IDS.caseOfTheMondays], gimmick: 'Fast knights, fast pieces, slow Mondays.',
    intro: [
      line('horologe.1', 'Horologe', 'Every move you take, I hear it tick.'),
      line('horologe.2', 'Viktor', 'There is no clock.'),
      line('horologe.3', 'Horologe', 'There is always a clock, Monsieur. Yours is slow.'),
    ],
    onLose: [line('horologe.lose', 'Horologe', 'Precise. I hate it. Well done.')],
    onWin: [line('horologe.win', 'Horologe', 'Tick. Tock. Next.')],
  },
  {
    id: 'npc:blitz-bertrand', name: '"Blitz" Bertrand', short: 'Bertrand', who: 'A park hustler. No clock here. It makes him itch.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.gottaGoFast, MODIFIER_IDS.runForrestRun, MODIFIER_IDS.retaliatorySwipe], gimmick: 'Everything moves fast and hits back.',
    intro: [
      line('bertrand.1', 'Bertrand', 'No clock? No clock?! How do you know when you\'ve lost?'),
      line('bertrand.2', 'Viktor', 'Checkmate.'),
      line('bertrand.3', 'Bertrand', "Weird. Okay. Let's go, let's go, let's go."),
    ],
    onLose: [line('bertrand.lose', 'Bertrand', 'Rematch. Rematch. Rematch.')],
    onWin: [line('bertrand.win', 'Bertrand', 'Good game, good game, good game. (already setting up the next one)')],
  },
  {
    id: 'npc:reginald-beak', name: 'Reginald Beak, Chief Critic', short: 'Reginald', who: 'Gatekeeper of the Reading Room. Reviews every move. His face does not change.', bot: 'pigeon', depth: 2, slip: 0,
    cards: [MODIFIER_IDS.reginaldBeak, MODIFIER_IDS.bulletTime, MODIFIER_IDS.ctrlZ], gimmick: 'The gatekeeper. Reviews every move. Pays 2 extra Prestige.',
    intro: [
      line('reginald.1', null, 'The Reading Room. A long table. At the far end, a pigeon in a waistcoat with a notebook. His face does not change.'),
      line('reginald.2', 'Viktor', 'You review games.'),
      line('reginald.3', 'Reginald', 'I review everything.'),
      line('reginald.4', 'Viktor', 'What did you think of my last one?'),
      line('reginald.5', 'Reginald', 'Seven out of ten. Too many pieces.'),
    ],
    onLose: [line('reginald.lose', 'Reginald', 'Eight out of ten. Too few pieces. (writes it down)')],
    onWin: [line('reginald.win', 'Reginald', "Six out of ten. You'll want to see the notes. (there are forty pages)")],
  },
];

/** The floor 7 gatekeeper (tower-2.md section 3). */
export const REGINALD_ID = 'npc:reginald-beak';
/** Extra Prestige for beating a gatekeeper (README section 13). */
export const GATEKEEPER_PRESTIGE = 2;
/** Feathers a gatekeeper win pays (tower-2.md section 4). */
export const GATEKEEPER_FEATHERS = 40;

/** Lines when a Tower 2 run ends before the boss. */
export const TOWER_2_RUN_END: readonly StoryLine[] = [
  line('t2.runend.1', 'Agatha', '(whispering) "Your card expires at closing. Come back tomorrow."'),
  line('t2.runend.2', 'Viktor', 'I will.'),
];

const BY_ID = new Map(TOWER_2_NPCS.map(npc => [npc.id, npc]));

/** Floor 1 opponents are not met again on later Match nodes. */
const MATCH_POOL = ['npc:agatha-overdue', 'npc:barnaby-snooze', 'npc:wendell-hindsight', 'npc:the-carrier'] as const;
const TOUGH_POOL = ['npc:madame-horologe', 'npc:blitz-bertrand'] as const;
/** Hindsight from floor 3, the Carrier from floor 5 (tower-2.md section 4). */
const MIN_FLOOR: Partial<Record<string, number>> = { 'npc:wendell-hindsight': 3, 'npc:the-carrier': 5 };

function hash(seed: number, text: string): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x5bd1e995) >>> 0;
  return h >>> 0;
}

export function tower2Npc(id: string): StoryNpc | undefined {
  return BY_ID.get(id as StoryNpc['id']);
}

/**
 * Who Viktor plays at a regular Tower 2 match node: a fixed node names its
 * NPC, otherwise the run seed picks one. Two nodes of one type on a floor get
 * neighbouring entries, so they never show the same opponent.
 */
export function tower2Opponent(node: Pick<MapNode, 'id' | 'type' | 'floor' | 'content'>, seed: number, floorNodes: readonly Pick<MapNode, 'id' | 'type'>[] = []): StoryNpc | null {
  if (node.type === 'boss') return null;
  if (node.content && BY_ID.has(node.content as StoryNpc['id'])) return BY_ID.get(node.content as StoryNpc['id'])!;
  const pool: readonly string[] = node.type === 'tough' ? TOUGH_POOL : MATCH_POOL.filter(id => (MIN_FLOOR[id] ?? 0) <= node.floor);
  const index = Math.max(0, floorNodes.filter(n => n.type === node.type).findIndex(n => n.id === node.id));
  return BY_ID.get(pool[(hash(seed, `t2floor${node.floor}`) + index) % pool.length] as StoryNpc['id'])!;
}
