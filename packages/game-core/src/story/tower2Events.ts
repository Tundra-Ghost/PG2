import { MODIFIER_IDS } from '../modifiers/ids';
import type { StoryEvent } from './events';

/** Tower 2 Flock Events (tower-2.md section 5). Lines live in TOWER_2_TEXT. */

/** Fixed on floor 2 of the first Tower 2 run. */
export const STOPPED_CLOCK_EVENT: StoryEvent = {
  id: 'the-stopped-clock',
  scene: 't2.event.clock.scene',
  choices: [
    { id: 'wind', text: 't2.event.clock.wind', reply: 't2.event.clock.wind.reply', effects: [{ t: 'composure', n: 1 }] },
    { id: 'set', text: 't2.event.clock.set', reply: 't2.event.clock.set.reply', effects: [{ t: 'pickCard' }] },
    { id: 'leave', text: 't2.event.clock.leave', reply: 't2.event.clock.leave.reply', effects: [{ t: 'feathers', n: 15 }] },
  ],
};

/** Set by The Archive Stacks, "Put it back": the Archivist's first Script is one move shorter. */
export const ARCHIVE_PUT_BACK_FLAG = 'archive-put-back';
/** Set by The Time Capsule, "Open it": one extra Trinket drop roll at run end. */
export const TIME_CAPSULE_FLAG = 'time-capsule-roll';

