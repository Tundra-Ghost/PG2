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
