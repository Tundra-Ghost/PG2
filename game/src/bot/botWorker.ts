/// <reference lib="webworker" />
import { pickBotMove, type BotReply, type BotRequest } from './protocol';

// GameState holds Maps, which structured clone copies as they are.
self.onmessage = (event: MessageEvent<BotRequest>) => {
  const { id, bot, color, state, depth } = event.data;
  const reply: BotReply = { id, move: pickBotMove(bot, state, color, depth) };
  self.postMessage(reply);
};
