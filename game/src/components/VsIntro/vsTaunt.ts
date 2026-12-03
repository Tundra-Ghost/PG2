import { STORY_MATCH_LINES } from '@pigeon-chess/game-core';

/** What each story opponent says before the first move, in their own voice. */
const INTRO_TAUNTS: Record<string, readonly string[]> = {
  'npc:toby': ['My dinosaur is hungry.', 'Rawr. That means good luck.'],
  'npc:twins': ['Priya: We have a plan.', 'Pim: Two plans, actually.'],
  'npc:bartholomew': ['I have my clipboard ready.', 'Everything you do goes in the report.'],
  'npc:daisy': ['My pieces are going to dance!', 'Twirl first, then chess.'],
  'npc:oliver': ['I read the whole book last night.', 'Page one. "Be nice to your opponent."'],
  'npc:coach-plover': ['Shoulders down, Viktor. Let’s begin.', 'Play your game. I’ll be watching.'],
  'npc:street-pigeon': ['Coo.', '(stares at your King) Coo.'],
  'npc:wren': ['Margaret is watching. She is on my side.', 'I made up a new rule. You will see.'],
};

/** The story opponent's line for the vs-screen, picked by the match seed. */
export function storyTaunt(npcId: string, seed: number): string | null {
  const id = npcId.startsWith('npc:') ? npcId : `npc:${npcId}`;
  const pool = INTRO_TAUNTS[id] ?? STORY_MATCH_LINES[id]?.took ?? [];
  return pool.length ? pool[Math.abs(Math.trunc(seed)) % pool.length] : null;
}
