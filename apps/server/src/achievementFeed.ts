import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { ACHIEVEMENTS, CHECKS, ELO_MILESTONES, FEED_ACHIEVEMENTS } from '@pigeon-chess/game-core';
import type { Accounts } from './accounts';

/**
 * The Discord achievements feed (docs/admin.md). When a player who opted in
 * unlocks a mega-rare achievement or reaches an ELO milestone, the server posts
 * one short line to a Discord channel through a webhook.
 *
 * - Off unless DISCORD_ACHIEVEMENTS_WEBHOOK is set (a Fly secret).
 * - Off for each player until they turn it on in Settings: it shows their game name.
 * - A line holds only the in-game name, the achievement and the dove emoji (the nearest thing to a pigeon). Never an account id or email.
 * - Only server-checked achievements (FEED_ACHIEVEMENTS), so a browser can never cause a post.
 * - Rate limited for the channel and for each player. Lines over the limit are dropped, not queued.
 */

/** Posts allowed to the channel in one hour. */
export const FEED_CHANNEL_PER_HOUR = 20;
/** Posts allowed for one player in one day. */
export const FEED_PLAYER_PER_DAY = 3;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const WEBHOOK = /^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;

/** The webhook address, or null when it is missing or not a Discord webhook (the feed is off). */
export function achievementFeedFrom(env: Record<string, string | undefined>): string | null {
  const url = env.DISCORD_ACHIEVEMENTS_WEBHOOK?.trim();
  return url && WEBHOOK.test(url) ? url : null;
}

export type FeedPoster = (url: string, body: unknown) => Promise<void>;

/** Tries per feed line: the first post and up to two retries. */
export const FEED_MAX_TRIES = 3;
/** Longest wait before a retry, whatever Discord asks: a line later than this is not worth holding. */
export const FEED_MAX_WAIT_MS = 60_000;
/** Wait before a retry after a server error or a network failure, doubled each time. */
const FEED_BACKOFF_MS = 1_000;

/** How long Discord asks us to wait, in ms: `retry_after` (seconds) in the body, else the Retry-After header. */
async function retryAfterMs(res: Response): Promise<number | null> {
  try {
    const body = (await res.clone().json()) as { retry_after?: unknown } | null;
    if (typeof body?.retry_after === 'number' && Number.isFinite(body.retry_after) && body.retry_after >= 0) return body.retry_after * 1000;
  } catch {
    // Not JSON: fall back to the header.
  }
  // A missing or empty header is no answer (Number would read it as 0 and retry at once).
  const raw = res.headers.get('retry-after');
  if (raw === null || raw.trim() === '') return null;
  const header = Number(raw);
  return Number.isFinite(header) && header >= 0 ? header * 1000 : null;
}

/** Waits without keeping the server process alive. */
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms).unref?.());

/**
 * Posts JSON to the webhook. A rate limit (429) is retried after Discord's
 * `retry_after`, a server error or network failure after a short backoff, up to
 * FEED_MAX_TRIES tries in all. Errors are logged, never thrown. Callers never
 * await it on a game's path, so waiting never holds up a game.
 */
export function makeWebhookPoster(deps: { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void> } = {}): FeedPoster {
  const send = deps.fetch ?? fetch;
  const wait = deps.sleep ?? sleep;
  return async (url, body) => {
    const payload = JSON.stringify(body);
    for (let attempt = 1; attempt <= FEED_MAX_TRIES; attempt++) {
      let delay: number | null = null;
      try {
        const res = await send(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: payload,
          signal: AbortSignal.timeout(10_000),
        });
        if (res.ok) return;
        // Let go of the reply's body, so a retry never holds the connection open.
        const drop = () => void res.body?.cancel().catch(() => {});
        if (res.status === 429) delay = (await retryAfterMs(res)) ?? FEED_BACKOFF_MS * 2 ** (attempt - 1);
        else if (res.status >= 500) delay = FEED_BACKOFF_MS * 2 ** (attempt - 1);
        else {
          // Another 4xx (a bad or deleted webhook): retrying would only fail again.
          console.error('achievement feed post failed', res.status);
          drop();
          return;
        }
        drop();
        if (attempt === FEED_MAX_TRIES) console.error('achievement feed post failed', res.status, `after ${FEED_MAX_TRIES} tries`);
      } catch (error) {
        delay = FEED_BACKOFF_MS * 2 ** (attempt - 1);
        if (attempt === FEED_MAX_TRIES) console.error('achievement feed post failed', error);
      }
      if (attempt < FEED_MAX_TRIES) await wait(Math.min(delay, FEED_MAX_WAIT_MS));
    }
  };
}

