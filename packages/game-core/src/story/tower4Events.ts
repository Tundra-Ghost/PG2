import { MODIFIER_IDS } from '../modifiers/ids';
import type { StoryEvent } from './events';

/** Tower 4 Flock Events (tower-4.md section 5). Lines live in TOWER_4_TEXT. */

/** Fixed on floor 2 of the first Tower 4 run. */
export const CLOAKROOM_TICKET_EVENT: StoryEvent = {
  id: 'cloakroom-ticket',
  scene: 't4.event.ticket.scene',
  choices: [
    { id: 'keep', text: 't4.event.ticket.keep', reply: 't4.event.ticket.keep.reply', effects: [{ t: 'pickCard', category: 'D' }] },
    { id: 'coat', text: 't4.event.ticket.coat', reply: 't4.event.ticket.coat.reply', effects: [{ t: 'composure', n: 1 }] },
    { id: 'swap', text: 't4.event.ticket.swap', effects: [{ t: 'swapCard', same: true }] },
  ],
};

/** Set by The Masked Ball, "Stand by the wall": the next two matches' cards show on the map. */
export const SCOUT_TWO_FLAG = 'scout-two';
/** Set by The Secret Passage, "Pull a book": the next map move may go to any node on the next floor. */
export const PASSAGE_FLAG = 'secret-passage';
/** Set by Lady Lorgnette's Gossip, "Pay to hear it": the first Treaty is laid a round early. */
export const GOSSIP_FLAG = 'gossip-heard';
/** Set by The Diplomat's Dossier, "Write No": the first Noted does not count. */
export const DOSSIER_NO_FLAG = 'dossier-no';

