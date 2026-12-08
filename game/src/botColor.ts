/** Your side against a bot: White, Black, or a coin toss at the start of each game. White is the default. */
export type BotColorChoice = 'white' | 'black' | 'random';

export const BOT_COLOR_CHOICES: readonly { id: BotColorChoice; label: string }[] = [
  { id: 'white', label: 'White' },
  { id: 'black', label: 'Black' },
  { id: 'random', label: 'Random' },
];

export function parseBotColor(raw: unknown): BotColorChoice {
  return raw === 'black' || raw === 'random' ? raw : 'white';
}

/** The side you play this game. Random tosses a coin. */
export function resolveBotColor(choice: BotColorChoice, random: () => number = Math.random): 'white' | 'black' {
  if (choice === 'random') return random() < 0.5 ? 'white' : 'black';
  return choice;
}
