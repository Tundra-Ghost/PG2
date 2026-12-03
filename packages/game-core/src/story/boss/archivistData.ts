/**
 * The Archivist's Footnotes and Chapters (docs/story/tower-2.md section 9).
 * Data only, so numbers and lines can change without touching archivist.ts.
 */

export type FootnoteId = 'already' | 'closing' | 'rewind' | 'pendulum' | 'secondHand' | 'overdue';
export type Chapter = 1 | 2 | 3;

export interface FootnoteDef {
  id: FootnoteId;
  name: string;
  /** One plain line for the strip. */
  effect: string;
  /** Plies it lasts once it happens (0: instant; Second Hand lasts his next move). */
  plies: number;
  archivist: string;
  viktor: string;
  viktorUnravelling?: string;
}

export const FOOTNOTES: Readonly<Record<FootnoteId, FootnoteDef>> = {
  already: {
    id: 'already', name: 'Already Happened', plies: 2,
    effect: 'Ranks 4 and 5 flood for 1 round. Only knights and Kings may stop there.',
    archivist: 'And then the tide came in. It always does on page twelve.',
    viktor: 'The tower is dry.', viktorUnravelling: 'My feet are wet. Are my feet wet?',
  },
  closing: {
    id: 'closing', name: 'Closing Time', plies: 2,
    effect: 'For 1 round no rook or Queen moves, on either side. Not for a side in check.',
    archivist: 'And then the rooks went home. The library closes at five.',
    viktor: 'It is not five.',
  },
  rewind: {
    id: 'rewind', name: 'Rewind', plies: 0,
    effect: 'Your marked piece snaps back to its ghost square, if that square is empty.',
    archivist: 'And then your bishop went back where it was. It always regretted leaving.',
    viktor: 'My bishop regrets nothing.',
  },
  pendulum: {
    id: 'pendulum', name: 'The Pendulum', plies: 0,
    effect: 'Pieces on d4, e4, e5 and d5 turn one step clockwise, once.',
    archivist: 'And then the middle turned, as it does.',
    viktor: 'Nothing in chess turns.',
  },
  secondHand: {
    id: 'secondHand', name: 'Second Hand', plies: 2,
    effect: 'His marked knight may jump twice on his next move, capturing only on the second jump.',
    archivist: "And then my knight moved twice. Look, it's underlined.",
    viktor: 'That is two moves.',
  },
  overdue: {
    id: 'overdue', name: 'Overdue', plies: 0,
    effect: "Each side loses its marked rearmost pawn. Kings are never touched.",
    archivist: 'And then we each paid a pawn. Late fees.',
    viktor: 'I have no late fees.', viktorUnravelling: 'I have so many late fees.',
  },
};

export interface ChapterDef {
  name: string;
  /** Rounds between a Script ending and the next reveal. */
  rest: number;
  deck: readonly FootnoteId[];
  prophecy: boolean;
}

export const CHAPTERS: Readonly<Record<Chapter, ChapterDef>> = {
  1: { name: 'First Edition', rest: 5, deck: ['already', 'closing', 'rewind', 'pendulum'], prophecy: false },
  2: { name: 'The Annotated Edition', rest: 4, deck: ['already', 'closing', 'rewind', 'pendulum', 'secondHand', 'overdue'], prophecy: true },
  3: { name: 'The Last Page', rest: 0, deck: ['already', 'closing', 'pendulum', 'overdue'], prophecy: false },
};

/** The first Script is revealed at the start of this round. */
export const FIRST_SCRIPT_ROUND = 4;
/** Script length, before Rattled. Balance run (balance-report.md): 3 moved the fight 30 points, 2 keeps it within 15. */
export const SCRIPT_LENGTH = 2;

/**
 * The numbers the boss balance run tunes (archivist-balance.run.ts BOSS_TUNE).
 * The rules read these, so a harness run can try other values without edits.
 */
export const ARCHIVIST_TUNING = {
  firstScriptRound: FIRST_SCRIPT_ROUND,
  scriptLength: SCRIPT_LENGTH,
  chapter3Every: 5,
};
/** Chapter 2: the Archivist lost this many points, 2 Scripts broken in Chapter 1, or this round. */
export const CHAPTER_2 = { lost: 8, broken: 2, round: 16 } as const;
export const CHAPTER_3 = { lost: 12, broken: 2, round: 24 } as const;
/** Chapter 3: a Footnote every this many rounds, announced 1 round ahead, lasting at most 1 round. */
export const CHAPTER_3_EVERY = 5;

export const CHAPTER_LINES: Readonly<Record<string, readonly { speaker: string | null; text: string }[]>> = {
  '1': [
    { speaker: 'Archivist', text: "I'll read you my moves as I go. It's only polite." },
    { speaker: 'Viktor', text: 'You are telling me your plan.' },
    { speaker: 'Archivist', text: "I am telling you what happens. It isn't a plan if it's already happened." },
  ],
  '2': [
    { speaker: null, text: 'The clock strikes. Folio flips to the back of the book.' },
    { speaker: 'Archivist', text: "You're making a mess of the margins, Viktor. Let me write you in." },
    { speaker: 'Viktor', text: 'I write my own moves.' },
    { speaker: 'Archivist', text: "Then you'll enjoy reading them first." },
  ],
  '2-broken': [
    { speaker: 'Archivist', text: '(crossing something out, hard) "That is the second time."' },
    { speaker: 'Viktor', text: 'The book was wrong.' },
    { speaker: 'Archivist', text: 'The book is never wrong. The book is being revised.' },
  ],
  '3': [
    { speaker: null, text: 'The clock strikes twelve. The ledger is full. Folio turns the last page. It is blank.' },
    { speaker: 'Archivist', text: "There's nothing written here." },
    { speaker: 'Viktor', text: 'Then we play.' },
    { speaker: 'Archivist', text: '(puts the pen down, very slowly) "Then we play."' },
  ],
};

export const SCRIPT_BROKEN_LINES: readonly (readonly { speaker: string | null; text: string }[])[] = [
  [{ speaker: 'Archivist', text: "That's not what it says here." }, { speaker: 'Viktor', text: 'Then it says it wrong.' }],
  [{ speaker: 'Archivist', text: '(licks a finger, turns back three pages, reads again) "Hm."' }],
  [{ speaker: 'Folio', text: '(very slowly tears out a page)' }],
];

export const SCRIPT_DONE_LINES: readonly (readonly { speaker: string | null; text: string }[])[] = [
  [{ speaker: 'Archivist', text: 'As written.' }],
  [{ speaker: 'Folio', text: '(stamps the page)' }],
];
