import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import SuggestionBox, { SUGGESTION_MAX } from './SuggestionBox';

describe('Suggestion box', () => {
  it('has a labelled field, a Send button that waits for text, and live regions for the reply', () => {
    const html = renderToStaticMarkup(createElement(SuggestionBox));
    expect(html).toContain('Suggest a card, mode or fix');
    expect(html).toContain('for="roadmap-suggest-text"');
    expect(html).toContain(`maxLength="${SUGGESTION_MAX}"`);
    expect(html).toMatch(/<button type="submit"[^>]*disabled/);
    expect(html).toContain('role="status"');
    expect(html).toContain('role="alert"');
  });
});
