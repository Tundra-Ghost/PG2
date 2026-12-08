import type { DatabaseSync } from 'node:sqlite';

/**
 * The Discord role for players who link their account (TODO "Discord and community").
 * Off unless the owner set all three: DISCORD_BOT_TOKEN (a bot in the Pigeon Chess server with
 * Manage Roles), DISCORD_GUILD_ID (that server) and DISCORD_LINKED_ROLE_ID (an existing role
 * below the bot's own role). The game never creates roles or channels and never posts.
 *
 * A job gives the role to each linked Discord account and takes it back after an unlink.
 * A player who has not joined the server yet is tried again later.
 */
export interface DiscordRoleSettings {
  botToken: string;
  guildId: string;
  roleId: string;
}

const SNOWFLAKE = /^\d{15,25}$/;

export function discordRoleSettingsFrom(env: Record<string, string | undefined>): DiscordRoleSettings | null {
  const botToken = env.DISCORD_BOT_TOKEN?.trim();
  const guildId = env.DISCORD_GUILD_ID?.trim();
  const roleId = env.DISCORD_LINKED_ROLE_ID?.trim();
  if (!botToken || !guildId || !roleId || !SNOWFLAKE.test(guildId) || !SNOWFLAKE.test(roleId)) return null;
  return { botToken, guildId, roleId };
}

/** How long before a player who is not in the server yet is tried again. */
export const NOT_MEMBER_RETRY_MS = 6 * 60 * 60 * 1000;
/** How long before a player who has the role is checked again: Discord drops every role when someone leaves the server. */
export const REGRANT_MS = 24 * 60 * 60 * 1000;
/** After an unexpected error. */
const ERROR_RETRY_MS = 30 * 60 * 1000;
/** Discord's error code for "Unknown Member". Any other 404 (a wrong server or role id) is an error the owner must see. */
const UNKNOWN_MEMBER = 10007;
/** Calls per run, well under Discord's per-route limit. */
const PER_RUN = 20;

export interface RoleGranter {
  /** Grants and removes what is due. Never throws. Returns what it did (tests, logs). */
  runOnce(): Promise<{ granted: number; removed: number; notMember: number; failed: number }>;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export function createRoleGranter(db: DatabaseSync, settings: DiscordRoleSettings, deps: { fetch?: Fetch; now?: () => number } = {}): RoleGranter {
  const send: Fetch = deps.fetch ?? ((url, init) => fetch(url, init));
  const now = deps.now ?? Date.now;
  db.exec(`CREATE TABLE IF NOT EXISTS discord_role (
    discordId TEXT PRIMARY KEY,
    state TEXT NOT NULL,
    retryAt INTEGER NOT NULL
  )`);
  // Linked Discord ids (Better Auth's account table) that are due a try: new links first, then the
  // oldest retry. Granted ones come back once a day, in case they left the server and rejoined.
  const due = db.prepare(`SELECT account.accountId AS discordId FROM account
    LEFT JOIN discord_role ON discord_role.discordId = account.accountId
    WHERE account.providerId = 'discord' AND (discord_role.discordId IS NULL OR discord_role.retryAt <= ?)
    ORDER BY COALESCE(discord_role.retryAt, 0) LIMIT ?`);
  // Roles given to Discord ids that are no longer linked to any account.
  const stale = db.prepare(`SELECT discordId FROM discord_role WHERE state = 'granted'
    AND discordId NOT IN (SELECT accountId FROM account WHERE providerId = 'discord') LIMIT ?`);
  const mark = db.prepare(`INSERT INTO discord_role (discordId, state, retryAt) VALUES (?, ?, ?)
    ON CONFLICT(discordId) DO UPDATE SET state = excluded.state, retryAt = excluded.retryAt`);
  const forget = db.prepare('DELETE FROM discord_role WHERE discordId = ?');
  // Not linked and never granted: nothing to keep.
  const sweep = db.prepare(`DELETE FROM discord_role WHERE state != 'granted'
    AND discordId NOT IN (SELECT accountId FROM account WHERE providerId = 'discord')`);

  const call = (method: 'PUT' | 'DELETE', discordId: string) =>
    send(`https://discord.com/api/v10/guilds/${settings.guildId}/members/${discordId}/roles/${settings.roleId}`, {
      method,
      headers: { authorization: `Bot ${settings.botToken}`, 'x-audit-log-reason': 'Pigeon Chess account linked' },
      signal: AbortSignal.timeout(10_000),
    });

  let running = false;
  return {
    async runOnce() {
      const done = { granted: 0, removed: 0, notMember: 0, failed: 0 };
      if (running) return done;
      running = true;
      try {
        sweep.run();
        let limited = false;
        for (const { discordId } of stale.all(PER_RUN) as { discordId: string }[]) {
          try {
            const res = await call('DELETE', discordId);
            void res.body?.cancel().catch(() => {});
            if (res.status === 429) {
              limited = true;
              break;
            }
            // Gone from the server, or the role is already off: either way nothing is left to undo.
            if (res.ok || res.status === 404) {
              forget.run(discordId);
              done.removed += 1;
            } else {
              done.failed += 1;
              console.error('discord role remove failed', res.status);
            }
          } catch (error) {
            done.failed += 1;
            console.error('discord role remove failed', error);
          }
        }
        // Discord asked us to slow down: the next run carries on.
        if (limited) return done;
        for (const { discordId } of due.all(now(), PER_RUN) as { discordId: string }[]) {
          if (!SNOWFLAKE.test(discordId)) {
            mark.run(discordId, 'error', now() + REGRANT_MS);
            continue;
          }
          try {
            const res = await call('PUT', discordId);
            const code = res.status === 404 ? ((await res.json().catch(() => null)) as { code?: unknown } | null)?.code : undefined;
            if (res.status !== 404) void res.body?.cancel().catch(() => {});
            if (res.status === 429) break;
            if (res.ok) {
              mark.run(discordId, 'granted', now() + REGRANT_MS);
              done.granted += 1;
            } else if (code === UNKNOWN_MEMBER) {
              // Not in the server (yet): try again later, when they may have joined.
              mark.run(discordId, 'notMember', now() + NOT_MEMBER_RETRY_MS);
              done.notMember += 1;
            } else {
              mark.run(discordId, 'error', now() + ERROR_RETRY_MS);
              done.failed += 1;
              console.error('discord role grant failed', res.status, code ?? '');
            }
          } catch (error) {
            mark.run(discordId, 'error', now() + ERROR_RETRY_MS);
            done.failed += 1;
            console.error('discord role grant failed', error);
          }
        }
      } finally {
        running = false;
      }
      return done;
    },
  };
}
