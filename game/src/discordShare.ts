import type { Color } from '@pigeon-chess/game-core';
import { ALL_MODIFIERS, type MatchRecord } from './gameCoreLite';
import { DISCORD_INVITE_URL } from './community';
import { linkIdFor, knownLinkId } from './replayLinks';
import { replayRow, shareLink } from './replayList';

/**
 * The game's public address. Shared messages always use it, never the address this
 * copy happens to run at (a preview or test build), so no other host reaches Discord.
 */
export const SITE_ORIGIN = 'https://pigeonchess.app';
export const SITE_BASE = '/play/';

const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');

function cardNames(ids: string[]): string {
  return ids.length ? ids.map(id => ALL_MODIFIERS.find(mod => mod.id === id)?.name ?? id).join(', ') : 'no cards';
}

/** The parts of the final position that say how many moves were played. */
export interface FinalPosition {
  turn: Color;
  flags: { fullMoveNumber: number };
}

/**
 * Full moves played, as chess counts them: one by White and one by Black, so a 4-move
 * mate is 4, not 7. The final position knows best: it already handles Ctrl+Z, extra
 * turns and taken-over turns. Without one, half the recorded moves, rounded up.
 */
export function fullMovesPlayed(record: MatchRecord, final?: FinalPosition | null): number {
  if (final) return Math.max(0, final.flags.fullMoveNumber - (final.turn === 'white' ? 1 : 0));
  return Math.ceil(record.actions.filter(action => action.t === 'move').length / 2);
}

/**
 * A short message for Discord: the result, the cards each side drafted, and the replay link.
 * `linkId` is the server's replay id; without one (the server could not be reached) the
 * message says plainly that it links to the game, not the replay.
 */
export function discordMessage(record: MatchRecord, final?: FinalPosition | null, linkId: string | null = knownLinkId(record, null)): string {
  const row = replayRow(record);
  const full = fullMovesPlayed(record, final);
  const moves = `${full} move${full === 1 ? '' : 's'}`;
  const result = record.seat ? `${row.result} ${row.title}` : `${row.title}: ${row.result}`;
  const lines = [`**Pigeon Chess** | ${result} in ${moves}`];
  if (record.story) lines[0] += ` (Story, Tower ${record.story.tower})`;
  const sides: Color[] = record.seat ? [record.seat, other(record.seat)] : ['white', 'black'];
  const cards = sides.map(side => `${record.seat === side ? 'Me' : record.players[side]}: ${cardNames(record.modifiers[side])}`);
  lines.push(`Cards: ${cards.join(' | ')}`);
  lines.push(
    linkId
      ? `Watch the replay: ${shareLink(record, SITE_BASE, SITE_ORIGIN, linkId)}`
      : `Play Pigeon Chess: ${SITE_ORIGIN}${SITE_BASE}`,
  );
  return lines.join('\n');
}

/**
 * `nolink`, `nolink-copied`: sent without a replay link (offline, or the server would not keep the game).
 * `again`: the link is ready, tap again. `nolink-again`: no link could be made, tap again to share without one.
 */
export type DiscordShareResult = 'shared' | 'copied' | 'failed' | 'again' | 'nolink' | 'nolink-copied' | 'nolink-again';

/**
 * Shares a finished game to Discord. Phones get the share sheet (pick Discord there).
 * Elsewhere the message is copied and the Discord server opens in a new tab, ready to paste.
 * Call it straight from a tap, so the browser allows the new tab.
 */
export async function shareToDiscord(record: MatchRecord, final?: FinalPosition | null): Promise<DiscordShareResult> {
  // A bot, local or Story game goes to the server first, so the link opens its replay.
  const link = await linkIdFor(record);
  const text = discordMessage(record, final, link.id);
  const sent = (result: 'shared' | 'copied'): DiscordShareResult => (link.id !== null ? result : result === 'copied' ? 'nolink-copied' : 'nolink');
  const copy = () => navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('no clipboard'));
  if (typeof navigator.share === 'function' && window.matchMedia?.('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: 'Pigeon Chess', text });
      return sent('shared');
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error)?.name === 'AbortError') return sent('shared');
      // The wait for the server used up the tap. The answer is kept, so the next tap is instant.
      if ((error as Error)?.name === 'NotAllowedError' && link.waited) return link.id !== null ? 'again' : 'nolink-again';
      // The tap no longer counts after the wait, so no new tab here: only try to copy.
      return copy().then(
        () => sent('copied'),
        () => 'failed',
      );
    }
  }
  // After a wait on the server the tap is too old for a new tab (and, in some browsers, the
  // copy). The answer is kept, so the next tap copies and opens Discord at once.
  if (link.waited) return link.id !== null ? 'again' : 'nolink-again';
  // The copy starts while this page still has focus. The tab opens while the tap still
  // counts, so pop-up blockers allow it. Then the copy is awaited.
  const copied = copy();
  window.open(DISCORD_INVITE_URL, '_blank', 'noopener,noreferrer');
  try {
    await copied;
    return sent('copied');
  } catch {
    return 'failed';
  }
}

/** What to tell the player after a share. */
export function discordShareNote(result: DiscordShareResult): string {
  if (result === 'copied') return 'Message copied. Paste it in our Discord.';
  if (result === 'failed') return 'Could not copy the message on this device.';
  if (result === 'again') return 'The replay link is ready. Tap Share to Discord again.';
  if (result === 'nolink-again') return 'No replay link could be made. Tap Share to Discord again to share without one.';
  if (result === 'nolink') return 'Shared without a replay link.';
  if (result === 'nolink-copied') return 'Message copied without a replay link. Paste it in our Discord.';
  return '';
}
