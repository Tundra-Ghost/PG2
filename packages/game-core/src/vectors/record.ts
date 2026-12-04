import type { GameState } from '../engine/types';
import { replayWithSnapshots, startSnapshot, type VectorAction } from './games';
import { aliasState, deltaSnapshots } from './neutral';

/** The vector export installs this on globalThis to collect card cases. Unset in a normal test run. */
export const VECTOR_SINK = '__pg2VectorSink';

/**
 * Turns a test's scenario into a `card_case` vector: the start state (ids
 * aliased), the actions, and the expected state after each. The exporter
 * collects these into `card_cases/`, so the port can replay card tests
 * without a hand port (docs/godot/06-testing-ci-and-migration.md 6.3).
 *
 * Call it with the state before the actions. It replays them itself, so it
 * does not change what the test checks. Returns the vector; it is saved only
 * during a vector export. `name` must be unique across the tests.
 */
export function recordVector(name: string, state: GameState, actions: VectorAction[]) {
  const vector = cardCase(name, state, actions);
  const sink = (globalThis as Record<string, unknown>)[VECTOR_SINK];
  if (typeof sink === 'function') sink(vector);
  return vector;
}

/** The card case vector for a scenario, without saving it. */
export function cardCase(name: string, state: GameState, actions: VectorAction[]) {
  const first = startSnapshot(state);
  const { expected } = replayWithSnapshots(state, actions);
  return {
    kind: 'card_case' as const,
    name,
    state: aliasState(state),
    start: first,
    actions,
    expected: deltaSnapshots(first, expected),
  };
}
