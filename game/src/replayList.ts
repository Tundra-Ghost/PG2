import type { Color } from '@pigeon-chess/game-core';
import { ALL_MODIFIERS, TOWERS, type MatchRecord } from './gameCoreLite';
import { lastPlayedText } from './ongoingGames';
import { linkIdFor } from './replayLinks';
import { appBase } from './routes';

/** One row in the Replays list (#274). */
export interface ReplayRow {
  id: string;
  /** "vs Chick", or both names for a local game or a shared link. */
  title: string;
  /** Won, Lost or Draw for your seat; who won otherwise. */
  result: string;
  tone: 'won' | 'lost' | 'draw';
  /** "Online · 2 days ago · 31 moves". */
  meta: string;
  /** Card names, or null for standard chess. */
  modifiers: string | null;
  /** Every finished game can be shared by link (a bot or local one is sent to the server first). */
  shareable: boolean;
}

const KIND_LABEL = { bot: 'Bot', local: 'Local', online: 'Online' } as const;
const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');

function modifierName(id: string): string {
  return ALL_MODIFIERS.find(mod => mod.id === id)?.name ?? id;
}

export function replayRow(record: MatchRecord, now: number = Date.now()): ReplayRow {
  const seat = record.seat;
  const winner = record.winner;
  let result: string;
  let tone: ReplayRow['tone'];
  if (winner === 'draw' || winner === null) {
    result = 'Draw';
    tone = 'draw';
  } else if (seat) {
    result = winner === seat ? 'Won' : 'Lost';
    tone = winner === seat ? 'won' : 'lost';
  } else {
    result = `${record.players[winner]} won`;
    tone = 'draw';
  }
  // A game left until it expired: marked, so it never reads as a normal finish.
  if (record.status === 'abandoned') result = `${result} · Abandoned`;
  const title = seat ? `vs ${record.players[other(seat)]}` : `${record.players.white} vs ${record.players.black}`;
  const plies = record.actions.filter(action => action.t === 'move').length;
  const when = lastPlayedText(record.finishedAt, now);
  const meta = [KIND_LABEL[record.kind], when, `${plies} move${plies === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
  const ids = [...new Set([...record.modifiers.white, ...record.modifiers.black])];
  return {
    id: record.id,
    title,
    result,
    tone,
    meta,
    modifiers: ids.length > 0 ? ids.map(modifierName).join(', ') : null,
    shareable: true,
  };
}

/** A Story run's matches, shown as one entry in the Replays list. */
export interface ReplayRunGroup {
  runId: string;
  /** "Tower 2: The Clocktower". */
  title: string;
  /** Cleared, Run lost, or Not finished (a run still going, or one left in an event). */
  result: string;
  tone: ReplayRow['tone'];
  /** "3 floors · 2 days ago". */
  meta: string;
  /** The run's matches, lowest floor first. */
  matches: MatchRecord[];
  /** The newest match, so the run sorts among other replays. */
  finishedAt: string;
}

export type ReplayEntry = { t: 'match'; record: MatchRecord } | { t: 'run'; run: ReplayRunGroup };

/** The floor line for a match inside a run group: "Floor 3 · vs Brother Pip". */
export function runMatchTitle(record: MatchRecord): string {
  const row = replayRow(record);
  if (record.story?.boss) return `Boss · ${row.title}`;
  const floor = record.story?.floor;
  return floor && floor > 0 ? `Floor ${floor} · ${row.title}` : row.title;
}

/**
 * The Replays list with each Story run's matches in one group (README section 11),
 * newest first. Matches with no run tag (older saves, other modes) stay single rows.
 */
export function groupReplays(records: readonly MatchRecord[], now: number = Date.now()): ReplayEntry[] {
  const runs = new Map<string, MatchRecord[]>();
  const entries: ReplayEntry[] = [];
  for (const record of records) {
    const runId = record.story?.runId;
    if (!runId) {
      entries.push({ t: 'match', record });
      continue;
    }
    const list = runs.get(runId);
    if (list) list.push(record);
    else runs.set(runId, [record]);
  }
  for (const [runId, list] of runs) {
    // A drawn boss is played again on the same floor: keep the order they were played in.
    // A match with no floor (an older save) sorts by date only.
    const matches = [...list].sort((a, b) => {
      const fa = a.story!.floor;
      const fb = b.story!.floor;
      return (fa !== undefined && fb !== undefined ? fa - fb : 0) || a.finishedAt.localeCompare(b.finishedAt);
    });
    const tower = matches[0].story!.tower;
    const name = TOWERS[tower as keyof typeof TOWERS]?.name;
    const cleared = matches.some(m => m.story!.end === 'cleared');
    const lost = !cleared && matches.some(m => m.story!.end === 'lost');
    const finishedAt = matches.reduce((latest, m) => (m.finishedAt > latest ? m.finishedAt : latest), matches[0].finishedAt);
    const floors = new Set(matches.map(m => m.story!.floor ?? m.id)).size;
    entries.push({
      t: 'run',
      run: {
        runId,
        title: name ? `Tower ${tower}: ${name}` : `Tower ${tower}`,
        result: cleared ? 'Cleared' : lost ? 'Run lost' : 'Not finished',
        tone: cleared ? 'won' : lost ? 'lost' : 'draw',
        meta: [`${floors} floor${floors === 1 ? '' : 's'}`, lastPlayedText(finishedAt, now)].filter(Boolean).join(' · '),
        matches,
        finishedAt,
      },
    });
  }
  const at = (entry: ReplayEntry) => (entry.t === 'run' ? entry.run.finishedAt : entry.record.finishedAt);
  return entries.sort((a, b) => at(b).localeCompare(at(a)));
}

/** The link that opens a game's replay for anyone who has it. `id` is the server's replay id (an online game's own id). */
export function shareLink(record: MatchRecord, base: string, origin: string, id: string = record.id): string {
  return `${origin}${base}replay?id=${encodeURIComponent(id)}`;
}

/** The replay id in a shared link's address, or null. */
export function sharedReplayId(search: string): string | null {
  const id = new URLSearchParams(search).get('id');
  return id && /^[A-Za-z0-9_-]{8,40}$/.test(id) ? id : null;
}

export type ShareResult =
  | { done: 'shared' | 'copied' | 'failed' }
  /** The link was just made, and the share sheet refused the old tap: one more tap shares it. */
  | { done: 'again' }
  /** The server could not keep the game, so there is no link. */
  | { done: 'nolink'; reason: string };

/** What to tell the player after a share. */
export function shareNote(result: ShareResult): string {
  switch (result.done) {
    case 'copied':
      return 'Link copied. Anyone with it can watch this game.';
    case 'failed':
      return 'Could not share the link on this device.';
    case 'again':
      return 'The link is ready. Tap Share link again.';
    case 'nolink':
      return `No link yet: ${result.reason}`;
    default:
      return '';
  }
}

/**
 * Shares a game's replay link: the phone's share sheet, else the clipboard. A bot, local or
 * Story game is sent to the server first, so the link opens that replay for anyone.
 */
export async function shareReplay(record: MatchRecord): Promise<ShareResult> {
  const link = await linkIdFor(record);
  if (link.id === null) return { done: 'nolink', reason: link.reason };
  const url = shareLink(record, appBase(window.location.pathname), window.location.origin, link.id);
  const title = `${record.players.white} vs ${record.players.black}`;
  try {
    if (typeof navigator.share === 'function' && window.matchMedia?.('(pointer: coarse)').matches) {
      await navigator.share({ title: `Pigeon Chess replay: ${title}`, url });
      return { done: 'shared' };
    }
  } catch (error) {
    // Closing the share sheet is not a failure.
    if ((error as Error)?.name === 'AbortError') return { done: 'shared' };
    // The wait for the server used up the tap. The link is kept, so the next tap is instant.
    if ((error as Error)?.name === 'NotAllowedError' && link.fresh) return { done: 'again' };
  }
  try {
    await navigator.clipboard.writeText(url);
    return { done: 'copied' };
  } catch {
    return link.fresh ? { done: 'again' } : { done: 'failed' };
  }
}
