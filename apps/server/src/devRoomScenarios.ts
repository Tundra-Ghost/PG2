import { chessEngine, MODIFIER_IDS, modifierRegistry, type GameState, type Square } from '@pigeon-chess/game-core';

/**
 * Dev server only (devTools.ts): positions a playtester cannot easily reach in an online game.
 * `/api/dev/room-scenario?code=ABCDE&scenario=<id>` puts a running room into one; both seats get
 * the new board at once. The route does not exist on the live server.
 *
 *   tax-dark   Death And Taxes (White's) and Jump Scare. Round 11, the dark round, White's 10th
 *              move: the tax is due. The tax pawn is a2 (hidden from Black). White's e4 pawn was
 *              shown again earlier this round, so Black sees it. Black must see no Tax Day mark,
 *              and never one on e4.
 *   tax-light  The same cards and tax day in round 12, lights on: both players see the mark on a2.
 */
export const DEV_ROOM_SCENARIOS = ['tax-dark', 'tax-light'] as const;
export type DevRoomScenario = (typeof DEV_ROOM_SCENARIOS)[number];

export function isDevRoomScenario(id: unknown): id is DevRoomScenario {
  return typeof id === 'string' && (DEV_ROOM_SCENARIOS as readonly string[]).includes(id);
}

/** The starting position with the e- and d-pawns pushed two squares on both sides. */
function openedBoard(): GameState {
  const state = chessEngine.getInitialState();
  const push: [Square, Square][] = [['e2', 'e4'], ['d2', 'd4'], ['e7', 'e5'], ['d7', 'd5']];
  for (const [from, to] of push) {
    const pawn = state.pieces.get(from)!;
    state.pieces.delete(from);
    state.pieces.set(to, { ...pawn, square: to });
  }
  state.positionHistory = {};
  return state;
}

/** The game state for a scenario: White to move, on tax day. */
export function devRoomScenarioState(id: DevRoomScenario): GameState {
  let state = chessEngine.activateDraftModifiers(openedBoard(), [
    { id: MODIFIER_IDS.deathAndTaxes, sourceColor: 'white' },
    { id: MODIFIER_IDS.jumpScare, sourceColor: null },
  ]);
  // White's 10th move is next: 9 moves each made, tax not yet collected.
  state.ownMoves = { white: 9, black: 9 };
  state.flags.fullMoveNumber = id === 'tax-dark' ? 11 : 12;
  state.turn = 'white';
  state = chessEngine.beginTurn(state);
  if (id === 'tax-dark') {
    // Shown again earlier this round (a bump): Black sees this pawn in the dark.
    const e4 = state.pieces.get('e4')!;
    state = modifierRegistry.get(MODIFIER_IDS.jumpScare)!.revealPieces!(state, [e4.id]);
  }
  return state;
}
