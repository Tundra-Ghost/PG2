import { describe, expect, it } from 'vitest';
import { discordRoleNote } from './discordRoleNote';

describe('Discord role line in Settings > Account', () => {
  it('stays hidden until the server has the role set up', () => {
    expect(discordRoleNote(false, true)).toBeNull();
    expect(discordRoleNote(false, false)).toBeNull();
  });

  it('says what linking gives, and when the role comes', () => {
    expect(discordRoleNote(true, false)).toContain('a role on our Discord server');
    expect(discordRoleNote(true, true)).toContain('within a few hours of joining');
  });

  it('never names a code host or a repository', () => {
    for (const text of [discordRoleNote(true, true), discordRoleNote(true, false)]) expect(text).not.toMatch(/github|repo|PR #/i);
  });
});
