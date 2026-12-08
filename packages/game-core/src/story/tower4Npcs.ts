import { ALL_MODIFIERS } from '../modifiers/data';
import { MODIFIER_IDS } from '../modifiers/ids';
import { isSharedDraftModifier } from '../modifiers/scope';
import { HUMAN_ONLY, pickBlocker } from '../draft/rules';
import type { MapNode } from './map';
import type { StoryLine, StoryNpc } from './tower1Npcs';
import { diplomatCards } from './boss/diplomat';

/** The Diplomat's bot (tower-4.md section 9; tuned by the balance run). */
export const DIPLOMAT_SLIP = 0.15;

/**
 * Tower 4's opponents (docs/story/tower-4.md sections 4 and 10). Each plays a
 * Pigeon bot with a seeded slip rate and a fixed loadout. Under fog a bot sees
 * only what a player sees (engine/visibility.ts). The gatekeeper, Viktor's
 * Reflection, brings a copy of Viktor's own owner cards (reflectionCards).
 */

const line = (id: string, speaker: string | null, text: string): StoryLine => ({ id, speaker, text });

/** The floor 8 gatekeeper (tower-4.md section 3). */
export const REFLECTION_ID = 'npc:reflection';

export const TOWER_4_NPCS: readonly StoryNpc[] = [
  {
    id: 'npc:footman', name: 'The Footman', short: 'Footman', who: 'Announces everyone. Announces his own moves too.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.spoilerAlert], gimmick: 'Spoilers: some moves are announced before they happen.',
    intro: [
      line('footman.1', 'Footman', 'Announcing my pawn to e5.'),
      line('footman.2', 'Viktor', 'You do not need to announce it.'),
      line('footman.3', 'Footman', 'Announcing that I do.'),
    ],
    onLose: [line('footman.lose', 'Footman', 'Announcing my defeat. With regret.')],
    onWin: [line('footman.win', 'Footman', 'Announcing checkmate. Mister Crumb, formerly.')],
  },
  {
    id: 'npc:lady-lorgnette', name: 'Lady Lorgnette', short: 'Lorgnette', who: 'A gossip with opera glasses. Sees everything. Says more.', bot: 'pigeon', depth: 1, slip: 0.1,
    cards: [MODIFIER_IDS.bigBeak, MODIFIER_IDS.pokerFace], gimmick: 'A watching eye on the board. Your log does not say which of her pieces moved.',
    intro: [
      line('lorgnette.1', 'Lorgnette', '(through her opera glasses, from one square away) "Is that your real queen, darling?"'),
      line('lorgnette.2', 'Viktor', 'Yes.'),
      line('lorgnette.3', 'Lorgnette', "That's what they all say."),
    ],
    onLose: [line('lorgnette.lose', 'Lorgnette', "I'll tell everyone you cheated. It'll be fun.")],
    onWin: [line('lorgnette.win', 'Lorgnette', 'Everyone will know by dinner.')],
  },
  {
    id: 'npc:reflet-twins', name: 'Monsieur and Monsieur Reflet', short: 'The Reflets', plural: true, who: 'Twins who stand mirror-image. Nobody knows which is which. Neither do they.', bot: 'pigeon', depth: 2, slip: 0.15,
    cards: [MODIFIER_IDS.bandersnatch, MODIFIER_IDS.twinTelepathy], gimmick: 'A branching board. Two pieces move as one.',
    intro: [
      line('reflet.1', 'Reflet', 'We move together.'),
      line('reflet.2', 'Reflet', 'We move together.'),
      line('reflet.3', 'Viktor', 'Which of you is speaking?'),
      line('reflet.4', 'Both', '(point at each other)'),
    ],
    onLose: [line('reflet.lose', 'Both', '"Bravo." (one of them a beat late)')],
    onWin: [line('reflet.win.1', 'Both', 'As you see.'), line('reflet.win.2', 'Viktor', 'I see two of you.'), line('reflet.win.3', 'Both', 'Exactly.')],
  },
  {
    id: 'npc:count-fumee', name: 'Count Fumée', short: 'Fumée', who: 'Arrives in a puff of smoke. Leaves the same way. Mid-sentence.', bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.smokeCloud, MODIFIER_IDS.camouflage], gimmick: 'Smoke clouds drift over the board. His pieces hide in plain sight.',
    intro: [
      line('fumee.1', null, 'A puff of smoke. A man in a cape. Another puff.'),
      line('fumee.2', 'Fumée', 'Good evening, Mister Cr... (puff. He is behind Viktor.) ...umb.'),
    ],
    onLose: [line('fumee.lose', null, '(Puff. He is gone. His hat is still there.)')],
    onWin: [line('fumee.win', 'Fumée', 'You never saw me. (puff)')],
  },
  {
    id: 'npc:jester', name: 'The Jester', short: 'Jester', who: 'Laughs at every move. Is the only honest person in the palace.', bot: 'pigeon', depth: 2, slip: 0.1,
    cards: [MODIFIER_IDS.jumpScare, MODIFIER_IDS.freakyFriday], gimmick: 'The lights go out now and then. Two of his pieces swap bodies.',
    intro: [
      line('jester.1', 'Jester', "Do you know what's funny about this palace?"),
      line('jester.2', 'Viktor', 'No.'),
      line('jester.3', 'Jester', "Everyone is lying except me, and I'm the one in the hat."),
    ],
    onLose: [line('jester.lose', 'Jester', 'Ha! Good. Somebody here plays straight.')],
    onWin: [line('jester.win', 'Jester', "Ha! Got you. Don't worry. Nobody here believes me either.")],
  },
  {
    id: 'npc:pigeon-ambassador', name: 'The Pigeon Ambassador', short: 'Ambassador', who: 'A pigeon with a sash and a tiny briefcase. Accredited.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.everyoneHasAPrice, MODIFIER_IDS.holdMyBread], gimmick: 'It can buy one of your pieces. Its pawns guard a neighbour.',
    intro: [
      line('ambassador.1', null, 'The Ambassador bows. Viktor bows. The Ambassador bows lower.'),
      line('ambassador.2', 'Viktor', 'Can we play?'),
      line('ambassador.3', 'Ambassador', '(opens the briefcase. Inside: a crumb. Offers it.)'),
      line('ambassador.4', 'Viktor', 'I do not want your crumb.'),
      line('ambassador.5', 'Ambassador', '(closes the briefcase slowly, deeply offended)'),
    ],
    onLose: [line('ambassador.lose', 'Ambassador', '(presents Viktor with the crumb anyway)')],
    onWin: [line('ambassador.win', 'Ambassador', "(takes Viktor's pawn. Puts it in the briefcase.)")],
  },
  {
    id: 'npc:madame-vex', name: 'Madame Vex', short: 'Vex', who: 'A cardsharp. Never shows her hand. Her hand is very good.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.sus, MODIFIER_IDS.pokerFace, MODIFIER_IDS.ghosts], gimmick: 'One piece lies about what it is, a log that hides her moves, and two decoys.',
    // 8 Dec 2026: Sus for Shell Game, so she fits 8 points after Shell Game went to 5. Older runs keep the cups.
    before: { cards: [MODIFIER_IDS.shellGame, MODIFIER_IDS.pokerFace, MODIFIER_IDS.ghosts], gimmick: 'Pieces under cups, a log that hides her moves, and two decoys.' },
    intro: [
      line('vex.1', 'Vex', 'Pick a card, Mister Crumb. Any piece.'),
      line('vex.2', 'Viktor', 'This is chess.'),
      line('vex.3', 'Vex', "Everything is a card trick, if you're good enough."),
    ],
    onLose: [line('vex.lose', 'Vex', 'You saw through it. Rude.')],
    onWin: [line('vex.win', 'Vex', 'Never the one you were watching, darling. Never.')],
  },
  {
    id: 'npc:nobody', name: '"Nobody"', short: 'Nobody', who: 'The palace spymaster. No name. No face. A very nice coat.', bot: 'pigeon', depth: 2, slip: 0.05,
    cards: [MODIFIER_IDS.darkAndScared, MODIFIER_IDS.catMode, MODIFIER_IDS.invisibilityCloak], gimmick: 'Fog: each side sees only near its own pieces. Nobody sees further, and one piece is cloaked.',
    intro: [
      line('nobody.1', null, 'The lights go down. A voice from the dark.'),
      line('nobody.2', 'Nobody', 'Who are you playing, Viktor?'),
      line('nobody.3', 'Viktor', 'Nobody.'),
      line('nobody.4', 'Nobody', 'Exactly.'),
    ],
    onLose: [line('nobody.lose', 'Nobody', 'Nobody will remember this. (the lights come up. The chair is empty.)')],
    onWin: [line('nobody.win', 'Nobody', 'Nobody beat you. Tell people that.')],
  },
  {
    id: REFLECTION_ID, name: "Viktor's Reflection", short: 'Reflection', who: 'Gatekeeper of the Hall of Mirrors. Viktor, but a beat late. Says Viktor\'s lines after he does.', bot: 'pigeon', depth: 2, slip: 0,
    cards: [], mirror: true, gimmick: 'The gatekeeper. Brings a copy of the cards you bring. Pays 2 extra Prestige.',
    intro: [
      line('reflection.1', null, 'The Hall of Mirrors. A board in the middle. Across the table sits Viktor. The same suit. The same frown. A beat late.'),
      line('reflection.2', 'Viktor', 'No.'),
      line('reflection.3', 'Reflection', 'No.'),
      line('reflection.4', 'Viktor', 'Stop that.'),
      line('reflection.5', 'Reflection', 'Stop that.'),
      line('reflection.6', 'Viktor', '...You are going to play my cards.'),
      line('reflection.7', 'Reflection', '...You are going to play my cards.'),
    ],
    onLose: [line('reflection.lose.1', 'Reflection', 'Well played.'), line('reflection.lose.2', 'Viktor', 'Well played. (they say it at the same time, for once)')],
    onWin: [line('reflection.win.1', 'Reflection', 'Eleven years undefeated.'), line('reflection.win.2', 'Viktor', '(says nothing. The Reflection waits for him to.)')],
  },
  {
    id: 'npc:diplomat', name: 'The Diplomat', short: 'Diplomat', who: 'Nobody knows their name. A silver half-mask, white gloves, hands always on the table. They represented the pigeons at the hearing that let your championship loss stand.', bot: 'pigeon', depth: 2, slip: DIPLOMAT_SLIP,
    cards: diplomatCards().map(pick => pick.id), gimmick: 'Terms: every few rounds a Treaty with an Accept and a Refuse outcome. You pick; it starts a round later. Your log hides which of their pieces moved, and one of them is not what it looks like.',
    intro: [
      line('dip.1', null, 'The top of the palace. A long table with green baize. Two inkwells. Mirrors on every wall, and in none of them the person at the far end of the table: a figure in a silver mask, gloved hands flat on the baize.'),
      line('dip.2', null, 'The Diplomat stands and bows. Envoy, a pigeon with a briefcase, bows too.'),
      line('dip.3', 'Diplomat', 'Grandmaster Crumb. Thank you for coming.'),
      line('dip.4', 'Viktor', 'You were at the hearing.'),
      line('dip.5', 'Diplomat', 'I represented the other party.'),
      line('dip.6', 'Viktor', 'The other party was a flock of pigeons.'),
      line('dip.7', 'Diplomat', 'Everyone deserves representation.'),
      line('dip.8', 'Viktor', 'They cost me my title.'),
      line('dip.9', 'Diplomat', 'They landed on a board in a public place. I only wrote it down nicely. (bows) "Shall we discuss terms?"'),
      line('dip.10', 'Viktor', 'We shall play chess.'),
      line('dip.11', 'Diplomat', 'We can do both.'),
    ],
    onLose: [
      line('dip.lose.1', 'Diplomat', '(looks at the board. Stands. Bows lower than ever before.) "Grandmaster."'),
      line('dip.lose.2', 'Viktor', 'Not formerly. Not disputed.'),
      line('dip.lose.3', 'Diplomat', 'No. (takes out the Pigeon Accord. Writes something at the bottom. Hands it over.)'),
      line('dip.lose.4', null, 'At the bottom, in neat ink: "Reopened. Final hearing: the Sanctum."'),
      line('dip.lose.5', 'Viktor', 'Who decides?'),
      line('dip.lose.6', 'Diplomat', "The other party. (bows) \"They've been waiting for you.\""),
      line('dip.lose.7', 'Envoy', '(opens the briefcase. Inside, a single grey feather.)'),
    ],
    onWin: [
      line('dip.win.1', 'Diplomat', 'Thank you, Grandmaster. A fair game.'),
      line('dip.win.2', 'Viktor', 'Fair.'),
      line('dip.win.3', 'Diplomat', 'Noted.'),
      { ...line('dip.win.4', 'Viktor', 'Write down that I hate this. Write it nicely.'), variant: '51+' },
    ],
  },
];

