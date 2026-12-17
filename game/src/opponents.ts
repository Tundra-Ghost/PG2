import egg from './assets/menu/egg.webp';
import chick from './assets/menu/chick.webp';
import pigeon from './assets/menu/pigeon.webp';
import magnus from './assets/menu/magnus.webp';

export type BotId = 'egg' | 'chick' | 'pigeon' | 'magnus';
export type OpponentId = BotId | `npc:${string}`;

export interface OpponentProfile {
  id: OpponentId;
  kind: 'bot' | 'npc';
  icon: string;
  /** Pixel art portrait; takes the place of the emoji icon. */
  sprite?: string;
  portraitSlotLabel: string;
  dialogueTheme: 'player' | 'chick' | 'measured' | 'grandmaster' | 'npc';
  name: string;
  tagline: string;
  description: string;
  difficulty: number;
  available: boolean;
  reactionPersonaId: string;
}

export type DialogueExpression = 'neutral' | 'shocked' | 'smug' | 'frustrated';

export const BOTS: OpponentProfile[] = [
  {
    id: 'egg',
    kind: 'bot',
    icon: '🥚',
    sprite: egg,
    portraitSlotLabel: 'Egg Portrait',
    dialogueTheme: 'chick',
    name: 'Egg',
    tagline: 'Mostly Random · Not Hatched Yet',
    description: 'Moves pieces about at random. Sometimes notices a free piece. Never sees a checkmate coming.',
    difficulty: 1,
    available: true,
    reactionPersonaId: 'chick',
  },
  {
    id: 'chick',
    kind: 'bot',
    icon: '🐣',
    sprite: chick,
    portraitSlotLabel: 'Chick Portrait',
    dialogueTheme: 'chick',
    name: 'Chick',
    tagline: 'Depth-1 · Material Evaluation',
    description: 'Grabs whatever looks tastiest, when it is paying attention. No plans. No remorse.',
    difficulty: 2,
    available: true,
    reactionPersonaId: 'chick',
  },
  {
    id: 'pigeon',
    kind: 'bot',
    icon: '🐦',
    sprite: pigeon,
    portraitSlotLabel: 'Pigeon Portrait',
    dialogueTheme: 'measured',
    name: 'Pigeon',
    tagline: 'Depth-3 · Positional Heuristics',
    description: 'Knows when to strut and when to scatter. Reads three moves ahead and steps around lava.',
    difficulty: 3,
    available: true,
    reactionPersonaId: 'measured',
  },
  {
    id: 'magnus',
    kind: 'bot',
    icon: '🦅',
    sprite: magnus,
    portraitSlotLabel: 'Magnus Portrait',
    dialogueTheme: 'grandmaster',
    name: 'Magnus Carl-seed',
    tagline: 'Deep Search · Sees Trades Through',
    description:
      'Refuses all bread that is not artisanal. Has never once looked surprised. Reads as far ahead as time allows and never stops in the middle of a trade.',
    difficulty: 4,
    available: true,
    reactionPersonaId: 'grandmaster',
  },
];

export function getBotProfile(botId: BotId | null): OpponentProfile | null {
  if (!botId) return null;
  return BOTS.find(bot => bot.id === botId) ?? null;
}
