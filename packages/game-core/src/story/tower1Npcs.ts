import type { NpcQuirkRules } from './session';
import { MODIFIER_IDS } from '../modifiers/ids';
import type { MapNode } from './map';
import { PRODIGY_ID, prodigyCards } from './boss/prodigy';

/** Wren slips about 1 move in 10 (owner decision after #347, balance run in balance-report.md). */
export const WREN_SLIP = 0.1;

/**
 * Tower 1's opponents (docs/story/tower-1.md section 4 and 9). Each is an
 * `npc:<id>` profile on an existing bot with a fixed loadout. Lines have text
 * ids so the dialogue can change without code changes.
 */

export type StoryBot = 'egg' | 'chick' | 'pigeon' | 'magnus';

export interface StoryLine {
  id: string;
  /** Who speaks. A stage direction has no speaker. */
  speaker: string | null;
  text: string;
  /** '51+': shown only at Madness 51 or more (README section 6). */
  variant?: '51+';
  /**
   * Tower 5 (owner decision, issue #298): with Subtitles on in Settings, this
   * replaces `text`. A pigeon's coo gets its meaning in brackets; Viktor coos
   * back with a nonsense subtitle.
   */
  sub?: string;
  /** Shown only with Subtitles on: a pigeon jarred by what Viktor just said. */
  subsOnly?: boolean;
}

/** What a story line shows, or null when it is hidden with these settings. */
export function storyLineText(line: Pick<StoryLine, 'text' | 'sub' | 'subsOnly'>, subtitles: boolean): string | null {
  if (line.subsOnly && !subtitles) return null;
  return subtitles && line.sub !== undefined ? line.sub : line.text;
}

