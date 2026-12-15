/**
 * Timings for the everyday move beats on the board (BoardScene.ts), in ms at Normal speed.
 * Each beat stays under 250 ms; the scene's time scale applies Animation Speed, and Reduce Motion
 * skips them all. None of them holds up input, so bullet games and premoves never wait for one.
 */
/** A taken piece pops a little... */
export const CAPTURE_POP_MS = 60;
/** ...then shrinks and fades. */
export const REMOVE_MS = 150;
/** The taken piece's tiny feather puff. */
export const FEATHER_PUFF_MS = 220;
/** Pigeon Set: a taken pigeon flinches, then fades out over this long. */
export const HIT_MS = 240;
/** A refused move (an illegal drop): the piece shakes its head on the way home. */
export const REFUSE_MS = 220;
/** The red edge on the square it could not reach: waits, then fades. */
export const REFUSE_EDGE_WAIT_MS = 60;
export const REFUSE_EDGE_FADE_MS = 160;
/**
 * A Queen or Rook taken weighs more: a bigger pop, a wider puff of feathers, and a soft gold flash
 * on its square, under the pieces. The board itself never moves.
 */
export const HEAVY_POP = 1.22;
export const HEAVY_FLASH_MS = 220;
/**
 * The piece types that get the heavy capture, as the viewer sees them (a disguise counts as what it
 * shows: a Shell Game cup or a Masquerade mask is never heavy). Only the plain Queen and Rook (an
 * Amazon is drawn as a Queen) for now; card pieces such as the Chancellor or Cannon are a design call.
 */
export function isHeavyCapture(shown: string | undefined): boolean {
  return shown === 'queen' || shown === 'rook';
}
/** Promotion: the new piece grows a little and settles; the gold flash lasts a touch longer. */
export const PROMOTE_MS = 220;
export const PROMOTE_FLASH_MS = 240;
/** A tapped piece lifts (grows and rises a little, less than a drag)... */
export const TAP_LIFT_MS = 120;
/** ...and settles when it is put down on the same square. */
export const TAP_SETTLE_MS = 100;
/** Its size at the top of the lift, as a share of its resting size. A drag lifts to 1.15. */
export const TAP_LIFT = 1.08;
/** How far it rises at the top of the lift, in scene px (drawn by the sprite's origin). */
export const TAP_RISE = 5;

/**
 * How a tapped piece looks `k` of the way up its lift (0 resting, 1 lifted): its drawn size, and
 * the vertical origin that draws it TAP_RISE * k higher while its x and y stay on the square.
 */
export function tapLiftLook(k: number, restPx: number): { size: number; originY: number } {
  const size = restPx * (1 + (TAP_LIFT - 1) * k);
  return { size, originY: 0.5 + (TAP_RISE * k) / size };
}

/**
 * Recalculating… (rules v2): a picked fake dot fizzles, the piece shakes "nope", then the turn
 * passes. This one beat does hold input (the turn is lost either way), so it stays short: the
 * whole thing is FAKE_DOT_BEAT_MS, under 500 ms at Normal.
 */
/** The fake dot swells a touch... */
export const FIZZLE_SWELL_MS = 70;
/** ...then pops into sparks and is gone. */
export const FIZZLE_POP_MS = 170;
/** The piece's "nope" shake starts as the dot pops... */
export const NOPE_AT_MS = 130;
/** ...and lasts this long. */
export const NOPE_MS = 250;
/** When the turn passes: just after the shake settles. */
export const FAKE_DOT_BEAT_MS = 420;
/** The beat holds input, so it never runs longer than this, even at Relaxed speed. */
export const FAKE_DOT_BEAT_CAP_MS = 500;

/**
 * How much the fake-dot beat's own timings shrink at this Animation Speed scale (1 = as written):
 * at Relaxed (1.4) the beat would run 588 ms, so it plays a little quicker and ends at the cap.
 */
export function fakeDotSqueeze(scale: number): number {
  return Math.min(1, FAKE_DOT_BEAT_CAP_MS / (FAKE_DOT_BEAT_MS * scale));
}

/** When the turn passes after a fake dot, in real ms at this Animation Speed scale. Never over the cap. */
export function fakeDotBeatMs(scale: number): number {
  return Math.min(FAKE_DOT_BEAT_MS * scale, FAKE_DOT_BEAT_CAP_MS);
}

/** Every beat's full length, for the under-250 ms rule. */
export const MOVE_BEATS_MS: Record<string, number> = {
  capture: CAPTURE_POP_MS + REMOVE_MS,
  featherPuff: FEATHER_PUFF_MS,
  pigeonCapture: HIT_MS,
  refuse: REFUSE_MS,
  refuseEdge: REFUSE_EDGE_WAIT_MS + REFUSE_EDGE_FADE_MS,
  promote: PROMOTE_MS,
  promoteFlash: PROMOTE_FLASH_MS,
  heavyFlash: HEAVY_FLASH_MS,
  tapLift: TAP_LIFT_MS,
  tapSettle: TAP_SETTLE_MS,
};

/** The parts of a square's view that tell a capture from a piece just going out of sight. */
export interface RemovalSquare {
  isHidden?: boolean;
  piece?: unknown;
  cue?: { kind: string };
  burst?: unknown;
}

/**
 * Whether a piece that left the board was taken, by the square it last stood on as now shown:
 * another piece stands there, or a capture moment (en passant, a card's strike) plays there.
 * A piece that walked into fog, turned invisible or went dark (Jump Scare) is not taken, so it
 * only fades: no pop or feather puff that would read as a capture.
 */
export function isCaptureRemoval(square: RemovalSquare | undefined): boolean {
  if (!square || square.isHidden) return false;
  return Boolean(square.piece) || square.cue?.kind === 'enPassant' || Boolean(square.burst);
}

/**
 * Spoiler Alert marks that just came into view, keyed "side:square": in `now` but not in `before`.
 * None before the first picture (`before` null), so a board opening on a marked piece does not ring.
 */
export function newSpoilerMarks(before: ReadonlySet<string> | null, now: Iterable<string>): string[] {
  if (!before) return [];
  return [...now].filter(key => !before.has(key));
}
