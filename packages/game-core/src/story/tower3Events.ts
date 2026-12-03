import { MODIFIER_IDS } from '../modifiers/ids';
import type { StoryEvent } from './events';

/** Tower 3 Flock Events (tower-3.md section 5). Lines live in TOWER_3_TEXT. */

/** Fixed on floor 2 of the first Tower 3 run. */
export const COMPOST_DAY_EVENT: StoryEvent = {
  id: 'compost-day',
  scene: 't3.event.compost.scene',
  choices: [
    { id: 'compost', text: 't3.event.compost.compost', reply: 't3.event.compost.compost.reply', effects: [{ t: 'sellCard', n: 20, curses: true }] },
    { id: 'take', text: 't3.event.compost.take', reply: 't3.event.compost.take.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.thisIsMySwamp }] },
    { id: 'walk', text: 't3.event.compost.walk', effects: [] },
  ],
};

/** Set by The Fairy Ring, "Step inside": one extra Trinket drop roll at run end. */
export const FAIRY_RING_FLAG = 'fairy-ring-roll';
/** Set by The Hedge Maze Shortcut: the next map move skips a floor. */
export const SHORTCUT_FLAG = 'hedge-shortcut';
/** Set by The Groundskeeper's Notebook, "Read her plans": her first row shows from the start of the fight. */
export const NOTEBOOK_READ_FLAG = 'notebook-read';

export const TOWER_3_EVENTS: readonly StoryEvent[] = [
  {
    id: 'pigeon-in-the-potting-shed',
    scene: 't3.event.shed.scene',
    choices: [
      { id: 'stay', text: 't3.event.shed.stay', reply: 't3.event.shed.stay.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.gerald }, { t: 'feathers', n: 35 }] },
      { id: 'trade', text: 't3.event.shed.trade', reply: 't3.event.shed.trade.reply', effects: [{ t: 'feathers', n: -10 }, { t: 'gainCard', id: MODIFIER_IDS.monumentToGerald }] },
      { id: 'close', text: 't3.event.shed.close', reply: 't3.event.shed.close.reply', effects: [] },
    ],
  },
  {
    id: 'the-prize-marrow',
    scene: 't3.event.marrow.scene',
    choices: [
      { id: 'admire', text: 't3.event.marrow.admire', reply: 't3.event.marrow.admire.reply', effects: [{ t: 'composure', n: 1 }] },
      { id: 'secret', text: 't3.event.marrow.secret', reply: 't3.event.marrow.secret.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.zergRush }] },
      { id: 'cucumber', text: 't3.event.marrow.cucumber', reply: 't3.event.marrow.cucumber.reply', effects: [{ t: 'feathers', n: 30 }, { t: 'gainCard', id: MODIFIER_IDS.blessYou }] },
    ],
  },
  {
    id: 'the-fairy-ring',
    scene: 't3.event.ring.scene',
    choices: [
      { id: 'inside', text: 't3.event.ring.inside', reply: 't3.event.ring.inside.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.cropCircles }, { t: 'flag', id: FAIRY_RING_FLAG }] },
      { id: 'around', text: 't3.event.ring.around', effects: [{ t: 'feathers', n: 15 }] },
      { id: 'count', text: 't3.event.ring.count', reply: 't3.event.ring.count.reply', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
  {
    id: 'the-sprinkler',
    scene: 't3.event.sprinkler.scene',
    choices: [
      { id: 'run', text: 't3.event.sprinkler.run', effects: [{ t: 'feathers', n: -10 }, { t: 'flag', id: 'scout-next' }] },
      { id: 'stand', text: 't3.event.sprinkler.stand', reply: 't3.event.sprinkler.stand.reply', effects: [{ t: 'composure', n: 1 }, { t: 'gainCard', id: MODIFIER_IDS.commitmentIssues }] },
      { id: 'shelter', text: 't3.event.sprinkler.shelter', effects: [{ t: 'gainRandomCard', cost: 2 }] },
    ],
  },
  {
    id: 'seed-swap',
    scene: 't3.event.swap.scene',
    choices: [
      { id: 'swap', text: 't3.event.swap.swap', effects: [{ t: 'swapCard' }] },
      { id: 'take', text: 't3.event.swap.take', reply: 't3.event.swap.take.reply', effects: [{ t: 'gainRandomCard', cost: 3 }, { t: 'gainCard', id: MODIFIER_IDS.mine }] },
      { id: 'leave', text: 't3.event.swap.leave', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
  {
    // Floors 7 and up; only floors 9 and 11 hold events, so the skip lands on floor 11 or the boss.
    id: 'hedge-maze-shortcut',
    scene: 't3.event.shortcut.scene',
    floors: [7, 11],
    choices: [
      { id: 'squeeze', text: 't3.event.shortcut.squeeze', reply: 't3.event.shortcut.squeeze.reply', effects: [{ t: 'composure', n: -1 }, { t: 'flag', id: SHORTCUT_FLAG }] },
      { id: 'long', text: 't3.event.shortcut.long', effects: [{ t: 'feathers', n: 20 }] },
    ],
  },
  {
    id: 'groundskeepers-notebook',
    scene: 't3.event.notebook.scene',
    floors: [9, 11],
    choices: [
      { id: 'read', text: 't3.event.notebook.read', reply: 't3.event.notebook.read.reply', effects: [{ t: 'flag', id: NOTEBOOK_READ_FLAG }] },
      { id: 'take', text: 't3.event.notebook.take', reply: 't3.event.notebook.take.reply', effects: [{ t: 'gainRelic', id: 'almanac' }, { t: 'gainCard', id: MODIFIER_IDS.peerPressure }] },
      { id: 'put-back', text: 't3.event.notebook.putBack', reply: 't3.event.notebook.putBack.reply', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
];

/** Every Tower 3 event, the fixed Compost Day included. */
export const ALL_TOWER_3_EVENTS: readonly StoryEvent[] = [COMPOST_DAY_EVENT, ...TOWER_3_EVENTS];

/** English lines for Tower 3 events, by text id. */
export const TOWER_3_TEXT: Readonly<Record<string, string>> = {
  't3.event.compost.scene': 'A sign: COMPOST DAY. BRING YOUR OLD THINGS.',
  't3.event.compost.compost': 'Compost a card. Remove 1 card (a curse counts) and gain 20 Feathers.',
  't3.event.compost.compost.reply': 'Rowan: "It\'ll be soil by Thursday."',
  't3.event.compost.take': 'Take some compost. Gain This Is My Swamp.',
  't3.event.compost.take.reply': 'Viktor: "It is warm. Why is it warm."',
  't3.event.compost.walk': 'Walk past. Nothing happens.',
  't3.event.shed.scene': 'A pigeon has built a nest in a flowerpot. It is Gerald. He has decorated it with a bishop.',
  't3.event.shed.stay': 'Let him stay. Gain Distracted Piece (curse 2). Gain 35 Feathers.',
  't3.event.shed.stay.reply': 'Gerald: (moves in permanently)',
  't3.event.shed.trade': 'Trade him for the bishop. Pay 10 Feathers. Gain Monument To Gerald.',
  't3.event.shed.trade.reply': 'Viktor: "This is my bishop." Gerald: (it is now his bishop)',
  't3.event.shed.close': 'Close the shed door. Nothing happens.',
  't3.event.shed.close.reply': 'Gerald: (taps on the glass until Viktor leaves)',
  't3.event.marrow.scene': 'Petunia\'s marrow sits on a velvet cushion. It is the size of a rook. It is the size of two rooks.',
  't3.event.marrow.admire': 'Admire it. Gain 1 Composure.',
  't3.event.marrow.admire.reply': 'Petunia: "Fourteen pounds. Fourteen and a half after lunch."',
  't3.event.marrow.secret': 'Ask her secret. Gain Zerg Rush.',
  't3.event.marrow.secret.reply': 'Petunia: "Talk to them. Tell them to grow. Firmly."',
  't3.event.marrow.cucumber': 'Say it looks like a cucumber. Gain 30 Feathers. Gain Bless You (curse 1).',
  't3.event.marrow.cucumber.reply': 'Petunia: (silence) Viktor: (sneezes)',
  't3.event.ring.scene': 'A perfect circle of mushrooms on the lawn. A pigeon sits in the middle, very still.',
  't3.event.ring.inside': 'Step inside. Gain Crop Circles and 1 Trinket roll at the end of the run.',
  't3.event.ring.inside.reply': 'Viktor: "Nothing happened." (The pigeon is gone. Viktor is somewhere else on the lawn.)',
  't3.event.ring.around': 'Walk around it. Gain 15 Feathers.',
  't3.event.ring.count': 'Count the mushrooms. Gain 1 Composure.',
  't3.event.ring.count.reply': 'Viktor: "Thirty. Of course."',
  't3.event.sprinkler.scene': 'The sprinklers come on. All of them. At once.',
  't3.event.sprinkler.run': 'Run. Lose 10 Feathers. The next match\'s opponent cards are shown on the map.',
  't3.event.sprinkler.stand': 'Stand still with dignity. Gain 1 Composure. Gain Commitment Issues (curse 1).',
  't3.event.sprinkler.stand.reply': 'Viktor: "I am already wet. I am committed."',
  't3.event.sprinkler.shelter': 'Take shelter in the shed. Gain a random 2-point card.',
  't3.event.swap.scene': 'A trestle table of paper envelopes. Take one, leave one.',
  't3.event.swap.swap': 'Swap a card. Lose one of your cards (not a curse). Gain a random card one point dearer (the same cost if none).',
  't3.event.swap.take': 'Take without leaving. Gain a random 3-point card. Gain MINE! (curse 2).',
  't3.event.swap.take.reply': 'A seagull: (watches Viktor all the way home)',
  't3.event.swap.leave': 'Leave without taking. Gain 1 Composure.',
  't3.event.shortcut.scene': 'A gap in the hedge, just big enough for a grandmaster who doesn\'t mind leaves.',
  't3.event.shortcut.squeeze': 'Squeeze through. Lose 1 Composure. Your next move skips a floor: go to any node two floors up that the map links to.',
  't3.event.shortcut.squeeze.reply': 'Viktor: (emerges. Leaves in his hair.)',
  't3.event.shortcut.long': 'Go the long way. Gain 20 Feathers.',
  't3.event.notebook.scene': 'A muddy notebook on a wheelbarrow. Inside: planting plans for a chessboard. One page is a list of names, with dates. Pigeons. Hundreds of them. One entry, circled: "the World Championship lot. Lovely birds. Nervous."',
  't3.event.notebook.read': 'Read her plans. In the boss fight her first planting shows from the start.',
  't3.event.notebook.read.reply': 'Viktor: "She planted them. She planted the pigeons."',
  't3.event.notebook.take': 'Take a page. Gain the Almanac relic. Gain Peer Pressure (curse 2).',
  't3.event.notebook.take.reply': 'Viktor: "This is evidence."',
  't3.event.notebook.putBack': 'Put it back. Gain 1 Composure.',
  't3.event.notebook.putBack.reply': 'Viktor: "It is a garden. Pigeons come to gardens. It is nobody\'s fault."',
};
