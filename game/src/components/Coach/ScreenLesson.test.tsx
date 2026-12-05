import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getLesson, type ScreenLesson as ScreenLessonData } from '@pigeon-chess/game-core';
import { emptyCoach, LESSON_SUMMARIES } from '../../gameCoreLite';
import ScreenLesson from './ScreenLesson';
import CoachScreen from './CoachScreen';

const noop = () => {};

beforeEach(() => {
  // useTouch reads the window; the rest renders on the server.
  vi.stubGlobal('window', { matchMedia: undefined });
  vi.stubGlobal('document', { body: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('screen lessons', () => {
  it('2v1 shows a real 12-wide board, labelled for screen readers', () => {
    const lesson = getLesson('L3') as ScreenLessonData;
    const html = renderToStaticMarkup(createElement(ScreenLesson, { lesson, onBack: noop, onSkip: noop, onDone: noop, onNext: null }));
    expect(html).toContain('data-tour-board');
    expect(html).toContain('data-square="l8"');
    expect(html).toContain('data-square="a1"');
    expect(html).toContain('role="img" aria-label="Example 2v1 board. Friend A has files a to f');
  });

  it('render the practice screen, the goal and the first coach line', () => {
    const lesson = getLesson('L1') as ScreenLessonData;
    const html = renderToStaticMarkup(createElement(ScreenLesson, { lesson, onBack: noop, onSkip: noop, onDone: noop, onNext: null }));
    expect(html).toContain('Practice');
    expect(html).toContain('Step 1 of 5: Find the card closest to its next level.');
    expect(html).toContain('Cards level up as you play them.');
    expect(html).toContain('data-scene-item="bread"');
    // The first line points at the three cards, for screen readers too.
    expect(html.match(/the Pigeon points here/g)?.length).toBe(3);
    expect(html).toContain('>Skip<');
  });
});

describe('the More tab', () => {
  const render = (laterWaiting: boolean, open: (id: string) => boolean) =>
    renderToStaticMarkup(createElement(CoachScreen, {
      save: emptyCoach(),
      actions: { place: noop, mark: noop, skipTrack: noop, nudged: noop, handedOff: noop, met: noop },
      settings: {} as never,
      onBack: noop,
      onGraduate: noop,
      isOpen: lesson => !lesson.opens || open(lesson.id),
      laterWaiting,
    }));

  it('opens first with a New mark when a later lesson waits; closed lessons say what opens them', () => {
    const html = render(true, id => id === 'L1');
    expect(html).toMatch(/aria-selected="true"[^>]*><span class="[^"]*tabFull[^"]*">More<\/span><span class="[^"]*tabShort[^"]*">More<\/span><span class="[^"]*tabNew[^"]*">New<\/span>/);
    expect(html).toMatch(/>L1<\/span><span[^>]*>Mastery and Trinkets/);
    for (const lesson of LESSON_SUMMARIES.filter(l => l.opens && l.id !== 'L1')) expect(html).toContain('Opens on your first visit');
  });

  it('opens on a track otherwise, with no New mark', () => {
    const html = render(false, () => false);
    expect(html).not.toMatch(/tabNew/);
    expect(html).toMatch(/aria-selected="true"[^>]*><span class="[^"]*tabFull[^"]*">Modifier School<\/span><span class="[^"]*tabShort[^"]*">School</);
  });
});
