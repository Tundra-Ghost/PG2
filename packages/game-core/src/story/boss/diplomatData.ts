/**
 * The Diplomat's Sessions, Treaties and numbers (docs/story/tower-4.md section 9).
 * Data only, so the balance run can change numbers without touching diplomat.ts.
 */

export type Session = 1 | 2 | 3;

export type TreatyId = 'ceasefire' | 'immunity' | 'embargo' | 'border' | 'lightsOut' | 'prisoners' | 'concession' | 'finalOffer';

export interface SessionDef {
  name: string;
  /** Rounds from one Treaty's answer to the next (once no outcome is running). */
  every: number;
  /** Treaties this Session may lay. */
  deck: readonly TreatyId[];
  /** The Session starts once the Diplomat has lost this many points... */
  lost: number;
  /** ...or at this round. */
  round: number;
}

export const SESSIONS: Readonly<Record<Session, SessionDef>> = {
  1: { name: 'Opening Pleasantries', every: 6, deck: ['ceasefire', 'immunity', 'embargo', 'border'], lost: 0, round: 0 },
  2: { name: 'Hard Bargaining', every: 5, deck: ['ceasefire', 'immunity', 'embargo', 'border', 'lightsOut', 'prisoners', 'concession'], lost: 8, round: 16 },
  3: { name: 'The Final Offer', every: 0, deck: ['finalOffer'], lost: 16, round: 30 },
};

/** Numbers the balance run tunes. */
export const DIPLOMAT_TUNING = {
  /** The first Treaty is answered at the start of this round (laid at the end of round 4). */
  firstAnswerRound: 5,
  /** Refusals in one Session that start the next. */
  refusals: 3,
};

export interface TreatyDef {
  name: string;
  accept: string;
  refuse: string;
  /** The Diplomat's line when the Treaty is laid. */
  line: string;
  /** Viktor's reply on each answer. */
  onAccept: string;
  onRefuse: string;
}

/** Treaty text (sections 9 and 10). `{n}` is the Refuse length with Noted. */
export const TREATIES: Readonly<Record<TreatyId, TreatyDef>> = {
  ceasefire: {
    name: 'Ceasefire',
    accept: 'No captures by either side for 1 round, except to get a King out of check.',
    refuse: 'Fog on both sides for {n} rounds: each side sees only 2 squares around its own pieces.',
    line: "A small pause. For tea. Or for fog, if you'd rather.",
    onAccept: 'One round.',
    onRefuse: 'I prefer fog.',
  },
  immunity: {
    name: 'Diplomatic Immunity',
    accept: 'Your marked piece and theirs cannot be captured for 2 rounds.',
    refuse: 'Only their marked piece cannot be captured, for {n} round(s). Yours can be taken.',
    line: 'Your piece and mine. Untouchable, for a little while.',
    onAccept: 'Fine.',
    onRefuse: 'Nothing is untouchable.',
  },
  embargo: {
    name: 'Trade Embargo',
    accept: 'Neither Queen can capture for 2 rounds.',
    refuse: 'Your Queen cannot capture for {n} round(s). Theirs can.',
    line: "Let's keep our queens out of this.",
    onAccept: 'Agreed.',
    onRefuse: 'My queen goes where she likes.',
  },
  border: {
    name: 'Border Agreement',
    accept: 'The marked file is closed to both sides for 2 rounds: no piece may land on it or cross it.',
    refuse: 'The marked file is closed to your pieces only, for {n} round(s).',
    line: 'A small border. Just this file. For both of us.',
    onAccept: 'A border.',
    onRefuse: 'I do not recognise your border.',
  },
  lightsOut: {
    name: 'Lights Out',
    accept: 'Lights out for 1 round: every piece is hidden from the other side except the two Kings.',
    refuse: 'Night for {n} rounds: each side sees only 2 squares around its own pieces.',
    line: 'A short blackout. Or a long dusk. Your choice.',
    onAccept: 'Short.',
    onRefuse: 'Long, then.',
  },
  prisoners: {
    name: 'Exchange of Prisoners',
    accept: 'Each side gets back its cheapest lost piece (not a pawn) on its marked back-rank square.',
    refuse: 'Noted. Nothing happens now.',
    line: 'You get yours. I get mine. Civilised.',
    onAccept: 'Civilised.',
    onRefuse: 'Keep your prisoners.',
  },
  concession: {
    name: 'The Concession',
    accept: 'Your best lost piece (not the Queen) comes back on the marked square. You lose all castling rights.',
    refuse: 'Noted. Nothing happens now.',
    line: 'I return your piece. You lose castling. A small concession.',
    onAccept: '...Accepted.',
    onRefuse: 'Absolutely not.',
  },
  finalOffer: {
    name: 'Peace With Honour',
    accept: 'The match ends in a draw. A draw costs 1 Composure and replays the fight with a new seed.',
    refuse: 'No more Treaties. The rest is plain chess.',
    line: 'One last offer. Peace, with honour. We both walk away. No one loses.',
    onAccept: 'We are not friends.',
    onRefuse: 'Someone always loses.',
  },
};

/** Session lines (section 10). */
export const SESSION_LINES: Readonly<Record<Session, readonly { speaker: string | null; text: string }[]>> = {
  1: [
    { speaker: 'Diplomat', text: 'From time to time I\'ll make you an offer. You may say no. Many people do.' },
    { speaker: 'Viktor', text: 'I will say no.' },
    { speaker: 'Diplomat', text: 'Noted.' },
  ],
  2: [
    { speaker: null, text: 'Envoy opens the briefcase wider.' },
    { speaker: 'Diplomat', text: 'Let us be a little more frank with each other.' },
    { speaker: 'Viktor', text: 'I have been frank the whole time.' },
    { speaker: 'Diplomat', text: 'Yes. It has been very refreshing. Let us stop.' },
  ],
  3: [
    { speaker: null, text: 'The Diplomat lays down both pens.' },
    { speaker: 'Diplomat', text: 'One last offer. Peace, with honour. We both walk away. No one loses.' },
    { speaker: 'Viktor', text: 'Someone always loses.' },
    { speaker: 'Diplomat', text: 'Not if they sign.' },
  ],
};

/** Hard Bargaining by refusals has its own lines. */
export const REFUSAL_SESSION_LINES: readonly { speaker: string | null; text: string }[] = [
  { speaker: 'Diplomat', text: '(turns a page of notes. There are many notes.) "Three refusals, Grandmaster."' },
  { speaker: 'Viktor', text: 'And?' },
  { speaker: 'Diplomat', text: 'And I find that I admire you. It makes this harder for both of us.' },
];

export const FINAL_OFFER_LINES = {
  refused: [
    { speaker: 'Diplomat', text: '(removes the silver mask. Underneath is another mask, gold.) "Then let us finish it properly."' },
    { speaker: 'Viktor', text: 'How many masks do you have?' },
    { speaker: 'Diplomat', text: 'Enough.' },
  ],
  accepted: [
    { speaker: 'Diplomat', text: '(signs, bows) "A draw, Grandmaster. Let us try again, as friends."' },
    { speaker: 'Viktor', text: 'We are not friends.' },
    { speaker: 'Diplomat', text: 'Not yet.' },
  ],
} as const;
