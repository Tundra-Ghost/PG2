import { describe, expect, it } from 'vitest';
import { VOTERS } from '@pigeon-chess/game-core';
import { creditsRoll } from './creditsRoll';
import { avatarForSpeaker } from '../../characters';

describe('Tower 5 credits', () => {
  const sections = creditsRoll();
  const all = sections.flatMap(s => s.credits);

  it('names every boss from the story data', () => {
    const towers = sections.find(s => s.heading === 'The Towers')!.credits.map(c => c.name);
    expect(towers).toEqual(['Wren, the Prodigy', 'Ignatius Ledger, the Archivist', 'Hazel Moss, the Groundskeeper', 'The Diplomat', 'The Flock']);
  });

  it('credits all twelve of the Flock, Gerald abstaining', () => {
    const flock = sections.find(s => s.heading === 'The Flock')!.credits;
    expect(flock.map(c => c.name)).toEqual(VOTERS.map(v => v.name));
    expect(flock.find(c => c.name === 'Gerald')!.role).toBe('Abstains');
  });

  it('every credit with a speaker has a portrait', () => {
    for (const c of all.filter(c => c.speaker)) expect(avatarForSpeaker(c.speaker), c.name).toBeTruthy();
  });

  it('uses no em dashes', () => {
    for (const c of all) expect(`${c.role} ${c.name}`).not.toMatch(/—/);
  });
});
