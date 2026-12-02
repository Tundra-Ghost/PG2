import { MODIFIER_IDS } from '../modifiers/ids';
import type { StoryEvent } from './events';

/** Tower 1 Flock Events (tower-1.md section 5). Lines live in TOWER_1_TEXT. */

export const WELCOME_EVENT: StoryEvent = {
  id: 'welcome-to-saturday-juniors',
  scene: 't1.event.welcome.scene',
  choices: [
    { id: 'grandmaster', text: 't1.event.welcome.grandmaster', reply: 't1.event.welcome.grandmaster.reply', effects: [{ t: 'pickCard' }] },
    { id: 'viktor', text: 't1.event.welcome.viktor', reply: 't1.event.welcome.viktor.reply', effects: [{ t: 'feathers', n: 15 }] },
  ],
};

export const TOWER_1_EVENTS: readonly StoryEvent[] = [
  {
    id: 'gerald-wants-in',
    scene: 't1.event.gerald.scene',
    choices: [
      { id: 'let-in', text: 't1.event.gerald.letIn', reply: 't1.event.gerald.letIn.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.gerald }, { t: 'feathers', n: 30 }] },
      { id: 'feed', text: 't1.event.gerald.feed', reply: 't1.event.gerald.feed.reply', effects: [{ t: 'feathers', n: -10 }, { t: 'gainCard', id: MODIFIER_IDS.monumentToGerald }] },
      { id: 'curtain', text: 't1.event.gerald.curtain', reply: 't1.event.gerald.curtain.reply', effects: [] },
    ],
  },
  {
    id: 'show-and-tell',
    scene: 't1.event.showAndTell.scene',
    choices: [
      { id: 'clap', text: 't1.event.showAndTell.clap', effects: [{ t: 'feathers', n: 10 }] },
      { id: 'sicilian', text: 't1.event.showAndTell.sicilian', reply: 't1.event.showAndTell.sicilian.reply', effects: [{ t: 'gainRandomCard', cost: 2 }] },
      { id: 'badge', text: 't1.event.showAndTell.badge', reply: 't1.event.showAndTell.badge.reply', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
  {
    id: 'crayon-rules',
    scene: 't1.event.crayon.scene',
    choices: [
      { id: 'read', text: 't1.event.crayon.read', reply: 't1.event.crayon.read.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.crabRave }, { t: 'gainCard', id: MODIFIER_IDS.conscientiousObjector }] },
      { id: 'wash', text: 't1.event.crayon.wash', condition: { t: 'hasCurse' }, effects: [{ t: 'feathers', n: -10 }, { t: 'removeCurse' }] },
      { id: 'leave', text: 't1.event.crayon.leave', effects: [] },
    ],
  },
  {
    id: 'bird-watching-window',
    scene: 't1.event.window.scene',
    choices: [
      { id: 'feed', text: 't1.event.window.feed', effects: [{ t: 'feathers', n: -15 }, { t: 'gainCard', id: MODIFIER_IDS.hatchery }] },
      { id: 'count', text: 't1.event.window.count', reply: 't1.event.window.count.reply', effects: [{ t: 'composure', n: 1 }] },
      { id: 'close', text: 't1.event.window.close', reply: 't1.event.window.close.reply', effects: [{ t: 'feathers', n: 5 }] },
    ],
  },
  {
    id: 'lost-property',
    scene: 't1.event.lostProperty.scene',
    choices: [
      { id: 'pawn', text: 't1.event.lostProperty.pawn', reply: 't1.event.lostProperty.pawn.reply', effects: [{ t: 'gainRelic', id: 'bent-pawn' }, { t: 'gainCard', id: MODIFIER_IDS.blessYou }] },
      { id: 'juice', text: 't1.event.lostProperty.juice', effects: [{ t: 'composure', n: 1 }] },
      { id: 'hand-in', text: 't1.event.lostProperty.handIn', reply: 't1.event.lostProperty.handIn.reply', effects: [{ t: 'feathers', n: 15 }] },
    ],
  },
  {
    id: 'margaret-is-watching',
    scene: 't1.event.margaret.scene',
    floors: [5, 6],
    choices: [
      { id: 'bow', text: 't1.event.margaret.bow', reply: 't1.event.margaret.bow.reply', effects: [{ t: 'gainRelic', id: 'margarets-feather' }] },
      { id: 'ignore', text: 't1.event.margaret.ignore', reply: 't1.event.margaret.ignore.reply', effects: [{ t: 'feathers', n: 20 }, { t: 'flag', id: 'margaret-ignored' }] },
    ],
  },
  {
    id: 'nap-time',
    scene: 't1.event.nap.scene',
    choices: [
      { id: 'rest', text: 't1.event.nap.rest', effects: [{ t: 'composure', n: 1 }] },
      { id: 'study', text: 't1.event.nap.study', reply: 't1.event.nap.study.reply', effects: [{ t: 'flag', id: 'scout-next' }, { t: 'feathers', n: 10 }] },
    ],
  },
];

/** Every Tower 1 event, the fixed welcome included. */
export const ALL_TOWER_1_EVENTS: readonly StoryEvent[] = [WELCOME_EVENT, ...TOWER_1_EVENTS];

/** English lines for Tower 1 events, by text id. */
export const TOWER_1_TEXT: Readonly<Record<string, string>> = {
  't1.event.welcome.scene': 'Coach Plover hands Viktor a name sticker and a felt pen.',
  't1.event.welcome.grandmaster': 'Write "Viktor Crumb, Grandmaster". Pick 1 of 3 cards.',
  't1.event.welcome.grandmaster.reply': 'Plover: "Lovely. Very long."',
  't1.event.welcome.viktor': 'Write "Viktor". Gain 15 Feathers.',
  't1.event.welcome.viktor.reply': 'Plover: "Nice to meet you, Viktor. Juice is on the table."',
  't1.event.gerald.scene': 'Gerald taps on the window with one claw. He has been there a while.',
  't1.event.gerald.letIn': 'Let him in. Gain Distracted Piece (curse 2). Gain 30 Feathers.',
  't1.event.gerald.letIn.reply': 'Viktor: "He will sit on my pieces." Gerald: (sits on the windowsill, then on Viktor\'s sleeve)',
  't1.event.gerald.feed': 'Feed him. Pay 10 Feathers. Gain Monument To Gerald.',
  't1.event.gerald.feed.reply': 'Viktor: "They will build him a statue for this."',
  't1.event.gerald.curtain': 'Close the curtain. Nothing happens.',
  't1.event.gerald.curtain.reply': 'Viktor: "Good."',
  't1.event.showAndTell.scene': 'A boy holds up a rock. He says it is a pigeon egg. It is a rock.',
  't1.event.showAndTell.clap': 'Clap politely. Gain 10 Feathers.',
  't1.event.showAndTell.sicilian': 'Explain the Sicilian Defence. Gain a random 2-point card.',
  't1.event.showAndTell.sicilian.reply': 'The children leave one by one.',
  't1.event.showAndTell.badge': 'Show your old tournament badge. Gain 1 Composure.',
  't1.event.showAndTell.badge.reply': 'Child: "Is it chocolate?" Viktor: "It is not chocolate."',
  't1.event.crayon.scene': 'Someone has drawn new chess rules on the wall in crayon. They are signed "W".',
  't1.event.crayon.read': 'Read all of them. Gain Crab Rave. Gain Conscientious Objector (curse 1).',
  't1.event.crayon.read.reply': 'Viktor: "Rule 4: pawns may dance. Rule 5: one pawn is a pacifist. Rule 6: no."',
  't1.event.crayon.wash': 'Wash the wall. Pay 10 Feathers. Remove 1 curse.',
  't1.event.crayon.leave': 'Leave it. Nothing happens.',
  't1.event.window.scene': 'Thirty pigeons stand in a line on the ledge, looking in.',
  't1.event.window.feed': 'Feed them. Pay 15 Feathers. Gain Hatchery.',
  't1.event.window.count': 'Count them. Gain 1 Composure.',
  't1.event.window.count.reply': 'Viktor: "Thirty. There are thirty. That is fine."',
  't1.event.window.close': 'Close the window. Gain 5 Feathers.',
  't1.event.window.close.reply': 'Pigeons: (they do not leave)',
  't1.event.lostProperty.scene': 'A cardboard box: one mitten, a juice box, a wooden pawn bent at the neck.',
  't1.event.lostProperty.pawn': 'Take the bent pawn. Gain The Bent Pawn. Gain Bless You (curse 1).',
  't1.event.lostProperty.pawn.reply': 'Viktor: "It is dusty." (He sneezes.)',
  't1.event.lostProperty.juice': 'Take the juice box. Gain 1 Composure.',
  't1.event.lostProperty.handIn': 'Hand it in. Gain 15 Feathers.',
  't1.event.lostProperty.handIn.reply': 'Plover: "Thank you, Viktor. Nobody ever hands it in."',
  't1.event.margaret.scene': 'A grey pigeon sits on the stairs. She has a small name tag: MARGARET, 1,400. She looks at Viktor\'s pieces, then at Viktor.',
  't1.event.margaret.bow': 'Bow. Gain Margaret\'s Feather.',
  't1.event.margaret.bow.reply': 'Margaret: (bows back, very slightly)',
  't1.event.margaret.ignore': 'Ignore her. Gain 20 Feathers. In the boss fight, Margaret\'s first hop comes one round earlier.',
  't1.event.margaret.ignore.reply': 'Margaret: (writes something down)',
  't1.event.nap.scene': 'Everyone lies down on mats. The lights go low.',
  't1.event.nap.rest': 'Rest. Gain 1 Composure.',
  't1.event.nap.study': 'Study. The next match\'s opponent cards are shown on the map. Gain 10 Feathers.',
  't1.event.nap.study.reply': 'Viktor: (studies by the light of the exit sign)',
};
