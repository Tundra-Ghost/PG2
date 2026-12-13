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
  /** The opponent's banner on screen. */
  slotTop: number;
  slotLeft: number;
  slotRight: number;
  boardTop: number;
  /** The bottom of the screen header (Menu and Settings). 0 when there is none; negative when scrolled away. */
  headerBottom: number;
}

export interface BannerSpot {
  top: number;
  left: number;
  width: number;
  /** The bubble grows down from its top edge, never onto the board. */
  maxHeight: number;
}

/** The smallest room the bubble needs: a portrait and one line. */
export const MIN_BUBBLE_PX = 44;

/**
 * Phones (#1019): the bubble covers the opponent's own banner. Its top edge is the banner's
 * top, never above the screen header (Menu and Settings stay clear), and it grows down no
 * further than the top of the board. So it never covers the top bar, the board, the player's
 * own banner, the turn line or New Game. Null when there is not room for one line, and the
 * box keeps its older spot.
 */
export function bannerSpot(i: BannerSpotInput): BannerSpot | null {
  const top = Math.max(i.slotTop, Math.max(i.headerBottom, 0) + DOCK_GAP_PX);
  const maxHeight = i.boardTop - DOCK_GAP_PX - top;
  if (maxHeight < MIN_BUBBLE_PX) return null;
  return { top, left: i.slotLeft, width: i.slotRight - i.slotLeft, maxHeight };
}
