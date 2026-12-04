import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAccounts, placeholderEmail, type Accounts } from './accounts';
import {
  FEED_CHANNEL_PER_HOUR,
  FEED_PLAYER_PER_DAY,
  achievementFeedFrom,
  createAchievementFeed,
  feedLine,
  safeName,
} from './achievementFeed';
import { createGameServer, type GameServer } from './server';

const HOOK = 'https://discord.com/api/webhooks/123456/abc-DEF_9';

function db() {
  const database = new DatabaseSync(':memory:');
  database.exec('CREATE TABLE user (id TEXT PRIMARY KEY, username TEXT, displayUsername TEXT)');
  for (let i = 0; i < 30; i += 1) database.prepare('INSERT INTO user (id, username) VALUES (?, ?)').run(`u${i}`, `Bird${i}`);
  return database;
}

function setup(options: { webhook?: string | null; blocked?: (id: string) => boolean } = {}) {
  const posts: { url: string; body: { content: string; allowed_mentions: unknown } }[] = [];
  let t = 1_000_000;
  const feed = createAchievementFeed(db(), {
    webhook: options.webhook === undefined ? HOOK : options.webhook,
    post: async (url, body) => void posts.push({ url, body: body as (typeof posts)[number]['body'] }),
    now: () => t,
    blocked: options.blocked,
  });
  return { feed, posts, advance: (ms: number) => (t += ms) };
}

describe('achievementFeedFrom', () => {
  it('takes only a Discord webhook address', () => {
    expect(achievementFeedFrom({ DISCORD_ACHIEVEMENTS_WEBHOOK: ` ${HOOK} ` })).toBe(HOOK);
    expect(achievementFeedFrom({})).toBeNull();
    expect(achievementFeedFrom({ DISCORD_ACHIEVEMENTS_WEBHOOK: '' })).toBeNull();
    expect(achievementFeedFrom({ DISCORD_ACHIEVEMENTS_WEBHOOK: 'https://example.com/api/webhooks/1/x' })).toBeNull();
    expect(achievementFeedFrom({ DISCORD_ACHIEVEMENTS_WEBHOOK: 'http://discord.com/api/webhooks/1/x' })).toBeNull();
  });
});

describe('feed lines', () => {
  it('cannot ping anyone or break formatting', () => {
    expect(safeName('@everyone')).toBe('@​everyone');
    expect(safeName('**bold**_x_')).toBe('\\*\\*bold\\*\\*\\_x\\_');
  });

  it('names the ELO milestone or the mega-rare achievement', () => {
    expect(feedLine('Gerald', 'ach_sky_king')).toBe('🕊️ **Gerald** reached 1800 ELO! (King of the Sky)');
    expect(feedLine('Gerald', 'ach_unstoppable')).toBe('🕊️ **Gerald** unlocked the mega-rare achievement **Unstoppable**!');
  });
});

