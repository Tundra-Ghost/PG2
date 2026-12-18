// Self-contained proofs. The menu can paint a whole turn without loading the
// chess runtime. studies.test.ts plays the positions against the actual cards.
export const studyIds = ['rivet', 'knight', 'portal', 'gerald', 'vent', 'birds'] as const;
export type StudyId = (typeof studyIds)[number];
export type Square = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
export type Promotion = 'rook' | 'knight' | 'bishop' | 'queen';
export type Man = { type: Promotion | 'king' | 'pawn'; color: 'white' | 'black'; square: Square };
export type Tile = { square: Square; kind: 'blue' | 'orange' | 'statue' | 'vent' | 'flock' };
export type Tone = 'blocked' | 'target' | 'check' | 'escape';

// Place before moving. Move and jump transfer a piece, replacing any occupant.
// Push transfers the statue alone. Marks are overlays, never board changes.
export type Step =
  | { kind: 'place'; piece: Man }
  | { kind: 'move' | 'jump' | 'push'; from: Square; to: Square; promotion?: Promotion }
  | { kind: 'mark'; squares: Square[]; tone: Tone };

export interface StudyChoice {
  label: string;
  /** Square to point at when this answer has focus. Promotions all share f8. */
  square: Square;
  correct: boolean;
  feedback: string;
  /** Each choice plays from the original pieces and tiles. */
  steps: Step[];
}

export interface Study {
  title: string;
  prompt: string;
  hints: [string, string, string];
  pieces: Man[];
  tiles: Tile[];
  modifierId?: 'MOD-A003' | 'MOD-A009' | 'MOD-A011' | 'MOD-A016';
  choices: StudyChoice[];
}

const white = (type: Man['type'], square: Square): Man => ({ type, color: 'white', square });
const black = (type: Man['type'], square: Square): Man => ({ type, color: 'black', square });
const corners = () => [white('king', 'a1'), black('king', 'h8')];
const move = (from: Square, to: Square): Step => ({ kind: 'move', from, to });
const jump = (from: Square, to: Square): Step => ({ kind: 'jump', from, to });
const mark = (tone: Tone, ...squares: Square[]): Step => ({ kind: 'mark', tone, squares });
const place = (piece: Man): Step => ({ kind: 'place', piece });

function answer(
  label: string,
  square: Square,
  correct: boolean,
  feedback: string,
  ...steps: Step[]
): StudyChoice {
  return { label, square, correct, feedback, steps };
}

function rivet(square: Square, feedback: string): StudyChoice {
  const mate = square === 'g7';
  return answer(
    square,
    square,
    mate,
    feedback,
    place(black('pawn', square)),
    move('a1', 'a8'),
    mark('check', 'g8'),
    ...(mate ? [] : [move('g8', 'g7'), mark('escape', 'g7')]),
  );
}

function promote(promotion: Promotion, feedback: string): StudyChoice {
  const mate = promotion === 'knight';
  return answer(
    promotion[0].toUpperCase() + promotion.slice(1),
    'f8',
    mate,
    feedback,
    { kind: 'move', from: 'f7', to: 'f8', promotion },
    mate ? mark('check', 'h7') : mark('target', promotion === 'bishop' ? 'h6' : 'h8'),
  );
}

function push(from: Square, to: Square, feedback: string): StudyChoice {
  return answer(
    from,
    from,
    to === 'f4',
    feedback,
    place(white('rook', from)),
    { kind: 'push', from: 'e4', to },
    mark('target', to),
  );
}

