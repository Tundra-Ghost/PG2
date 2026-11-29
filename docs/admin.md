# Admin area

Only accounts listed in the server's `ADMIN_ACCOUNT_IDS` setting can open it. The server checks every
`/api/admin` request; everyone else gets a bare 403. The menu shows **Admin** only to those accounts.

## Make your account an admin
1. Sign in on the game. Open **Settings > Account** and copy the line **Account id** (it is case sensitive).
2. From the repo root run: `fly secrets set ADMIN_ACCOUNT_IDS=<your id> -a pigeon-chess-server`
   (several admins: comma separated, no spaces). Fly restarts the server with it.
3. Reload the game. **Admin** appears in the main menu.

Never commit an account id or email. To remove admins, set the secret again or `fly secrets unset ADMIN_ACCOUNT_IDS`.

## Tabs
- **Overview:** game and server versions (`docs/versioning.md`).
- **Stats:** accounts, and anonymous visitors per day. No IPs are stored: a visitor is a hash of the IP with a
  salt that changes every UTC day. Raw events are kept 30 days, then only daily totals.
- **Surveys:** every post-game survey answer with filters, totals and a CSV download. Answers can also be
  emailed to you (see below).
- **Moderation:** find an account, see its open games and feedback, ban or unban it (blocks sign-in, signs it
  out, drops its connections and seats), rename it (changes the username others see and the one it signs in
  with), end a stuck online room. Every action is written to the audit log shown on the same tab.
  Players can't report each other yet, so there is no report queue.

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
