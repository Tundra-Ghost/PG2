import { MODIFIER_IDS } from '../modifiers/ids';
import type { MapNode } from './map';
import { PRODIGY_ID, prodigyCards } from './boss/prodigy';

/**
 * Tower 1's opponents (docs/story/tower-1.md section 4 and 9). Each is an
 * `npc:<id>` profile on an existing bot with a fixed loadout. Lines have text
 * ids so the dialogue can change without code changes.
 */

export type StoryBot = 'egg' | 'chick' | 'pigeon';

export interface StoryLine {
  id: string;
  /** Who speaks. A stage direction has no speaker. */
  speaker: string | null;
  text: string;
}

export interface StoryNpc {
  id: `npc:${string}`;
  name: string;
  who: string;
  bot: StoryBot;
  /** Pigeon bot depth. */
  depth?: number;
  /** Fixed cards, in activation order. */
  cards: string[];
  /** The opponent's gimmick, shown on the Draft screen. */
  gimmick: string;
  intro: StoryLine[];
  /** Said when the NPC loses (Viktor wins). */
  onLose?: StoryLine[];
  /** Said when the NPC wins. */
  onWin?: StoryLine[];
}

const line = (id: string, speaker: string | null, text: string): StoryLine => ({ id, speaker, text });

export const TOWER_1_NPCS: readonly StoryNpc[] = [
  {
    id: 'npc:toby', name: 'Toby', who: 'Age 6. Has brought a toy dinosaur. Insists it is a pigeon.', bot: 'egg',
    cards: [MODIFIER_IDS.monumentToGerald], gimmick: 'A statue of Gerald stands in the way.',
    intro: [
      line('toby.1', 'Toby', "This is my dinosaur. He's a pigeon."),
      line('toby.2', 'Viktor', 'He is a dinosaur.'),
      line('toby.3', 'Toby', 'Pigeons ARE dinosaurs.'),
      line('toby.4', 'Viktor', '(a long pause) ...That is technically correct.'),
    ],
    onLose: [line('toby.lose', 'Toby', 'Good game! Can my dinosaur play next?')],
    onWin: [line('toby.win', 'Toby', 'My dinosaur says good game.')],
  },
  {
    id: 'npc:twins', name: 'Priya and Pim', who: 'The Twins, age 7. Finish each other\'s moves.', bot: 'chick',
    cards: [MODIFIER_IDS.twinTelepathy], gimmick: 'Two pieces move as one.',
    intro: [
      line('twins.1', 'Priya', 'We share...'),
      line('twins.2', 'Pim', '...one brain.'),
      line('twins.3', 'Viktor', 'That is not how chess works.'),
      line('twins.4', 'Priya and Pim', 'It is now.'),
    ],
    onLose: [line('twins.lose.1', 'Pim', "We'll think about it."), line('twins.lose.2', 'Priya', 'Together.')],
    onWin: [line('twins.win', 'Priya and Pim', 'Good game. (in perfect unison)')],
  },
  {
    id: 'npc:bartholomew', name: 'Bartholomew Finch', who: 'Age 9. Hall monitor. Very strict about rules he made up.', bot: 'chick',
    cards: [MODIFIER_IDS.holdMyBread, MODIFIER_IDS.blessYou], gimmick: 'His pawn holds your bread. His sliders sneeze.',
    intro: [
      line('bart.1', 'Bartholomew', 'Hall pass, please.'),
      line('bart.2', 'Viktor', 'I do not have a hall pass.'),
      line('bart.3', 'Bartholomew', "Then I'm afraid my pawn is holding your bread."),
    ],
    onLose: [line('bart.lose', 'Bartholomew', "I'm writing this down.")],
    onWin: [line('bart.win', 'Bartholomew', 'Rules are rules.')],
  },
  {
    id: 'npc:daisy', name: 'Daisy', who: 'Age 5. Taught her pawns to dance.', bot: 'chick',
    cards: [MODIFIER_IDS.crabRave], gimmick: 'Her pawns step sideways.',
    intro: [
      line('daisy.1', 'Daisy', 'My pawns can dance.'),
      line('daisy.2', 'Viktor', 'Pawns do not dance.'),
      line('daisy.3', null, 'A pawn steps sideways.'),
      line('daisy.4', 'Viktor', 'I see.'),
    ],
  },
  {
    id: 'npc:oliver', name: 'Oliver', who: 'Age 10. Has read one chess book. Quotes it.', bot: 'pigeon', depth: 1,
    cards: [MODIFIER_IDS.didIDoThat], gimmick: 'His knight can move like a rook, sometimes.',
    intro: [
      line('oliver.1', 'Oliver', 'My book says knights are tricky.'),
      line('oliver.2', 'Viktor', 'Your book is correct.'),
      line('oliver.3', 'Oliver', 'My book also says my knight can move like a rook.'),
      line('oliver.4', 'Viktor', 'Your book is wrong.'),
      line('oliver.5', 'Oliver', 'Page forty.'),
    ],
  },
  {
    id: 'npc:coach-plover', name: 'Coach Dorothy Plover', who: 'Runs the club. Kind, firm, unbeatable at snap.', bot: 'pigeon', depth: 2,
    cards: [MODIFIER_IDS.winterIsComing, MODIFIER_IDS.retaliatorySwipe, MODIFIER_IDS.holdMyBread], gimmick: 'The home ranks frost over.',
    intro: [
      line('plover.1', 'Coach Plover', "I've watched you all morning, Viktor. You're very good."),
      line('plover.2', 'Viktor', 'Thank you.'),
      line('plover.3', 'Coach Plover', "You're also very tense. Let's loosen up, shall we?"),
      line('plover.4', null, 'The home ranks frost over.'),
    ],
    onLose: [line('plover.lose', 'Coach Plover', 'Well played. Have a gold star.')],
    onWin: [line('plover.win', 'Coach Plover', "Deep breaths. You'll get there.")],
  },
  {
    id: 'npc:street-pigeon', name: 'Pigeon', who: 'Street Theory Grandmaster. Came in through the window. Nobody stopped him.', bot: 'pigeon', depth: 2,
    cards: [MODIFIER_IDS.theBirds, MODIFIER_IDS.hopscotch, MODIFIER_IDS.lawrenceOfArabia], gimmick: 'Flocks land on the board.',
    intro: [
      line('street.1', null, 'A pigeon in a flat cap walks in through the window and sits at the board.'),
      line('street.2', 'Viktor', 'No.'),
      line('street.3', 'Pigeon', 'Coo.'),
      line('street.4', 'Viktor', 'I learned in parks too, you know.'),
      line('street.5', 'Pigeon', '(sets up the pieces without looking)'),
    ],
  },
  {
    id: 'npc:wren', name: 'Wren, the Prodigy', who: 'Age 8. Loves birds more than anything, including chess.', bot: 'pigeon', depth: 2,
    cards: prodigyCards().map(pick => pick.id), gimmick: 'Make-Believe: Wren invents Pretend Rules. Margaret is on g8.',
    intro: [
      line('wren.1', null, 'The top of the tower. Beams. Bells. Pigeons on every beam. A child sits at a chess board drawing on it with a crayon.'),
      line('wren.2', 'Wren', "You're the bird man!"),
      line('wren.3', 'Viktor', 'I am Viktor Crumb. I am a grandmaster.'),
      line('wren.4', 'Wren', "Everyone says you don't like birds."),
      line('wren.5', 'Viktor', 'Birds cost me the World Championship.'),
      line('wren.6', 'Wren', "Birds don't cost things. Birds are free."),
      line('wren.7', null, "A grey pigeon lands on g8. She folds her wings. She looks at Viktor's opening."),
      line('wren.8', 'Wren', "This is Margaret. She's rated 1,400."),
      line('wren.9', 'Viktor', 'That is not possible.'),
      line('wren.10', 'Wren', 'Margaret, say hello.'),
      line('wren.11', 'Margaret', '(does not say hello. Moves a pawn.)'),
      line('wren.12', 'Viktor', 'It is not your turn.'),
      line('wren.13', 'Wren', 'It is in my game.'),
    ],
  },
];

