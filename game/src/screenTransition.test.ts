import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeScreen, isAbort, navDirection, screenChanging, screenSettled, screenTransitionsOn } from './screenTransition';

describe('menu screen changes', () => {
  it('lifts a menu screen in, and goes Back to the park', () => {
    expect(navDirection('menu', 'puzzles')).toBe('forward');
    expect(navDirection('puzzles', 'replays')).toBe('forward');
    expect(navDirection('menu', 'draft')).toBe('forward');
    expect(navDirection('puzzles', 'menu')).toBe('back');
    expect(navDirection('settings', 'menu')).toBe('back');
    expect(navDirection('settings', 'scrapbook', 'scrapbook')).toBe('back');
    // Opened from inside Settings (Roadmap, Skins): forward.
    expect(navDirection('settings', 'roadmap', 'scrapbook')).toBe('forward');
  });

  it('leaves Settings opening, matches and the same screen alone', () => {
    expect(navDirection('menu', 'settings')).toBeNull();
    expect(navDirection('menu', 'menu')).toBeNull();
    expect(navDirection('draft', 'game')).toBeNull();
    expect(navDirection('game', 'menu')).toBeNull();
    expect(navDirection('menu', 'online')).toBeNull();
    expect(navDirection('menu', 'coach')).toBeNull();
    expect(navDirection('replays', 'replay')).toBeNull();
  });

  it('just changes the screen where the browser has no View Transitions', () => {
    expect(screenTransitionsOn()).toBe(false);
    let ran = false;
    changeScreen(null, () => { ran = true; });
    expect(ran).toBe(true);
  });

  it('knows an abort from a real error', () => {
    expect(isAbort(new DOMException('aborted', 'AbortError'))).toBe(true);
    expect(isAbort(new DOMException('Viewport size changed', 'InvalidStateError'))).toBe(true);
    expect(isAbort(new Error('boom'))).toBe(false);
  });

  describe('with View Transitions', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('says a change is playing until it finishes, then settles (the Story map waits for this)', async () => {
      expect(screenChanging()).toBe(false);
      await expect(screenSettled()).resolves.toBeUndefined();
      let finish!: () => void;
      const finished = new Promise<void>(resolve => { finish = resolve; });
      vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
      vi.stubGlobal('document', {
        body: { classList: { contains: () => false } },
        documentElement: { dataset: {} },
        querySelectorAll: () => [],
        querySelector: () => null,
        startViewTransition: () => ({ finished, skipTransition: () => {} }),
      });
      changeScreen('forward', () => {});
      expect(screenChanging()).toBe(true);
      let settled = false;
      const wait = screenSettled().then(() => { settled = true; });
      await Promise.resolve();
      expect(settled).toBe(false);
      finish();
      await wait;
      expect(settled).toBe(true);
      expect(screenChanging()).toBe(false);
    });

    it('lets the later change win when an earlier one is still waiting', async () => {
      const callbacks: (() => void | Promise<void>)[] = [];
      const finished = Promise.resolve();
      const root = { dataset: {} as Record<string, string> };
      vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
      vi.stubGlobal('document', {
        body: { classList: { contains: () => false } },
        documentElement: root,
        querySelectorAll: () => [],
        querySelector: () => null,
        startViewTransition: (cb: () => void | Promise<void>) => {
          callbacks.push(cb);
          return { finished, skipTransition: () => {} };
        },
      });
      expect(screenTransitionsOn()).toBe(true);
      const shown: string[] = [];
      changeScreen('forward', () => shown.push('puzzles'));
      // Before that transition's update runs, a plain change (Settings opening) comes in.
      changeScreen(null, () => shown.push('settings'));
      await callbacks[0]!();
      expect(shown).toEqual(['settings']);
    });

    it('keeps a later transition\'s panel names when an earlier one is skipped', async () => {
      const callbacks: (() => void | Promise<void>)[] = [];
      const el = {
        style: {
          props: new Map<string, string>(),
          setProperty(k: string, v: string) { this.props.set(k, v); },
          removeProperty(k: string) { this.props.delete(k); },
        },
        getClientRects: () => [1],
        matches: () => false,
      };
      vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), setTimeout: (f: () => void) => f() });
      vi.stubGlobal('document', {
        body: { classList: { contains: () => false } },
        documentElement: { dataset: {} },
        querySelectorAll: () => [el],
        querySelector: () => null,
        startViewTransition: (cb: () => void | Promise<void>) => {
          callbacks.push(cb);
          return { finished: new Promise(() => {}), skipTransition: () => {} };
        },
      });
      vi.stubGlobal('performance', { now: () => 0 });
      const shown: string[] = [];
      changeScreen('forward', () => shown.push('puzzles'));
      changeScreen('forward', () => shown.push('replays'));
      // The skipped first change's callback runs, then the second change's old picture is taken.
      await callbacks[0]!();
      expect(el.style.props.get('view-transition-name')).toBe('park-out-0');
      await callbacks[1]!();
      expect(shown).toEqual(['replays']);
    });

    it('never leaves an aborted transition\'s promises unhandled (#1030)', async () => {
      const unhandled: unknown[] = [];
      const listen = (reason: unknown) => unhandled.push(reason);
      // Node's process (the tests run in Node; the game has no Node types).
      const proc = (globalThis as unknown as { process: { on(e: string, f: (r: unknown) => void): void; off(e: string, f: (r: unknown) => void): void } }).process;
      proc.on('unhandledRejection', listen);
      try {
        const abort = () => Promise.reject(new DOMException('Transition was aborted because of invalid state. Viewport size changed', 'AbortError'));
        vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), setTimeout: (f: () => void) => f() });
        vi.stubGlobal('document', {
          body: { classList: { contains: () => false } },
          documentElement: { dataset: {} },
          querySelectorAll: () => [],
          querySelector: () => null,
          startViewTransition: () => ({ finished: abort(), ready: abort(), updateCallbackDone: abort(), skipTransition: () => {} }),
        });
        changeScreen('forward', () => {});
        // Give the runtime a turn to report anything left unhandled.
        await new Promise(resolve => setTimeout(resolve, 20));
        expect(unhandled).toEqual([]);
      } finally {
        proc.off('unhandledRejection', listen);
      }
    });

    it('still reports a real error from the screen change itself', async () => {
      const unhandled: unknown[] = [];
      const listen = (reason: unknown) => unhandled.push(reason);
      const proc = (globalThis as unknown as { process: { on(e: string, f: (r: unknown) => void): void; off(e: string, f: (r: unknown) => void): void } }).process;
      proc.on('unhandledRejection', listen);
      try {
        vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), setTimeout: (f: () => void) => f() });
        vi.stubGlobal('document', {
          body: { classList: { contains: () => false } },
          documentElement: { dataset: {} },
          querySelectorAll: () => [],
          querySelector: () => null,
          // Like the browser: run the update, and every promise follows its outcome.
          startViewTransition: (cb: () => void | Promise<void>) => {
            const done = Promise.resolve().then(cb);
            return { finished: done, ready: done, updateCallbackDone: done, skipTransition: () => {} };
          },
        });
        const broken = new Error('the new screen failed to render');
        changeScreen('forward', () => {
          throw broken;
        });
        await new Promise(resolve => setTimeout(resolve, 20));
        expect(unhandled).toEqual([broken]);
      } finally {
        proc.off('unhandledRejection', listen);
      }
    });
  });
});