export interface StoryNpc {
  id: `npc:${string}`;
  name: string;
  /** The name shown in a match and on chat lines, when shorter than `name`. */
  short?: string;
  /** Two people (Priya and Pim): text says "bring", not "brings" (#816). */
  plural?: true;
  who: string;
  bot: StoryBot;
  /** Pigeon bot depth. */
  depth?: number;
  /** Chance per move of a small seeded mistake (a random legal move). */
  slip?: number;
  /** Fixed cards, in activation order. */
  cards: string[];
  /**
   * One fixed Quirk on one of its cards, so players see Quirks before they unlock
   * their own (modifier-upgrades.md section 4). Other bots never use Quirks.
   */
  quirk?: string;
  /** The RunRecord.npcQuirks version that brought this Quirk. Missing: 1. Older runs play without it. */
  quirkRules?: NpcQuirkRules;
  /** The Reflection (Tower 4): its cards are a copy of Viktor's owner cards for the match (tower4Npcs.reflectionCards). */
  mirror?: boolean;
  /** The opponent's gimmick, shown on the Draft screen. */
  gimmick: string;
  intro: StoryLine[];
  /** Said when the NPC loses (Viktor wins). */
  onLose?: StoryLine[];
  /** Said when the NPC wins. */
  onWin?: StoryLine[];
  /** A gentler version for the first run ever (the teaching map). */
  firstRun?: Pick<StoryNpc, 'cards' | 'gimmick'> & { depth?: number; slip?: number };
  /**
   * The loadout before the 8 Dec 2026 change, for runs started before it
   * (RunRecord.npcLoadouts unset): they keep it for the whole run, so they replay
   * and verify as played. See npcForRun.
   */
  before?: Pick<StoryNpc, 'cards' | 'gimmick'>;
  /**
   * The loadout of opponent loadouts 1 (8 Dec 2026), for runs started with them
   * (RunRecord.npcLoadouts 1) and, when `before` is unset, for older runs too. Runs on
   * loadouts 2 (Phase 2 costs, 8 Dec 2026) meet `loadoutV2`, else `cards`. See npcForRun.
   */
  loadoutV1?: Pick<StoryNpc, 'cards' | 'gimmick'>;
  /**
   * The loadout of opponent loadouts 2 (Phase 2 costs, 8 Dec 2026), for runs started with
   * them (RunRecord.npcLoadouts 2) and, when the older fields are unset, for runs on
   * loadouts 1 and older runs too. Runs on loadouts 3 (no Ctrl+Z, 8 Dec 2026) meet `cards`.
   * See npcForRun.
   */
  loadoutV2?: Pick<StoryNpc, 'cards' | 'gimmick'>;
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
    id: 'npc:twins', name: 'Priya and Pim', plural: true, who: 'The Twins, age 7. Finish each other\'s moves.', bot: 'chick',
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
    onLose: [line('daisy.lose', 'Daisy', 'The pawns are tired now. They danced a lot.')],
    onWin: [line('daisy.win', 'Daisy', 'Told you. They dance.')],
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
    onLose: [line('oliver.lose', 'Oliver', 'That was not in my book. I need a second book.')],
    onWin: [line('oliver.win', 'Oliver', 'Page forty. I told you.')],
  },
  {
    id: 'npc:coach-plover', name: 'Coach Dorothy Plover', short: 'Coach Plover', who: 'Runs the club. Kind, firm, unbeatable at snap.', bot: 'pigeon', depth: 2,
    cards: [MODIFIER_IDS.winterIsComing, MODIFIER_IDS.retaliatorySwipe, MODIFIER_IDS.holdMyBread], gimmick: 'The home ranks frost over.',
    intro: [
      line('plover.1', 'Coach Plover', "I've watched you all morning, Viktor. You're very good."),
      line('plover.2', 'Viktor', 'Thank you.'),
      line('plover.3', 'Coach Plover', "You're also very tense. Let's loosen up, shall we?"),
      line('plover.4', null, 'The home ranks frost over.'),
    ],
    // First run: she goes easy. No Retaliatory Swipe, and she slips now and then (playtest #347).
    firstRun: { cards: [MODIFIER_IDS.winterIsComing, MODIFIER_IDS.holdMyBread], gimmick: 'The home ranks frost over. She is going easy on you.', depth: 2, slip: 0.2 },
    onLose: [line('plover.lose', 'Coach Plover', 'Well played. Have a gold star.')],
    onWin: [line('plover.win', 'Coach Plover', "Deep breaths. You'll get there.")],
  },
  {
    id: 'npc:street-pigeon', name: 'Pigeon', who: 'Street Theory Grandmaster. Came in through the window. Nobody stopped him.', bot: 'pigeon', depth: 2, slip: 0.06,
    cards: [MODIFIER_IDS.theBirds, MODIFIER_IDS.hopscotch, MODIFIER_IDS.lawrenceOfArabia], gimmick: 'Flocks land on the board.',
    // 8 Dec 2026: 6% slips since Hopscotch keeps the rook (rules v2), which made him about 17 points harder (balance-report.md).
    intro: [
      line('street.1', null, 'A pigeon in a flat cap walks in through the window and sits at the board.'),
      line('street.2', 'Viktor', 'No.'),
      line('street.3', 'Pigeon', 'Coo.'),
      line('street.4', 'Viktor', 'I learned in parks too, you know.'),
      line('street.5', 'Pigeon', '(sets up the pieces without looking)'),
    ],
    onLose: [line('street.lose', 'Pigeon', 'Coo. (a small, respectful nod)')],
    onWin: [line('street.win', 'Pigeon', '(leaves a crumb on your side of the board, then hops out the window)')],
  },
  {
    id: 'npc:wren', name: 'Wren, the Prodigy', short: 'Wren', who: 'Age 8. Loves birds more than anything, including chess.', bot: 'pigeon', depth: 2, slip: WREN_SLIP,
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
    onLose: [
      line('wren.lose.1', 'Wren', 'You won! Even with lava!'),
      line('wren.lose.2', 'Viktor', 'I won with lava. That is different.'),
      line('wren.lose.3', 'Wren', 'Do you like birds now?'),
      line('wren.lose.4', 'Viktor', 'No.'),
      line('wren.lose.5', 'Margaret', "(walks across the board and stands next to Viktor's King. Stays there.)"),
      line('wren.lose.6', 'Viktor', '...She may stay.'),
      line('wren.lose.7', 'Wren', 'She likes you! Margaret never likes anyone.'),
      line('wren.lose.8', null, 'A letter falls from the beams. Brass seal. A clock face. "Tower 2. You are expected. You were always expected."'),
      line('wren.lose.9', 'Viktor', 'Of course I was.'),
    ],
    onWin: [
      line('wren.win.1', 'Wren', 'Good game! You can be a bird next time.'),
      line('wren.win.2', 'Viktor', 'I do not want to be a bird.'),
      line('wren.win.3', 'Wren', 'Everybody wants to be a bird.'),
      line('wren.win.4', 'Margaret', "(pats Viktor's hand once with a wing)"),
      { ...line('wren.win.5', 'Viktor', '...What kind of bird?'), variant: '51+' },
    ],
  },
];

