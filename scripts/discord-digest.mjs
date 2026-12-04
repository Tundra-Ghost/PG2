// Daily digest for the Discord #updates channel.
//
// Collects the player-facing changes merged to main since the last digest and posts
// one message with the date, the game's version and a short list of changes.
// The last posted commit is kept in the git tag `discord-digest-last`. Without the
// tag it looks back 24 hours.
//
// Env: DISCORD_UPDATES_WEBHOOK (secret). DRY_RUN=1 prints the message and changes nothing.
// Posts never link to or name GitHub (owner rule in CLAUDE.md).
// It never fails the job: every problem ends as a warning and exit 0.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildInfo } from './build-info.mjs';

export const TAG = 'discord-digest-last';
export const MAX_BULLETS = 10;
const MAX_TITLE = 120;

/** Titles that never reach players. */
const HOUSEKEEPING = /^(Status:|Docs:|Balance: partial|Merge (remote-tracking )?branch\b)/;
/** Secret features the owner keeps out of public posts until they launch. */
const SECRET = /\b(nukes?|tactical|kill ?streaks?)\b/i;
/** Files players never see: docs, tests, CI, markdown and this feed's own script. */
const NOT_PLAYER_FACING = /^docs\/|^scripts\/discord-digest|\.d\.mts$|^\.github\/|^\.claude\/|\.md$|(\.test|\.spec)\.[a-z]+$|(^|\/)(__tests__|tests?)\//;
/** Prefixes that read oddly to players. Others ("Story:", "2v1:") give useful context and stay. */
const DROP_PREFIX = /^(Art|Server|Client|Web|Game|Core|UI|CI|Build|Fix|Fixes|Chore|Feat|Refactor|Perf):\s*/i;

/** The title a player reads, or null for housekeeping. `files` is the list the commit changed. */
export function playerTitle(subject, body = '', files = []) {
  let title = subject.trim();
  // A merge commit's first line is "Merge pull request #N from ..."; the PR title is the next line.
  if (/^Merge pull request #/.test(title)) {
    title = body.split('\n').map(l => l.trim()).find(Boolean) ?? '';
  }
  if (!title || HOUSEKEEPING.test(title) || SECRET.test(title) || SECRET.test(body)) return null;
  if (files.length > 0 && files.every(f => NOT_PLAYER_FACING.test(f))) return null;
  title = title
    .replace(/\s*\((?:#\d+[,\s]*)+\)/g, '')
    .replace(/[\w.-]+\/[\w.-]+#\d+/g, '')
    .replace(/#\d+/g, '')
    .replace(/@[\w-]+/g, '')
    .replace(DROP_PREFIX, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!title) return null;
  if (title.length > MAX_TITLE) title = `${title.slice(0, MAX_TITLE - 1).trimEnd()}…`;
  return title[0].toUpperCase() + title.slice(1);
}

/** "4 Dec 2026" for a Date, in UTC. */
export function digestDate(date) {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** The message text, or null when there is nothing to post. `titles` is oldest first. */
export function buildDigest({ date, version, titles }) {
  const unique = [...new Set(titles)];
  if (unique.length === 0) return null;
  const shown = unique.slice(-MAX_BULLETS).reverse();
  const more = unique.length - shown.length;
  const lines = [`🐦 **Pigeon Chess update, ${digestDate(date)}**`, `Version ${version}`, ''];
  for (const t of shown) lines.push(`• ${t}`);
  if (more > 0) lines.push(`…and ${more} more ${more === 1 ? 'change' : 'changes'}.`);
  lines.push('', 'Your version is in Settings, Feedback tab.');
  return lines.join('\n');
}

/** The webhook body. Mentions are off so a title can never ping anyone. */
export function payload(content) {
  return { username: 'Pigeon Chess Updates', content, allowed_mentions: { parse: [] } };
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

function tryGit(...args) {
  try {
    return git(...args);
  } catch {
    return null;
  }
}

/** First-parent commits on HEAD since the last digest, oldest first. */
function newCommits() {
  const last = tryGit('rev-parse', '--verify', '--quiet', `refs/tags/${TAG}^{commit}`);
  const onMain = last && tryGit('merge-base', '--is-ancestor', last, 'HEAD') !== null;
  const range = onMain ? [`${last}..HEAD`] : ['--since=24 hours ago', 'HEAD'];
  console.log(onMain ? `Changes since the last digest (${last.slice(0, 7)}).` : 'No digest tag. Using the last 24 hours.');
  const out = git('log', '--first-parent', '--reverse', '--format=%H', ...range);
  return out ? out.split('\n') : [];
}

function commitTitle(sha) {
  const subject = git('log', '-1', '--format=%s', sha);
  const body = git('log', '-1', '--format=%b', sha);
  const files = (tryGit('diff', '--name-only', `${sha}^1`, sha) ?? '').split('\n').filter(Boolean);
  return playerTitle(subject, body, files);
}

function moveTag() {
  if (tryGit('tag', '-f', TAG, 'HEAD') === null || tryGit('push', '-f', 'origin', `refs/tags/${TAG}`) === null) {
    console.log(`::warning::Could not move the ${TAG} tag. The next digest uses the last 24 hours and may repeat some changes.`);
    return;
  }
  console.log(`Moved ${TAG} to HEAD.`);
}

async function main() {
  const dry = !!process.env.DRY_RUN;
  const webhook = process.env.DISCORD_UPDATES_WEBHOOK;
  if (!webhook && !dry) {
    console.log('No DISCORD_UPDATES_WEBHOOK secret set. Skipping.');
    return;
  }
  const titles = newCommits().map(commitTitle).filter(t => t !== null);
  // The 03:00 UTC run is about the day before, so date it 4 hours back.
  const content = buildDigest({ date: new Date(Date.now() - 4 * 3600_000), version: buildInfo().version, titles });
  if (!content) {
    console.log('Nothing player-facing changed. Posting nothing.');
    if (!dry) moveTag();
    return;
  }
  if (dry) {
    console.log(content);
    return;
  }
  let code = 'no answer';
  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload(content)),
      signal: AbortSignal.timeout(20_000),
    });
    code = String(res.status);
  } catch (e) {
    code = e instanceof Error ? e.message : String(e);
  }
  console.log(`Discord answered ${code}.`);
  if (/^2\d\d$/.test(code)) moveTag();
  else console.log(`::warning::Discord digest was not posted (${code}). The next run will try again.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(e => {
    // A Discord or git hiccup should not turn anything red.
    console.log(`::warning::Discord digest failed: ${e instanceof Error ? e.message : e}`);
  });
}
