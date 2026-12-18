// The order is the registration order on the painted wall. Stored ids do
// not change if a clue or a title is rewritten.
export const prints = [
  'border',
  'mask',
  'rivet',
  'knight',
  'portal',
  'gerald',
  'vent',
  'birds',
  'splice',
  'reverse',
  'likeness',
  'register',
] as const;
export type Print = (typeof prints)[number];
export type Proof = Print | 'lamps';
export type Neck = 'short' | 'long';
export type Wall = { ink: ReadonlySet<Print>; duck: Neck | null; temporary: boolean };
export const tint = (id: Print) => Math.floor(prints.indexOf(id) / 4);
export function ready(ink: ReadonlySet<Print>) {
  return [0, 1, 2].every((n) => prints.filter((id) => tint(id) === n && ink.has(id)).length >= 2);
}
export const colourNames = ['Copper', 'Violet', 'Verdigris'] as const;

export const layers: Record<Print, [string, string, string]> = {
  border: [
    'The outside edge',
    'A little world has room for a bridge.',
    'Solve Small world in Puzzles and check its outer edge.',
  ],
  mask: [
    'Two drips',
    'A folded board makes a fine stencil.',
    'In the puzzle editor, look under Board shape.',
  ],
  rivet: [
    'The last rivet',
    'A spare pawn plugs the gap.',
    'Look in the Goal tools in the puzzle editor. Take the front proof.',
  ],
  knight: [
    'Knight shift',
    'The smallest promotion leaves the biggest mark.',
    'Turn over the proof under Goal in the puzzle editor.',
  ],
  portal: [
    'Wrong floor',
    'That delivery rider came through a wall.',
    'In Cards, preview Thinking With Portals. Inspect the ink.',
  ],
  gerald: [
    'A little to the left',
    'A bronze bird moved. He denies everything.',
    'In Cards, preview Monument To Gerald. Inspect the ink.',
  ],
  vent: [
    'The hole in the whole',
    'Wet footprints lead to a grate.',
    'In Cards, preview Vent Tiles. Inspect the ink.',
  ],
  birds: [
    'Alfred’s umbrella',
    'Someone parked a flock on the road.',
    'In Cards, preview The Birds. Inspect the ink.',
  ],
  splice: ['Continuity error', 'The film ends one frame too late.', 'Look for an extra frame in Replays.'],
  reverse: [
    'The understudy',
    'A projectionist sees the other side.',
    'In Replays, turn over the spare film.',
  ],
  likeness: [
    'A good likeness',
    'The silhouettes got loose in the fitting room.',
    'Inspect the test print in Skins by your piece set.',
  ],
  register: [
    'In the margins',
    'Turn a page and the ink follows.',
    'Turn a page in the Scrapbook and look along the lower edge.',
  ],
};
