import { discordRoleSettingsFrom } from './discordRole';
import { devToolsOn } from './devTools';
import { achievementFeedFrom } from './achievementFeed';
import { createAccounts } from './accounts';
import { discordSettingsFrom } from './discord';
import { authIpHeadersFor, trustProxyFor } from './clientIp';
import { parseAdminIds } from './admin';
import { createGameServer } from './server';
import { join } from 'node:path';
import { DiskWatch } from './disk';
import { FileReplays, FileStore, FileTeamStore } from './store';
import { SharedReplayFiles } from './sharedReplays';
import { createAccountMailer } from './accountEmail';
import { createSurveyMailer, smtpLoginFrom, smtpSendMail, smtpSettingsFrom } from './surveyMail';
import { vapidFrom } from './push';

const port = Number(process.env.PORT ?? 3001);
const corsOrigin = process.env.CORS_ORIGIN?.split(',') ?? ['http://localhost:5173', 'http://127.0.0.1:5173'];

// DATA_DIR is a Fly volume in production, so games survive sleep and deploys.
const store = process.env.DATA_DIR ? new FileStore(process.env.DATA_DIR) : undefined;
// Finished online games, kept to watch again (#274).
const replays = process.env.DATA_DIR ? new FileReplays(join(process.env.DATA_DIR, 'replays')) : undefined;
const sharedReplays = process.env.DATA_DIR ? new SharedReplayFiles(join(process.env.DATA_DIR, 'shared-replays')) : undefined;
// 2v1 rooms (#256), in their own folder.
const teamStore = process.env.DATA_DIR ? new FileTeamStore(join(process.env.DATA_DIR, 'team')) : undefined;

// How full the volume is, for the health check, the admin panel and a log warning.
const disk = process.env.DATA_DIR
  ? new DiskWatch({
      rooms: process.env.DATA_DIR,
      replays: join(process.env.DATA_DIR, 'replays'),
      team: join(process.env.DATA_DIR, 'team'),
      database: process.env.DB_PATH,
    })
  : undefined;

// DB_PATH is a SQLite file on the same volume. Locally, accounts live in memory.
const secret = process.env.BETTER_AUTH_SECRET;
if (process.env.DB_PATH && !secret) throw new Error('BETTER_AUTH_SECRET must be set when DB_PATH is.');
const accounts = await createAccounts({
  dbPath: process.env.DB_PATH ?? ':memory:',
  secret: secret ?? 'local-dev-secret-not-for-production-use',
  baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${port}`,
  trustedOrigins: corsOrigin,
  ipAddressHeaders: authIpHeadersFor(process.env),
  // DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET are Fly secrets (docs/admin.md). Unset: no Discord buttons.
  discord: discordSettingsFrom(process.env),
  // Where a lost Discord sign-in is sent back to. fly.toml sets it; locally the first CORS origin's /settings.
  gameSettingsURL: process.env.GAME_SETTINGS_URL,
});

// ADMIN_ACCOUNT_IDS is a Fly secret: account ids allowed into the admin area, comma separated.
const adminIds = parseAdminIds(process.env.ADMIN_ACCOUNT_IDS);
// SMTP_* and SURVEY_EMAIL_TO are Fly secrets (docs/admin.md). Unset: survey answers are not emailed.
const surveyMailer = createSurveyMailer(smtpSettingsFrom(process.env));
// Account emails (confirm address, reset password) need only the mailbox login. Unset: email linking is off.
const smtpLogin = smtpLoginFrom(process.env);
const accountMailer = createAccountMailer(smtpLogin?.user ?? null, smtpLogin ? smtpSendMail(smtpLogin) : null);
// On Fly, trust its proxy so rate limits see each player's address, not the proxy's.
const trustProxy = trustProxyFor(process.env);
// DISCORD_ACHIEVEMENTS_WEBHOOK is a Fly secret (docs/admin.md). Unset: the achievements feed posts nothing.
const achievementFeedWebhook = achievementFeedFrom(process.env);
// VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT are Fly secrets (docs/admin.md). Unset: turn alerts are off.
const vapid = vapidFrom(process.env);
// The Discord role for linked players: DISCORD_BOT_TOKEN, DISCORD_GUILD_ID and DISCORD_LINKED_ROLE_ID (Fly secrets). Unset: off.
const discordRole = discordRoleSettingsFrom(process.env);
// Dev-only tools: `pnpm dev:server` passes --dev-tools; never on Fly or in production (devTools.ts).
const devTools = devToolsOn(process.argv, process.env);
const { app } = createGameServer({ corsOrigin, logger: true, disk, store, teamStore, replays, sharedReplays, accounts, adminIds, surveyMailer, accountMailer, trustProxy, achievementFeedWebhook, vapid, devTools, discordRole });
app.addHook('onClose', async () => accounts.close());
await app.listen({ port, host: process.env.HOST ?? '127.0.0.1' });
