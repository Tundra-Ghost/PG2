import { describe, expect, it } from 'vitest';
import { buildDigest, payload, playerTitle } from '../../../scripts/discord-digest.mjs';

const date = new Date('2026-12-04T03:00:00Z');
const game = ['game/src/App.tsx'];

describe('playerTitle', () => {
  it('drops the PR number and odd prefixes', () => {
    expect(playerTitle('Server: stop storing uploaded photo avatars (#540)', '', game)).toBe(
      'Stop storing uploaded photo avatars',
    );
    expect(playerTitle('Art: new bishop sprite (#12)', '', game)).toBe('New bishop sprite');
  });

  it('keeps prefixes that help players', () => {
    expect(playerTitle('2v1: disguise cards work with two allied seats (#538)', '', game)).toBe(
      '2v1: disguise cards work with two allied seats',
    );
  });

  it('skips housekeeping titles', () => {
    for (const t of ['Status: round done (#1)', 'Docs: notes (#2)', 'Balance: partial run (#3)', 'Merge branch main']) {
      expect(playerTitle(t, '', game)).toBeNull();
    }
  });

  it('skips docs, test and CI only changes', () => {
    expect(playerTitle('Names: fix (#9)', '', ['docs/a.md', 'game/src/a.test.ts'])).toBeNull();
    expect(playerTitle('CI: feed (#9)', '', ['.github/workflows/x.yml', 'README.md'])).toBeNull();
    expect(playerTitle('Names: fix (#9)', '', ['docs/a.md', 'game/src/a.ts'])).toBe('Names: fix');
  });

  it('reads the PR title from a merge commit', () => {
    expect(playerTitle('Merge pull request #523 from someone/branch', '\nSound effects pack\n', game)).toBe(
      'Sound effects pack',
    );
  });

  it('never leaks usernames, repo names or branch names', () => {
    expect(playerTitle('Port fix from owner/repo#12, thanks @someone (#13)', '', game)).toBe('Port fix from , thanks');
    expect(playerTitle('Fix (#12, #13)', '', game)).toBe('Fix');
    expect(playerTitle("Merge remote-tracking branch 'origin/x'", '', game)).toBeNull();
  });

  it('skips changes to this feed itself', () => {
    expect(playerTitle('Discord feed: daily (#1)', '', ['scripts/discord-digest.mjs', 'scripts/build-info.d.mts'])).toBeNull();
  });

  it('never leaks links or issue numbers', () => {
    expect(playerTitle('Fix: see #12 and https://example.com/x (#13)', '', game)).toBe('See and');
  });
});

describe('buildDigest', () => {
  it('posts nothing when nothing changed', () => {
    expect(buildDigest({ date, version: '0.2026.12.04.3', titles: [] })).toBeNull();
  });

  it('has the date, the version and newest first bullets', () => {
    const text = buildDigest({ date, version: '0.2026.12.04.3', titles: ['Old thing', 'New thing'] });
    expect(text).toBe(
      [
        '🐦 **Pigeon Chess update, 4 Dec 2026**',
        'Version 0.2026.12.04.3',
        '',
        '• New thing',
        '• Old thing',
        '',
        'Your version is in Settings, Feedback tab.',
      ].join('\n'),
    );
  });

  it('caps the list at 10 and counts the rest', () => {
    const titles = Array.from({ length: 13 }, (_, i) => `Change ${i + 1}`);
    const text = buildDigest({ date, version: 'v', titles })!;
    expect(text.split('\n').filter(l => l.startsWith('• '))).toHaveLength(10);
    expect(text).toContain('• Change 13');
    expect(text).not.toContain('• Change 3\n');
    expect(text).toContain('…and 3 more changes.');
  });

  it('drops repeated titles and stays under the Discord limit', () => {
    const long = 'x'.repeat(120);
    const text = buildDigest({ date, version: 'v', titles: [long, long, ...Array(20).fill(0).map((_, i) => `${long}${i}`)] })!;
    expect(text.length).toBeLessThan(2000);
  });

  it('never names GitHub', () => {
    const text = buildDigest({ date, version: 'v', titles: [playerTitle('Feature (#99)', '', game)!] })!;
    expect(text).not.toMatch(/github|#\d/i);
  });
});

describe('payload', () => {
  it('uses the updates name and turns mentions off', () => {
    expect(payload('hi')).toEqual({ username: 'Pigeon Chess Updates', content: 'hi', allowed_mentions: { parse: [] } });
  });
});

describe('secret features', () => {
  it('never posts the Tactical Nuke or kill streaks', () => {
    expect(playerTitle('Cards: Tactical Nuke kill streak', '', game)).toBeNull();
    expect(playerTitle('Story: new streak reward', 'Adds the nuke countdown', game)).toBeNull();
    expect(playerTitle('Killstreak popups', '', game)).toBeNull();
    expect(playerTitle('Story: Wren rule card', '', game)).toBe('Story: Wren rule card');
  });
});
