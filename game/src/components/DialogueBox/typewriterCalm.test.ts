import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Reduce Motion on: the typewriters show the whole line on their first frame.
vi.mock('../../settings', async importOriginal => ({ ...(await importOriginal<object>()), prefersCalm: () => true }));

const { default: DialogueBox } = await import('./DialogueBox');
const { TypewriterBubble } = await import('../MoveHistory/MoveHistory');

const LINE = 'Coo. You call that a move?';

describe('typewriters under Reduce Motion', () => {
  it('the dialogue box shows the whole line at once', () => {
    const entry = { id: 'd1', order: 1, ply: 1, author: 'Egg', text: LINE, source: 'bot' as const, avatarLabel: 'E' };
    expect(renderToStaticMarkup(createElement(DialogueBox, { entry, onDismiss: () => {} }))).toContain(LINE);
  });

  it('a dialogue line in the move list shows whole at once', () => {
    expect(renderToStaticMarkup(createElement(TypewriterBubble, { text: LINE, className: 'b' }))).toContain(LINE);
  });
});
