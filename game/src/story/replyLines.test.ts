import { describe, expect, it } from 'vitest';
import { isDirection, replyLines } from './replyLines';

describe('replyLines (#345)', () => {
  it('splits two speakers into two lines; a direction stays a direction', () => {
    expect(replyLines('r', 'Viktor: "He will sit on my pieces." Gerald: (sits on the windowsill, then on Viktor\'s sleeve)')).toEqual([
      { id: 'r.1', speaker: 'Viktor', text: 'He will sit on my pieces.' },
      { id: 'r.2', speaker: 'Gerald', text: "(sits on the windowsill, then on Viktor's sleeve)" },
    ]);
  });

  it('names Plover as Coach Plover and keeps a trailing direction', () => {
    expect(replyLines('r', 'Plover: "Lovely. Very long."')).toEqual([{ id: 'r.1', speaker: 'Coach Plover', text: 'Lovely. Very long.' }]);
    expect(replyLines('r', 'Viktor: "It is dusty." (He sneezes.)')).toEqual([
      { id: 'r.1', speaker: 'Viktor', text: 'It is dusty.' },
      { id: 'r.1d', speaker: null, text: '(He sneezes.)' },
    ]);
  });

  it('plain text is one direction line', () => {
    expect(replyLines('r', 'The children leave one by one.')).toEqual([{ id: 'r', speaker: null, text: 'The children leave one by one.' }]);
    expect(isDirection('(bows back)')).toBe(true);
    expect(isDirection('Hello.')).toBe(false);
  });

  it('keeps a subtitle with its coo, splits a leading direction off, and reads names of up to three words (Tower 5)', () => {
    expect(replyLines('r', 'Registrar: (looks at him over its glasses) "Coo." [Just put "other", sir.] Viktor: "Coo-roo." [Thursday.]')).toEqual([
      { id: 'r.1a', speaker: 'Registrar', text: '(looks at him over its glasses)' },
      { id: 'r.1', speaker: 'Registrar', text: 'Coo. [Just put "other", sir.]' },
      { id: 'r.2', speaker: 'Viktor', text: 'Coo-roo. [Thursday.]' },
    ]);
    expect(replyLines('r', 'Ticket inspector: "Coo." [Lovely.]')[0]).toEqual({ id: 'r.1', speaker: 'Ticket inspector', text: 'Coo. [Lovely.]' });
    expect(replyLines('r', 'Viktor: (raises the camera. Says nothing.) Two hundred Geralds: (do not say anything, perfectly)').map(l => l.speaker)).toEqual(['Viktor', 'Two hundred Geralds']);
  });
});

