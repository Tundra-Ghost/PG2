import { MODIFIER_IDS, type BoardLesson } from '@pigeon-chess/game-core';
import { EDGE_A_SCENARIOS } from './devScenariosEdgeA';
import { EDGE_B_SCENARIOS } from './devScenariosEdgeB';

/**
 * Dev builds only (App.tsx loads this only when `import.meta.env.DEV`): playtest set-ups for
 * rare card states, played in the Coach's lesson player. Open one with `?devScenario=<id>`.
 *
 *   ?devScenario=rubber-skip      Rubber Banding: a lag is due, and snapping back would leave a
 *                                 knight free to take, so the lag is skipped ("LAG SKIPPED").
 *   ?devScenario=moneyball-limit  Moneyball: one drop made, one Token held. Buy back the rook:
 *                                 that is the 2nd and last drop, then no more Tokens this game.
 *   ?devScenario=storm-warning    The Storm Closes In: warnings on the corner rooks, two knights
 *                                 and two empty edge squares, to check how a warning reads.
 *   ?devScenario=board-markers    Lost storm squares, open vents and lava on light and dark
 *                                 squares side by side, to compare the flat and 3D boards.
 *
 * More in devScenariosEdgeA.ts: edge cases of the 14 Dec 2026 rule changes.
 * More in devScenariosEdgeB.ts: edge cases of the 14 Dec 2026 rule changes, part B.
 */
export const DEV_SCENARIOS: Record<string, BoardLesson> = {
  'rubber-skip': {
    id: 'dev:rubber-skip',
    track: 'modifiers',
    title: 'Rubber Banding, lag skipped',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // Your 12th move: the lag is due. Ra5 guards the knight on e5 from the rook on e8;
        // snapping back to a1 would leave the knight free to take, so the lag is skipped.
        fen: '4r2k/8/8/4N3/8/8/8/R6K w - -',
        round: 12,
        cards: [{ id: MODIFIER_IDS.rubberBanding, owner: 'white' }],
        lines: ['Dev scenario. Your 12th move lags, unless the snap would leave a piece free to take.', 'Move the rook to a5 to guard the knight.'],
        goalText: 'Rook to a5: the lag is skipped and the rook stays.',
        goals: [{ type: 'play', moves: ['a1a5'] }, { type: 'reach', square: 'a5', piece: 'rook' }],
        solution: ['a1a5'],
        hint: 'a1',
        wrongLine: 'Move the rook from a1 to a5.',
        praise: 'LAG SKIPPED: the rook stays on a5, and the next lag is on your 24th move.',
        strict: true,
        replies: ['h8g8'],
      },
    ],
    done: 'Rubber Banding: lag skipped.',
  },
  'moneyball-limit': {
    id: 'dev:moneyball-limit',
    track: 'modifiers',
    title: 'Moneyball, last drop',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        fen: '7k/8/8/8/8/8/7P/4K3 w - -',
        cards: [{ id: MODIFIER_IDS.moneyball, owner: 'white' }],
        // One drop already made, one Token held, the rook waiting to be bought back.
        cardState: { [MODIFIER_IDS.moneyball]: { state: { white: { tokens: 1, pool: ['rook'], drops: 1 } } } },
        lines: ['Dev scenario. One drop made, one Token held: this is your 2nd and last drop.', 'Pick your King, Buy back, and a1.'],
        goalText: 'Buy back the rook on a1: your last drop.',
        goals: [{ type: 'use-ability', card: MODIFIER_IDS.moneyball }],
        solution: [`!${MODIFIER_IDS.moneyball}:e1a1`],
        hint: 'e1',
        wrongLine: 'Pick the King, then Buy back, and a1.',
        praise: 'That was the last drop: no more Mercenary Tokens this game, and the King shows "no drops left".',
        strict: true,
        replies: ['h8g8'],
      },
    ],
    done: 'Moneyball: both drops spent.',
  },
  'storm-warning': {
    id: 'dev:storm-warning',
    track: 'modifiers',
    title: 'The Storm Closes In, warnings',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -',
        cards: [{ id: MODIFIER_IDS.stormClosesIn, owner: 'white' }],
        // Warnings on occupied squares (rooks, knights) and on empty edge squares, side by side.
        cardState: {
          [MODIFIER_IDS.stormClosesIn]: {
            tiles: Object.fromEntries(['a1', 'h1', 'a8', 'h8', 'b1', 'g8', 'a4', 'h5'].map(sq => [sq, { storm: 'warning' }])),
          },
        },
        lines: ['Dev scenario. Storm warnings on the corner rooks, two knights and two empty edge squares.'],
        goalText: 'Look at the warned squares.',
        goals: [{ type: 'play', moves: ['e2e4'] }],
        solution: ['e2e4'],
        hint: 'e2',
        wrongLine: 'Play e4.',
        praise: 'Done.',
        strict: true,
        replies: ['e7e5'],
      },
    ],
    done: 'Storm warnings shown.',
  },
  'board-markers': {
    id: 'dev:board-markers',
    track: 'modifiers',
    title: 'Board markers: storm, vents and lava',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        fen: '4k3/pp3ppp/8/8/8/8/PP3PPP/4K3 w - -',
        cards: [
          { id: MODIFIER_IDS.stormClosesIn, owner: 'white' },
          { id: MODIFIER_IDS.ventTiles, owner: 'black' },
          { id: MODIFIER_IDS.floorIsLava, owner: 'white' },
        ],
        // Each marker on a light and a dark square, near the camera and far from it in 3D.
        // Lava first: its preset clears tiles with no effects, which would drop the storm and vents.
        cardState: {
          [MODIFIER_IDS.floorIsLava]: { lava: ['c4', 'f5', 'f3'], next: ['c3', 'e6'] },
          [MODIFIER_IDS.stormClosesIn]: {
            tiles: Object.fromEntries(['a1', 'h1', 'a8', 'h8', 'a4', 'h5'].map(sq => [sq, { storm: 'active', isVoid: true }])),
          },
          [MODIFIER_IDS.ventTiles]: { clearTiles: ['isVent', 'ventOpen'], tiles: { d5: { ventOpen: true }, e3: { ventOpen: true }, c6: { ventOpen: true } } },
        },
        lines: ['Dev scenario. Lost storm squares, open vents and lava, each on light and dark squares.'],
        goalText: 'Look at the markers, then move the King to d1.',
        goals: [{ type: 'play', moves: ['e1d1'] }],
        solution: ['e1d1'],
        hint: 'e1',
        wrongLine: 'Move the King from e1 to d1.',
        praise: 'Done.',
        strict: true,
        replies: ['e8d8'],
      },
    ],
    done: 'Board markers shown.',
  },
  ...EDGE_A_SCENARIOS,
  ...EDGE_B_SCENARIOS,
};

/** The scenario named in the address (`?devScenario=<id>`), or null. */
export function devScenarioFromUrl(search: string): BoardLesson | null {
  const id = new URLSearchParams(search).get('devScenario');
  return (id && DEV_SCENARIOS[id]) || null;
}
