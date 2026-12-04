import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, MODIFIER_IDS } from '@pigeon-chess/game-core';
import DraftScreen from './DraftScreen';

const noop = () => {};

function render(turn: 'player' | 'opponent') {
  return renderToStaticMarkup(
    createElement(DraftScreen, {
      opponentName: 'Pal',
      onBack: noop,
      online: {
        myPicks: [],
        theirPicks: [MODIFIER_IDS.gerald],
        turn,
        iAmDone: false,
        theyAreDone: false,
        iAmRandom: false,
        theyAreRandom: false,
        onPick: noop,
        onFinish: noop,
        onRandom: noop,
        opponent: { avatar: null, rating: null, away: false },
      },
    }),
  );
}

describe('online draft while the opponent picks (#367)', () => {
  it('lists every modifier on offer as a card you can open', () => {
    const html = render('opponent');
    const grid = html.slice(html.indexOf('aria-label="Modifiers"'), html.indexOf('</main>'));
    const shown = ALL_MODIFIERS.filter(card => grid.includes(`>${card.name.replace(/&/g, '&amp;').replace(/'/g, '&#x27;')}<`));
    expect(shown.length).toBeGreaterThan(10);
    // Nothing in the grid is disabled while waiting: every button stays focusable.
    expect(grid).toContain('<button');
    expect(grid).not.toMatch(/<button[^>]*\sdisabled=""/);
    // The one-tap Draft buttons are aria-disabled and say why.
    expect(grid).toMatch(/<button[^>]*aria-disabled="true"/);
    expect(grid).toContain('Wait for');
  });

  it("makes the opponent's picks readable on both turns", () => {
    const name = ALL_MODIFIERS.find(card => card.id === MODIFIER_IDS.gerald)!.name.replace(/'/g, '&#x27;');
    for (const turn of ['player', 'opponent'] as const) {
      expect(render(turn)).toContain(`aria-label="Read ${name},`);
    }
  });
});

describe('the draft sides', () => {
  it('shows both players with points used and left', () => {
    const html = render('player');
    expect(html).toContain('aria-label="Your draft, You"');
    expect(html).toContain('aria-label="Pal&#x27;s draft"');
    expect(html).toMatch(/\d+ used/);
    expect(html).toMatch(/\d+ left/);
  });

  it('never offers to remove a pick online: the server owns them', () => {
    expect(render('player')).not.toContain('aria-label="Remove ');
  });

  it('lets you remove your own picks in a bot draft, never the bot\'s', () => {
    const html = renderToStaticMarkup(
      createElement(DraftScreen, {
        opponentName: 'Chick',
        onBack: noop,
        saved: { playerIds: [MODIFIER_IDS.gerald], botIds: [], turn: 'player', randomLocked: false, seed: 1, draws: 0 },
      }),
    );
    const gerald = ALL_MODIFIERS.find(card => card.id === MODIFIER_IDS.gerald)!.name.replace(/'/g, '&#x27;');
    expect(html).toContain(`aria-label="Remove ${gerald} from your draft"`);
  });

  it('locks a random draft: no removing', () => {
    const html = renderToStaticMarkup(
      createElement(DraftScreen, {
        opponentName: 'Chick',
        onBack: noop,
        saved: { playerIds: [MODIFIER_IDS.gerald], botIds: [], turn: 'done', randomLocked: true, seed: 1, draws: 0 },
      }),
    );
    expect(html).not.toContain('aria-label="Remove ');
  });
});

describe('taking picks back', () => {
  const bot = (saved: { playerIds: string[]; botIds: string[]; turn: 'player' | 'opponent' | 'done' }, opponentModifierIds: string[] = []) =>
    renderToStaticMarkup(
      createElement(DraftScreen, { opponentName: 'Chick', onBack: noop, opponentModifierIds, saved: { ...saved, randomLocked: false, seed: 1, draws: 0 } }),
    );
  const curse = ALL_MODIFIERS.filter(card => card.prototypeRules && card.cost < 0).sort((a, b) => a.cost - b.cost)[0];
  const pricey = ALL_MODIFIERS.filter(card => card.prototypeRules && card.cost > 0 && card.category !== curse.category)
    .sort((a, b) => b.cost - a.cost);

  it('keeps the remove button while the bot picks, but blocks it', () => {
    const html = bot({ playerIds: [MODIFIER_IDS.gerald], botIds: [], turn: 'opponent' });
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*aria-label="Remove [^"]*Wait for Chick\."/);
  });

  it('blocks taking back a curse that pays for the rest', () => {
    // Pick cards worth more than the budget, paid for by the curse.
    const picks: typeof pricey = [];
    let total = curse.cost;
    for (const card of pricey) {
      if (picks.some(p => p.category === card.category)) continue;
      picks.push(card);
      total += card.cost;
      if (total - curse.cost > 8) break;
    }
    expect(total - curse.cost).toBeGreaterThan(8);
    const html = bot({ playerIds: [curse.id, ...picks.map(c => c.id)], botIds: [], turn: 'player' });
    expect(html).toContain('over budget');
  });

  it('does not offer Random again after picks were taken back', () => {
    // The bot has picked once (one more than it started with): the draft has started.
    expect(bot({ playerIds: [], botIds: [MODIFIER_IDS.gerald], turn: 'player' })).not.toMatch(/>Random</);
    expect(bot({ playerIds: [], botIds: [], turn: 'player' })).toMatch(/>Random</);
  });
});

/** True when a <button> opens before the one before it has closed. */
function hasNestedButton(html: string): boolean {
  let depth = 0;
  for (const tag of html.match(/<\/?button\b/g) ?? []) {
    depth += tag === '<button' ? 1 : -1;
    if (depth > 1) return true;
  }
  return false;
}

describe('draft filter chips (#629)', () => {
  it('the "can\'t afford" chip is its own button, apart from the category chips', () => {
    const html = render('player');
    expect(html).toContain('Show cards I can&#x27;t afford');
    expect(hasNestedButton(html)).toBe(false);
  });

  it('practice drafts still show the category chips without the afford chip', () => {
    const html = renderToStaticMarkup(createElement(DraftScreen, { opponentName: 'Chick', onBack: noop, practice: true }));
    expect(html).not.toContain('can&#x27;t afford');
    expect(html).toMatch(/>Board<\/button>/);
    expect(hasNestedButton(html)).toBe(false);
  });
});
