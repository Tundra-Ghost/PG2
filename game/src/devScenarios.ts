import { MODIFIER_IDS, type BoardLesson } from '@pigeon-chess/game-core';

/**
 * Dev builds only (main.tsx loads this only when `import.meta.env.DEV`): playtest set-ups for
 * rare card states, played in the Coach's lesson player. Open one with `?devScenario=<id>`.
 *
 *   ?devScenario=rubber-skip      Rubber Banding: a lag is due, and snapping back would leave a
 *                                 knight free to take, so the lag is skipped ("LAG SKIPPED").
 *   ?devScenario=moneyball-limit  Moneyball: one drop made, one Token held. Buy back the rook:
 *                                 that is the 2nd and last drop, then no more Tokens this game.
 */
export const DEV_SCENARIOS: Record<string, BoardLesson> = {
  'rubber-skip': {
    id: 'dev:rubber-skip',
    track: 'modifiers',
    title: 'Dev: Rubber Banding, lag skipped',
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
    title: 'Dev: Moneyball, last drop',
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
};

/** The scenario named in the address (`?devScenario=<id>`), or null. */
export function devScenarioFromUrl(search: string): BoardLesson | null {
  const id = new URLSearchParams(search).get('devScenario');
  return (id && DEV_SCENARIOS[id]) || null;
}
