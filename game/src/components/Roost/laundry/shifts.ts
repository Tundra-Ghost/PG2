import { width, type Shift, type Mate, type Kind } from './channel';

const row = (rank: number) => Array.from({ length: width }, (_, x) => (width - rank) * width + x);
const place = (name: string) => (width - Number(name[1])) * width + 'abcdef'.indexOf(name[0]);
const spots = (names: string) => names.split(' ').map(place);
function post(
  name: string,
  team: [Kind, string][],
  coats: string,
  inlets: string,
  currents: number[][],
): Shift {
  return {
    name,
    helpers: team.map(([kind, cell], i) => ({ id: 'h' + i, kind, at: place(cell) })),
    coats: spots(coats).map((at, i) => ({ at, id: 'p' + i, ink: 0 })),
    waiting: inlets
      ? [...inlets].flatMap((slot, i) =>
          slot === '-' ? [] : [{ id: 'w' + i, due: i + 1, at: 'abcdef'.indexOf(slot), ink: 0 }],
        )
      : [],
    currents,
  };
}

export function shiftBook(mate: Mate = 'bishop'): Shift[] {
  const east = spots('a4 b4 c4 d3 e3 f3'),
    west = spots('a3 b3 c3 d4 e4 f4');
  const lower = row(2);
  return [
    post('The first bell', [['rook', 'b1']], 'b3 c4 e5', '', [row(3)]),
    post(
      'Two at the gate',
      [
        ['rook', 'e1'],
        ['bishop', 'd1'],
      ],
      'b4 e4 c5 f6',
      'd',
      [row(3)],
    ),
    post(
      'The crooked weir',
      [
        ['rook', 'c1'],
        ['bishop', 'f1'],
      ],
      'c4 d5 a5 d6',
      'b-fe',
      [east],
    ),
    post(
      'Half past never',
      [
        ['rook', 'b1'],
        [mate, 'a1'],
      ],
      'd4 c4 c5 f6 c6',
      'ea-bb',
      [[...lower, ...row(4)], [...lower, ...row(4)], lower, lower],
    ),
    post(
      'A debt in ink',
      [
        ['rook', 'f1'],
        [mate, 'd1'],
      ],
      'b4 f4 f5 f6 e6',
      'da-a-cc',
      [
        [...west, ...lower],
        [...west, ...lower],
        [...east, ...lower],
        [...east, ...lower],
      ],
    ),
    post(
      'The last ferry',
      [
        ['rook', 'e1'],
        [mate, 'd1'],
      ],
      'e4 d4 d5 c5 a6 f6',
      '-adaa--bc-cf',
      [
        [...east, ...lower],
        [...east, ...lower],
        [...west, ...lower],
        [...west, ...lower],
      ],
    ),
  ];
}
