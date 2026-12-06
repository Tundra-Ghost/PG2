import { HOUSE_RULE_IDS } from './shopIds';
import type { TowerId } from './towers';

/**
 * House Rules: enemy-only powers (docs/design/story-run-shop.md section 2).
 * A House Rule rides on the enemy's side of a Story match like a boss: a
 * hidden modifier with the `house:` id, never in a card pool, a shop, a
 * Napkin pack, a Trinket or a Quirk. Viktor can never get one.
 *
 * This file is data only: who gets which House Rule, and the words and icon
 * ids the screens show. The rules themselves live in `story/house/`.
 */

export type HouseRuleId = (typeof HOUSE_RULE_IDS)[keyof typeof HOUSE_RULE_IDS];

/** A House Rule's words, for the Draft screen, the boss strip and hold to read. */
export interface HouseRuleDef {
  id: HouseRuleId;
  name: string;
  /** The rule in plain words, as the Draft screen shows it. */
  rule: string;
  /** Hold to read: the exact rule in two short lines. */
  hold: readonly [string, string];
  /** What the player sees before it happens (section 2.3). */
  telegraph: string;
  /** Icon file name under the House Rule icons (drawn with a padlock corner). */
  icon: string;
  /** True when it acts on a timer: it takes the shared one-at-a-time slot and is announced a full round ahead. */
  timed: boolean;
}

/** Shown on the Draft screen next to each House Rule (section 2.2, rule 1). */
export const HOUSE_RULE_LABEL = 'Enemy only';

const H = HOUSE_RULE_IDS;

const def = (id: HouseRuleId, name: string, rule: string, hold: [string, string], telegraph: string, timed: boolean): HouseRuleDef => ({
  id,
  name,
  rule,
  hold,
  telegraph,
  icon: id.replace('house:', 'house-'),
  timed,
});

/** Every planned House Rule's words, built or not. Only `HOUSE_RULES` are ever met in a run. */
export const HOUSE_RULE_INFO: Readonly<Record<HouseRuleId, HouseRuleDef>> = {
  [H.blanketFort]: def(H.blanketFort, 'Blanket Fort',
    'Once per match, one enemy piece (not the King) hides in a fort for 2 rounds. It cannot be captured and cannot move. It still gives check.',
    ['Once: an enemy piece hides for 2 rounds.', 'It cannot be taken. It moves only to answer check.'],
    'A fort outline is drawn round the piece 1 round before it closes.', true),
  [H.crayonWall]: def(H.crayonWall, 'Crayon Wall',
    'A wall on 3 empty squares in a row on ranks 4 and 5 blocks both sides for 2 rounds. Never next to a King.',
    ['A wall on 3 squares in a row, ranks 4 to 5.', 'Nobody may move onto or through it for 2 rounds.'],
    'The 3 squares are marked with dashed crayon 1 round ahead.', true),
  [H.imaginaryFriend]: def(H.imaginaryFriend, 'Imaginary Friend',
    'Once per match, a ghost pawn appears on an empty square of the enemy\'s 3rd rank. It blocks the square but cannot move, capture or be captured. Gone after 4 rounds.',
    ['Once: a ghost pawn blocks a square.', 'It cannot move, take or be taken. Gone after 4 rounds.'],
    'A faint outline 1 round ahead, with a "4" countdown.', true),
  [H.stopwatchFreeze]: def(H.stopwatchFreeze, 'Stopwatch Freeze',
    'Once per match, one of your pieces (not the King) cannot move on your next move. It still gives check. Never when you are in check or it is your only piece that can move.',
    ['Once: one of your pieces skips your next move.', 'It still gives check. Never while you are in check.'],
    'A frost ring on the piece for a full round before it applies.', true),
  [H.secondGuess]: def(H.secondGuess, 'Second Guess',
    'Once per match, instead of a normal move, the enemy puts a piece back on the square it came from last move. Only if that square is empty, the move was not a capture, and it does not put you in check.',
    ['Once: the enemy takes back its last move.', 'Only a quiet move, onto an empty square, never giving check.'],
    'After each enemy quiet move, a clock hand shows on the piece while Second Guess is unused.', false),
  [H.overtime]: def(H.overtime, 'Overtime',
    'Once, the enemy makes two moves in a row. Both must be pawn moves, with no captures and no checks.',
    ['Once: two pawn moves in a row.', 'No captures and no checks.'],
    'A banner, and the two pawns marked a full round ahead.', true),
  [H.graft]: def(H.graft, 'Graft',
    'When one of the enemy\'s pawns is captured, a seedling sprouts on that square once it is empty (within 3 rounds). At most 3 grafts.',
    ['A captured enemy pawn leaves a seedling once its square is empty.', 'At most 3 a match.'],
    'A bud badge on each enemy pawn while Graft is live.', false),
  [H.mossCreep]: def(H.mossCreep, 'Moss Creep',
    'Every 6 rounds, a hedge grows on one empty square next to one of your pawns, for 3 rounds. Never next to a King.',
    ['Every 6 rounds: a hedge next to one of your pawns.', 'It stays 3 rounds. Never next to a King.'],
    'The square shows moss 1 round ahead.', true),
  [H.perennial]: def(H.perennial, 'Perennial',
    'The first time one of the enemy\'s knights or bishops is captured, a sapling pawn grows on that piece\'s home square 3 rounds later, if empty. The sapling cannot move for 2 rounds.',
    ['Its first lost knight or bishop regrows as a pawn.', 'On its home square, 3 rounds later, if empty.'],
    'A bud icon on the home square with a countdown.', false),
  [H.diplomaticImmunity]: def(H.diplomaticImmunity, 'Diplomatic Immunity',
    'One marked enemy piece (not the King or Queen) cannot be captured by a piece of yours worth more than it. Pawns and equal pieces can still take it.',
    ['One enemy piece wears a sash.', 'Only your pawns or equal pieces may take it.'],
    'The piece wears a sash badge from move 1.', false),
  [H.mirrorStep]: def(H.mirrorStep, 'Mirror Step',
    'Once per match, instead of its own move, the enemy copies your last move, mirrored across the middle of the board, if that move is legal for it.',
    ['Once: the enemy copies your last move.', 'Mirrored across the middle, if legal for it.'],
    'A mirror icon glows from the round before it is ready: "May mirror your next move."', false),
  [H.pointOfOrder]: def(H.pointOfOrder, 'Point of Order',
    'For 2 rounds, your Queen cannot capture. It can still move and still gives check.',
    ['For 2 rounds your Queen cannot capture.', 'It can still move and give check.'],
    'A banner and a muted badge on the Queen a full round ahead.', true),
  [H.murmurationSwap]: def(H.murmurationSwap, 'Murmuration Swap',
    'Two of the enemy\'s own pieces (not the King) swap squares. Neither may land giving check.',
    ['Two enemy pieces swap squares.', 'Never the King, never giving check.'],
    'Arrows between the two pieces a full round ahead.', true),
  [H.updraft]: def(H.updraft, 'Updraft',
    'Once per match, one enemy pawn not yet past its 5th rank jumps 2 squares forward over anything, onto an empty square. No capture, no promotion, no check.',
    ['Once: an enemy pawn jumps 2 squares forward.', 'Onto an empty square. No capture, no check.'],
    'The pawn gets a wing badge and the landing square is marked 1 round ahead.', true),
  [H.noTricks]: def(H.noTricks, 'No Tricks',
    'You cannot play match Napkins for the first 6 rounds.',
    ['No match Napkins for the first 6 rounds.', 'Map Napkins still work.'],
    'A crossed-out napkin chip on the strip with a round countdown.', false),
};

