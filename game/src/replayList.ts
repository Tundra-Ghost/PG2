import type { Color } from '@pigeon-chess/game-core';
import { ALL_MODIFIERS, type MatchRecord } from './gameCoreLite';
import { lastPlayedText } from './ongoingGames';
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
  /** Online games can be shared by link. */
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
    shareable: record.kind === 'online',
  };
}

/** The link that opens an online game's replay for anyone who has it. */
export function shareLink(record: MatchRecord, base: string, origin: string): string {
  return `${origin}${base}replay?id=${encodeURIComponent(record.id)}`;
}

/** The replay id in a shared link's address, or null. */
export function sharedReplayId(search: string): string | null {
  const id = new URLSearchParams(search).get('id');
  return id && /^[A-Za-z0-9_-]{8,40}$/.test(id) ? id : null;
}

/** Shares an online game's replay link: the phone's share sheet, else the clipboard. */
export async function shareReplay(record: MatchRecord): Promise<'shared' | 'copied' | 'failed'> {
  const url = shareLink(record, appBase(window.location.pathname), window.location.origin);
  const title = `${record.players.white} vs ${record.players.black}`;
  try {
    if (typeof navigator.share === 'function' && window.matchMedia?.('(pointer: coarse)').matches) {
      await navigator.share({ title: `Pigeon Chess replay: ${title}`, url });
      return 'shared';
    }
  } catch (error) {
    // Closing the share sheet is not a failure.
    if ((error as Error)?.name === 'AbortError') return 'shared';
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
