import { expect, it, vi } from 'vitest';
import { PerspectiveCamera } from 'three';
import {
  activations,
  mark,
  marks,
  sigils,
  titleOf,
  heroSigils,
  hazardSigils,
  mayhemSigils,
  type Sigil,
} from './sigils';
import { combinations, modifiers } from './winterRules';
import { relics, traits, cards } from './lore';
import { scoreSigils } from './SigilAudio';
import { makeSeals } from './ArenaSeals';
import { frameArena } from './ArenaProjection';
import type { Battle } from './types';

const keys = Object.keys(sigils) as Sigil[];
it('scores a distinct illustrated, named motif for each effect', () => {
  for (const key of [
    ...Object.keys({ ...relics, ...traits, ...cards, ...modifiers }),
    ...combinations.map((c) => c.id),
    'bossPhase',
    'sidestepBoss',
    ...heroSigils,
    ...Object.values(hazardSigils),
    ...mayhemSigils,
  ])
    expect(keys).toContain(key);
  const sounds = new Set(),
    visuals = new Set();
  for (const key of keys) {
    const { gesture, color, mark } = sigils[key];
    expect(titleOf(key), key).toBeTruthy();
    expect(marks[mark]).toMatch(/^M/);
    visuals.add([gesture, color, mark].join('-'));
    const score = scoreSigils([key]);
    expect(scoreSigils([key, key])).toEqual(score);
    expect(score.length).toBeGreaterThan(1);
    expect(
      score.every(
        (t) => t.duration > t.attack && t.freq > 0 && t.end > 0 && t.start + t.duration < 1 && t.loudness < 0.3,
      ),
    ).toBe(true);
    sounds.add(JSON.stringify(score));
  }
  expect(visuals.size).toEqual(keys.length);
  expect(sounds.size).toEqual(keys.length);
});
it('projects every effect into camera space, stays still on reduced motion and clears on teardown', () => {
  const translate = vi.fn();
  const c = new Proxy(
    { translate, createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (o, k) => Reflect.get(o, k) ?? (() => {}) },
  );
  const canvas = { dataset: { cues: '' }, style: {}, setAttribute: vi.fn(), getContext: () => c, remove: vi.fn() };
  vi.stubGlobal('document', { createElement: () => canvas });
  vi.stubGlobal('Path2D', class {});
  vi.stubGlobal('devicePixelRatio', 1);
  const now = vi.spyOn(performance, 'now').mockReturnValue(0);
  try {
    const camera = new PerspectiveCamera(28, 1, 0.1, 100);
    frameArena(camera, 6, 6, 460, 380, 45);
    const fx = makeSeals({ append: vi.fn() } as unknown as HTMLElement);
    const b = { w: 6, h: 6, seq: 0, fx: [] } as unknown as Battle;
    for (const id of keys) {
      b.fx = [];
      b.seq++;
      mark(b, id, 14, 27);
      mark(b, id, 14, 27);
      expect(activations(b)).toHaveLength(1);
      const render = (ms: number, calm: boolean) => {
        now.mockReturnValue(ms);
        translate.mockClear();
        return fx.render(b, camera, 460, 380, calm, 1);
      };
      expect(render(0, false)).toBe(true);
      expect(render(220, false)).toBe(true);
      expect(canvas.dataset.cues).toBe(id);
      expect(translate.mock.calls.flat().every(Number.isFinite)).toBe(true);
      expect(render(700, false)).toBe(false);
      b.seq++;
      render(0, true);
      const transforms = translate.mock.calls;
      expect(transforms.length).toBeGreaterThan(1);
      render(350, true);
      expect(translate.mock.calls).toEqual(transforms);
      expect(render(570, true)).toBe(false);
    }
    fx.dispose();
    expect(canvas.remove).toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    now.mockRestore();
  }
});
