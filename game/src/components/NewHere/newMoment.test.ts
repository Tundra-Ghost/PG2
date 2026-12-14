import { describe, expect, it } from 'vitest';
import { newAchievements, watchNewMoments } from './newMoment';

describe('newAchievements (achievements that stamp in)', () => {
  it('picks the unlocked ones not seen before', () => {
    expect([...newAchievements(['a', 'b', 'c'], ['a'])].sort()).toEqual(['b', 'c']);
    expect(newAchievements(['a', 'b'], ['a', 'b']).size).toBe(0);
  });

  it('marks nothing on a first visit', () => {
    expect(newAchievements(['a', 'b'], null).size).toBe(0);
  });
});

/** A stand-in element: a dataset and animationend listeners. */
function fakeEl(id?: string) {
  const listeners = new Set<(e: Event) => void>();
  return {
    dataset: { newMoment: 'stamp', ...(id ? { newId: id } : {}) } as Record<string, string | undefined>,
    addEventListener: (_: string, fn: (e: Event) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: Event) => void) => listeners.delete(fn),
    end: (animationName: string) => [...listeners].forEach(fn => fn({ animationName } as unknown as Event)),
  };
}

function setup(els: ReturnType<typeof fakeEl>[], done = new Set<string>()) {
  const root = { querySelectorAll: () => els } as unknown as ParentNode;
  let seen: (el: Element) => void = () => {};
  const watched = new Set<unknown>();
  const stop = watchNewMoments(
    root,
    onSeen => {
      seen = onSeen;
      return { observe: el => watched.add(el), unobserve: el => watched.delete(el), disconnect: () => watched.clear() };
    },
    done,
  );
  return { stop, watched, show: (el: ReturnType<typeof fakeEl>) => seen(el as unknown as Element), done };
}

describe('watchNewMoments', () => {
  it('hides a stamp only while it is watched, plays it in view, then clears both marks', () => {
    const el = fakeEl('ach:a');
    const { watched, show, done } = setup([el]);
    expect(el.dataset.newWait).toBe('');
    expect(watched.has(el)).toBe(true);
    show(el);
    expect(el.dataset.newPlay).toBe('');
    expect(watched.has(el)).toBe(false);
    expect(done.has('ach:a')).toBe(true);
    el.end('other');
    expect(el.dataset.newPlay).toBe('');
    el.end('NewHere_newStamp_x1');
    expect(el.dataset.newPlay).toBeUndefined();
    expect(el.dataset.newWait).toBeUndefined();
  });

  it('plays each once: one already played (a page turned back) is left alone', () => {
    const el = fakeEl('item:x');
    const { watched } = setup([el], new Set(['item:x']));
    expect(el.dataset.newWait).toBeUndefined();
    expect(watched.size).toBe(0);
  });

  it('unhides what never came into view when it stops watching', () => {
    const el = fakeEl('ach:b');
    const { stop } = setup([el]);
    stop();
    expect(el.dataset.newWait).toBeUndefined();
  });
});
