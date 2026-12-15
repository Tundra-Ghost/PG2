import { MODIFIER_IDS, type BoardLesson } from '@pigeon-chess/game-core';

/**
 * Dev builds only (spread into DEV_SCENARIOS, devScenarios.ts): the edge cases of the
 * 2026-12-14 rule changes, part B. Open one with `?devScenario=<id>`.
 *
 *   ?devScenario=traitor-check-twice  They Were The Traitor v3/v4: a marked knight would check
 *                                     your own King. Stage 1: it hesitates, the search starts
 *                                     again. Stage 2: it already hesitated once, so the curse ends.
 *   ?devScenario=objector-king        Conscientious Objector v2: the pacifist pawn on d3 guards
 *                                     no square, so your King may step to e2 beside it.
 *   ?devScenario=vent-crop-circle     Crop Circles v2: the rook steps onto the open vent on d3;
 *                                     its exit e6 holds a knight inside the circle, so the jump jams.
 *   ?devScenario=declare-cannon       I Hereby Declare v2: Black closed rank 5. A FOR THE EMPEROR
 *                                     shot across it moves no piece, so it is allowed.
 */
export const EDGE_B_SCENARIOS: Record<string, BoardLesson> = {
  'traitor-check-twice': {
    id: 'dev:traitor-check-twice',
    track: 'modifiers',
    title: 'They Were The Traitor, hesitates twice',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // The marked knight on f3 would check the King on e1 if it changed sides.
        fen: '7k/8/8/8/8/5N2/P7/4K3 w - -',
        round: 12,
        cards: [{ id: MODIFIER_IDS.traitor, owner: 'white' }],
        cardState: {
          [MODIFIER_IDS.traitor]: { state: { white: { phase: 'warned', pieceId: '@f3' } }, pieces: { f3: { isTraitor: true } } },
        },
        lines: ['Dev scenario. Your knight on f3 was marked as the traitor, but defecting would check your own King.', 'It hesitates and stays loyal. The search for a traitor starts again. Play a3.'],
        goalText: 'Read the card events, then play a3.',
        goals: [{ type: 'play', moves: ['a2a3'] }],
        solution: ['a2a3'],
        hint: 'a2',
        wrongLine: 'Play a3.',
        praise: 'First hesitation: the knight stays White and the curse looks for a new traitor.',
        strict: true,
        replies: ['h8g8'],
      },
      {
        // Same position, but the knight is the second piece to hesitate this game (rules version 4).
        fen: '7k/8/8/8/8/5N2/P7/4K3 w - -',
        round: 14,
        cards: [{ id: MODIFIER_IDS.traitor, owner: 'white' }],
        cardState: {
          [MODIFIER_IDS.traitor]: { state: { white: { phase: 'warned', pieceId: '@f3', hesitated: true } }, pieces: { f3: { isTraitor: true } } },
        },
        lines: ['Dev scenario. A piece already hesitated once this game. Now the knight on f3 would check your King too.', 'It hesitates again, and the curse ends. Play a3.'],
        goalText: 'Read the card events, then play a3.',
        goals: [{ type: 'play', moves: ['a2a3'] }],
        solution: ['a2a3'],
        hint: 'a2',
        wrongLine: 'Play a3.',
        praise: 'Second hesitation: the curse ends. No traitor for the rest of the game.',
        strict: true,
        replies: ['h8g8'],
      },
    ],
    done: 'They Were The Traitor: the curse ended.',
  },
  'objector-king': {
    id: 'dev:objector-king',
    track: 'modifiers',
    title: 'Conscientious Objector beside the King',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // Black's only pawn is the pacifist. It would attack c2 and e2, but it attacks nothing.
        fen: '7k/8/8/8/8/3p4/8/3K4 w - -',
        cards: [{ id: MODIFIER_IDS.conscientiousObjector, owner: 'black' }],
        cardState: { [MODIFIER_IDS.conscientiousObjector]: { pieces: { d3: { isPacifist: true } } } },
        lines: ['Dev scenario. Black\'s pawn on d3 is the pacifist: it never gives check and guards no square.', 'Step your King to e2, right beside it.'],
        goalText: 'King to e2: the pacifist does not guard it.',
        goals: [{ type: 'reach', square: 'e2', piece: 'king' }],
        solution: ['d1e2'],
        hint: 'd1',
        wrongLine: 'Move the King from d1 to e2.',
        praise: 'Allowed: a pacifist attacks nothing, so e2 was never guarded.',
        strict: true,
        replies: ['h8g8'],
      },
    ],
    done: 'Conscientious Objector: the King stood beside the pacifist.',
  },
  'vent-crop-circle': {
    id: 'dev:vent-crop-circle',
    track: 'modifiers',
    title: 'Vent jump into a Crop Circle',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // The open vent on d3 throws a piece to e6. The circle covers d4 to f6, and the black
        // knight on e6 stands inside it, so the jump would capture a circle piece: it jams.
        // Black's King sits on h8, off the rook's file and rank.
        fen: '7k/8/4n3/8/8/R7/8/K7 w - -',
        round: 9,
        cards: [
          { id: MODIFIER_IDS.ventTiles, owner: null },
          { id: MODIFIER_IDS.cropCircles, owner: null },
        ],
        cardState: {
          [MODIFIER_IDS.ventTiles]: { clearTiles: ['isVent', 'ventOpen'], tiles: { d3: { ventOpen: true } } },
          [MODIFIER_IDS.cropCircles]: {
            state: { phase: 'active', squares: ['d4', 'd5', 'd6', 'e4', 'e5', 'e6', 'f4', 'f5', 'f6'] },
            tiles: Object.fromEntries(['d4', 'd5', 'd6', 'e4', 'e5', 'e6', 'f4', 'f5', 'f6'].map(sq => [sq, { cropCircle: 'active' }])),
          },
        },
        lines: ['Dev scenario. The open vent on d3 throws a piece to e6, where a knight stands inside the crop circle.', 'Move the rook onto the vent.'],
        goalText: 'Rook to d3: the jump jams and the rook stays.',
        goals: [{ type: 'play', moves: ['a3d3'] }, { type: 'reach', square: 'd3', piece: 'rook' }],
        solution: ['a3d3'],
        hint: 'a3',
        wrongLine: 'Move the rook from a3 to d3.',
        // A jam is silent (no card event), so the praise says what the board shows (#1250).
        praise: 'The rook stayed on d3 and the knight on e6: the jump would have taken a piece inside the circle, so the vent jammed. A jam adds no card event.',
        strict: true,
        replies: ['h8g8'],
      },
    ],
    done: 'Crop Circles: the vent jump jammed.',
  },
  'declare-cannon': {
    id: 'dev:declare-cannon',
    track: 'modifiers',
    title: 'I Hereby Declare versus a cannon shot',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // Black's King on a5 closed its rank (its last move). The rook on e1 fires up the e-file
        // at the knight on e7, across the line.
        fen: '8/4n3/8/k7/8/8/8/4R2K w - -',
        cards: [
          { id: MODIFIER_IDS.noFlyZone, owner: 'black' },
          { id: MODIFIER_IDS.forTheEmperor, owner: 'white' },
        ],
        cardState: {
          [MODIFIER_IDS.noFlyZone]: { state: [{ color: 'black', axis: 'rank', index: 4, turnsLeft: 3 }] },
        },
        lines: ['Dev scenario. Black\'s King on a5 closed rank 5: no White piece may land on it or cross it.', 'A cannon shot moves no piece, so it may fire across. Pick the rook on e1, Fire cannon, and e7.'],
        goalText: 'Fire the cannon from e1 at the knight on e7.',
        goals: [{ type: 'use-ability', card: MODIFIER_IDS.forTheEmperor }, { type: 'capture', square: 'e7' }],
        solution: [`!${MODIFIER_IDS.forTheEmperor}:e1e7`],
        hint: 'e1',
        wrongLine: 'The rook itself may not cross rank 5. Pick the rook on e1, then Fire cannon, and e7.',
        praise: 'Allowed: the shot crossed the line but no piece did.',
        strict: true,
        replies: ['a5b6'],
      },
    ],
    done: 'I Hereby Declare: the cannon fired across the line.',
  },
};