/** Posts JSON to the webhook, retrying a rate limit (makeWebhookPoster). */
export const postToWebhook: FeedPoster = makeWebhookPoster();

const names = new Map(ACHIEVEMENTS.map(def => [def.id, def.name]));

/** A name that can't ping anyone or break Discord's formatting. */
export function safeName(name: string): string {
  return name
    .slice(0, 64)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/@/g, '@\u200b')
    .replace(/([\\*_~`|>#[\]()-])/g, '\\$1');
}

/** The line for one unlock: an ELO milestone or a mega-rare achievement. */
export function feedLine(player: string, achievementId: string): string {
  const who = `**${safeName(player)}**`;
  const check = CHECKS[achievementId];
  if (ELO_MILESTONES.includes(achievementId) && check?.type === 'stat') {
    return `🕊️ ${who} reached ${check.goal} ELO! (${names.get(achievementId)})`;
  }
  return `🕊️ ${who} unlocked the mega-rare achievement **${names.get(achievementId)}**!`;
}

export interface AchievementFeed {
  isOn(userId: string): boolean;
  setOn(userId: string, on: boolean): boolean;
  /** Called with every new unlock. Posts the ones the feed covers, if the player opted in. */
  announce(userId: string, unlocked: readonly string[]): void;
}

export interface AchievementFeedOptions {
  /** The webhook, or null: the switch still saves, but nothing is posted. */
  webhook: string | null;
  post?: FeedPoster;
  now?: () => number;
  /** A muted or banned player's name is never posted. */
  blocked?: (userId: string) => boolean;
}

export function createAchievementFeed(db: DatabaseSync, options: AchievementFeedOptions): AchievementFeed {
  db.exec(`CREATE TABLE IF NOT EXISTS achievement_feed_optin (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    createdAt INTEGER NOT NULL
  )`);
  const readOn = db.prepare('SELECT 1 FROM achievement_feed_optin WHERE userId = ?');
  const turnOn = db.prepare('INSERT INTO achievement_feed_optin (userId, createdAt) VALUES (?, ?) ON CONFLICT(userId) DO NOTHING');
  const turnOff = db.prepare('DELETE FROM achievement_feed_optin WHERE userId = ?');
  // The name as the player typed it, capitals and all.
  const usernameOf = db.prepare('SELECT COALESCE(displayUsername, username) AS username FROM user WHERE id = ?');
  const post = options.post ?? postToWebhook;
  const now = options.now ?? Date.now;
  // Times of recent posts, for the channel and for each player. In memory: a restart only forgets the limits.
  let channel: number[] = [];
  const players = new Map<string, number[]>();

  const isOn = (userId: string) => readOn.get(userId) !== undefined;

  return {
    isOn,
    setOn(userId, on) {
      if (on) turnOn.run(userId, now());
      else turnOff.run(userId);
      return isOn(userId);
    },
    announce(userId, unlocked) {
      if (!options.webhook) return;
      const ids = unlocked.filter(id => FEED_ACHIEVEMENTS.includes(id));
      if (ids.length === 0 || !isOn(userId) || options.blocked?.(userId)) return;
      const row = usernameOf.get(userId) as { username: string | null } | undefined;
      if (!row?.username) return;
      const t = now();
      channel = channel.filter(at => t - at < HOUR);
      const mine = (players.get(userId) ?? []).filter(at => t - at < DAY);
      players.set(userId, mine);
      if (channel.length >= FEED_CHANNEL_PER_HOUR || mine.length >= FEED_PLAYER_PER_DAY) return;
      channel.push(t);
      mine.push(t);
      // Several at once (a big ELO jump) go out as one post.
      const content = ids.map(id => feedLine(row.username!, id)).join('\n');
      post(options.webhook, { content, allowed_mentions: { parse: [] } }).catch(error => console.error('achievement feed post failed', error));
    },
  };
}

export function registerAchievementFeedRoutes(app: FastifyInstance, accounts: Accounts, feed: AchievementFeed, live: boolean): void {
  app.get('/api/achievements/feed', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return { on: feed.isOn(userId), live };
  });

  app.put('/api/achievements/feed', { bodyLimit: 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const on = (request.body as { on?: unknown } | undefined)?.on;
    if (typeof on !== 'boolean') return reply.status(400).send({ error: 'Expected on: true or false.' });
    return { on: feed.setOn(userId, on), live };
  });
}
