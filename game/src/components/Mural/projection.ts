import type { Man, Tile, Step, Study, Square, Tone } from './studies';
export type Frame = {
  pieces: (Man & { id: number })[];
  tiles: Tile[];
  marks: { square: Square; tone: Tone }[];
};

export function expose(start: Pick<Study, 'pieces' | 'tiles'>, steps: Step[]): Frame {
  const picture: Frame = {
    pieces: start.pieces.map((p, id) => ({ ...p, id })),
    tiles: start.tiles.map((t) => ({ ...t })),
    marks: [],
  };
  steps.forEach((step, index) => {
    switch (step.kind) {
      case 'place':
        picture.pieces.push({ ...step.piece, id: start.pieces.length + index });
        break;
      case 'push': {
        const tile = picture.tiles.find((t) => t.square === step.from);
        if (tile) tile.square = step.to;
        break;
      }
      case 'mark':
        picture.marks = step.squares.map((square) => ({ square, tone: step.tone }));
        break;
      default: {
        const model = picture.pieces.find((p) => p.square === step.from);
        if (!model) break;
        picture.pieces = picture.pieces.filter((p) => p.square !== step.to);
        model.square = step.to;
        if (step.promotion) model.type = step.promotion;
      }
    }
  });
  return picture;
}

const files = 'abcdefgh';
const rank: Man['type'][] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
export function still(index: number) {
  const pieces: Man[] = [];
  for (const color of ['white', 'black'] as const)
    for (let file = 0; file < 8; ++file) {
      const back = color === 'white' ? 1 : 8;
      pieces.push({ color, type: rank[file], square: (files[file] + back) as Square });
      pieces.push({ color, type: 'pawn', square: (files[file] + (back === 1 ? 2 : 7)) as Square });
    }
  const steps: Step[] = [
    { kind: 'move', from: 'd2', to: 'd4' },
    { kind: 'move', from: 'g8', to: 'f6' },
  ];
  return expose({ pieces, tiles: [] }, steps.slice(0, index));
}
