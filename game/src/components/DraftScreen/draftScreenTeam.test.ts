import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, createTeamDraft, teamDraftOptions } from '@pigeon-chess/game-core';
import DraftScreen from './DraftScreen';

const noop = () => {};
const draft = createTeamDraft();
const allowed = teamDraftOptions(draft, 'A').map(card => card.id);
const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/'/g, '&#x27;');

function render(turn: 'player' | 'opponent', partnerPicks: string[] = []) {
  return renderToStaticMarkup(
    createElement(DraftScreen, {
      opponentName: 'The bot',
      onBack: noop,
      online: {
        myPicks: [],
        theirPicks: [],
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
      team: {
        seat: 'A',
        allowed,
        pickerName: turn === 'opponent' ? 'The bot' : null,
        partner: { name: 'Sam', picks: partnerPicks, status: 'Waiting', active: false },
        bot: { status: turn === 'opponent' ? 'Picking' : 'Waiting', budget: 12, max: 6 },
        orderNote: 'Turns go round.',
      },
    }),
  );
}

const grid = (html: string) => html.slice(html.indexOf('aria-label="Modifiers"'), html.indexOf('</main>'));

describe('2v1 draft on the shared draft screen', () => {
  it('offers 2v1 cards on your turn and waits on the bot otherwise', () => {
    const name = esc(ALL_MODIFIERS.find(card => card.id === allowed[0])!.name);
    const mine = grid(render('player'));
    expect(mine).toContain(`aria-label="Draft ${name}"`);
    expect(mine).not.toMatch(new RegExp(`aria-disabled="true" aria-label="Draft ${name}"`));
    // The button itself says who you are waiting for.
    expect(grid(render('opponent'))).toContain(`aria-label="Draft ${name}: Wait for The bot"`);
  });

  it("tags your friend's picks with their name and shows three sides", () => {
    const html = render('player', [allowed[0]]);
    expect(html).toContain('Sam&#x27;s pick');
    expect(html).toContain('aria-label="Sam&#x27;s draft"');
    expect(html).toContain('aria-label="The bot&#x27;s draft"');
  });

  it('has no Random button', () => {
    expect(render('player')).not.toContain('>Random<');
  });
});

describe('draft cards and the keyboard', () => {
  const html = render('player');

  it('makes each card one Tab stop, with its star and pick button reached by arrow keys', () => {
    expect(html).toMatch(/<button[^>]*tabindex="-1"[^>]*aria-label="Favorite /);
    expect(html).toMatch(/<button[^>]*class="[^"]*quickBtn[^"]*"[^>]*tabindex="-1"/);
    expect(html).toContain('aria-describedby="draft-card-keys"');
    expect(html.match(/id="draft-card-keys"/g)).toHaveLength(1);
  });

  it('offers Skip to cards', () => {
    expect(html).toContain('>Skip to cards</button>');
  });
});
