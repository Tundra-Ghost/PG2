import { cells, width, square, type Passage, type Tide, type Kind } from './channel';
import { closing } from './lifeline';

export const shape: Record<Kind, string> = {
  rook: 'Slides along a row or column.',
  bishop: 'Slides along diagonals.',
  knight: 'Jumps two squares, then one sideways.',
};
export function verdict(p: Passage) {
  const { next, spill } = p;
  if (spill.length) return 'Over the edge at ' + spill.map(square).join(' and ') + '.';
  if (next.end === 'swept') return 'The current took your last helper on dry stone.';
  if (next.end === 'trapped') return 'The rag blocked your last move.';
  if (next.end === 'done') return 'All ' + next.total + ' birds safe.';
  return '';
}
export function result(p: Passage) {
  const list = [];
  const { wash, swept } = p;
  const capture = p.catch;
  const n = wash.length + capture.length;
  if (n > 1) list.push(n + ' rescues · ' + capture.length + ' caught on the tide');
  else if (n)
    list.push(capture.length ? 'Intercept at ' + square(capture[0]) : 'Rescue at ' + square(wash[0]));
  if (p.dry) list.push('Dry hit · pawn returns upstream');
  for (const h of swept) list.push('Lose ' + h.kind + ' on ' + square(h.at));
  if (p.next.end && p.next.end !== 'done') list.push(verdict(p));
  if (!list.length) return 'Drift · pawns slide down one';
  return list.join(' · ');
}

export function warning(t: Tide) {
  const soon = t.coats.filter((c) => c.at >= cells - width);
  if (soon.length)
    return 'Last chance · ' + soon.map((c) => square(c.at)).join(', ') + ' going over the edge.';
  const threatened = t.helpers.find(
    (h) =>
      !t.steam.includes(h.at) &&
      (t.coats.some((c) => c.at + width === h.at) ||
        t.waiting.some((c) => c.at === h.at && c.due <= t.turn + 1)),
  );
  if (threatened)
    return 'Move your ' + threatened.kind + ' or clear the pawn above ' + square(threatened.at) + '.';
  const urgent = t.coats.filter((c) => !closing(t, c.at));
  if (urgent.length) return square(urgent[0].at) + ' is past the steam. A dry hit sends it back up.';
  const closingNow = t.coats.filter((c) => closing(t, c.at) === 1);
  if (closingNow.length)
    return 'Catch ' + closingNow.map((c) => square(c.at)).join(', ') + ' now before the steam runs out.';
  return '';
}
export function describe(t: Tide, at: number, p?: Passage) {
  const h = t.helpers.find((u) => u.at === at);
  const pawn = t.coats.find((c) => c.at === at);
  const squareKind = h
    ? 'Your ' + h.kind
    : pawn
      ? 'Pawn' + (pawn.ink ? ', returned' : '')
      : t.rags.includes(at)
        ? 'Rag blocks this turn'
        : 'Open';
  const ground = t.steam.includes(at) ? 'Steam' : 'Dry';
  const info = p
    ? result(p)
    : pawn
      ? pawn.at >= cells - width
        ? 'Going over the edge'
        : 'Drifts to ' + square(at + width)
      : h
        ? shape[h.kind]
        : '';
  return [square(at), squareKind, ground, info].filter(Boolean).join(' · ');
}
