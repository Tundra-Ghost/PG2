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
