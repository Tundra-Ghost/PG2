import { describe, expect, it } from 'vitest';
import { quirkChoiceOptions, startReplayState } from '@pigeon-chess/game-core';
import { quirkChoiceRows, quirkChoiceText } from './quirkChoiceView';

describe('the Tailor\'s Choice pick step', () => {
  it('lists the knights, bishops and rooks by square, named for the player', () => {
    const state = startReplayState('t', 99, ['MOD-D009'], [], { white: ['quirk:cloak_tailors_choice'] });
    const rows = quirkChoiceRows(state, quirkChoiceOptions(state, 'white', 'quirk:cloak_tailors_choice'));
    expect(rows.map(r => r.label)).toEqual(['Rook on a1', 'Knight on b1', 'Bishop on c1', 'Bishop on f1', 'Knight on g1', 'Rook on h1']);
  });

  it('says what the Quirk does in simple words', () => {
    const text = quirkChoiceText('quirk:cloak_tailors_choice');
    expect(text.title).toBe('Tailor\'s Choice');
    expect(text.prompt).toContain('7 rounds');
    expect(text.prompt).not.toMatch(/—/);
  });
});