export const TOWER_4_EVENTS: readonly StoryEvent[] = [
  {
    id: 'the-masked-ball',
    scene: 't4.event.ball.scene',
    choices: [
      { id: 'mask', text: 't4.event.ball.mask', reply: 't4.event.ball.mask.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.masquerade }, { t: 'feathers', n: 35 }] },
      { id: 'dance', text: 't4.event.ball.dance', reply: 't4.event.ball.dance.reply', effects: [{ t: 'composure', n: 1 }] },
      { id: 'watch', text: 't4.event.ball.watch', effects: [{ t: 'flag', id: SCOUT_TWO_FLAG }] },
    ],
  },
  {
    id: 'a-forged-invitation',
    scene: 't4.event.invite.scene',
    choices: [
      { id: 'use', text: 't4.event.invite.use', reply: 't4.event.invite.use.reply', effects: [{ t: 'gainRelic', id: 'forged-invitation' }, { t: 'gainCard', id: MODIFIER_IDS.imposterSyndrome }] },
      { id: 'guards', text: 't4.event.invite.guards', reply: 't4.event.invite.guards.reply', effects: [{ t: 'feathers', n: 25 }] },
      { id: 'tear', text: 't4.event.invite.tear', effects: [] },
    ],
  },
  {
    id: 'the-pigeon-ambassador',
    scene: 't4.event.ambassador.scene',
    choices: [
      { id: 'accept', text: 't4.event.ambassador.accept', effects: [{ t: 'feathers', n: -20 }, { t: 'gainCard', id: MODIFIER_IDS.everyoneHasAPrice }] },
      { id: 'bow', text: 't4.event.ambassador.bow', reply: 't4.event.ambassador.bow.reply', effects: [{ t: 'gainRelic', id: 'diplomatic-pouch' }] },
      { id: 'ask', text: 't4.event.ambassador.ask', reply: 't4.event.ambassador.ask.reply', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
  {
    id: 'the-hall-of-mirrors',
    scene: 't4.event.mirrors.scene',
    choices: [
      { id: 'best', text: 't4.event.mirrors.best', reply: 't4.event.mirrors.best.reply', effects: [{ t: 'removeCurse' }, { t: 'feathers', n: 10 }], condition: { t: 'hasCurse' } },
      { id: 'worst', text: 't4.event.mirrors.worst', reply: 't4.event.mirrors.worst.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.traitor }, { t: 'feathers', n: 50 }] },
      { id: 'pigeon', text: 't4.event.mirrors.pigeon', reply: 't4.event.mirrors.pigeon.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.bigBeak }] },
    ],
  },
  {
    id: 'the-secret-passage',
    scene: 't4.event.passage.scene',
    floors: [6, 12],
    choices: [
      { id: 'pull', text: 't4.event.passage.pull', reply: 't4.event.passage.pull.reply', effects: [{ t: 'flag', id: PASSAGE_FLAG }] },
      { id: 'read', text: 't4.event.passage.read', reply: 't4.event.passage.read.reply', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
  {
    id: 'lorgnettes-gossip',
    scene: 't4.event.gossip.scene',
    choices: [
      { id: 'pay', text: 't4.event.gossip.pay', effects: [{ t: 'feathers', n: -25 }, { t: 'flag', id: GOSSIP_FLAG }] },
      { id: 'tell', text: 't4.event.gossip.tell', reply: 't4.event.gossip.tell.reply', effects: [{ t: 'feathers', n: 30 }, { t: 'gainCard', id: MODIFIER_IDS.spoilerAlert }] },
      { id: 'walk', text: 't4.event.gossip.walk', effects: [] },
    ],
  },
  {
    id: 'diplomats-dossier',
    scene: 't4.event.dossier.scene',
    floors: [11, 12],
    choices: [
      { id: 'read', text: 't4.event.dossier.read', reply: 't4.event.dossier.read.reply', effects: [{ t: 'gainRelic', id: 'lorgnette' }] },
      { id: 'no', text: 't4.event.dossier.no', reply: 't4.event.dossier.no.reply', effects: [{ t: 'composure', n: 1 }, { t: 'flag', id: DOSSIER_NO_FLAG }] },
      { id: 'put-back', text: 't4.event.dossier.putBack', reply: 't4.event.dossier.putBack.reply', effects: [{ t: 'feathers', n: 20 }] },
    ],
  },
];

/** Every Tower 4 event, the fixed Cloakroom Ticket included. */
export const ALL_TOWER_4_EVENTS: readonly StoryEvent[] = [CLOAKROOM_TICKET_EVENT, ...TOWER_4_EVENTS];

/** English lines for Tower 4 events, by text id. */
export const TOWER_4_TEXT: Readonly<Record<string, string>> = {
  't4.event.ticket.scene': "A pigeon behind a counter takes Viktor's coat and hands him a ticket. The ticket has someone else's name on it.",
  't4.event.ticket.keep': 'Keep the ticket. Pick 1 of 3 fog cards.',
  't4.event.ticket.keep.reply': 'Viktor: "I am apparently the Duke of Wessex."',
  't4.event.ticket.coat': 'Ask for your own coat back. Gain 1 Composure.',
  't4.event.ticket.coat.reply': 'Pigeon: (hands back a coat. It is a better coat.)',
  't4.event.ticket.swap': 'Swap tickets with a stranger. Swap one of your cards (not a curse) for a random card of the same cost.',
  't4.event.ball.scene': 'Music, masks, a hundred dancers who all look the same.',
  't4.event.ball.mask': 'Put on a mask. Gain Masquerade (curse 2) and 35 Feathers.',
  't4.event.ball.mask.reply': 'Viktor: "No one will recognise me." Everyone: "Evening, Viktor."',
  't4.event.ball.dance': 'Dance. Gain 1 Composure.',
  't4.event.ball.dance.reply': 'Viktor: (dances. Correctly. It is very upsetting to watch.)',
  't4.event.ball.watch': "Stand by the wall and watch. The next two matches' opponent cards are shown on the map.",
  't4.event.invite.scene': 'An invitation to the top floor. The signature is a little too perfect.',
  't4.event.invite.use': 'Use it. Gain the Forged Invitation relic. Gain Imposter Syndrome (curse 1).',
  't4.event.invite.use.reply': 'Viktor: "I am who it says I am. Roughly."',
  't4.event.invite.guards': 'Hand it to the guards. Gain 25 Feathers.',
  't4.event.invite.guards.reply': 'Guard: "Very honest of you, sir. Suspiciously honest."',
  't4.event.invite.tear': 'Tear it up. Nothing happens.',
  't4.event.ambassador.scene': 'A pigeon with a sash bows and offers Viktor a sealed letter of credence, very formally.',
  't4.event.ambassador.accept': 'Accept it. Pay 20 Feathers (diplomatic fees). Gain Everyone Has A Price.',
  't4.event.ambassador.bow': 'Bow back. Gain the Diplomatic Pouch relic.',
  't4.event.ambassador.bow.reply': 'Ambassador: (bows lower) Viktor: (bows lower) This goes on.',
  't4.event.ambassador.ask': 'Ask what it wants. Gain 1 Composure.',
  't4.event.ambassador.ask.reply': 'Ambassador: (opens the briefcase. It contains one crumb.)',
  't4.event.mirrors.scene': 'Three reflections. One is Viktor at his best. One is Viktor at his worst. One is just a pigeon.',
  't4.event.mirrors.best': 'The best. Remove 1 curse. Gain 10 Feathers.',
  't4.event.mirrors.best.reply': 'Viktor: "Yes. That one."',
  't4.event.mirrors.worst': 'The worst. Gain They Were The Traitor (curse 3). Gain 50 Feathers.',
  't4.event.mirrors.worst.reply': 'Reflection: (winks)',
  't4.event.mirrors.pigeon': 'The pigeon. Gain Big Beak Is Watching.',
  't4.event.mirrors.pigeon.reply': 'Pigeon reflection: (it is behind him, not in the mirror)',
  't4.event.passage.scene': 'A bookcase that opens if you pull the right book. Every book is "How To Win At Chess" by V. Crumb.',
  't4.event.passage.pull': 'Pull a book. Your next move may go to any node on the next floor, linked or not.',
  't4.event.passage.pull.reply': 'Viktor: "I did write this. I do not remember writing this."',
  't4.event.passage.read': 'Read a book. Gain 1 Composure.',
  't4.event.passage.read.reply': 'Viktor: "Chapter one is very good. Chapter two is about pigeons. I did not write chapter two."',
  't4.event.gossip.scene': 'Lady Lorgnette leans in. She knows things about the Diplomat. She will tell for a price.',
  't4.event.gossip.pay': 'Pay to hear it. Pay 25 Feathers. In the boss fight, the first Treaty is laid a round early.',
  't4.event.gossip.tell': 'Tell her a secret of your own. Gain 30 Feathers. Gain Spoiler Alert (curse 1).',
  't4.event.gossip.tell.reply': 'Lorgnette: "Everybody will know by dinner."',
  't4.event.gossip.walk': 'Walk away. Nothing happens.',
  't4.event.dossier.scene': 'A leather folder on a side table, marked THE PIGEON ACCORD. Inside: the record of the hearing after Viktor\'s World Championship. "Pigeons may land on any board in a public place. The game stands." It is signed by the Diplomat, on behalf of the pigeons.',
  't4.event.dossier.read': 'Read the whole thing. Gain the Lorgnette relic.',
  't4.event.dossier.read.reply': 'Viktor: "They had a lawyer. The pigeons had a lawyer."',
  't4.event.dossier.no': 'Write "No" across it. Gain 1 Composure. In the boss fight, your first Noted refusal is not counted.',
  't4.event.dossier.no.reply': 'Viktor: "There. Appealed."',
  't4.event.dossier.putBack': 'Put it back exactly as it was. Gain 20 Feathers.',
  't4.event.dossier.putBack.reply': 'Viktor: (straightens it a millimetre)',
};
