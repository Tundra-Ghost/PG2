# Admin area

Only accounts listed in the server's `ADMIN_ACCOUNT_IDS` setting can open it. The server checks every
`/api/admin` request; everyone else gets a bare 403. The menu shows **Admin** only to those accounts.

## Make your account an admin
1. Sign in on the game. Open **Settings > Account** and press **Copy account ID** (it is case sensitive). If the browser can't copy, the id shows there instead.
2. From the repo root run: `fly secrets set ADMIN_ACCOUNT_IDS=<your id> -a pigeon-chess-server`
   (several admins: comma separated, no spaces). Fly restarts the server with it.
3. Reload the game. **Admin** appears in the main menu.

Never commit an account id or email. To remove admins, set the secret again or `fly secrets unset ADMIN_ACCOUNT_IDS`.

## Tabs
- **Overview:** game and server versions (`docs/versioning.md`), and the data disk: how full it is and what fills
  it (games in progress, kept-aside games, replays, 2v1 games, database). Above 80% it warns here and in the server log. Replays
  never take the last 100 MB: the oldest are removed first, then new ones are skipped, so live games keep saving.
  To grow the disk: `fly volumes list -a pigeon-chess-server`, then
  `fly volumes extend VOLUME_ID -s 3 -a pigeon-chess-server` (3 GB; volumes can grow but never shrink).
- **Stats:** accounts, and anonymous visitors per day. No IPs are stored: a visitor is a hash of the IP with a
  salt that changes every UTC day. Raw events are kept 30 days, then only daily totals.
- **Surveys:** every post-game survey answer with filters, totals and a CSV download. Answers can also be
  emailed to you (see below).
- **Feedback:** bugs and ideas from Settings > Feedback, and suggestions from the Roadmap screen's suggestion
  box. Filter by type, show done items, and mark one done once it is handled. Shows the newest 200.
- **Moderation:** the fair play queue (below), then: find an account, see its open games and feedback, ban or
  unban it (blocks sign-in, signs it out, drops its connections and seats), rename it (changes the username
  others see and the one it signs in with), end a stuck online room. Every action is written to the audit log
  shown on the same tab. "Saved games that failed to load" lists games the server kept aside on start, with the
  error and the command to put one back.
- **Errors:** crashes players hit, grouped. See below.

## Moderators
Admins can make any account a moderator: open the **Moderation** tab, open the player (queue or search) and press
**Make moderator**. **Remove moderator** takes it back. Both are in the audit log. A moderator sees **Moderation**
in the main menu and only the fair play part of that tab: no stats, surveys, errors, renames or room tools. The
server checks the role on every `/api/mod` call; everyone else gets a bare 403. Moderators can't act on admins,
on themselves or on other moderators; only an admin can act on a moderator.

## Fair play
**Reports.** After or during an online game against another account, a signed-in player can press **Report
<name>**, pick cheating, abuse or other, and add a note (300 characters). The server only takes a report about
the other account in a game the reporter sat in. One report per game, none about yourself or a guest, and at most
10 reports per player per day.

**Automatic flags.** Worked out from saved online games (the last 30 days, and only since the last dismissal).
Each flag says why it fired:

