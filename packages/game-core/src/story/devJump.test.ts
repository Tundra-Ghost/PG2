import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { fastForwardRun } from './devJump';
import { canMoveTo, findNode } from './map';
import { replayRun, type RunRecord } from './session';
import type { TowerId } from './towers';

const built = modifierRegistry.getAll().map(def => def.id);
const fresh = (tower: TowerId, seed = 7): RunRecord => ({ version: 2, id: `dev-${tower}`, tower, seed, teachingMap: false, bonuses: {}, implemented: built, actions: [] });

/** The nodes Viktor can step to next. */
const nextNodes = (s: ReturnType<typeof fastForwardRun>['session']) => s.map.floors.flat().filter(n => canMoveTo(s.map, s.at, n.id));

describe('dev story jump (playtest shortcut)', () => {
  it.each([1, 2, 3, 4, 5] as TowerId[])('Tower %i: stops on the map with the boss next, and the record replays', tower => {
    const { record, session } = fastForwardRun(fresh(tower), 'boss');
    expect(session.pending.t).toBe('map');
    expect(session.run.status).toBe('active');
    expect(nextNodes(session).some(n => n.type === 'boss')).toBe(true);
    // The save keeps only the record: rebuilding it lands on the same spot.
    const again = replayRun(record).session;
    expect(again.at).toBe(session.at);
    expect(again.pending.t).toBe('map');
  });

  it('stops before a chosen floor', () => {
    const { session } = fastForwardRun(fresh(3), 4);
    expect(session.pending.t).toBe('map');
    expect(findNode(session.map, session.at!)?.floor).toBe(3);
    expect(nextNodes(session).every(n => n.floor === 4)).toBe(true);
  });

  it('floor 1 is the start of the run', () => {
    const { session } = fastForwardRun(fresh(2), 1);
    expect(session.at).toBeNull();
  });
});
