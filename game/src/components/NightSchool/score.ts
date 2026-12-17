import type { PieceType, Puzzle, Square } from '@pigeon-chess/game-core';

// The files in Coach's lesson order spell the five notes to play. Ranks are
// square names, not octave numbers. Each part puts a different piece on lead.
export const slips = [
  {
    tab: 'modifiers',
    number: 'I',
    code: 'FANFARE',
    aside: 'They banned brass at the park. Nobody said anything about a beak.',
  },
  {
    tab: 'basics',
    number: 'II',
    code: 'ARIA',
    aside: 'I sing scales on the fire escape. The cat prefers a different key.',
  },
  {
    tab: 'tactics',
    number: 'III',
    code: 'CANON',
    aside: 'First I sing. Then my reflection joins in. The pond has perfect pitch.',
  },
  { tab: 'cards', number: 'IV', code: 'ETUDE', aside: 'The ace up my sleeve? A whole second wing.' },
  {
    tab: 'more',
    number: 'V',
    code: 'DRUM',
    aside: 'At midnight the park goes quiet. Then it rains on the bins.',
  },
] as const;

export interface Study {
  puzzle: Puzzle;
  note: Square;
  hint: string;
  move: string;
  credit: string;
}

function compose(
  name: string,
  note: Square,
  hint: string,
  move: string,
  credit: string,
  white: [PieceType, Square][],
  black: [PieceType, Square][],
): Study {
  return {
    note,
    hint,
    move,
    credit,
    puzzle: {
      id: 'night-school-' + note,
      title: name,
      author: 'Night School',
      toMove: 'white',
      difficulty: 'hatchling',
      pieces: [
        ...white.map(([type, square]) => ({ type, square, color: 'white' as const })),
        ...black.map(([type, square]) => ({ type, square, color: 'black' as const })),
      ],
      modifiers: [],
      goal: { type: 'checkmate', moves: 1 },
      seed: 1,
      closed: [],
    },
  };
}

export const parts = [
  compose(
    'The Brass Section',
    'f7',
    'Their own brass section has boxed in the king. Who can jump past the crowd?',
    'Jump the knight from d6 to f7.',
    'A smothered mate. His own pieces stole his seat.',
    [
      ['king', 'a1'],
      ['knight', 'd6'],
    ],
    [
      ['king', 'h8'],
      ['rook', 'g8'],
      ['pawn', 'g7'],
      ['pawn', 'h7'],
    ],
  ),
  compose(
    'Solo on the Wire',
    'a3',
    'Your king guards both exits on the b-file. Send the rook to sing down the next wire.',
    'Slide the rook from h3 to a3.',
    'Two exits, both guarded. Even a solo needs a duet.',
    [
      ['king', 'c1'],
      ['rook', 'h3'],
    ],
    [['king', 'a1']],
  ),
  compose(
    'The Echo',
    'c7',
    'Give the queen a bodyguard. Put her a diagonal step away from both kings.',
    'Move the queen from g7 to c7.',
    'A queen on the doorstep. Her king has her back.',
    [
      ['king', 'd6'],
      ['queen', 'g7'],
    ],
    [
      ['king', 'b8'],
      ['rook', 'a8'],
      ['pawn', 'a7'],
    ],
  ),
  compose(
    'Sleeve Trick',
    'e4',
    'One bishop guards the last escape at h2. Let its partner cut across the long diagonal.',
    'Glide the bishop from h7 to e4.',
    'The bishops divide the work. One cuts off the escape, one gives check.',
    [
      ['king', 'f2'],
      ['bishop', 'f4'],
      ['bishop', 'h7'],
    ],
    [['king', 'h1']],
  ),
  compose(
    'The Quiet Beat',
    'd7',
    'The smallest player takes one step. Your king will keep it safe.',
    'Nudge the pawn from d6 to d7.',
    'A pawn gives mate. No crown required.',
    [
      ['king', 'c6'],
      ['pawn', 'd6'],
    ],
    [
      ['king', 'e8'],
      ['bishop', 'd8'],
      ['bishop', 'f8'],
      ['pawn', 'e7'],
      ['pawn', 'f7'],
    ],
  ),
];

export const finale = compose(
  'The Conductor',
  'e7',
  'Five musicians, one conductor. Clear the line from the rook to the black king.',
  'Step the white king from e8 to e7.',
  'A discovered mate. The conductor bows, and the whole row sings.',
  [
    ['king', 'e8'],
    ['knight', 'd7'],
    ['bishop', 'f7'],
    ['rook', 'h8'],
    ['queen', 'b3'],
    ['pawn', 'f4'],
  ],
  [
    ['king', 'a8'],
    ['pawn', 'a7'],
    ['pawn', 'b7'],
  ],
);

export function readSlip(code: string): Study | undefined {
  const word = code.trim().toUpperCase();
  const index = slips.findIndex((slip) => slip.code === word || (slip.code === 'ETUDE' && word === 'ÉTUDE'));
  return parts[index];
}
