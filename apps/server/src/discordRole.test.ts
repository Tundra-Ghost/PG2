import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createRoleGranter, discordRoleSettingsFrom, NOT_MEMBER_RETRY_MS, REGRANT_MS } from './discordRole';

const SETTINGS = { botToken: 'bot-token', guildId: '111111111111111111', roleId: '222222222222222222' };
const ANN = '333333333333333333';
const BOB = '444444444444444444';

/** Discord's 404 for someone who is not in the server. */
const NOT_MEMBER = { status: 404, code: 10007 };

function setup(reply: (method: string, discordId: string) => number | { status: number; code: number }) {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE account (id TEXT, accountId TEXT, providerId TEXT, userId TEXT)");
  const link = (discordId: string) => db.prepare("INSERT INTO account VALUES (?, ?, 'discord', ?)").run(discordId, discordId, `u-${discordId}`);
  const unlink = (discordId: string) => db.prepare('DELETE FROM account WHERE accountId = ?').run(discordId);
  let time = 1_000_000;
  const calls: string[] = [];
  const granter = createRoleGranter(db, SETTINGS, {
    now: () => time,
    fetch: async (url, init) => {
      const discordId = url.split('/members/')[1].split('/')[0];
      calls.push(`${init.method} ${discordId}`);
      expect(url).toBe(`https://discord.com/api/v10/guilds/${SETTINGS.guildId}/members/${discordId}/roles/${SETTINGS.roleId}`);
      expect((init.headers as Record<string, string>).authorization).toBe('Bot bot-token');
      const answer = reply(init.method!, discordId);
      if (typeof answer === 'number') return new Response(null, { status: answer });
      return new Response(JSON.stringify({ code: answer.code }), { status: answer.status });
    },
  });
  return { granter, link, unlink, calls, wait: (ms: number) => void (time += ms) };
}

describe('Discord role for linked players', () => {
  it('is off unless the bot token, server id and role id are all set', () => {
    expect(discordRoleSettingsFrom({})).toBeNull();
    expect(discordRoleSettingsFrom({ DISCORD_BOT_TOKEN: 't', DISCORD_LINKED_ROLE_ID: '222222222222222222' })).toBeNull();
    expect(discordRoleSettingsFrom({ DISCORD_BOT_TOKEN: 't', DISCORD_GUILD_ID: 'abc', DISCORD_LINKED_ROLE_ID: '222222222222222222' })).toBeNull();
    expect(discordRoleSettingsFrom({ DISCORD_BOT_TOKEN: 'bot-token', DISCORD_GUILD_ID: '111111111111111111', DISCORD_LINKED_ROLE_ID: '222222222222222222' })).toEqual(SETTINGS);
  });

  it('gives the role to a linked account once', async () => {
    const { granter, link, calls } = setup(() => 204);
    link(ANN);
    expect(await granter.runOnce()).toMatchObject({ granted: 1 });
    expect(await granter.runOnce()).toMatchObject({ granted: 0 });
    expect(calls).toEqual([`PUT ${ANN}`]);
  });

  it('a player not in the server yet is tried again later, not every run', async () => {
    let member = false;
    const { granter, link, calls, wait } = setup(() => (member ? 204 : NOT_MEMBER));
    link(BOB);
    expect(await granter.runOnce()).toMatchObject({ notMember: 1 });
    expect(await granter.runOnce()).toMatchObject({ notMember: 0, granted: 0 });
    member = true;
    wait(NOT_MEMBER_RETRY_MS);
    expect(await granter.runOnce()).toMatchObject({ granted: 1 });
    expect(calls).toEqual([`PUT ${BOB}`, `PUT ${BOB}`]);
  });

  it('checks a granted player again a day later, so a rejoin gets the role back', async () => {
    const { granter, link, calls, wait } = setup(() => 204);
    link(ANN);
    await granter.runOnce();
    wait(REGRANT_MS - 1);
    expect(await granter.runOnce()).toMatchObject({ granted: 0 });
    wait(1);
    expect(await granter.runOnce()).toMatchObject({ granted: 1 });
    expect(calls).toEqual([`PUT ${ANN}`, `PUT ${ANN}`]);
  });

  it('a wrong server or role id is an error, not "not in the server"', async () => {
    const { granter, link } = setup(() => ({ status: 404, code: 10011 }));
    link(ANN);
    expect(await granter.runOnce()).toMatchObject({ failed: 1, notMember: 0 });
  });

  it('does not start giving roles after a rate limit while taking one back', async () => {
    const { granter, link, unlink, calls } = setup(method => (method === 'DELETE' ? 429 : 204));
    link(ANN);
    await granter.runOnce();
    unlink(ANN);
    link(BOB);
    expect(await granter.runOnce()).toMatchObject({ granted: 0, removed: 0 });
    expect(calls).toEqual([`PUT ${ANN}`, `DELETE ${ANN}`]);
  });

  it('parks an id that is not a Discord id instead of picking it every run', async () => {
    const { granter, link, calls } = setup(() => 204);
    for (let i = 0; i < 25; i++) link(`bad-${i}`);
    link(ANN);
    await granter.runOnce();
    await granter.runOnce();
    expect(calls).toEqual([`PUT ${ANN}`]);
  });

  it('stops for the run when Discord rate-limits, and carries on next time', async () => {
    let limited = true;
    const { granter, link, calls } = setup(() => (limited ? 429 : 204));
    link(ANN);
    link(BOB);
    expect(await granter.runOnce()).toMatchObject({ granted: 0 });
    expect(calls).toHaveLength(1);
    limited = false;
    expect(await granter.runOnce()).toMatchObject({ granted: 2 });
  });

  it('takes the role back after an unlink', async () => {
    const { granter, link, unlink, calls } = setup(() => 204);
    link(ANN);
    await granter.runOnce();
    unlink(ANN);
    expect(await granter.runOnce()).toMatchObject({ removed: 1 });
    expect(calls).toEqual([`PUT ${ANN}`, `DELETE ${ANN}`]);
    expect(await granter.runOnce()).toMatchObject({ removed: 0 });
  });

  it('never throws on a network error', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec("CREATE TABLE account (id TEXT, accountId TEXT, providerId TEXT, userId TEXT)");
    db.prepare("INSERT INTO account VALUES ('a', ?, 'discord', 'u')").run(ANN);
    const granter = createRoleGranter(db, SETTINGS, { fetch: async () => { throw new Error('offline'); } });
    await expect(granter.runOnce()).resolves.toMatchObject({ failed: 1 });
  });
});
