import { parts } from './score';

export type Song = 'midnight' | 'echo';
export const opening = parts.map((part) => part.note);
const reverse = [...opening].reverse();
// Piano keys stay playable between attempts. Each new note checks whether
// the tail of the phrase has become an opening, with no timing requirement.
export function playKey(phrase: string[], note: string, graduated: boolean) {
  const heard = [...phrase, note];
  const motifs = graduated ? [opening, reverse] : [opening];
  const length = Math.min(heard.length, opening.length);
  for (let n = length; n >= 1; n--) {
    const tail = heard.slice(-n);
    const motif = motifs.find((line) => tail.every((key, i) => key === line[i]));
    if (motif) {
      return {
        phrase: tail,
        complete: n === opening.length,
        echo: motif === reverse,
      };
    }
  }
  return { phrase: [], complete: false, echo: false };
}
