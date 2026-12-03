import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState } from '../../engine/types';
import { getPigeonBotMove } from '../../engine/bot';
import { seededRandom } from '../../engine/prng';
import { resolveBossChoice } from '../../engine/bossChoice';
import { applyReplayAction, startReplayState } from '../../replay/replay';
import { storyBotMove } from '../botMove';
import { archivistCards, diplomatCards, flockCards, groundskeeperCards, prodigyCards } from './index';

/** Plays a boss game with simple bots and returns the end state. */
function play(name: string, cards: string[], seed: number, plies: number): GameState {
  let state = startReplayState(`${name}-${seed}`, seed, [], cards);
  const random = seededRandom(seed * 31 + 7);
  for (let i = 0; i < plies * 2 && state.status === 'active' && state.moveHistory.length < plies; i++) {
    const choice = resolveBossChoice(state);
    if (choice) {
      state = applyReplayAction(state, { t: 'bossChoice', choice })!;
      continue;
    }
    const move = state.turn === 'white'
      ? getPigeonBotMove(state, 'white', { depth: 1, timeBudgetMs: Infinity, random })
      : storyBotMove(state, 'black', { bot: 'pigeon', depth: 1 });
    if (!move) break;
    const next = applyReplayAction(state, { t: 'move', move });
    if (!next) break;
    state = next;
  }
  return state;
}

const BOSSES: [string, string[]][] = [
  ['prodigy', prodigyCards().map(p => p.id)],
  ['archivist', archivistCards().map(p => p.id)],
  ['groundskeeper', groundskeeperCards().map(p => p.id)],
  ['diplomat', diplomatCards().map(p => p.id)],
  ['flock', flockCards().map(p => p.id)],
];

describe('boss notices (#475)', () => {
  it.each(BOSSES)('%s never repeats the notice title at the start of its message', (name, cards) => {
    let seen = 0;
    for (const seed of [1, 2, 3]) {
      const state = play(name, cards, seed, 90);
      for (const e of state.eventHistory) {
        if (e.type !== 'modifier' || !e.title) continue;
        seen++;
        expect(e.message.startsWith(`${e.title}:`), `${e.title} / ${e.message}`).toBe(false);
        expect(e.message, e.title).not.toBe(`${e.title}.`);
      }
    }
    expect(seen).toBeGreaterThan(0);
  }, 60_000);
});

/** Every source file that can post a notice in a boss fight: the bosses and the cards and relics. */
const SOURCES = import.meta.glob(['./*.ts', '!./*.test.ts', '../../modifiers/**/*.ts', '!../../modifiers/**/*.test.ts'], { query: '?raw', import: 'default', eager: true });

describe('boss notice sources (#475)', () => {
  it('no notice message is written to start with its own title', () => {
    const bad: string[] = [];
    expect(Object.keys(SOURCES).length).toBeGreaterThan(50);
    for (const [file, text] of Object.entries(SOURCES)) {
      // event(state, TITLE, `${TITLE}...` or 'TITLE...)
      for (const m of text.matchAll(/event\(\w+, ([^,]+), [`'"](.{0,80})/g)) {
        const title = m[1].replace(/^['`]|['`]$/g, '');
        if (m[2].startsWith(`\${${title}}`) || m[2].startsWith(`${title}:`)) bad.push(`${file}: ${m[0]}`);
      }
      // { title: 'X', message: `X: ...` }
      for (const m of text.matchAll(/title: (['`])(.+?)\1,\s*message: [`'"](.{0,80})/g)) {
        if (m[3].startsWith(`${m[2]}:`) || m[3] === `${m[2]}.` || m[3].startsWith(`${m[2]}.'`)) bad.push(`${file}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
