import type { StoryLine } from '@pigeon-chess/game-core';

/** A stage direction, e.g. Margaret's "(bows back)": shown as a direction, not speech. */
export const isDirection = (text: string): boolean => text.trim().startsWith('(');

const SPEAKER_NAMES: Record<string, string> = { Plover: 'Coach Plover' };

/**
 * An event reply as scene lines, one per speaker (#345). Replies are written
 * as 'Viktor: "Line." Gerald: (does a thing)'; plain text is a direction.
 */
export function replyLines(id: string, reply: string): StoryLine[] {
  const starts = [...reply.matchAll(/(?:^|\s)([A-Z][a-z]+(?: [A-Z][a-z]+)?): (?=["“(])/g)];
  if (!starts.length) return [{ id, speaker: null, text: reply }];
  const out: StoryLine[] = [];
  if (starts[0].index! > 0) out.push({ id: `${id}.0`, speaker: null, text: reply.slice(0, starts[0].index).trim() });
  starts.forEach((m, i) => {
    const from = m.index! + m[0].length;
    const to = i + 1 < starts.length ? starts[i + 1].index! : reply.length;
    const speaker = SPEAKER_NAMES[m[1]] ?? m[1];
    const body = reply.slice(from, to).trim();
    const quoted = /^["“](.*?)["”]\s*(.*)$/.exec(body);
    if (quoted) {
      out.push({ id: `${id}.${i + 1}`, speaker, text: quoted[1] });
      if (quoted[2]) out.push({ id: `${id}.${i + 1}d`, speaker: null, text: quoted[2] });
    } else {
      out.push({ id: `${id}.${i + 1}`, speaker, text: body });
    }
  });
  return out;
}

