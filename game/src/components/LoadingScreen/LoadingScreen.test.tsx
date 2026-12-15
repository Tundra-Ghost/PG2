import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import LoadingScreen from './LoadingScreen';

describe('the loading screen', () => {
  it('has one status region for the sign when it does not wait on the server', () => {
    const html = renderToStaticMarkup(createElement(LoadingScreen, { line: 'Setting up the board…', delay: 0 }));
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });

  it('adds the waking line as its own status region when it waits on the server', () => {
    const html = renderToStaticMarkup(createElement(LoadingScreen, { line: 'Finding your table…', delay: 0, server: true }));
    expect(html.match(/role="status"/g)).toHaveLength(2);
    expect(html).toContain('Finding your table…');
  });
});