/**
 * The built House Rules. A run keeps the ids built when it started (`housePool`).
 * Never offered to Viktor. Each id here has its rules registered in `story/house/`.
 */
export const HOUSE_RULES: readonly HouseRuleDef[] = [
  H.blanketFort, H.crayonWall, H.imaginaryFriend, H.stopwatchFreeze, H.secondGuess, H.overtime,
  H.graft, H.mossCreep, H.perennial, H.diplomaticImmunity, H.mirrorStep, H.pointOfOrder,
  H.murmurationSwap, H.updraft, H.noTricks,
].map(id => HOUSE_RULE_INFO[id]);

export function houseRuleDef(id: string): HouseRuleDef | undefined {
  return HOUSE_RULES.find(h => h.id === id);
}

/** True for any House Rule id, built or not. */
export function isHouseRuleId(id: string): boolean {
  return id.startsWith('house:');
}

/**
 * Elite Tough Matches (section 2.1, owner answer 3): each Tough Match has a 50%
 * seeded chance to be Elite, from Tower 2 and from the second Tower 1 run.
 * An Elite gets one House Rule from its Tower's list.
 *
 * Towers 3 to 5 list one Elite rule each in the design, but "every Tower gets at
 * least 2". The second is the Tower's gatekeeper rule, as Tower 2 already shares
 * Stopwatch Freeze between Reginald and its Elites.
 */
export const ELITE_HOUSE_RULES: Readonly<Record<TowerId, readonly HouseRuleId[]>> = {
  1: [H.blanketFort, H.imaginaryFriend],
  2: [H.stopwatchFreeze, H.secondGuess],
  3: [H.mossCreep, H.perennial],
  4: [H.diplomaticImmunity, H.mirrorStep],
  5: [H.updraft, H.noTricks],
};

/** Extra Feathers an Elite Tough Match win pays (section 2.1). */
export const ELITE_FEATHERS = 10;

/** Each gatekeeper's one fixed House Rule, by opponent id (section 2.1). */
export const GATEKEEPER_HOUSE_RULES: Readonly<Record<string, HouseRuleId>> = {
  'npc:reginald-beak': H.stopwatchFreeze,
  'npc:hedge-maze-pigeon': H.perennial,
  'npc:reflection': H.mirrorStep,
  'npc:magnus': H.noTricks,
};

/** House Rules inside each Tower's boss fight; the boss's own state says when each may act. */
export const BOSS_HOUSE_RULES: Readonly<Record<TowerId, readonly HouseRuleId[]>> = {
  1: [H.blanketFort, H.crayonWall],
  2: [H.overtime],
  3: [H.graft],
  4: [H.pointOfOrder],
  5: [H.murmurationSwap],
};

/** What decides a match's House Rules. */
export interface HouseRuleSource {
  tower: TowerId;
  kind: 'match' | 'tough' | 'boss';
  /** The fixed opponent id at the node, if any (a gatekeeper). */
  content?: string;
  /** The node's Elite House Rule, if the map made it Elite. */
  elite?: string;
}

/**
 * The enemy's House Rules in a match, in activation order. Only rules in the
 * run's pool (`housePool`, the rules built when it started) are ever used, so
 * an old run never meets a rule built after it.
 */
export function matchHouseRules(source: HouseRuleSource, pool: ReadonlySet<string> | undefined): string[] {
  if (!pool?.size) return [];
  const out: string[] = [];
  if (source.kind === 'boss') out.push(...BOSS_HOUSE_RULES[source.tower]);
  else {
    const gate = source.content ? GATEKEEPER_HOUSE_RULES[source.content] : undefined;
    if (gate) out.push(gate);
    if (source.elite) out.push(source.elite);
  }
  return [...new Set(out)].filter(id => pool.has(id));
}
