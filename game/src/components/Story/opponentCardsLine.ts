import { isSharedDraftModifier } from '@pigeon-chess/game-core';

/**
 * The match node's line about the opponent's cards (#816). A pair takes "bring". Shared cards
 * work for both sides, so the match lists them under Shared effects, not under the opponent:
 * the line says so, so players know where to find them.
 */
export function opponentCardsLine(name: string, plural: boolean, ids: readonly string[], cardName: (id: string) => string): string {
  const verb = plural ? 'bring' : 'brings';
  if (!ids.length) return `${name} ${verb}: no cards.`;
  const shared = ids.filter(id => isSharedDraftModifier(id));
  const own = ids.filter(id => !isSharedDraftModifier(id));
  const list = (cards: readonly string[]) => cards.map(cardName).join(', ');
  const sharedNote = `${shared.length === 1 ? 'a shared card' : 'shared cards'}: ${shared.length === 1 ? 'it works' : 'they work'} for both sides`;
  if (!own.length) return `${name} ${verb}: ${list(shared)} (${sharedNote}).`;
  if (!shared.length) return `${name} ${verb}: ${list(own)}.`;
  return `${name} ${verb}: ${list(own)}; and ${list(shared)} (${sharedNote}).`;
}
