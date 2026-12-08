import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAccounts, placeholderEmail, type Accounts } from './accounts';
import {
  FEED_CHANNEL_PER_HOUR,
  FEED_MAX_TRIES,
  FEED_MAX_WAIT_MS,
  FEED_PLAYER_PER_DAY,
  makeWebhookPoster,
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

describe('webhook poster: a rate limit is retried, never dropped (BUGS.md known limit)', () => {
  const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
    new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

  function poster(replies: (Response | Error)[]) {
    const sent: string[] = [];
    const waits: number[] = [];
    const post = makeWebhookPoster({
      fetch: (async (_url: string, init: RequestInit) => {
        sent.push(String(init.body));
        const next = replies.shift();
        if (!next) throw new Error('no more replies');
        if (next instanceof Error) throw next;
        return next;
      }) as typeof fetch,
      sleep: async ms => void waits.push(ms),
    });
    return { post, sent, waits };
  }

  it('waits as long as Discord asks (retry_after) and posts the same line again', async () => {
    const { post, sent, waits } = poster([reply(429, { retry_after: 2.5 }), reply(204)]);
    await post('https://discord.com/api/webhooks/1/x', { content: 'line' });
    expect(sent).toEqual(['{"content":"line"}', '{"content":"line"}']);
    expect(waits).toEqual([2500]);
  });

  it('a 429 that names no wait backs off instead of retrying at once', async () => {
    const { post, sent, waits } = poster([reply(429), reply(429, undefined, { 'retry-after': '' }), reply(204)]);
    await post('https://discord.com/api/webhooks/1/x', { content: 'line' });
    expect(sent).toHaveLength(3);
    expect(waits).toEqual([1000, 2000]);
  });

  it('reads the Retry-After header when the body has no retry_after', async () => {
    const { post, waits } = poster([reply(429, undefined, { 'retry-after': '3' }), reply(204)]);
    await post('https://discord.com/api/webhooks/1/x', { content: 'line' });
    expect(waits).toEqual([3000]);
  });

  it('tries at most 3 times, and never waits longer than a minute', async () => {
    const { post, sent, waits } = poster([reply(429, { retry_after: 600 }), reply(429, { retry_after: 1 }), reply(429, { retry_after: 1 }), reply(204)]);
    await post('https://discord.com/api/webhooks/1/x', { content: 'line' });
    expect(sent).toHaveLength(FEED_MAX_TRIES);
    expect(waits).toEqual([FEED_MAX_WAIT_MS, 1000]);
  });

  it('retries a server error or a network failure with backoff, but not a bad webhook', async () => {
    const flaky = poster([reply(502), new Error('reset'), reply(204)]);
    await flaky.post('https://discord.com/api/webhooks/1/x', { content: 'line' });
    expect(flaky.sent).toHaveLength(3);
    expect(flaky.waits).toEqual([1000, 2000]);
    const gone = poster([reply(404), reply(204)]);
    await gone.post('https://discord.com/api/webhooks/1/x', { content: 'line' });
    expect(gone.sent).toHaveLength(1);
  });

  it('never throws, and the feed does not wait for it: the game goes on', async () => {
    let release!: () => void;
    const stuck = new Promise<void>(resolve => (release = resolve));
    const { post } = poster([reply(429, { retry_after: 1 }), reply(500), reply(500)]);
    await expect(post('https://discord.com/api/webhooks/1/x', {})).resolves.toBeUndefined();
    // The feed fires the post and returns at once, even while a post is still waiting on Discord.
    let calls = 0;
    const feed = createAchievementFeed(db(), { webhook: HOOK, post: () => { calls += 1; return stuck; } });
    feed.setOn('u1', true);
    const started = Date.now();
    feed.announce('u1', ['ach_bird_of_prey']);
    expect(Date.now() - started).toBeLessThan(50);
    expect(calls).toBe(1);
    release();
  });
});