/** Lines when a Tower 4 run ends before the boss. */
export const TOWER_4_RUN_END: readonly StoryLine[] = [
  line('t4.runend.1', 'Footman', "Announcing Mister Viktor Crumb's departure."),
  line('t4.runend.2', 'Viktor', 'Temporary departure.'),
  line('t4.runend.3', 'Footman', 'Announcing it as temporary.'),
];

/** Lines when Viktor reaches Tower 4. */
export const TOWER_4_ARRIVAL: readonly StoryLine[] = [
  line('t4.arrive.1', null, 'A palace of mirrors on a dark street. Every window shows a different night. A doorman bows. His reflection does not.'),
  line('t4.arrive.2', 'Footman', 'Announcing Mister Viktor Crumb, Grandmaster, formerly.'),
  line('t4.arrive.3', 'Viktor', 'Not formerly.'),
  line('t4.arrive.4', 'Footman', 'Announcing Mister Viktor Crumb, Grandmaster, disputed.'),
  line('t4.arrive.5', 'Viktor', '...Fine.'),
];

const BY_ID = new Map<string, StoryNpc>(TOWER_4_NPCS.map(npc => [npc.id, npc]));

/** Floor 1 opponents are not met again on later Match nodes. */
const MATCH_POOL = ['npc:reflet-twins', 'npc:count-fumee', 'npc:jester', 'npc:pigeon-ambassador'] as const;
const TOUGH_POOL = ['npc:madame-vex', 'npc:nobody'] as const;
/** The Jester from floor 3, the Ambassador from floor 5 (tower-4.md section 4). */
const MIN_FLOOR: Partial<Record<string, number>> = { 'npc:jester': 3, 'npc:pigeon-ambassador': 5 };

