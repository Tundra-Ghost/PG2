import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, enemyTurn, moves, startBattle, tickTimeout } from './battle';
import { activations } from './sigils';
import { roostCue, roostImpact } from './audio';
import { playClockTick, playMove, playSound, setSoundOptions } from '../../sound';
import { playSigils } from './SigilAudio';
import { combatSignals, forecastSignal } from './CombatSignals';
import type { Spec } from './types';

vi.mock('./audio', () => ({ roostCue: vi.fn(), roostImpact: vi.fn() }));
vi.mock('./SigilAudio', () => ({ playSigils: vi.fn() }));
vi.mock('../../sound', async (actual) => ({
  ...(await actual<typeof import('../../sound')>()),
  playMove: vi.fn(),
  playSound: vi.fn(),
  playClockTick: vi.fn(),
}));

const spec: Spec = {
  seed: 372,
  level: 1,
  difficulty: 0,
  hero: 0,
  goal: 'clear',
  district: 0,
  elite: false,
  relics: [],
  units: (['king', 'pawn', 'pawn', 'bishop', 'knight'] as const).map((kind, i) => ({
    kind,
    id: 'ally' + i,
    xp: 0,
  })),
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(() => {
  setSoundOptions({ sfxEnabled: true });
  vi.useRealTimers();
});

describe('audible battle decisions', () => {
  it('separates an incoming sweep from the rival’s completed move in 20 boss openings', () => {
    for (let seed = 372; seed < 392; seed++) {
      const b = startBattle({ ...spec, seed, goal: 'boss' });
      const [from, to] = b.units
        .filter((u) => !u.enemy)
        .flatMap((p) => moves(b, p.at).map((t) => [p.at, t]))[0];
      const action = act(b, from, to);
      const e = enemyTurn(action);
      expect(e.hazard).toBe('sweep');
      const signals = combatSignals(b);
      signals.action(action, e, [], false, false);
      signals.forecast(e);
      vi.advanceTimersByTime(200);
      expect(roostCue).not.toHaveBeenCalled();
      vi.advanceTimersByTime(100);
      expect(roostCue).toHaveBeenCalledWith('exposed');
      signals.forecast(e);
      vi.advanceTimersByTime(500);
      expect(roostCue).toHaveBeenCalledTimes(1);
      if (seed === 372) expect(playMove).toHaveBeenCalledOnce();
      signals.stop();
      vi.clearAllMocks();
    }
  });

  it('recognises changed tiles under the same headline without leaking a hidden rival', () => {
    const b = startBattle({ ...spec, district: 7, blitz: true });
    const signals = combatSignals(b);
    const ally = b.units.find((p) => !p.enemy)!;
    const rival = b.units.find((p) => p.enemy)!;
    const exposed = { ...b, danger: [ally.at] };
    const clear = { ...b, danger: [rival.at] };
    const hidden = { ...clear, units: b.units.map((p) => (p === rival ? { ...p, hidden: true } : p)) };
    expect(forecastSignal(clear)).toEqual(forecastSignal(hidden));
    signals.forecast(clear);
    vi.advanceTimersByTime(300);
    expect(roostCue).toHaveBeenCalledWith('watch');
    signals.forecast(exposed);
    vi.advanceTimersByTime(300);
    expect(roostCue).toHaveBeenCalledWith('exposed');
    expect(forecastSignal({ ...exposed, hazard: 'abandoned' })?.cue).toBe('opportunity');
    expect(forecastSignal({ ...exposed, phase: 'enemy' })).toBeUndefined();
  });

  it('cancels alerts on action, sheet, pause, mute and restoration of a past turn', () => {
    const b = startBattle({ ...spec, district: 7, blitz: true });
    const signals = combatSignals(b);
    signals.forecast(b)();
    vi.advanceTimersByTime(300);
    signals.forecast(b);
    signals.stop();
    vi.advanceTimersByTime(300);
    signals.forecast(b);
    setSoundOptions({ sfxEnabled: false });
    setSoundOptions({ sfxEnabled: true });
    vi.advanceTimersByTime(300);
    signals.forecast(b);
    signals.action(b, tickTimeout(b), [], false, false);
    vi.advanceTimersByTime(300);
    const loaded = { ...b, seq: 3 };
    combatSignals(loaded).forecast(loaded);
    vi.advanceTimersByTime(300);
    expect(roostCue).not.toHaveBeenCalled();
  });

  it('pairs moving strikes with the visual landing and preserves immediate reduced motion', () => {
    const b = startBattle(spec);
    const next = {
      ...b,
      seq: b.seq + 1,
      fx: [
        { type: 'move', at: 12 },
        { type: 'strike', at: 12 },
      ],
    };
    const signals = combatSignals(b);
    signals.action(b, next, [], false, false);
    vi.advanceTimersByTime(134);
    expect(roostImpact).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(roostImpact).toHaveBeenCalledOnce();
    expect(playSound).toHaveBeenCalledWith('capture', 0.72);
    signals.action(b, next, [], true, false);
    expect(roostImpact).toHaveBeenCalledTimes(2);
    signals.action(b, next, [], false, false);
    signals.stop();
    vi.runAllTimers();
    expect(roostImpact).toHaveBeenCalledTimes(2);
  });

  it('gives expiry priority over the automatic bread sigil, keeping manual pass distinct', () => {
    const b = startBattle({ ...spec, blitz: true });
    const timeout = tickTimeout(b);
    const cues = activations(timeout).map((f) => f.cue);
    const signals = combatSignals(b);
    for (let time = 11; time > 0; time--) signals.second(time);
    expect(playClockTick).toHaveBeenCalledTimes(3);
    signals.action(b, timeout, cues, false, false);
    expect(roostCue).not.toHaveBeenCalled();
    signals.action(b, timeout, cues, false, true);
    expect(roostCue).toHaveBeenCalledWith('expired');
    expect(playSigils).toHaveBeenLastCalledWith(['bread'], 0.42);
  });
});
