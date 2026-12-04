import { v4 as uuidv4 } from 'uuid';
import type { Color, DraftModifierPick, GameState, Piece, PieceType, Seat, Square } from '../engine/types';
import { chessEngine } from '../engine/ChessEngine';
import { squareOf } from '../engine/board';
import { activateDraftModifiers, beginTurn, positionKey } from '../engine/gameLoop';
import { SEAT_TEAMS, withTwoVsOneSeats } from '../engine/seats';
import { withStreak } from '../engine/streak';
import type { TeamDraft } from '../draft/twoVsOne';

/**
 * The 2v1 start (docs/modes/2v1.md, Starting position), as data so the
 * balance analyst can tune the armies without code changes. Rows are files
 * a to l. Upper case is the bot (black), lower case the friends (white).
 * Friend A owns files a to f, Friend B owns g to l.
 */
export const TWO_VS_ONE_START = {
  files: 12,
  ranks: 8,
  rows: {
    // One bot queen (d8). The j8 queen was removed on 2026-12-04, owner approved
    // (docs/balance-report.md, "2v1 tuning").
    8: 'RNBQBNKNB.NR',
    7: 'PPPPPPPPPPPP',
    2: 'pppppppppppp',
    1: 'rnkqkbbkqknr',
  } as Record<number, string>,
};

const LETTER_TYPES: Record<string, PieceType> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

/**
 * A fresh 2v1 game on the 12x8 board: Friend A to move, no modifiers yet.
 * `rows` overrides ranks of the start (the balance harness tries other
 * armies with it); a '.' is an empty square.
 */
export function createTwoVsOneState(seed?: number, rows?: Record<number, string>): GameState {
  const base = chessEngine.getInitialState();
  const pieces = new Map<Square, Piece>();
  for (const [rank, row] of Object.entries({ ...TWO_VS_ONE_START.rows, ...rows })) {
    [...row].forEach((letter, file) => {
      const type = LETTER_TYPES[letter.toLowerCase()];
      if (!type) return;
      const color: Color = letter === letter.toUpperCase() ? 'black' : 'white';
      const square = squareOf(file, Number(rank) - 1);
      pieces.set(square, { id: uuidv4(), type, color, square, cooldowns: {} });
    });
  }
  const state: GameState = {
    ...base,
    board: { files: TWO_VS_ONE_START.files, ranks: TWO_VS_ONE_START.ranks },
    pieces,
    ...(seed !== undefined ? { prngSeed: seed, prngState: seed } : {}),
  };
  state.positionHistory = { [positionKey(state)]: 1 };
  return withTwoVsOneSeats(state);
}

/** The draft's picks as modifier picks: each seat owns its own cards; its team is its colour. */
export function teamDraftPicks(draft: Pick<TeamDraft, 'picks'>): DraftModifierPick[] {
  const seats: Seat[] = ['A', 'bot', 'B'];
  return seats.flatMap(seat => draft.picks[seat].map(id => ({ id, sourceColor: SEAT_TEAMS[seat], sourceSeat: seat })));
}

/** A 2v1 game ready to play: the start position with every seat's drafted cards active. */
export function startTwoVsOneGame(draft: Pick<TeamDraft, 'picks'>, seed?: number, rows?: Record<number, string>): GameState {
  // The capture streak is on, one per friend; the bot never gets the payoff (engine/streak.ts).
  return beginTurn(activateDraftModifiers(withStreak(createTwoVsOneState(seed, rows), 'on'), teamDraftPicks(draft)));
}
