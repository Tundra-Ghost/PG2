import { describe, expect, it } from 'vitest';
import { storyView } from './storyView';

describe('Story screens after a run ends (#849)', () => {
  it('an ended run opens on its end card, with its header', () => {
    expect(storyView({ hasRun: true, over: true, showHub: false, showTree: false })).toEqual({ screen: 'run', runBar: true });
  });

  it('"Back to the towers" shows the tower list, without the ended run\'s header', () => {
    expect(storyView({ hasRun: true, over: true, showHub: true, showTree: false })).toEqual({ screen: 'hub', runBar: false });
  });

  it('the tree never shows the ended run\'s header, and its Back lands on the tower list', () => {
    expect(storyView({ hasRun: true, over: true, showHub: false, showTree: true })).toEqual({ screen: 'tree', runBar: false });
    // The tree's Back sets showHub and closes the tree.
    expect(storyView({ hasRun: true, over: true, showHub: true, showTree: false }).screen).toBe('hub');
  });

  it('a run in play never shows the hub or the tree', () => {
    expect(storyView({ hasRun: true, over: false, showHub: true, showTree: true })).toEqual({ screen: 'run', runBar: true });
  });

  it('no run yet: the tower list, and the tree from it', () => {
    expect(storyView({ hasRun: false, over: false, showHub: false, showTree: false }).screen).toBe('hub');
    expect(storyView({ hasRun: false, over: false, showHub: false, showTree: true }).screen).toBe('tree');
  });
});
