import {
  madness,
  storyLineText,
  storyNpc,
  tower2Npc,
  tower3Npc,
  tower4Npc,
  tower5Npc,
  type StoryLine,
  type StoryNpc,
} from '@pigeon-chess/game-core';

/** Any Tower's opponent by id. */
export const anyNpc = (id: string): StoryNpc | undefined => storyNpc(id) ?? tower2Npc(id) ?? tower3Npc(id) ?? tower4Npc(id) ?? tower5Npc(id);

/**
 * What the opponent says after a Story match (their onLose when Viktor wins,
 * their onWin when he loses; nothing on a draw), as shown with these settings:
 * 51+ lines only at Madness 51 or more, and Tower 5 subtitles when on.
 */
export function closingLines(npcId: string, result: 'win' | 'loss' | 'draw', playerCards: readonly string[], subtitles: boolean): StoryLine[] {
  const npc = anyNpc(npcId);
  const lines = result === 'win' ? npc?.onLose : result === 'loss' ? npc?.onWin : undefined;
  const mad = madness(playerCards);
  return (lines ?? []).flatMap(l => {
    if (l.variant === '51+' && mad < 51) return [];
    const text = storyLineText(l, subtitles);
    return text === null ? [] : [{ ...l, text }];
  });
}
