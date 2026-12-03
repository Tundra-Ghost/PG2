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

/**
 * Does `message` (source text of a string literal, opening quote removed) open with `title`?
 * A one-word title may start a plain sentence ("Seedlings on c3."); it may not be followed by
 * punctuation ("Berserk: ..."). A longer title may not start the message at all.
 */
function repeats(title: string, message: string): boolean {
  const body = message.replace(/^"/, '');
  if (body.startsWith(`\${${title}}`)) return true;
  if (!body.startsWith(title)) return false;
  return title.includes(' ') || /^[:.!"']/.test(body.slice(title.length)) || body.length === title.length;
}

describe('boss notice sources (#475)', () => {
  it('no notice message is written to start with its own title', () => {
    const bad: string[] = [];
    expect(Object.keys(SOURCES).length).toBeGreaterThan(50);
    for (const [file, text] of Object.entries(SOURCES)) {
      // event(state, TITLE, `${TITLE}...` or 'TITLE...)
      for (const m of text.matchAll(/event\(\w+, ([^,]+), [`'"](.{0,80})/g)) {
        const title = m[1].replace(/^['"`]|['"`]$/g, '');
        if (repeats(title, m[2])) bad.push(`${file}: ${m[0]}`);
      }
      // { title: 'X', message: ... } with every string in the message (a ternary has two).
      for (const m of text.matchAll(/title: (['"`])(.+?)\1,\s*message:([^\n]*(?:\n\s*[?:][^\n]*)*)/g)) {
        for (const lit of m[3].matchAll(/([`'"])((?:(?!\1).){0,80})/g)) if (repeats(m[2], lit[2])) bad.push(`${file}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('the scan catches the shapes that slipped through before', () => {
    expect(repeats('Berserk', 'Berserk: the rook captures again.')).toBe(true);
    expect(repeats("Margaret's Feather", "Margaret's Feather waves Gerald away.")).toBe(true);
    expect(repeats('Summer Growth', '"Summer Growth". Rows of 3.')).toBe(true);
    expect(repeats('def.name', '${def.name} ends.')).toBe(true);
    expect(repeats('Seedlings', 'Seedlings on c3. They grow next round.')).toBe(false);
  });
});