const BY_ID = new Map(TOWER_1_NPCS.map(npc => [npc.id, npc]));

export function storyNpc(id: string): StoryNpc | undefined {
  return BY_ID.get(id as StoryNpc['id']);
}

/** True for a boss opponent's hidden card, which the Draft screen does not list. */
export function isBossCard(id: string): boolean {
  return id.startsWith('BOSS-') || id === PRODIGY_ID;
}

const MATCH_POOL = ['npc:twins', 'npc:bartholomew', 'npc:daisy', 'npc:oliver'] as const;
const TOUGH_POOL = ['npc:coach-plover', 'npc:street-pigeon'] as const;

/** A small seeded hash, so a node's opponent never changes for the same run seed. */
function hash(seed: number, text: string): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x5bd1e995) >>> 0;
  return h >>> 0;
}

/**
 * Who Viktor plays at a match node in Tower 1. A fixed node names its NPC.
 * Otherwise the opponent comes from the run seed and the node id. Oliver is
 * only met from floor 4.
 */
export function tower1Opponent(node: Pick<MapNode, 'id' | 'type' | 'floor' | 'content'>, seed: number): StoryNpc {
  if (node.type === 'boss') return BY_ID.get('npc:wren')!;
  if (node.content && BY_ID.has(node.content as StoryNpc['id'])) return BY_ID.get(node.content as StoryNpc['id'])!;
  const pool: readonly string[] = node.type === 'tough' ? TOUGH_POOL : MATCH_POOL.filter(id => id !== 'npc:oliver' || node.floor >= 4);
  return BY_ID.get(pool[hash(seed, node.id) % pool.length] as StoryNpc['id'])!;
}