function hash(seed: number, text: string): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x5bd1e995) >>> 0;
  return h >>> 0;
}

export function tower4Npc(id: string): StoryNpc | undefined {
  return BY_ID.get(id);
}

/**
 * Who Viktor plays at a Tower 4 match node: a fixed node names its NPC,
 * otherwise the run seed picks one. Two nodes of one type on a floor get
 * neighbouring entries, so they never show the same opponent.
 */
export function tower4Opponent(node: Pick<MapNode, 'id' | 'type' | 'floor' | 'content'>, seed: number, floorNodes: readonly Pick<MapNode, 'id' | 'type'>[] = []): StoryNpc | null {
  if (node.type === 'boss') return BY_ID.get('npc:diplomat') ?? null;
  if (node.content && BY_ID.has(node.content)) return BY_ID.get(node.content)!;
  const pool: readonly string[] = node.type === 'tough' ? TOUGH_POOL : MATCH_POOL.filter(id => (MIN_FLOOR[id] ?? 0) <= node.floor);
  const index = Math.max(0, floorNodes.filter(n => n.type === node.type).findIndex(n => n.id === node.id));
  return BY_ID.get(pool[(hash(seed, `t4floor${node.floor}`) + index) % pool.length])!;
}

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

/**
 * The Reflection's cards (tower-4.md section 4): a copy of the owner cards
 * Viktor brings, curses included, in his order. Shared cards are already in
 * play for both sides. A copy that would break the rules on its side (its own
 * conflicts, or a clash with Viktor's cards) is left out.
 */
export function reflectionCards(viktorCards: readonly string[], implemented: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const id of viktorCards) {
    const card = CARDS.get(id);
    if (!card || isSharedDraftModifier(id) || HUMAN_ONLY.includes(id) || !implemented.has(id) || out.includes(id)) continue;
    if (pickBlocker(card, [...out], [...viktorCards], new Set(implemented), 'Viktor', { unlimited: true })) continue;
    out.push(id);
  }
  return out;
}
