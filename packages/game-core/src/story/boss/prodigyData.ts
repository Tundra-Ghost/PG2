/**
 * Wren's Pretend Rules and phases (docs/story/tower-1.md section 8). Data
 * only, so lines can change without touching the rules in prodigy.ts.
 */

export type PretendRuleId = 'lava' | 'birds' | 'tea' | 'horse' | 'dance' | 'freeze' | 'margaret';

export interface PretendRuleDef {
  id: PretendRuleId;
  name: string;
  /** What it does, in one plain line for the banner. */
  effect: string;
  /** How long it lasts, for the banner. */
  lasts: string;
  wren: string;
  viktor: string;
  /** Viktor's line at Madness 51+, if it has one. */
  viktorUnravelling?: string;
}

export const PRETEND_RULES: Readonly<Record<PretendRuleId, PretendRuleDef>> = {
  lava: {
    id: 'lava',
    name: 'The Floor Is Lava!',
    effect: 'The marked squares become Lava. A piece that lands there is lost. Kings are safe.',
    lasts: '2 rounds',
    wren: 'The floor is LAVA! Starting next turn!',
    viktor: 'The floor is wood.',
    viktorUnravelling: 'Which floor. Which floor.',
  },
  birds: {
    id: 'birds',
    name: 'Bird Friends!',
    effect: 'A flock lands on the marked squares. Nothing can land on or cross them.',
    lasts: '2 rounds',
    wren: 'My bird friends want to watch! Make room!',
    viktor: 'They are standing on my plan.',
  },
  tea: {
    id: 'tea',
    name: 'Queens Are Having Tea',
    effect: 'Neither Queen can capture. They still move and still give check.',
    lasts: '2 rounds',
    wren: 'The queens are having tea. No fighting at tea.',
    viktor: 'My queen does not drink tea.',
    viktorUnravelling: 'Milk first, then.',
  },
  horse: {
    id: 'horse',
    name: 'My Horse Can Fly',
    effect: "The marked Pigeon may also move like a rook on Wren's next move, and can capture.",
    lasts: "Wren's next move",
    wren: "My horse can fly now. Because it's a bird.",
    viktor: 'It is a pigeon pretending to be a knight pretending to be a horse.',
  },
  dance: {
    id: 'dance',
    name: 'Pawns Can Dance',
    effect: "Wren's pawns may also step one square sideways onto an empty square.",
    lasts: '2 rounds',
    wren: "Pawns can dance! It's a party!",
    viktor: 'It is a chess match.',
  },
  freeze: {
    id: 'freeze',
    name: 'Freeze Tag',
    effect: 'The marked piece is It and cannot move for 1 of your moves. It still gives check.',
    lasts: '1 of your moves',
    wren: 'Freeze tag! Your {piece} is IT!',
    viktor: 'That is not a chess rule.',
  },
  margaret: {
    id: 'margaret',
    name: "Margaret's Turn",
    effect: 'Margaret hops to the marked square when the rule starts.',
    lasts: "Margaret's hop",
    wren: 'Margaret, your turn!',
    viktor: 'She has had several turns.',
  },
};

export type ProdigyPhase = 1 | 2 | 3;

export interface ProdigyPhaseDef {
  phase: ProdigyPhase;
  name: string;
  /** Rounds from one announcement to the next. */
  every: number;
  deck: readonly PretendRuleId[];
}

export const PRODIGY_PHASES: Readonly<Record<ProdigyPhase, ProdigyPhaseDef>> = {
  1: { phase: 1, name: "Let's Play Pretend", every: 7, deck: ['lava', 'birds', 'tea', 'dance'] },
  2: { phase: 2, name: "Margaret's Game", every: 6, deck: ['lava', 'birds', 'tea', 'horse', 'dance', 'freeze', 'margaret'] },
  3: { phase: 3, name: 'Everybirdy, Help!', every: 5, deck: ['lava', 'birds', 'tea', 'horse', 'dance', 'freeze'] },
};

/** The first rule is announced at the end of this round. */
export const FIRST_ANNOUNCE_ROUND = 4;

/** Phase triggers: points Wren has lost, or a round reached. */
export const PHASE_2 = { lost: 8, round: 16 } as const;
export const PHASE_3 = { lost: 16, round: 30 } as const;

/** Margaret's regular hop: every 5 rounds, every 4 from phase 2 (plies). */
export const MARGARET_HOP_PLIES: Readonly<Record<ProdigyPhase, number>> = { 1: 10, 2: 8, 3: 8 };

export const RULE_END_LINE = 'The end!';
