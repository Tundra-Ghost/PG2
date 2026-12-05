import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ResultSplash, { splashOutcome } from './ResultSplash';

describe('splashOutcome', () => {
  it('says win, lose or draw from your side', () => {
    expect(splashOutcome('white', 'white')).toBe('win');
    expect(splashOutcome('black', 'white')).toBe('lose');
    expect(splashOutcome('draw', 'black')).toBe('draw');
  });
  it('is neutral with no side (pass and play) and null while the game goes on', () => {
    expect(splashOutcome('white', undefined)).toBe('neutral');
    expect(splashOutcome(null, 'white')).toBeNull();
  });
});

describe('ResultSplash', () => {
  it('is one button that names the result and says how to skip', () => {
    const html = renderToStaticMarkup(createElement(ResultSplash, { outcome: 'win', line: 'You win by checkmate', onDone: () => {} }));
    expect(html).toContain('data-result-splash="win"');
    expect(html).toContain('>Victory<');
    expect(html).toContain('aria-label="Victory. You win by checkmate. Tap to continue."');
  });
});