describe('createAchievementFeed', () => {
  it('is off by default and posts once a player opts in', () => {
    const { feed, posts } = setup();
    expect(feed.isOn('u1')).toBe(false);
    feed.announce('u1', ['ach_bird_of_prey']);
    expect(posts).toEqual([]);
    expect(feed.setOn('u1', true)).toBe(true);
    feed.announce('u1', ['ach_bird_of_prey']);
    expect(posts).toHaveLength(1);
    expect(posts[0].url).toBe(HOOK);
    expect(posts[0].body.allowed_mentions).toEqual({ parse: [] });
    expect(posts[0].body.content).toContain('**Bird1**');
    // Only the game name: no account id.
    expect(posts[0].body.content).not.toContain('u1');
    expect(feed.setOn('u1', false)).toBe(false);
    feed.announce('u1', ['ach_unstoppable']);
    expect(posts).toHaveLength(1);
  });

  it('posts only mega-rare cards and ELO milestones, several as one post', () => {
    const { feed, posts } = setup();
    feed.setOn('u1', true);
    feed.announce('u1', ['ach_first_win', 'ach_comeback_coo', 'ach_tag_team']);
    expect(posts).toEqual([]);
    feed.announce('u1', ['ach_first_win', 'ach_ladder_climber', 'ach_city_master']);
    expect(posts).toHaveLength(1);
    expect(posts[0].body.content.split('\n')).toHaveLength(2);
  });

  it('does nothing without a webhook, or for a muted player', () => {
    const off = setup({ webhook: null });
    off.feed.setOn('u1', true);
    off.feed.announce('u1', ['ach_bird_of_prey']);
    expect(off.posts).toEqual([]);
    const muted = setup({ blocked: id => id === 'u1' });
    muted.feed.setOn('u1', true);
    muted.feed.announce('u1', ['ach_bird_of_prey']);
    expect(muted.posts).toEqual([]);
  });

  it('limits posts per player per day and for the channel per hour', () => {
    const { feed, posts, advance } = setup();
    feed.setOn('u1', true);
    for (let i = 0; i < FEED_PLAYER_PER_DAY + 2; i += 1) feed.announce('u1', ['ach_ladder_climber']);
    expect(posts).toHaveLength(FEED_PLAYER_PER_DAY);
    advance(24 * 60 * 60 * 1000);
    feed.announce('u1', ['ach_ladder_climber']);
    expect(posts).toHaveLength(FEED_PLAYER_PER_DAY + 1);

    const channel = setup();
    for (let i = 0; i < 30; i += 1) {
      channel.feed.setOn(`u${i}`, true);
      channel.feed.announce(`u${i}`, ['ach_sky_king']);
    }
    expect(channel.posts).toHaveLength(FEED_CHANNEL_PER_HOUR);
    channel.advance(60 * 60 * 1000);
    channel.feed.announce('u29', ['ach_sky_king']);
    expect(channel.posts).toHaveLength(FEED_CHANNEL_PER_HOUR + 1);
  });
});

describe('achievement feed routes', () => {
  const ORIGIN = 'http://localhost:5173';
  let server: GameServer;
  let accounts: Accounts;
  let url: string;
  const posts: string[] = [];

  beforeEach(async () => {
    posts.length = 0;
    accounts = await createAccounts({
      dbPath: ':memory:',
      secret: 'test-secret-that-is-at-least-32-characters-long',
      baseURL: 'http://127.0.0.1',
      trustedOrigins: [ORIGIN],
    });
    server = createGameServer({
      corsOrigin: [ORIGIN],
      accounts,
      achievementFeedWebhook: HOOK,
      achievementFeedPost: async (_url, body) => void posts.push((body as { content: string }).content),
    });
    server.app.addHook('onClose', async () => accounts.close());
    await server.app.listen({ port: 0, host: '127.0.0.1' });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') throw new Error('no port');
    url = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    server.io.close();
    await server.app.close();
  });

  const call = async (path: string, token: string, init: { method?: string; body?: unknown } = {}) => {
    const res = await fetch(url + path, {
      method: init.method ?? 'GET',
      headers: { Origin: ORIGIN, Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    return { status: res.status, body: res.ok ? await res.json() : null };
  };

  async function signUp(username: string): Promise<{ token: string; id: string }> {
    const res = await fetch(url + '/api/auth/sign-up/email', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: placeholderEmail(username), password: 'hunter2hunter2', name: username, username }),
    });
    const body = (await res.json()) as { token: string; user: { id: string } };
    return { token: body.token, id: body.user.id };
  }

  it('saves the switch and posts an ELO milestone only for a player who opted in', async () => {
    expect((await call('/api/achievements/feed', 'nope')).status).toBe(401);
    const gerald = await signUp('Gerald');
    const maude = await signUp('maude');
    expect((await call('/api/achievements/feed', gerald.token)).body).toEqual({ on: false, live: true });
    expect((await call('/api/achievements/feed', gerald.token, { method: 'PUT', body: { on: 'yes' } })).status).toBe(400);
    expect((await call('/api/achievements/feed', gerald.token, { method: 'PUT', body: { on: true } })).body).toEqual({ on: true, live: true });

    accounts.ratings.set(gerald.id, 1420);
    accounts.ratings.set(maude.id, 1420);
    await call('/api/achievements', gerald.token);
    await call('/api/achievements', maude.token);
    expect(posts).toEqual(['🕊️ **Gerald** reached 1400 ELO! (Ladder Climber)']);
    // Unlocked once: a second refresh posts nothing.
    await call('/api/achievements', gerald.token);
    expect(posts).toHaveLength(1);
  });
});
