import { MODIFIER_IDS, type BoardLesson } from '@pigeon-chess/game-core';

/**
 * Dev builds only (spread into DEV_SCENARIOS, devScenarios.ts): one-tap set-ups for the edge cases
 * of the 14 Dec 2026 rule changes, so a playtest can reach them. Open one with `?devScenario=<id>`.
 *
 *   ?devScenario=hatoful-check-hop     Hatoful Gambit: your Pigeon's announced hop would check the
 *                                      King, so it stays put (rules version 2).
 *   ?devScenario=bandersnatch-winter   Bandersnatch Protocol: the twin is frozen by Winter Is
 *                                      Coming, so there is no echo (rules version 3).
 *   ?devScenario=moneyball-vent        Moneyball: Chick's rook vents onto your knight and takes it,
 *                                      and you get a Mercenary Token (rules version 3).
 *   ?devScenario=spoiler-pass          Spoiler Alert: your Spoiler fired, you shoo Gerald (a pass),
 *                                      and you still owe the mark on your next move (rules version 2).
 */
export const EDGE_A_SCENARIOS: Record<string, BoardLesson> = {
  'hatoful-check-hop': {
    id: 'dev:hatoful-check-hop',
    track: 'modifiers',
    title: 'Hatoful Gambit, a hop that would check',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // The Pigeon on e5 has announced f7, which checks the King on h8. It hops after your move.
        fen: '7k/8/8/4N3/8/8/8/K7 w - -',
        cards: [{ id: MODIFIER_IDS.hatofulGambit, owner: 'white' }],
        cardState: { [MODIFIER_IDS.hatofulGambit]: { plans: { e5: 'f7' }, shift: 9 } },
        lines: ['Dev scenario. Your Pigeon on e5 has announced f7. From there it would check the King.', 'Move your King. The Pigeon should stay put.'],
        goalText: 'King to a2: the Pigeon stays on e5.',
        goals: [{ type: 'play', moves: ['a1a2'] }],
        solution: ['a1a2'],
        hint: 'a1',
        wrongLine: 'Move the King from a1 to a2.',
        praise: 'The Pigeon stays put: a hop never gives check.',
        strict: true,
        replies: ['h8g8'],
      },
    ],
    done: 'Hatoful Gambit: the checking hop did not happen.',
  },
  'bandersnatch-winter': {
    id: 'dev:bandersnatch-winter',
    track: 'modifiers',
    title: 'Bandersnatch Protocol, echo frozen by Winter',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // The knight on f3 is frozen. Moving c3 would echo f3 to g5, but a frozen piece cannot move.
        fen: '4k3/8/8/8/8/2N2N2/8/4K3 w - -',
        cards: [
          { id: MODIFIER_IDS.bandersnatch, owner: 'white' },
          { id: MODIFIER_IDS.winterIsComing, owner: 'white' },
        ],
        cardState: { [MODIFIER_IDS.winterIsComing]: { cooldowns: { f3: 2 } } },
        lines: ['Dev scenario. Your knight on f3 is frozen by Winter Is Coming.', 'Move the knight on c3 to b5. Its twin on f3 would echo to g5, but it is frozen.'],
        goalText: 'Knight c3 to b5: no echo, and the card events say why.',
        goals: [{ type: 'play', moves: ['c3b5'] }],
        solution: ['c3b5'],
        hint: 'c3',
        wrongLine: 'Move the knight from c3 to b5.',
        praise: 'No echo: the frozen knight stays on f3, and the card events say it cannot echo.',
        strict: true,
        replies: ['e8d8'],
      },
    ],
    done: 'Bandersnatch Protocol: a frozen twin does not echo.',
  },
  'moneyball-vent': {
    id: 'dev:moneyball-vent',
    track: 'modifiers',
    title: 'Moneyball, a vent takes your piece',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // An open vent on d5 leads to e4, where your knight stands. Chick's rook goes d8-d5 and vents.
        fen: '3r3k/8/8/8/4N3/8/8/K7 w - -',
        cards: [
          { id: MODIFIER_IDS.moneyball, owner: 'white' },
          { id: MODIFIER_IDS.ventTiles, owner: 'black' },
        ],
        cardState: {
          [MODIFIER_IDS.ventTiles]: { clearTiles: ['isVent', 'ventOpen'], tiles: { d5: { ventOpen: true } } },
        },
        lines: ['Dev scenario. The open vent on d5 leads to e4, where your knight stands.', 'Move your King twice. After your first move Chick sends its rook into the vent, and it lands on your knight.'],
        goalText: 'King to a2, then to a3. Watch the vent and the card events.',
        goals: [{ type: 'play', moves: ['a2a3'] }],
        solution: ['a1a2', 'a2a3'],
        hint: 'a1',
        wrongLine: 'Move the King from a1 to a2, then to a3.',
        praise: 'The vent took your knight: Moneyball paid you a Mercenary Token for it.',
        strict: true,
        replies: ['d8d5', 'h8g8'],
      },
    ],
    done: 'Moneyball: a Token for a piece the vent took.',
  },
  'spoiler-pass': {
    id: 'dev:spoiler-pass',
    track: 'modifiers',
    title: 'Spoiler Alert, fired then a pass',
    minutes: 1,
    kind: 'board',
    stages: [
      {
        // Gerald (seed 5) sits on the rook on a1. Your chance is 100%, so your Spoiler fires as the stage
        // starts ("White marks a piece." in the card events) and this move owes a mark. Chick's chance
        // starts at 0 and, with this seed, never fires; White's later 10% roll misses too, so the card
        // events show one "marks a piece" line (the tests check both: recheck them if the seed changes).
        fen: '6k1/5ppp/8/8/8/8/5PPP/R3R1K1 w - -',
        seed: 5,
        cards: [
          { id: MODIFIER_IDS.spoilerAlert, owner: 'white' },
          { id: MODIFIER_IDS.gerald, owner: 'white' },
        ],
        cardState: {
          [MODIFIER_IDS.spoilerAlert]: { state: { roll: { chance: { white: 100, black: 0 } } } },
        },
        lines: ['Dev scenario. Your Spoiler has fired (see the card events), and Gerald sits on your rook on a1.', 'Shoo Gerald: that passes your turn. You still owe the mark, so your next move marks a piece.'],
        goalText: 'Shoo Gerald, push g2 to g3 and mark the rook on e1, then move that rook.',
        goals: [{ type: 'shoo' }, { type: 'play', moves: ['e1e2'] }],
        solution: ['shoo', 'g2g3>e1', 'e1e2'],
        hint: 'a1',
        wrongLine: 'Shoo Gerald first, then push g2 to g3 and mark the rook on e1, then move it.',
        praise: 'The pass kept the Spoiler owed: one "marks a piece" line, the ring on the e1 rook after g3, and the rook kept the promise.',
        strict: true,
        replies: ['h7h6', 'h6h5'],
      },
    ],
    done: 'Spoiler Alert: a pass does not use up a fired Spoiler.',
  },
};
