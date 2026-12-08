import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QuirkBadge } from './StoryScreen';

const options = [
  { id: 'quirk:yeet_long_throw', name: 'Long Throw', text: 'Shove 2 squares.', ready: true },
  { id: 'quirk:yeet_side_arm', name: 'Side Arm', text: 'Shove sideways.', ready: true },
];
const html = (active: string | null) =>
  renderToStaticMarkup(createElement(QuirkBadge, { cardId: 'MOD-C009', menu: { active, options }, onPick: () => {} }));

describe('the Story loadout Quirk badge', () => {
  it('is a picker named for its card, showing the active Quirk with its prefix', () => {
    const out = html('quirk:yeet_long_throw');
    expect(out).toContain('role="combobox"');
    expect(out).toContain('YEET: Quirk');
    expect(out).toContain('Quirk: Long Throw');
  });

  it('with no Quirk picked it shows the quiet "Pick a Quirk" placeholder', () => {
    expect(html(null)).toContain('Pick a Quirk');
  });

  it('shows nothing without a menu (below Mastery 4)', () => {
    expect(renderToStaticMarkup(createElement(QuirkBadge, { cardId: 'MOD-C009', menu: null, onPick: () => {} }))).toBe('');
  });
});
