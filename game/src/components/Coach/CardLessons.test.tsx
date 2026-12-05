import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CARD_LESSON_IDS } from '@pigeon-chess/game-core';
import { ALL_MODIFIERS, emptyCoach, markLesson } from '../../gameCoreLite';
import CardLessons, { matchCards } from './CardLessons';

const cards = CARD_LESSON_IDS.map(id => ALL_MODIFIERS.find(card => card.id === id)!);
const noop = () => {};

describe('the Modifiers section', () => {
  it('finds cards by name, type and rules words, within a card type', () => {
    expect(matchCards(cards, 'yeet', 'all').map(card => card.id)).toEqual(['MOD-C009']);
    expect(matchCards(cards, 'LAVA', 'all').some(card => card.id === 'MOD-A002')).toBe(true);
    expect(matchCards(cards, '', 'C').every(card => card.category === 'C')).toBe(true);
    expect(matchCards(cards, 'yeet', 'A')).toEqual([]);
    expect(matchCards(cards, '  ', 'all')).toHaveLength(cards.length);
  });

  it('groups lessons by card type, shows ticks and progress, and offers the next lesson', () => {
    const save = markLesson(markLesson(emptyCoach(), cards[0].id, 'done'), cards[1].id, 'skipped');
    const html = renderToStaticMarkup(createElement(CardLessons, { cards, save, waiting: 3, onOpen: noop }));
    expect(html).toContain(`1 of ${cards.length} done`);
    // A skipped card is passed over, like in the tracks.
    expect(html).toContain(`Continue: ${cards[2].name}`);
    expect(html).toContain('Active Abilities');
    expect(html).toContain(', done</span>');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Search card lessons');
    expect(html).toContain('3 more cards are on the chalkboard');
  });
});
