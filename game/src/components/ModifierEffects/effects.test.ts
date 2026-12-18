import { afterEach, describe, it, expect, vi } from 'vitest';
import { ALL_MODIFIERS, MODIFIER_IDS as M, type MoveRecord } from '@pigeon-chess/game-core';
import { signatures, signature } from './signatures';
import { createEffectsTracker, newCards, strikesForUpdate, type Strike } from './tracker';
import { paint } from './paint';
import { chime } from './chime';
import { setSoundOptions } from '../../sound';

const base = {
  gameId: 'table',
  plies: 0,
  events: [],
  cards: [M.winterIsComing, M.yeet],
  active: true,
  inCheck: false,
  visible: () => true,
};
const ability: MoveRecord = {
  move: { from: 'b2', to: 'd3', ability: M.yeet, playerColor: 'white' },
  pieceMoved: { id: 'p', color: 'white', type: 'rook', square: 'b2', cooldowns: {} },
  notation: 'Yeet',
};
const ids = ALL_MODIFIERS.map((c) => c.id);
const hit = (id: string, ply: number) => ({ id: id + ply, modifierId: id, ply });
describe('card signatures', () => {
  it('gives the entire vault distinct contours, an illustrated flourish, draft feedback and an opening cue', () => {
    expect(Object.keys(signatures).sort()).toEqual([...ids].sort());
    expect(new Set(Object.values(signatures).map(([, , ...melody]) => melody.join('/'))).size).toBe(ids.length);
    expect(newCards([], ids)).toHaveLength(ids.length);
    expect(signature('__proto__')).toBeUndefined();
    for (const id of ids) {
      const m = createEffectsTracker();
      const opening = strikesForUpdate(m, { ...base, cards: [id] });
      expect(opening.strikes).toMatchObject([{ spell: { id }, beat: 'opening', sound: true }]);
      const triggered = strikesForUpdate(m, { ...base, cards: [id], plies: 1, events: [hit(id, 1)] });
      expect(triggered.strikes).toMatchObject([{ spell: { id }, beat: 'trigger' }]);
    }
  });
  it('plays new picks from any seat and skips restored or reordered drafts', () => {
    const cards = [M.ghosts, M.catMode];
    expect(newCards(cards, [...cards].reverse())).toEqual([]);
    expect(newCards(cards, [...cards, M.ghosts]).map((c) => c.id)).toEqual([M.ghosts]);
    expect(newCards(cards, [])).toEqual([]);
  });
  it('adds at most one animation when a move and a fresh event report the same ability', () => {
    const m = createEffectsTracker();
    strikesForUpdate(m, base);
    const update = { ...base, plies: 1, events: [hit(M.yeet, 1)], last: ability };
    expect(strikesForUpdate(m, update).strikes).toMatchObject([
      { spell: { id: M.yeet }, squares: ['b2', 'd3'], beat: 'ability' },
    ]);
    expect(strikesForUpdate(m, update).strikes).toEqual([]);
    expect(strikesForUpdate(m, { ...update, plies: 2 }).strikes).toMatchObject([
      { spell: { id: M.yeet }, beat: 'ability' },
    ]);
  });
  it('gives both seats a signed ability even on consecutive plays and reserves a slot under check', () => {
    const m = createEffectsTracker();
    const start = { ...base, cards: [M.yeet, M.yeet] };
    strikesForUpdate(m, start);
    const reply: MoveRecord = { ...ability, move: { ...ability.move, playerColor: 'black' } };
    for (const [i, last] of [ability, reply].entries()) {
      const r = strikesForUpdate(m, { ...start, plies: i + 1, last, events: [hit(M.yeet, i + 1)] });
      expect(r.samples).toEqual(['boing']);
      expect(r.strikes).toMatchObject([{ beat: 'ability', sound: true }]);
    }
    const crowded = strikesForUpdate(m, {
      ...start,
      plies: 3,
      last: ability,
      inCheck: true,
      events: [M.floorIsLava, M.youDied, M.yeet].map((id) => hit(id, 3)),
    });
    expect(crowded.samples).toEqual(['gong', 'check']);
    expect(crowded.strikes.filter((s) => s.sound).map((s) => s.spell.id)).toEqual([M.yeet, M.youDied]);
  });
  it('does not spend cooldown on a check-displaced sound or promote a muted sibling via a shared sample', () => {
    const m = createEffectsTracker();
    strikesForUpdate(m, base);
    const update = (plies: number, ids: string[], inCheck = false) =>
      strikesForUpdate(m, { ...base, plies, inCheck, events: ids.map((id) => hit(id, plies)) });
    expect(update(1, [M.gravitationalAnomaly, M.heavyIsTheCrown], true).samples).toEqual(['gong', 'check']);
    expect(update(2, [M.heavyIsTheCrown]).samples).toEqual(['chime']);
    const r = update(3, [M.heavyIsTheCrown, M.smallCouncil]);
    expect(r.samples).toEqual(['chime']);
    expect(r.strikes.map((s) => s.sound)).toEqual([false, true]);
  });
  it('suppresses replays, previous events, blackouts, hidden moves and obscured squares', () => {
    const m = createEffectsTracker();
    const saved = { ...base, plies: 17, events: [hit(M.winterIsComing, 17)] };
    expect(strikesForUpdate(m, saved)).toEqual({ strikes: [], samples: [] });
    expect(strikesForUpdate(m, { ...saved, plies: 18, last: { ...ability, hidden: true } }).strikes).toEqual([]);
    const update = { ...base, plies: 19, last: ability, events: [hit(M.yeet, 19)] };
    expect(strikesForUpdate(m, { ...update, hidden: () => true })).toEqual({ strikes: [], samples: [] });
    expect(strikesForUpdate(m, update).strikes).toEqual([]);
    expect(strikesForUpdate(m, { ...update, plies: 20, visible: (s) => s !== 'd3' }).strikes[0].squares).toEqual(
      [],
    );
    expect(strikesForUpdate(m, { ...base, gameId: 'replay', silent: true })).toEqual({ strikes: [], samples: [] });
  });
  it('shows transformed pieces without an event and sounds only their first move within a short window', () => {
    const m = createEffectsTracker();
    const start = { ...base, cards: [M.knightRider] };
    strikesForUpdate(m, start);
    const last: MoveRecord = {
      ...ability,
      move: { ...ability.move, ability: undefined },
      pieceMoved: { ...ability.pieceMoved, type: 'nightrider' },
    };
    expect(strikesForUpdate(m, { ...start, last, plies: 1 }).strikes).toMatchObject([
      { spell: { id: M.knightRider }, sound: true },
    ]);
    expect(strikesForUpdate(m, { ...start, last, plies: 3 }).strikes).toMatchObject([{ sound: false }]);
  });
  it('keeps all 102 animations drawable in small spaces, including eased multi-square effects', () => {
    let ink = 0;
    const ctx = new Proxy({} as CanvasRenderingContext2D, {
      get(_, key) {
        if (key === 'globalAlpha') return 1;
        if (key === 'createRadialGradient') return () => ({ addColorStop() {} });
        return (...args: number[]) => {
          if (!args.every(Number.isFinite)) throw Error('Invalid geometry for ' + String(key));
          if (key === 'fill' || key === 'stroke' || key === 'fillRect') ink++;
        };
      },
    });
    for (const id of ids) {
      const before = ink;
      const strike: Strike = { spell: signature(id)!, sound: true, squares: [], beat: 'ability' };
      for (const t of [0, 0.1, 0.43, 0.65, 0.95, 1])
        paint(
          ctx,
          strike,
          [
            { x: 20, y: 20, r: 10 },
            { x: 72, y: 22, r: 17 },
          ],
          t,
        );
      expect(ink).toBeGreaterThan(before);
    }
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  setSoundOptions({ sfxEnabled: true, sfxVolume: 0.8 });
});
it('keeps signature notes finite and respects the effects switch, gain and tab visibility', () => {
  const levels: number[] = [],
    end: number[] = [];
  const param = {
    setValueAtTime() {},
    linearRampToValueAtTime: (v: number) => levels.push(v),
    exponentialRampToValueAtTime() {},
  };
  class Context {
    currentTime = 0;
    createGain() {
      return { gain: param, connect() {} };
    }
    createOscillator() {
      return {
        frequency: param,
        start() {},
        connect: (node: unknown) => node,
        stop: (at: number) => end.push(at),
      };
    }
  }
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('window', { AudioContext: Context });
  vi.stubGlobal('AudioContext', Context);
  const strike: Strike = { spell: signature(M.floorIsLava)!, sound: true, squares: [], beat: 'pick' };
  setSoundOptions({ sfxEnabled: false });
  chime([strike]);
  expect(end).toEqual([]);
  setSoundOptions({ sfxEnabled: true, sfxVolume: 0.25 });
  for (const id of ids) chime([{ ...strike, spell: signature(id)! }]);
  expect(end.length).toBe(ids.length * 6);
  expect(Math.max(...levels)).toBeLessThan(0.04);
  expect(Math.max(...end)).toBeLessThan(0.65);
  vi.stubGlobal('document', { hidden: true });
  chime([strike]);
  expect(end.length).toBe(ids.length * 6);
});