| Flag | Fires when |
|---|---|
| Upsets | 5+ ranked wins against players rated 200+ higher, winning 80%+ of those games |
| Fast moves | 3+ games with 30+ own moves, median move time under 2 s and very little variation |
| Rating jump | +200 rating in the last 7 days (rolled-back games don't count) |
| Abandons | 3+ games left until they expired |
| Reports | Reports from 3+ different players |
| Win trading | An account under 14 days old got 4+ ranked wins, and half or more of all its wins, from one opponent |
| Fed wins | Lost 4+ ranked games to one account under 14 days old |

The numbers are in `apps/server/src/conduct.ts`. Move times are counted on the server; nothing runs an engine.

**Queue.** Players with open reports or any flag, most reasons first. Open one to see its flags, reports (with
who sent them), recent games with **Watch** replay links, rating history and past actions. Actions, each needing a
reason that goes in the audit log:
- **Dismiss:** clears the current reports and flags. The player comes back only on new reports or new games
  that fire a flag.
- **Warn:** the player sees the reason in a notice the next time they open the game, once.
- **Mute chat:** no game chat and no direct messages. Optional days; empty means until lifted.
- **Ranked ban:** can't search Ranked; any room they sit in is casual. Optional days.
- **Full ban:** the same ban as above.
- **Roll back:** tick ranked games the player gained points in and press **Roll back picked games**. The player
  loses exactly what each game gave them and each opponent gets back what they lost there. A game can only be
  rolled back once. Ratings never go below 100.

## Reset my account
**Settings > Account > Reset my account** lets a signed-in player start over. They type `RESET` to confirm. It
deletes their profile (stats, match history, titles, motto), achievements, collection and other
progression (including the pigeon avatar), favorites and skin choices on the server, then clears the same
things in that browser (plus
replays and story runs) and reloads. Other devices are signed out, and other tabs in the same browser reload.
When the player signs in again on another device, that browser sees the newer reset and wipes its old local
copy before syncing, so nothing old comes back (local guest progress in that browser is wiped too).

It never touches ELO or rating history, moderation records (bans, warnings, flags, reports, audit log),
friends, messages, feedback or survey answers. Once every 30 days per account; each reset is saved in the
`account_reset` table with the list of stores it cleared, and printed in the server log.

Guests get **Clear data on this device**: the same local wipe, no server call. Their name and ELO stay.

**Adding a new kind of progress?** Register it so a reset clears it:
- Server: in `server.ts`, `accountResets.registerTable('your_table')` (rows keyed by `userId`), or
  `accountResets.register('name', userId => ...)` for anything else. Tables holding ELO or moderation records
  are refused (`PROTECTED_TABLES` in `apps/server/src/accountReset.ts`).
- Browser: `registerLocalResetKeys('name', ['your-storage-key'])` or `registerLocalReset` in
  `game/src/accountReset.ts`.

## Error reports
The game reports its own crashes to our server. No outside service, account or secret is involved.

What is caught: uncaught errors, unhandled promise rejections, React render crashes and bot worker crashes.
A render crash shows a "Something went wrong" screen with **Back to menu** instead of a blank page.

What a report holds: the error message and stack, the game version (`docs/versioning.md`), the screen, the
device type (phone, tablet or desktop) and window size, the match mode and the active modifier ids. For a
signed-in player the server adds the account id. Nothing else about the player is sent or stored.

Limits:
- The game sends each distinct error once per page load, at most 5 a minute and 20 per page load. Common
  browser noise (ResizeObserver, "Script error.", failed fetches) is skipped.
- The server takes at most 20 reports per client IP every 10 minutes (`POST /api/errors`). The IP is used for
  that count only and never stored.
- The server also takes at most 500 reports an hour in total, so a flood can't push real reports out.
- The server keeps the newest 5,000 reports for at most 30 days.
- A promise rejected with something that is not an error is reported by its type only, never its contents.

The **Errors** tab groups reports by message (numbers and quoted values masked) plus the top stack frame (line
numbers and build hashes removed), so one bug across builds is one group. Each group shows its count, accounts
hit, first and last seen, versions, devices, screens and a sample stack. **Mark resolved** hides a group; it
comes back by itself if the error happens again after that. The code is in `apps/server/src/errors.ts` and
`game/src/errorReport.ts`.

## Discord sign-in
Players can sign in with Discord, and a signed-in player can link Discord in **Settings > Account**. It uses
the team's existing Discord app (the bot "Cooper (PigeonChess Bot)", client id `1578264333786423429`). The
buttons stay hidden until both secrets below are set, and nothing else changes without them.

Owner steps (once):
1. Open the Discord Developer Portal (discord.com/developers/applications) and pick **Cooper (PigeonChess Bot)**.
2. Open **OAuth2**. Under **Redirects** press **Add Redirect** and paste exactly:
   `https://pigeon-chess-server.fly.dev/api/auth/callback/discord`
   Then press **Save Changes**.
3. On the same page, copy the **Client ID**. Press **Reset Secret** and copy the new **Client Secret**. This
   secret is not the bot token, so the bot keeps working.
4. From the repo root run, with the secret you copied:

```
fly secrets set -a pigeon-chess-server DISCORD_CLIENT_ID=1578264333786423429 DISCORD_CLIENT_SECRET='your-client-secret'
```

5. Fly restarts the server. Reload the game: **Settings > Account** now shows **Sign in with Discord**.

To turn it off: `fly secrets unset -a pigeon-chess-server DISCORD_CLIENT_ID DISCORD_CLIENT_SECRET`. Players who
signed up with Discord and set no password then can't sign in until it is back on.

How it works:
- The scope is `identify` only. Discord tells us the player's Discord id and username. No email, no servers.
- The Discord username is stored apart from the account and shown only to that player, in Settings. It is
  never the public name. A new account made with Discord gets the player's guest name if it is free, else
  `pigeon` and six digits.
- A player can unlink Discord only while the account has a password. A Discord-only account can add a
  password (and gets a recovery code) in Settings.
- A Discord account can belong to one game account. Bans apply the same way: a banned account can't sign in
  with Discord either.
- Each trip to Discord carries a secret kept in that browser tab. A sign-in code or "linked" message in a
  link someone else sent does nothing.
- If Discord sign-in loses its way (often a phone app's own browser), the player lands back on the game's
  Settings page (`GAME_SETTINGS_URL` in `fly.toml`) with a message.
- The code is in `apps/server/src/discord.ts`.

## Discord achievements feed
When a player unlocks a mega-rare achievement (except cards for features not announced yet, `UNANNOUNCED_ACHIEVEMENTS`) or reaches 1400, 1600, 1800 or 2000 ELO, the server can post a
short line to a Discord channel, for example `🕊️ **Gerald** reached 1800 ELO! (King of the Sky)`. It stays off
until the secret below is set.

Owner steps (once). The manager can create the `#achievements` channel with the team's bot; if not, make it
first (any text channel works).
1. Use Discord on a computer, in the desktop app or the browser site. The phone app can't copy webhook
   addresses.
2. Right-click the `#achievements` channel and choose **Edit Channel**.
3. Open **Integrations**, then **Webhooks**, then **New Webhook**. Name it, for example "Pigeon Chess".
4. Press **Copy Webhook URL**.
5. From the repo root run, with the address you copied:

```
fly secrets set -a pigeon-chess-server DISCORD_ACHIEVEMENTS_WEBHOOK='url'
```

6. Fly restarts the server. Players now see **Share big wins on Discord** in **Settings > Account**.

To turn it off: `fly secrets unset -a pigeon-chess-server DISCORD_ACHIEVEMENTS_WEBHOOK`. If the webhook address
ever leaks, delete the webhook in Discord and make a new one: anyone with the address can post to the channel.

How it works:
- Each player opts in with the Settings switch. It is off by default, because a post shows their game name.
- A post holds only the in-game name, the achievement and the dove emoji. Never an account id, email or link.
- Only server-checked achievements post, so nobody can fake one from a browser. Muted or banned players never
  post. Mentions are switched off, so a name like `@everyone` can't ping anyone.
- Limits: 3 posts per player per day and 20 per hour for the channel. Extra lines are dropped, not queued.
- If the secret is missing or is not a Discord webhook address, nothing is posted and the switch is hidden.
- The code is in `apps/server/src/achievementFeed.ts`.


## Turn alerts (web push)

Turn alerts tell a player's phone or computer "Opponent moved. Your turn." when it becomes their turn in an
online game and they are not in it. They need a VAPID key pair. Make one on your own computer, once:

```
npx web-push@3.6.7 generate-vapid-keys
```

It prints a public key and a private key. Then, from the repo root, with your own email:

```
fly secrets set -a pigeon-chess-server VAPID_PUBLIC_KEY='public key' VAPID_PRIVATE_KEY='private key' VAPID_SUBJECT='mailto:you@yourdomain.com'
```

Fly restarts the server. Players can now turn on **Turn alerts** in **Settings > Gameplay**.

- Keep the private key secret. Never put it in the repo. If it leaks, make a new pair and set both again; every
  player then turns the switch off and on once.
- Without the three secrets, turn alerts stay off and the switch says they are not available yet.
- Off by default. Signed-in players are asked once, when they leave an online game that is still going.
- At most one alert per game every 3 minutes. The alert never names the opponent, since lock screens are public.
- iPhone and iPad: only works in the app added to the Home Screen (iOS 16.4 or later). In a Safari tab the
  switch explains this.

## Email linking
A signed-in player can add a real email in **Settings > Account**. The server emails a link to confirm it.
The link opens the game, where the player presses **Confirm**. Opening the link alone changes nothing, so
mail scanners that follow links can't confirm an address. Until then the address does nothing. Once confirmed:
- **Forgot password?** gets a second path next to the recovery code: **Use my email instead** emails a reset
  link that works for 1 hour. The answer on screen is the same whether or not the account has an email.
- The player can turn on **Survey emails**. Only confirmed addresses with this on may ever get a survey email.
  Nothing sends survey emails yet.

It uses the same mailbox as survey answers: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASS` (see
"Survey answers by email" below; `SURVEY_EMAIL_TO` is not needed for this). Emails come from `SMTP_USER`.
Without those four secrets, Settings leaves the Email row out and everything else works.

Privacy and limits:
- The address is kept in its own table (`account_email`), never in the sign-in data, and shown only to the
  player. Admin and moderator screens never show it.
- Confirm links work for 24 hours, reset links for 1 hour, each once. A new address or link replaces the old.
- Links in emails always open `GAME_SETTINGS_URL` (`fly.toml`). The token is in the part after `#`, so it
  never reaches a server log.
- One confirmed address belongs to one account. Adding an address another account confirmed sends no mail
  and gives the same answer, so nobody learns which addresses are in use.
- Limits: 5 confirm emails an hour per account. Reset emails: 1 per 15 minutes and 3 a day per account,
  and 10 reset requests an hour per address. Someone who knows a username can use up that day's 3 reset
  emails; the player's recovery code still works.
- Addresses ending in `.invalid` (the placeholders every account gets) are never mailed.
- A mail failure goes to `fly logs` as `account email failed`; the player never sees it.
- The code is in `apps/server/src/accountEmail.ts`.

## Survey answers by email
The server can email every post-game survey answer to you, one email per answer, at most 30 an hour. The answers are still saved
and shown on the **Surveys** tab either way. Email is off until all five settings below are set. If any is
missing, the server skips email quietly. If the mail server refuses, the error goes to the server log and the
player never sees it.

| Fly secret | What it is |
|---|---|
| `SMTP_HOST` | Your mail provider's outgoing (SMTP) server |
| `SMTP_PORT` | `465` (TLS from the start) or `587` (STARTTLS) |
| `SMTP_USER` | The full mailbox address. Emails are sent from it. |
| `SMTP_PASS` | That mailbox's password (or an app password) |
| `SURVEY_EMAIL_TO` | Where the answers go. Can be the same mailbox. |

### GoDaddy mailbox
GoDaddy sells two kinds of mailbox. Check which one you have in GoDaddy under **Email & Office**.

**Professional Email (Webmail):** from the repo root run, with your own address and password:

```
fly secrets set -a pigeon-chess-server SMTP_HOST=smtpout.secureserver.net SMTP_PORT=465 SMTP_USER=you@yourdomain.com SMTP_PASS='your-mailbox-password' SURVEY_EMAIL_TO=you@yourdomain.com
```

**Microsoft 365 from GoDaddy (Outlook): not tested, and may not work.** Microsoft is retiring password sign-in
for SMTP, and GoDaddy often hides the setting that allows it. You can try the same command with
`SMTP_HOST=smtp.office365.com SMTP_PORT=587`. If `fly logs` shows `survey email failed` with an authentication
error, use a Professional Email mailbox or another provider's SMTP instead.

Keep the single quotes around the password so the shell does not change symbols in it. If the password itself
contains a `'`, change the password, or run `fly secrets import -a pigeon-chess-server` and paste the five
`NAME=value` lines, then press Ctrl+D. That also keeps the password out of your shell history. Fly restarts the
server with the new secrets. Fill in a survey after a game to test it; a failure shows in `fly logs` as
`survey email failed`.

Never put the password in the repo, in `fly.toml` or in a chat. To turn email off:
`fly secrets unset -a pigeon-chess-server SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS SURVEY_EMAIL_TO`.

## Discord role for linked players

Off until all three secrets are set. The steps are in `docs/status/TODO.md` (Waiting on you, step 9):

```
fly secrets set -a pigeon-chess-server DISCORD_BOT_TOKEN='token' DISCORD_GUILD_ID='server id' DISCORD_LINKED_ROLE_ID='role id'
```

How it works:
- It needs Discord sign-in on too (`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`), since the role goes to linked accounts.
- Every 5 minutes the server gives the role to each linked Discord account that lacks it, at most 20 per run. A player not in the server yet is tried again 6 hours later. After an unlink the role is taken back.
- It only adds or removes that one existing role. It never creates roles or channels and never posts.
- If Discord rate-limits the server, the run stops and the next one carries on.

To turn it off: `fly secrets unset -a pigeon-chess-server DISCORD_BOT_TOKEN DISCORD_GUILD_ID DISCORD_LINKED_ROLE_ID`. Roles already given stay; remove the role in Discord if you want it gone.
