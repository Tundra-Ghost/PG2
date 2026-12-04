import { describe, expect, it } from 'vitest';
import { VOTER_LINES } from '@pigeon-chess/game-core';
import { avatarForSpeaker } from '../characters';

describe("the voters' lines show their portraits (#487)", () => {
  it('every voter who speaks has a portrait', () => {
    for (const name of Object.keys(VOTER_LINES)) expect(avatarForSpeaker(name), name).toBeTruthy();
  });
});
