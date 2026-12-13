/** What the phone speech box needs to know to pick its spot (#474). All in CSS pixels. */
export interface DockInput {
  viewportHeight: number;
  remPx: number;
  /** The box's height, at its tallest so far for this line. */
  boxHeight: number;
  boardTop: number;
  boardBottom: number;
  /** The bottom of the screen header (Menu and Settings) on screen. 0 when there is none; negative when scrolled away. */
  headerBottom: number;
}

/** The gap between the header and a docked box. */
export const DOCK_GAP_PX = 4;

/**
 * The top of the docked box, in pixels, when the usual spot (4.1rem above the
 * screen edge, over the drawer bar) would cover the board and the spot under
 * the header would not. Null keeps the usual spot.
 */
export function dockTop(i: DockInput): number | null {
  const bottomSpotTop = i.viewportHeight - 4.1 * i.remPx - i.boxHeight;
  if (bottomSpotTop >= i.boardBottom) return null;
  // A scrolled page can put the header above the screen: never dock above the top edge.
  const top = Math.max(i.headerBottom, 0) + DOCK_GAP_PX;
  return top + i.boxHeight <= i.boardTop ? top : null;
}

/** Where the phone speech bubble sits over the opponent's banner (#1019). All in CSS pixels. */
export interface BannerSpotInput {
  viewportHeight: number;
  /** The opponent's banner on screen. */
  slotTop: number;
  slotBottom: number;
  slotLeft: number;
  slotRight: number;
  boardTop: number;
}

export interface BannerSpot {
  /** Distance from the bubble's bottom edge to the bottom of the screen. */
  bottom: number;
  left: number;
  width: number;
  /** The bubble grows upward from its bottom edge, never past the top of the screen. */
  maxHeight: number;
}

/** The smallest room the bubble needs: a portrait and one line. */
export const MIN_BUBBLE_PX = 44;

/**
 * Phones (#1019): the bubble covers the opponent's own banner, bottom edge on the banner's
 * bottom (never below the top of the board), growing upward. So it never covers the board,
 * the player's own banner, the turn line or New Game. Null when the banner is off screen or
 * too short, and the box keeps its older spot.
 */
export function bannerSpot(i: BannerSpotInput): BannerSpot | null {
  const anchor = Math.min(i.slotBottom, i.boardTop - DOCK_GAP_PX);
  const maxHeight = anchor - DOCK_GAP_PX;
  if (i.slotBottom <= 0 || anchor > i.viewportHeight || maxHeight < MIN_BUBBLE_PX) return null;
  return { bottom: i.viewportHeight - anchor, left: i.slotLeft, width: i.slotRight - i.slotLeft, maxHeight };
}
