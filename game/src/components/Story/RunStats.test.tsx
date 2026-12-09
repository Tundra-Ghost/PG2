import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import RunStats from './RunStats';

const render = (over: Partial<Parameters<typeof RunStats>[0]> = {}) =>
  renderToStaticMarkup(createElement(RunStats, { composure: 2, maxComposure: 3, feathers: 40, madness: 55, madnessState: 'Unravelling', floor: 7, floors: 16, ...over }));

describe('Story run stats (#971)', () => {
  it('keeps every number in text, so nothing reads by the picture alone', () => {
    const html = render();
    expect(html).toContain('aria-label="Run status"');
    for (const text of ['2/3', '40', '55', 'Unravelling', '7/16']) expect(html).toContain(text);
  });

  it('draws one heart per Composure point: filled for what is left, an outline for what is lost', () => {
    const html = render();
    expect(html.match(/fill="currentColor"/g)?.length).toBe(2 + 1); // two full hearts and the feather
    expect(html.match(/fill="none"/g)?.length).toBe(1);
  });

  it('fills the floor bar to the floor reached, never past the end', () => {
    expect(render({ floor: 8, floors: 16 })).toContain('width:50%');
    expect(render({ floor: 20, floors: 16 })).toContain('16/16');
  });

  it('draws a heart for each point of a bigger Composure (perks and Trinkets raise it)', () => {
    const html = render({ composure: 4, maxComposure: 6 });
    expect(html.match(/<path d="M8 14/g)?.length).toBe(6);
    expect(html).toContain('4/6');
  });
});
