/**
 * Which Story screen shows (#849): the tower list (hub), the Redemption Tree, or the run
 * (its steps, or its end card), and whether the run's header and Satchel show.
 */
export interface StoryViewInput {
  /** A run is loaded (in play or ended). */
  hasRun: boolean;
  /** That run has ended (its end card). */
  over: boolean;
  /** The player went back to the tower list from an ended run. */
  showHub: boolean;
  /** The Redemption Tree is open. */
  showTree: boolean;
}

export interface StoryView {
  screen: 'hub' | 'tree' | 'run';
  /** The run header (Composure, Floor...) and the Satchel: only for a run's own screens. */
  runBar: boolean;
}

export function storyView({ hasRun, over, showHub, showTree }: StoryViewInput): StoryView {
  const ended = !hasRun || over;
  // The tree opens only when no run is in play.
  if (ended && showTree) return { screen: 'tree', runBar: false };
  if (!hasRun || (over && showHub)) return { screen: 'hub', runBar: false };
  return { screen: 'run', runBar: true };
}
