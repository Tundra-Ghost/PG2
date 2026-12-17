import { registerLocalReset } from '../../accountReset';
import { fresh, play, type Order, type Signal } from './signal';

const key = 'pigeon-chess:rooftop-radio:1';
export type Tape = { state: Signal; history: Order[]; best: number; clears: number };
let memory: Tape | undefined;

registerLocalReset('rooftop radio', (store) => {
  memory = undefined;
  store.removeItem(key);
});

export function tune(previous?: Tape, seed = Math.floor(Math.random() * 0x1000000)): Tape {
  return { state: fresh(seed), history: [], best: previous?.best ?? 0, clears: previous?.clears ?? 0 };
}

export function readTape(input: string): Tape | undefined {
  try {
    if (input.length > 25000) return;
    const { seed, history, best, clears } = JSON.parse(input);
    if (
      ![seed, best, clears].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      seed >= 0x1000000 ||
      !Array.isArray(history) ||
      history.length > 200
    )
      return;
    let state = fresh(seed);
    for (const order of history) {
      if (!order || (order.type === 'move' && typeof order.pause !== 'boolean')) return;
      const turn = play(state, order);
      if (!turn) return;
      state = turn.next;
    }
    return { state, history, best, clears };
  } catch {
    return;
  }
}
export function encode(tape: Tape) {
  const { state, history, best, clears } = tape;
  return JSON.stringify({ seed: state.seed, history, best, clears });
}

export function loadTape() {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(key);
    if (raw) return readTape(raw) ?? tune();
  } catch {
    // A blocked browser can still hold an attempt until the tab closes.
  }
  return tune();
}

export function saveTape(tape: Tape): boolean {
  try {
    localStorage.setItem(key, encode(tape));
    memory = undefined;
    return true;
  } catch {
    memory = tape;
    return false;
  }
}

export function rewind(tape: Tape) {
  // Allow a fresh choice of parts on the failed wave. Prior losses carry.
  let index = tape.history.length;
  while (index > 0) {
    const type = tape.history[--index].type;
    if (type === 'install' || type === 'answer') break;
  }
  const replay = { ...tape, history: tape.history.slice(0, index) };
  return readTape(encode(replay)) ?? tune(tape, tape.state.seed);
}