export const studies: Record<StudyId, Study> = {
  rivet: {
    title: 'The last rivet',
    prompt: 'Where does the missing black pawn go so the white rook gives mate on a8?',
    hints: [
      'A king can get trapped behind its own pawns.',
      'Trace the rook along rank 8. Where can the king step down?',
      'Put the pawn on g7, directly below the king.',
    ],
    pieces: [
      white('king', 'g1'),
      white('rook', 'a1'),
      black('king', 'g8'),
      black('pawn', 'f7'),
      black('pawn', 'h7'),
    ],
    tiles: [],
    choices: [
      rivet('e7', 'The king slips out through the gap between its pawns.'),
      rivet('g7', 'A perfect fit. The rook seals the roof and the pawns block every exit.'),
      rivet('g6', 'One step too far down. The king can still duck onto g7.'),
    ],
  },
  knight: {
    title: 'Knight shift',
    prompt: 'The white pawn steps up from f7 to f8. Which promotion gives mate?',
    hints: [
      'The black king has no escape. All you need is check.',
      'Count two files across and one rank down from f8 to h7.',
      'Choose the knight. Its L-shaped jump reaches h7.',
    ],
    pieces: [
      white('king', 'f6'),
      white('bishop', 'b3'),
      white('pawn', 'f7'),
      black('king', 'h7'),
      black('knight', 'h8'),
      black('pawn', 'h6'),
    ],
    tiles: [],
    choices: [
      promote('queen', 'The queen reaches h6 and h8. The king sits between her lines.'),
      promote('rook', 'The rook sees the knight on h8. The king is one rank lower.'),
      promote('bishop', 'The diagonal runs through g7 to h6, just below the king.'),
      promote('knight', 'Mate! The new knight checks h7 and the bishop now guards g8.'),
    ],
  },
  portal: {
    title: 'Wrong floor',
    prompt: 'The white rook on c1 has a parcel for f5. Where should it stop to get there in one move?',
    hints: [
      'The two painted doors are connected.',
      'You have to finish your move on a door to go through.',
      'Stop on blue c4. Orange f5 is empty.',
    ],
    modifierId: 'MOD-A011',
    pieces: [...corners(), white('rook', 'c1')],
    tiles: [
      { kind: 'blue', square: 'c4' },
      { kind: 'orange', square: 'f5' },
    ],
    choices: [
      answer('c5', 'c5', false, 'You rolled right over the blue door. Try stopping on it.', move('c1', 'c5')),
      answer('f1', 'f1', false, 'Right street. Four floors to go and the move is spent.', move('c1', 'f1')),
      answer(
        'c4',
        'c4',
        true,
        'Special delivery! The rook steps out on f5 with the parcel still warm.',
        move('c1', 'c4'),
        jump('c4', 'f5'),
      ),
    ],
  },
  gerald: {
    title: 'Wet paint',
    prompt: 'Place a white rook to push Gerald from e4 to f4.',
    hints: [
      'The rook stays put. Only the statue slides.',
      'Push from the side opposite f4.',
      'Stand on d4, then push toward e4.',
    ],
    modifierId: 'MOD-A016',
    pieces: [...corners(), black('pawn', 'g7')],
    tiles: [{ kind: 'statue', square: 'e4' }],
    choices: [
      push('e5', 'e3', 'That sends Gerald down to e3. Try pushing along his row.'),
      push('d4', 'f4', 'Gerald glides onto f4. The rook takes a bow right where it stood.'),
      push('f4', 'd4', 'Gerald slid to d4. Try standing where he landed.'),
      push('e3', 'e5', 'Gerald is up on e5. Push across the board to reach f4.'),
    ],
  },
  vent: {
    title: 'The hole in the whole',
    prompt: 'The white rook rolls from b1 onto a vent at b3. Where will it come out?',
    hints: [
      'Fold the board in half, then fold it the other way.',
      'Count two files from the right and three ranks from the top.',
      'The far end is g6. A vent can capture on the way out.',
    ],
    modifierId: 'MOD-A003',
    pieces: [white('king', 'a1'), white('rook', 'b1'), black('king', 'h8'), black('pawn', 'g6')],
    tiles: [{ kind: 'vent', square: 'b3' }],
    choices: [
      answer(
        'g3',
        'g3',
        false,
        'You flipped left and right. Now turn top to bottom too.',
        mark('target', 'b3', 'g3'),
      ),
      answer(
        'b6',
        'b6',
        false,
        'Right rank. Now count two files in from the right.',
        mark('target', 'b3', 'b6'),
      ),
      answer(
        'g6',
        'g6',
        true,
        'Out at g6! The rook takes the pawn on the way through.',
        move('b1', 'b3'),
        jump('b3', 'g6'),
      ),
      answer(
        'b3',
        'b3',
        false,
        'An occupied exit can stop a portal. A vent can take a pawn.',
        mark('target', 'b3'),
      ),
    ],
  },
  birds: {
    title: 'Alfred’s umbrella',
    prompt: 'A flock has landed. Which white piece can reach shelter on f5 in one move?',
    hints: [
      'The flock blocks every square it sits on.',
      'Look for a piece that can leap over the crowd.',
      'The knight jumps from d6 to f5.',
    ],
    modifierId: 'MOD-A009',
    pieces: [...corners(), white('rook', 'c5'), white('knight', 'd6'), white('bishop', 'd3')],
    tiles: [
      { kind: 'flock', square: 'd4' },
      { kind: 'flock', square: 'e4' },
      { kind: 'flock', square: 'd5' },
      { kind: 'flock', square: 'e5' },
    ],
    choices: [
      answer(
        'Rook · c5',
        'c5',
        false,
        'Right row. Two pigeons block the rook’s path.',
        mark('blocked', 'd5', 'e5'),
      ),
      answer(
        'Knight · d6',
        'd6',
        true,
        'Dry feathers! A knight can jump over the whole flock.',
        move('d6', 'f5'),
      ),
      answer(
        'Bishop · d3',
        'd3',
        false,
        'A pigeon on e4 is sitting right on the diagonal.',
        mark('blocked', 'e4'),
      ),
    ],
  },
};

// A voluntary second take. The parcel goes to the same address, now occupied.
export const portalEncore: Study = {
  title: 'Somebody’s home',
  prompt: 'A black pawn is waiting on f5. The white rook plays c1 to c4 again. Where does it finish?',
  hints: [
    'Look at the far end of the portal.',
    'The exit must be empty for the jump to work.',
    'The rook stays on the blue door at c4.',
  ],
  pieces: [...studies.portal.pieces, black('pawn', 'f5')],
  tiles: studies.portal.tiles,
  modifierId: studies.portal.modifierId,
  choices: [
    answer('f5', 'f5', false, 'Portals can’t take pieces. The pawn keeps its spot.', mark('blocked', 'f5')),
    answer(
      'c4',
      'c4',
      true,
      'The rook waits on c4. The pawn signs for the parcel through the door.',
      move('c1', 'c4'),
      mark('blocked', 'f5'),
    ),
    answer(
      'c1',
      'c1',
      false,
      'The rook can still move to the blue door. Only the exit is blocked.',
      mark('target', 'c4'),
    ),
  ],
};