export const TOWER_2_EVENTS: readonly StoryEvent[] = [
  {
    id: 'library-fine',
    scene: 't2.event.fine.scene',
    choices: [
      { id: 'pay', text: 't2.event.fine.pay', reply: 't2.event.fine.pay.reply', effects: [{ t: 'feathers', n: -20 }, { t: 'gainRelic', id: 'library-card' }] },
      { id: 'returned', text: 't2.event.fine.returned', reply: 't2.event.fine.returned.reply', effects: [{ t: 'feathers', n: 30 }, { t: 'gainCard', id: MODIFIER_IDS.fiftyFirstMoves }] },
      { id: 'reading', text: 't2.event.fine.reading', reply: 't2.event.fine.reading.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.crystalBall }] },
    ],
  },
  {
    id: 'yesterdays-newspaper',
    scene: 't2.event.paper.scene',
    choices: [
      { id: 'sports', text: 't2.event.paper.sports', effects: [{ t: 'flag', id: 'scout-next' }, { t: 'feathers', n: 10 }] },
      { id: 'crossword', text: 't2.event.paper.crossword', reply: 't2.event.paper.crossword.reply', effects: [{ t: 'gainRandomCard', cost: 2 }] },
      { id: 'tip', text: 't2.event.paper.tip', reply: 't2.event.paper.tip.reply', effects: [{ t: 'feathers', n: -5 }, { t: 'composure', n: 1 }] },
    ],
  },
  {
    id: 'daylight-saving',
    scene: 't2.event.daylight.scene',
    choices: [
      { id: 'hour', text: 't2.event.daylight.hour', effects: [{ t: 'composure', n: 1 }] },
      { id: 'study', text: 't2.event.daylight.study', effects: [{ t: 'flag', id: 'study-next' }] },
      { id: 'shop', text: 't2.event.daylight.shop', reply: 't2.event.daylight.shop.reply', effects: [{ t: 'feathers', n: 25 }] },
    ],
  },
  {
    id: 'the-cuckoo',
    scene: 't2.event.cuckoo.scene',
    choices: [
      { id: 'wait', text: 't2.event.cuckoo.wait', reply: 't2.event.cuckoo.wait.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.monumentToGerald }] },
      { id: 'take', text: 't2.event.cuckoo.take', reply: 't2.event.cuckoo.take.reply', effects: [{ t: 'feathers', n: 30 }, { t: 'gainCard', id: MODIFIER_IDS.lunchBreak }] },
      { id: 'close', text: 't2.event.cuckoo.close', effects: [] },
    ],
  },
  {
    // Tower 2 opens only after Wren is beaten, so the postcard always fits.
    id: 'postcard-from-margaret',
    scene: 't2.event.postcard.scene',
    choices: [
      { id: 'keep', text: 't2.event.postcard.keep', reply: 't2.event.postcard.keep.reply', effects: [{ t: 'gainRelic', id: 'margarets-feather' }] },
      { id: 'write', text: 't2.event.postcard.write', reply: 't2.event.postcard.write.reply', effects: [{ t: 'feathers', n: -10 }, { t: 'composure', n: 1 }, { t: 'removeCurse' }] },
    ],
  },
  {
    id: 'the-time-capsule',
    scene: 't2.event.capsule.scene',
    choices: [
      { id: 'open', text: 't2.event.capsule.open', effects: [{ t: 'gainRandomCard', cost: 3 }, { t: 'flag', id: TIME_CAPSULE_FLAG }] },
      { id: 'add', text: 't2.event.capsule.add', effects: [{ t: 'sellCard', n: 25 }] },
      { id: 'bury', text: 't2.event.capsule.bury', reply: 't2.event.capsule.bury.reply', effects: [{ t: 'composure', n: 1 }] },
    ],
  },
  {
    id: 'the-archive-stacks',
    scene: 't2.event.stacks.scene',
    floors: [8, 10],
    choices: [
      { id: 'read', text: 't2.event.stacks.read', reply: 't2.event.stacks.read.reply', effects: [{ t: 'gainCard', id: MODIFIER_IDS.rubberBanding }, { t: 'pickCard', costs: [3, 4] }] },
      { id: 'correct', text: 't2.event.stacks.correct', reply: 't2.event.stacks.correct.reply', effects: [{ t: 'gainRelic', id: 'bookmark' }] },
      { id: 'put-back', text: 't2.event.stacks.putBack', reply: 't2.event.stacks.putBack.reply', effects: [{ t: 'composure', n: 1 }, { t: 'flag', id: ARCHIVE_PUT_BACK_FLAG }] },
    ],
  },
];

/** Every Tower 2 event, the fixed Stopped Clock included. */
export const ALL_TOWER_2_EVENTS: readonly StoryEvent[] = [STOPPED_CLOCK_EVENT, ...TOWER_2_EVENTS];

/** English lines for Tower 2 events, by text id. */
export const TOWER_2_TEXT: Readonly<Record<string, string>> = {
  't2.event.clock.scene': 'A grandfather clock on the landing. It says ten to two. It has said ten to two for some time.',
  't2.event.clock.wind': 'Wind it. Gain 1 Composure.',
  't2.event.clock.wind.reply': 'The clock ticks once and stops again. Viktor: "Progress."',
  't2.event.clock.set': 'Set it to the right time. Pick 1 of 3 cards.',
  't2.event.clock.set.reply': 'Mr. Tock: (from upstairs) "That\'s MY clock!"',
  't2.event.clock.leave': 'Leave it. Gain 15 Feathers.',
  't2.event.clock.leave.reply': 'Viktor: "It is right twice a day. That is more than most people."',
  't2.event.fine.scene': 'Agatha Overdue slides a card across the desk. Bobby Fischer\'s Games, borrowed by V. Crumb, age 11. Never returned.',
  't2.event.fine.pay': 'Pay it. Pay 20 Feathers. Gain the Library Card relic.',
  't2.event.fine.pay.reply': 'Agatha: "Thank you. Shh."',
  't2.event.fine.returned': 'Say you returned it. Gain 30 Feathers. Gain 50 First Moves (curse 2).',
  't2.event.fine.returned.reply': 'Agatha: "Then you won\'t mind forgetting the rest."',
  't2.event.fine.reading': 'Say you are still reading it. Gain Crystal Ball.',
  't2.event.fine.reading.reply': 'Viktor: "Chapter four is very dense."',
  't2.event.paper.scene': 'The Carrier drops a newspaper at Viktor\'s feet. It is dated yesterday. The sports page reports a match that has not happened yet.',
  't2.event.paper.sports': 'Read the sports page. The next match\'s opponent cards are shown on the map. Gain 10 Feathers.',
  't2.event.paper.crossword': 'Do the crossword. Gain a random 2-point card.',
  't2.event.paper.crossword.reply': 'Viktor: "Seven down. \'Bird, unwelcome.\' Six letters."',
  't2.event.paper.tip': 'Tip the pigeon. Pay 5 Feathers. Gain 1 Composure.',
  't2.event.paper.tip.reply': 'The Carrier: (salutes)',
  't2.event.daylight.scene': 'A notice: THE CLOCKS GO BACK ONE HOUR TONIGHT.',
  't2.event.daylight.hour': 'Take the extra hour. Gain 1 Composure.',
  't2.event.daylight.study': 'Spend it studying. Your next card reward offers 4 cards, not 3.',
  't2.event.daylight.shop': 'Spend it at the Clock Shop. Gain 25 Feathers.',
  't2.event.daylight.shop.reply': 'Viktor: "An hour well spent is an hour sold."',
  't2.event.cuckoo.scene': 'A cuckoo clock. On the hour the doors open. The bird inside is a pigeon. It does not say cuckoo.',
  't2.event.cuckoo.wait': 'Wait for the hour. Gain Monument To Gerald.',
  't2.event.cuckoo.wait.reply': 'Pigeon: "Coo." Viktor: "Close enough."',
  't2.event.cuckoo.take': 'Take the pigeon out. Gain 30 Feathers. Gain Lunch Break (curse 2).',
  't2.event.cuckoo.take.reply': 'Viktor: "He is on his break. He has been on his break since 1950."',
  't2.event.cuckoo.close': 'Close the doors. Nothing happens.',
  't2.event.postcard.scene': 'A postcard of the bell tower. On the back, one muddy footprint.',
  't2.event.postcard.keep': 'Keep it. Gain Margaret\'s Feather.',
  't2.event.postcard.keep.reply': 'Viktor: "She writes very little. She means all of it."',
  't2.event.postcard.write': 'Write back. Pay 10 Feathers. Gain 1 Composure. Remove 1 curse (if any).',
  't2.event.postcard.write.reply': 'Viktor: "Dear Margaret. The pigeons here are worse. Regards."',
  't2.event.capsule.scene': 'A tin box under the floorboards, marked OPEN IN 2025. It is later than that.',
  't2.event.capsule.open': 'Open it. Gain a random 3-point card and 1 Trinket roll at the end of the run.',
  't2.event.capsule.add': 'Add something. Sell one non-curse card for 25 Feathers.',
  't2.event.capsule.bury': 'Bury it again. Gain 1 Composure.',
  't2.event.capsule.bury.reply': 'Viktor: "Someone else\'s problem. In the future."',
  't2.event.stacks.scene': 'Rows of boxes. One is labelled with Viktor\'s name and the year of the World Championship. Inside is the score sheet of his last game. Someone has already written the final move in ink.',
  't2.event.stacks.read': 'Read the last move. Gain Rubber Banding (curse 2). Pick 1 of 3 cards (3 or 4 points).',
  't2.event.stacks.read.reply': 'Viktor: "I know how it ends."',
  't2.event.stacks.correct': 'Correct the score sheet. Gain the Bookmark relic.',
  't2.event.stacks.correct.reply': 'Viktor: (crosses out the last move. Writes it again, the same.)',
  't2.event.stacks.putBack': 'Put it back. Gain 1 Composure. In the boss fight the Archivist\'s first Script is one move shorter.',
  't2.event.stacks.putBack.reply': 'Archivist: (from somewhere above) "It was in the wrong box."',
};
