import { isSharedDraftModifier } from '@pigeon-chess/game-core';

/**
 * Short captions under Tower map nodes, so a node fits in one or two lines at
 * 360 px wide. The full words stay in each node's aria-label and in the node's
 * tap sheet (StoryScreen).
 */

/** An opponent's name on the map: the short name, or the name before its title ("Ambrose Quill, Notary Public" is "Ambrose Quill"). */
export function captionName(npc: { name: string; short?: string }): string {
  if (npc.short) return npc.short;
  const comma = npc.name.indexOf(', ');
  return comma > 0 ? npc.name.slice(0, comma) : npc.name;
}

/** A Masked node's line: "+15 Feathers" while hidden (its name already says Masked), "Masked +15" once shown. */
export function maskCaption(hidden: boolean): string {
  return hidden ? '+15 Feathers' : 'Masked +15';
}

/** An Overgrown node's gain: the extra card's name when the map may show it, else "+1 board card". */
export function overgrownCaption(extraName: string | null): string {
  return extraName ? `+ ${extraName}` : '+1 board card';
}

/**
 * Words on the map never break in the middle (the CSS keeps them whole). A
 * label with a long single word ("Cloakroom", "Bandersnatch") shrinks a little
 * instead, so the word fits its node at 360 px. `budget`: the longest word, in
 * letters, that fits at full size.
 */
export function fitWords(text: string | null | undefined, budget = 8, min = 0.7): { fontSize: string } | undefined {
  const longest = Math.max(0, ...(text ?? '').split(/[\s-]+/).map(w => w.length));
  if (longest <= budget) return undefined;
  return { fontSize: `${Math.max(min, budget / longest).toFixed(2)}em` };
}

/**
 * An opponent's cards on the map (#816). A shared card works for both sides, so the match lists
 * it under Shared effects, not under the opponent: the map marks it "(shared)".
 */
export function npcCardNames(ids: readonly string[], cardName: (id: string) => string): string {
  // A boss's own rules card (`BOSS-…`) is its fight, not a card to read on the map: never its raw id.
  return ids.filter(id => !id.startsWith('BOSS-')).map(id => (isSharedDraftModifier(id) ? `${cardName(id)} (shared)` : cardName(id))).join(', ');
}
