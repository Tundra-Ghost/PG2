import type { StoryLine } from './tower1Npcs';

/** Tower 1 scenes and tutorial beats (docs/story/tower-1.md sections 9 and 11). */

const line = (id: string, speaker: string | null, text: string): StoryLine => ({ id, speaker, text });

/** Run start, first time only. */
export const TOWER_1_PROLOGUE: readonly StoryLine[] = [
  line('prologue.1', null, 'A flea market. Rain. A chess board on a blanket. It coos.'),
  line('prologue.2', 'Viktor', 'That board is cooing.'),
  line('prologue.3', 'Seller', 'It does that.'),
  line('prologue.4', 'Viktor', 'How much?'),
  line('prologue.5', 'Seller', "It's already yours. It chose you. Also it's three pounds."),
  line('prologue.6', null, 'Viktor places a pawn. Somewhere above him, wings.'),
  line('prologue.7', 'Viktor', 'Eleven years undefeated. One afternoon of pigeons. I will have it back.'),
];

export const TOWER_1_ARRIVAL: readonly StoryLine[] = [
  line('arrival.1', null, 'A bell tower. A paper sign on the door: SATURDAY JUNIORS CHESS CLUB. ALL WELCOME. NO PIGEONS.'),
  line('arrival.2', null, 'Someone has crossed out NO.'),
  line('arrival.3', 'Viktor', "A children's chess club."),
  line('arrival.4', 'Coach Plover', "You must be our new member! Sticker's on the table."),
  line('arrival.5', 'Viktor', 'I am a grandmaster.'),
  line('arrival.6', 'Coach Plover', 'Lovely. Shoes off on the mats, please.'),
];

/** Wren's phase lines, by phase and reason (tower-1.md section 9, Phase lines). */
export const PRODIGY_PHASE_LINES: Readonly<Record<string, readonly StoryLine[]>> = {
  '1': [
    line('phase1.1', 'Wren', 'Okay! The real rules are boring, so I made better ones.'),
    line('phase1.2', 'Viktor', 'The real rules took fifteen hundred years.'),
    line('phase1.3', 'Wren', 'Mine took this morning.'),
  ],
  '2': [
    line('phase2.1', null, 'The bell rings once.'),
    line('phase2.2', 'Wren', "You're good at the normal bits. Margaret, you're in charge now."),
    line('phase2.3', 'Margaret', '(straightens her name tag)'),
    line('phase2.4', 'Viktor', 'Is she allowed to be in charge?'),
    line('phase2.5', 'Wren', "She's in charge of me."),
  ],
  '3': [
    line('phase3.1', null, 'The bell rings twice. Every pigeon on the beams leans in.'),
    line('phase3.2', 'Wren', 'Okay, everybirdy help! Everybirdy!'),
    line('phase3.3', 'Viktor', 'That is not a word.'),
    line('phase3.4', 'Wren', 'It is now. I made it.'),
  ],
  '2-margaret': [
    line('phase2m.1', null, 'Margaret flies up to the beams and settles. She is fine. She is watching.'),
    line('phase2m.2', 'Wren', 'You took MARGARET?'),
    line('phase2m.3', 'Viktor', 'It was a fair capture.'),
    line('phase2m.4', 'Wren', "Fine. Margaret's in charge from up there."),
    line('phase2m.5', 'Margaret', '(from the beams, a single slow nod. Professional respect.)'),
  ],
  '3-margaret': [
    line('phase3m.1', null, 'Margaret flies up to the beams and settles. She is fine. She is watching.'),
    line('phase3m.2', 'Wren', 'You took MARGARET?'),
    line('phase3m.3', 'Viktor', 'It was a fair capture.'),
    line('phase3m.4', 'Wren', 'EVERYBIRDY, HELP!'),
    line('phase3m.5', 'Margaret', '(from the beams, a single slow nod. Professional respect.)'),
  ],
};

/** Tutorial beats for the first run, keyed by where they show (tower-1.md section 11). */
export const TOWER_1_TIPS: Readonly<Record<string, string>> = {
  start: 'Story is a run. Climb the tower, one floor at a time. Lose all your Composure and the run ends.',
  startPick: 'Pick one card to start. You keep it for the whole run.',
  map: 'This is the tower. You can see every floor. Tap a node to go there.',
  loadout: 'Bring cards from your loadout. Your budget is 8 points. Your opponent\'s cards are shown here.',
  reward: 'You earned Feathers. Now pick a new card, or skip it for more Feathers.',
  event: 'Events are choices. Each choice shows what it does before you pick.',
  path: 'Paths split. Choose your route. Some routes are riskier.',
  curse: 'Curses come to every match with you. They give you points but work against you. Your Madness rises.',
  roost: 'Spend Feathers here. You can also sell cards or pay to remove a curse.',
  tough: 'A Tough Match. Stronger opponent, bigger reward: a relic.',
  relic: 'Relics help all run. You can hold 3.',
  perch: 'Rest here before the boss. Recover, remove a curse, or scout ahead.',
  boss: 'Bosses have cards you cannot ban, and their own rules.',
  pretend: 'Wren announces a Pretend Rule one round before it starts. The marked squares show what it does. Plan around it.',
  phase: 'The fight changed phase. Rules come faster now.',
  over: 'Win or lose, you earn Prestige Tokens. Spend them on the Redemption Tree to make future runs easier.',
};

/**
 * Two beats get shorter for players who did the matching Coach lesson
 * (docs/design/tutorial-coach.md section 8): the draft (M2) and curses (M3).
 */
export const TOWER_1_SHORT_TIPS: Readonly<Record<string, { lesson: string; text: string }>> = {
  loadout: { lesson: 'M2', text: 'Your budget here is 8 points.' },
  curse: { lesson: 'M3', text: 'Curses also raise your Madness here.' },
};

/** A Tower 1 beat's text, short when the player did its Coach lesson. */
export function tower1Tip(id: string, lessonsDone: readonly string[] = []): string | undefined {
  const short = TOWER_1_SHORT_TIPS[id];
  if (short && lessonsDone.includes(short.lesson)) return short.text;
  return TOWER_1_TIPS[id];
}

/** The Pigeon's line the first time he is met after the Coach's hand-off (a subtitled coo). */
export const COACH_CAMEO_LINE = 'Coo. (I said climb the Tower. I did not say it would be easy.)';
