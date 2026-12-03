import type { StoryLine } from './tower1Npcs';

/** Tower 2 scenes and tutorial notes (docs/story/tower-2.md sections 10 and 12). */

const line = (id: string, speaker: string | null, text: string): StoryLine => ({ id, speaker, text });

export const TOWER_2_ARRIVAL: readonly StoryLine[] = [
  line('t2.arrival.1', null, 'A clock tower in the rain. The great clock face shows ten to midnight. A brass plaque: MUNICIPAL CHESS ARCHIVE. ALL GAMES RECORDED.'),
  line('t2.arrival.2', null, 'A letter arrives by pigeon. Viktor opens it. It describes him opening it.'),
  line('t2.arrival.3', 'Viktor', 'Of course.'),
  line('t2.arrival.4', 'Penny Farthing', "(running past) Sorry, sorry, I'm late, you're early, sorry!"),
  line('t2.arrival.5', 'Viktor', 'I am exactly on time.'),
  line('t2.arrival.6', 'Penny Farthing', "That's what early people say."),
];

/** Tower 2's new tips, shown once on the first Tower 2 run (tower-2.md section 12). */
export const TOWER_2_TIPS: Readonly<Record<string, string>> = {
  black: 'From Tower 2 you play both colours. The node shows which one.',
  landing: 'The Landing: a rest in the middle of the tower. Longer towers need one.',
  gatekeeper: 'A gatekeeper. Tougher than a Tough Match, and worth more.',
  script: 'The Archivist shows his next 3 moves. He plays them if he can. Make one impossible to break the Script and strike out the Footnote.',
  footnote: 'A Footnote happens after his last scripted move. You can see it coming three rounds ahead.',
  prophecy: "He predicts your move. Play it and the Footnote can't be struck out. Play something else and it can.",
};

/** The Archivist's Chapter scenes, by Chapter and reason (tower-2.md section 10). */
export const ARCHIVIST_CHAPTER_LINES: Readonly<Record<string, readonly StoryLine[]>> = {
  '1': [
    line('ch1.1', 'Archivist', "I'll read you my moves as I go. It's only polite."),
    line('ch1.2', 'Viktor', 'You are telling me your plan.'),
    line('ch1.3', 'Archivist', "I am telling you what happens. It isn't a plan if it's already happened."),
  ],
  '2': [
    line('ch2.1', null, 'The clock strikes. Folio flips to the back of the book.'),
    line('ch2.2', 'Archivist', "You're making a mess of the margins, Viktor. Let me write you in."),
    line('ch2.3', 'Viktor', 'I write my own moves.'),
    line('ch2.4', 'Archivist', "Then you'll enjoy reading them first."),
  ],
  '2-broken': [
    line('ch2b.1', 'Archivist', '(crossing something out, hard) That is the second time.'),
    line('ch2b.2', 'Viktor', 'The book was wrong.'),
    line('ch2b.3', 'Archivist', 'The book is never wrong. The book is being revised.'),
  ],
  '3': [
    line('ch3.1', null, 'The clock strikes twelve. The ledger is full. Folio turns the last page. It is blank.'),
    line('ch3.2', 'Archivist', "There's nothing written here."),
    line('ch3.3', 'Viktor', 'Then we play.'),
    line('ch3.4', 'Archivist', '(puts the pen down, very slowly) Then we play.'),
  ],
};
