import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ALL_MODIFIERS } from '@pigeon-chess/game-core';
import { ModRulesSheet } from './ModCard';

const card = ALL_MODIFIERS[0]!;
const noop = () => {};

describe('ModRulesSheet palette', () => {
  it('wears the park parchment by default', () => {
    const html = renderToStaticMarkup(createElement(ModRulesSheet, { card, onClose: noop }));
    expect(html).toMatch(/role="dialog"/);
    expect(html).toMatch(/class="[^"]*sheet[^"]*parchment/);
  });

  it('keeps the navy sheet on a blue screen', () => {
    const html = renderToStaticMarkup(createElement(ModRulesSheet, { card, onClose: noop, parchment: false }));
    expect(html).not.toContain('parchment');
  });
});
