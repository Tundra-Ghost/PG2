/// <reference lib="webworker" />
import { pickBossChoice, pickBotMove, type BossChoiceRequest, type BotReply, type BotRequest } from './protocol';

// GameState holds Maps, which structured clone copies as they are.
self.onmessage = (event: MessageEvent<BotRequest | BossChoiceRequest>) => {
  if ('kind' in event.data && event.data.kind === 'bossChoice') {
    const reply: BotReply = { id: event.data.id, move: null, choice: pickBossChoice(event.data.state) };
    self.postMessage(reply);
    return;
  }
  const { id, bot, color, state, depth, slip, story } = event.data as BotRequest;
  const reply: BotReply = { id, move: pickBotMove(bot, state, color, depth, slip, story) };
  self.postMessage(reply);
};
