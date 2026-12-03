import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { it } from 'vitest';
import '../src/modifiers/index';
import { modifierRegistry } from '../src/modifiers/registry';
import { TRINKETS } from '../src/collection/trinkets';
import { playBalanceGame, type BalanceBot, type BalanceOptions } from '../src/balance/harness';
import { harnessGameXp, runTrinketPair, score, trinketFlags, winRate, type PairedResult } from '../src/balance/trinkets';

/**
 * Trinket and Mastery balance run (docs/progression.md build plan 15).
 * TRINKET_PART: "trinkets" (each Trinket vs its base card) or "mastery"
 * (Mastery XP per game for every built card).
 * Settings: TRINKET_GAMES, TRINKET_DEPTH, TRINKET_CARD_DEPTH (card side only),
 * TRINKET_EAGER=1 (card side uses its ability whenever ready), TRINKET_BOT, TRINKET_PLIES, TRINKET_SEED, TRINKET_IDS (Trinket or card ids,
 * comma-separated), TRINKET_OUT (JSON path).
 */
it('runs the Trinket and Mastery balance harness', () => {
  const env = process.env;
  const options: BalanceOptions = {
    games: Number(env.TRINKET_GAMES ?? 100),
    maxPlies: Number(env.TRINKET_PLIES ?? 160),
    bot: (env.TRINKET_BOT ?? 'pigeon') as BalanceBot,
    depth: Number(env.TRINKET_DEPTH ?? 1),
    cardDepth: env.TRINKET_CARD_DEPTH ? Number(env.TRINKET_CARD_DEPTH) : undefined,
    seed: Number(env.TRINKET_SEED ?? 1000),
    eagerAbilities: env.TRINKET_EAGER === '1',
  };
  const part = env.TRINKET_PART ?? 'trinkets';
  const out = env.TRINKET_OUT ?? resolve(__dirname, `../../../docs/balance/${part}-d${options.depth}${options.eagerAbilities ? '-eager' : ''}.json`);
  mkdirSync(dirname(out), { recursive: true });
  const names = new Map([...modifierRegistry.getAll()].map(def => [def.id, def.name]));
  const pick = env.TRINKET_IDS?.split(',');

  if (part === 'trinkets') {
    const ids = pick ?? TRINKETS.map(t => t.id);
    const results: (PairedResult & { flags: string[] })[] = [];
    for (const id of ids) {
      const started = Date.now();
      const r = runTrinketPair(id, options);
      results.push({ ...r, flags: trinketFlags(r) });
      const pct = (n: number | null) => (n === null ? 'n/a' : `${Math.round(n * 100)}%`);
      process.stdout.write(`${id} ${names.get(r.card)}: base ${pct(winRate(r.base))} -> ${pct(winRate(r.with))}, score ${pct(score(r.base))} -> ${pct(score(r.with))}, changed ${r.changed}/${r.games}, uses ${r.base.abilityUses.toFixed(2)} -> ${r.with.abilityUses.toFixed(2)} (${Math.round((Date.now() - started) / 1000)}s)\n`);
      writeFileSync(out, JSON.stringify({ options, results }, null, 1));
    }
    return;
  }

  // Mastery: XP per game for each built card, from the card side.
  const ids = pick ?? [...modifierRegistry.getAll()].map(def => def.id).sort();
  const cards: Record<string, { name?: string; xp: number[]; wins: number; fired: number; abilityUses: number; abilityCaptures: number }> = {};
  for (const id of ids) {
    const row = { name: names.get(id), xp: [] as number[], wins: 0, fired: 0, abilityUses: 0, abilityCaptures: 0 };
    for (let n = 0; n < options.games!; n++) {
      const side = n % 2 === 0 ? 'white' : 'black';
      const game = playBalanceGame([id], side, options.seed! + n, options);
      row.xp.push(harnessGameXp(game, id, side));
      if (game.winner === side) row.wins++;
      if ((game.cardUse[id]?.events ?? 0) > 0) row.fired++;
      row.abilityUses += game.cardUse[id]?.abilityUses ?? 0;
      row.abilityCaptures += game.cardUse[id]?.abilityCaptures ?? 0;
    }
    cards[id] = row;
    const mean = row.xp.reduce((a, b) => a + b, 0) / row.xp.length;
    process.stdout.write(`${id} mean XP ${mean.toFixed(2)}\n`);
    writeFileSync(out, JSON.stringify({ options, cards }, null, 1));
  }
});
