import { BLOC_DEFS, VOTERS, storyNpc, tower2Npc, tower3Npc, tower4Npc, tower5Npc, towerSettings, type TowerId } from '@pigeon-chess/game-core';

/** One credit: a role and who held it. `speaker` picks the portrait, if any. */
export interface Credit {
  role: string;
  name: string;
  speaker?: string;
}

export interface CreditSection {
  heading: string;
  credits: Credit[];
}

const tower = (n: TowerId) => `Tower ${n}, ${towerSettings(n).name}`;
const bossName = (npc: { name: string } | undefined, fallback: string) => npc?.name ?? fallback;

/**
 * The Tower 5 credits (tower-5.md section 11): shown once after the first Flock
 * win, after the epilogue, and any time after from the Story screen. Names come
 * from the story data (bosses, voters, Tower names), so they never drift from the game.
 */
export function creditsRoll(): CreditSection[] {
  return [
    {
      heading: 'Starring',
      credits: [
        { role: 'World Champion', name: 'Viktor Crumb', speaker: 'Viktor' },
        { role: "The Prodigy's pigeon", name: 'Margaret', speaker: 'Margaret' },
        { role: 'Interference Specialist', name: 'Gerald', speaker: 'Gerald' },
      ],
    },
    {
      heading: 'The Towers',
      credits: [
        { role: tower(1), name: bossName(storyNpc('npc:wren'), 'Wren'), speaker: 'Wren' },
        { role: tower(2), name: bossName(tower2Npc('npc:archivist'), 'The Archivist'), speaker: 'Archivist' },
        { role: tower(3), name: bossName(tower3Npc('npc:groundskeeper'), 'The Groundskeeper'), speaker: 'Groundskeeper' },
        { role: tower(4), name: bossName(tower4Npc('npc:diplomat'), 'The Diplomat'), speaker: 'Diplomat' },
        { role: tower(5), name: bossName(tower5Npc('npc:flock'), 'The Flock'), speaker: 'The Flock' },
      ],
    },
    {
      heading: 'The Flock',
      credits: VOTERS.map(v => ({
        role: v.bloc ? BLOC_DEFS[v.bloc].name : 'Abstains',
        name: v.name,
        speaker: v.name,
      })),
    },
    {
      heading: 'Also in the Sanctum',
      credits: [
        { role: 'Bread, by the bag', name: 'The bread seller', speaker: 'Bread seller' },
        { role: 'The Bread Stall, since 1974', name: 'Mrs. Dumpling', speaker: 'Mrs. Dumpling' },
        { role: 'Every other pigeon', name: 'Themselves', speaker: 'Pigeon' },
      ],
    },
    {
      heading: 'Made by',
      credits: [
        { role: 'Game', name: 'The Pigeon Chess team' },
        { role: 'Pixel portraits', name: 'Drawn with PixelLab and by hand' },
        { role: 'Sound', name: 'Effects from the Pigeon Chess prototype' },
        // Matches the Audio Credits line in Settings. Update both when real tracks arrive.
        { role: 'Music', name: 'Treasure Trove Tango (CC)' },
      ],
    },
  ];
}
