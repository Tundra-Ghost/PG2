import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { it } from 'vitest';
import '../src/modifiers/index';
import { modifierRegistry } from '../src/modifiers/registry';
import { ALL_MODIFIERS } from '../src/modifiers/data';
import { playBalanceGame, type BalanceOptions } from '../src/balance/harness';
import { QUIRK_VARIANTS, installVariant } from './launch-quirks';

/**
 * Launch-set balance run (docs/design/modifier-upgrades.md): the 6 launch
 * cards at depth 2, and their Quirks as harness-only variants.
 * Settings: LAUNCH_CARD (one card id), LAUNCH_VARIANT (a key of
 * QUIRK_VARIANTS[card], default "base"), LAUNCH_COST (test cost),
 * LAUNCH_GAMES, LAUNCH_SEED, LAUNCH_DEPTH, LAUNCH_PLIES, LAUNCH_EAGER=1,
 * LAUNCH_OUT (JSON path), LAUNCH_SPEND=1 (a curse's points buy random
 * legal cards, see spendGrantedPoints), LAUNCH_RELICS (comma-separated relic
 * or built Quirk ids for the card side, e.g. quirk:mines_flag_it),
 * LAUNCH_QUIRK_BOT=1 (the card side uses its Quirk choices, balance/quirkBot.ts).
 * The card side alternates (even seed = White).
 */
it('runs the launch-set balance harness', () => {
  const env = process.env;
  const card = env.LAUNCH_CARD ?? 'MOD-A002';
  const variant = env.LAUNCH_VARIANT ?? 'base';
  const options: BalanceOptions = {
    games: Number(env.LAUNCH_GAMES ?? 80),
    maxPlies: Number(env.LAUNCH_PLIES ?? 160),
    bot: 'pigeon',
    depth: Number(env.LAUNCH_DEPTH ?? 2),
    seed: Number(env.LAUNCH_SEED ?? 6000),
    eagerAbilities: env.LAUNCH_EAGER === '1',
    spendGrantedPoints: env.LAUNCH_SPEND === '1',
    quirkBot: env.LAUNCH_QUIRK_BOT === '1',
    ...(env.LAUNCH_RELICS ? { relics: env.LAUNCH_RELICS.split(',') } : {}),
  };
  if (variant !== 'base') {
    if (!QUIRK_VARIANTS[card]?.[variant]) throw new Error(`No variant ${variant} for ${card}`);
    installVariant(card, variant);
  }
  const entry = ALL_MODIFIERS.find(m => m.id === card);
  if (env.LAUNCH_COST && entry) entry.cost = Number(env.LAUNCH_COST);
  const row = {
    id: card,
    name: modifierRegistry.get(card)?.name,
    variant,
    cost: entry?.cost ?? 0,
    games: options.games!,
    seed: options.seed!,
    depth: options.depth!,
    eager: options.eagerAbilities ?? false,
    spend: options.spendGrantedPoints ?? false,
    relics: options.relics ?? [],
    quirkBot: options.quirkBot ?? false,
    quirkUses: 0,
    bought: {} as Record<string, number>,
    white: { w: 0, l: 0, d: 0 },
    black: { w: 0, l: 0, d: 0 },
    uses: 0,
    events: 0,
    capped: 0,
    skipped: 0,
    plies: 0,
    results: [] as string[],
  };
  for (let n = 0; n < options.games!; n++) {
    const side = (options.seed! + n) % 2 === 0 ? 'white' : 'black';
    const game = playBalanceGame([card], side, options.seed! + n, options);
    const tally = row[side];
    const r = game.winner === side ? 'w' : game.winner ? 'l' : 'd';
    tally[r]++;
    row.results.push(r);
    row.uses += game.cardUse[card]?.abilityUses ?? 0;
    row.events += game.cardUse[card]?.events ?? 0;
    row.quirkUses += game.quirkUses;
    for (const id of game.drafted.slice(1)) row.bought[id] = (row.bought[id] ?? 0) + 1;
    if (game.capped) row.capped++;
    row.skipped += game.skipped;
    row.plies += game.plies;
  }
  const out = env.LAUNCH_OUT ?? resolve(__dirname, `../../../docs/balance/launch/${card}-${variant}-${options.seed}.json`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(row, null, 1));
  const w = row.white.w + row.black.w;
  const l = row.white.l + row.black.l;
  process.stdout.write(`${card} ${variant} cost ${row.cost} seed ${options.seed}: ${w}-${l}-${options.games! - w - l} (${Math.round((100 * w) / Math.max(1, w + l))}%)\n`);
});