const BY_ID = new Map(TOWER_1_NPCS.map(npc => [npc.id, npc]));

export function storyNpc(id: string): StoryNpc | undefined {
  return BY_ID.get(id as StoryNpc['id']);
}

/** The opponent as met on the first run ever: its gentler version, if it has one. */
export function firstRunNpc(npc: StoryNpc): StoryNpc {
  if (!npc.firstRun) return npc;
  const { firstRun, before: _before, loadoutV1: _v1, loadoutV2: _v2, ...rest } = npc;
  return { ...rest, ...firstRun };
}

/**
 * The opponent as a run meets it. Runs on opponent loadouts 3 (`npcLoadouts: 3`) meet
 * today's. Runs on loadouts 2 keep the Phase 2 loadouts (StoryNpc.loadoutV2, else today's).
 * Runs on loadouts 1 (`npcLoadouts: true`) keep the loadouts of 8 Dec 2026
 * (StoryNpc.loadoutV1, else loadoutV2). Older runs (no `npcLoadouts`) keep the ones before
 * that (StoryNpc.before, else loadoutV1, else loadoutV2). Each run keeps its loadouts for
 * the whole run.
 */
export function npcForRun(npc: StoryNpc, run: { npcLoadouts?: true | 2 | 3 }): StoryNpc;
export function npcForRun(npc: StoryNpc | null, run: { npcLoadouts?: true | 2 | 3 }): StoryNpc | null;
export function npcForRun(npc: StoryNpc | null, run: { npcLoadouts?: true | 2 | 3 }): StoryNpc | null {
  if (!npc || run.npcLoadouts === 3) return npc;
  const old = run.npcLoadouts === 2 ? npc.loadoutV2
    : run.npcLoadouts ? (npc.loadoutV1 ?? npc.loadoutV2)
    : (npc.before ?? npc.loadoutV1 ?? npc.loadoutV2);
  if (!old) return npc;
  const { before: _before, loadoutV1: _v1, loadoutV2: _v2, ...rest } = npc;
  return { ...rest, ...old };
}

/** True for a boss opponent's hidden card, which the Draft screen does not list. */
export function isBossCard(id: string): boolean {
  return id.startsWith('BOSS-') || id === PRODIGY_ID;
}

/** The Twins are a floor 1 opponent, so later Match nodes never repeat them. */
const MATCH_POOL = ['npc:bartholomew', 'npc:daisy', 'npc:oliver'] as const;

/** Lines Coach Plover says when a run ends before the boss. */
export const TOWER_1_RUN_END: readonly StoryLine[] = [
  line('runend.1', 'Coach Plover', 'Same time next Saturday, Viktor?'),
  line('runend.2', 'Viktor', 'Yes.'),
];
const TOUGH_POOL = ['npc:coach-plover', 'npc:street-pigeon'] as const;

/** A small seeded hash, so a node's opponent never changes for the same run seed. */
function hash(seed: number, text: string): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x5bd1e995) >>> 0;
  return h >>> 0;
}

/**
 * Who Viktor plays at a match node in Tower 1. A fixed node names its NPC.
 * Otherwise the opponent comes from the run seed. Pass the node's floor so
 * two Match nodes on it get different children where the pool allows. Oliver
 * is only met from floor 4.
 */
export function tower1Opponent(node: Pick<MapNode, 'id' | 'type' | 'floor' | 'content'>, seed: number, floorNodes: readonly Pick<MapNode, 'id' | 'type'>[] = []): StoryNpc {
  if (node.type === 'boss') return BY_ID.get('npc:wren')!;
  if (node.content && BY_ID.has(node.content as StoryNpc['id'])) return BY_ID.get(node.content as StoryNpc['id'])!;
  const pool: readonly string[] = node.type === 'tough' ? TOUGH_POOL : MATCH_POOL.filter(id => id !== 'npc:oliver' || node.floor >= 4);
  // Nodes on one floor take neighbouring entries, so two Match nodes never show the same child.
  const index = Math.max(0, floorNodes.filter(n => n.type === node.type).findIndex(n => n.id === node.id));
  return BY_ID.get(pool[(hash(seed, `floor${node.floor}`) + index) % pool.length] as StoryNpc['id'])!;
}
