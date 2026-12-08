import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import '../src/story/house';
import type { Color, GameState, Piece } from '../src/engine/types';
import { chessEngine } from '../src/engine/ChessEngine';
import { getPigeonBotMove, listBotMoves } from '../src/engine/bot';
import { seededRandom } from '../src/engine/prng';
import { isSquareAttacked } from '../src/engine/moveGenerator';
import { pieceValue } from '../src/engine/pieceValue';
import { applyBossChoice, resolveBossChoice, resolvePlayerChoice } from '../src/engine/bossChoice';
import { MATCH_BOONS } from '../src/engine/boons';
import { MATCH_NAPKINS, napkinBlocker, playMatchNapkin, withNapkins } from '../src/engine/napkins';
import { startReplayState } from '../src/replay/replay';
import { modifierRegistry } from '../src/modifiers/registry';
import { botPayoffMove, storyBotMove } from '../src/story/botMove';
import { matchWinner } from '../src/replay/record';
import { newSession, NPC_QUIRK_RULES, recordContext, type RunRecord, type RunSession } from '../src/story/session';
import { storyMatchSetup, storyStreakRules, type StoryMatchSetup } from '../src/story/verify';
import { mapRules, type MapNode } from '../src/story/map';
import { BOSS_HOUSE_RULES, ELITE_HOUSE_RULES, GATEKEEPER_HOUSE_RULES } from '../src/story/houseRules';
import { HOUSE_RULE_IDS } from '../src/story/shopIds';
import { getHouseState } from '../src/story/house/framework';
import type { TowerId } from '../src/story/towers';
import { currentRules, type RulesVersions } from '../src/engine/rulesVersions';
import { quirkChoicesNeeded, withQuirkChoice } from '../src/engine/quirkChoices';
import { CLOAK_QUIRKS } from '../src/modifiers/definitions/invisibility-cloak';
import { tailorsChoicePick } from '../src/balance/quirkBot';

/**
 * House Rule balance run (docs/design/story-run-shop.md section 7, item 16;
 * section 5 guard rails 3 and 4). For one Tower, plays the Tower's Elite Tough
 * Matches, its gatekeeper and its boss, each with and without House Rules.
 *
 * Viktor is the decent-player proxy used by the boss runs (Pigeon depth 2,
 * 5% random moves) with the typical shop preset: two match Boons (Picnic
 * Blanket and Pawn Helmet on his e-pawn; never in boss fights, section 1.2) and
 * one match Napkin a match (Umbrella, played on his most valuable attacked
 * piece; section 3.3). Like a player, he takes the capture-streak payoff when
 * he earns it. His loadout is empty, as in the boss runs. Opponents
 * play with their own Story bot settings.
 *
 * Settings (environment): HOUSE_TOWER (1 to 5), HOUSE_GAMES (per row), HOUSE_SEED,
 * HOUSE_PLIES (cap, counted a draw), HOUSE_ROWS (comma list of row names to run),
 * HOUSE_NPC (comma list of npc:<id>:<match|tough>, extra named-opponent rows; from Tower 2, even games Viktor is White),
 * HOUSE_OUT (JSON lines). Off unless set: HOUSE_CARD_RULES plays every row on older
 * card rules (`MOD-E012=1`, engine/rulesVersions.ts), HOUSE_SWAP_CARD swaps one of the
 * opponent's cards for another (`MOD-E012=MOD-C010`) or drops it (`MOD-E011=`), and
 * HOUSE_NPC_SLIP tries another slip rate for every opponent (tuning), and
 * HOUSE_NPC_QUIRK gives every opponent this Quirk instead of its own (`none`: no Quirk;
 * a start choice is made as the bot makes it).
 * "House Rule effects" counts uses: a timed rule or ability used (an announced
 * effect that cannot happen counts too), a Graft hedge or Perennial sapling grown.
 * Standing rules (Diplomatic Immunity, No Tricks) have none, so read their feed
 * lines instead. Run:
 *   HOUSE_TOWER=2 HOUSE_OUT=/tmp/h2.jsonl pnpm --filter @pigeon-chess/game-core balance:house
 */

const H = HOUSE_RULE_IDS;
const GATEKEEPERS: Record<number, string> = { 2: 'npc:reginald-beak', 3: 'npc:hedge-maze-pigeon', 4: 'npc:reflection', 5: 'npc:magnus' };
const GATE_FLOOR = 8;
/** Tower 5 picks opponents by real map node ids, so its Tough rows name a Tough pigeon by game (tower5Npcs TOUGH_POOL). */
const T5_TOUGH = ['npc:sid', 'npc:margaret-sanctum'];
/**
 * Magnus with no time limit searches 6 deep (minutes a game). Live he gets 2.5 s a move,
 * which reached depth 5 (sometimes 4) on the build machine and less on a phone.
 * HOUSE_MAGNUS_DEPTH pins his depth (default 4) so a row finishes in time.
 * HOUSE_MAGNUS_SLIP tries another slip rate for him (tuning).
 */
const MAGNUS_DEPTH = Number(process.env.HOUSE_MAGNUS_DEPTH ?? 4);

interface Row {
  name: string;
  kind: 'elite' | 'gate' | 'boss' | 'npc';
  /** npc rows: the named opponent, its node type, and whether it brings its fixed Quirk (RunRecord.npcQuirks). */
  npc?: { id: string; type: 'match' | 'tough'; quirk: boolean };
  /** The rule this row is about, or null for the row without House Rules. */
  rule: string | null;
  /** False for the boss row without the typical shop (no Match Napkin): guard rail 3. */
  shop?: boolean;
}

function rows(tower: TowerId): Row[] {
  const out: Row[] = [{ name: 'tough-none', kind: 'elite', rule: null }];
  for (const rule of ELITE_HOUSE_RULES[tower]) out.push({ name: `elite-${rule.replace('house:', '')}`, kind: 'elite', rule });
  if (GATEKEEPERS[tower]) {
    out.push({ name: 'gate-none', kind: 'gate', rule: null });
    out.push({ name: `gate-${GATEKEEPER_HOUSE_RULES[GATEKEEPERS[tower]].replace('house:', '')}`, kind: 'gate', rule: GATEKEEPER_HOUSE_RULES[GATEKEEPERS[tower]] });
  }
  // Named opponents with a fixed Quirk (modifier-upgrades.md section 4), each with and without it, no House Rule.
  for (const [id, type] of NPC_QUIRK_ROWS[tower] ?? []) {
    const short = id.replace('npc:', '');
    out.push({ name: `npc-${short}-base`, kind: 'npc', rule: null, npc: { id, type, quirk: false } });
    out.push({ name: `npc-${short}-quirk`, kind: 'npc', rule: null, npc: { id, type, quirk: true } });
  }
  // HOUSE_NPC=npc:reflet-twins:match,...: any named opponent, without Quirk or House Rule (colour alternates by game).
  for (const entry of (process.env.HOUSE_NPC ?? '').split(',').filter(Boolean)) {
    const [prefix, short, type = 'match'] = entry.split(':');
    if (prefix !== 'npc' || !short || (type !== 'match' && type !== 'tough')) throw new Error(`HOUSE_NPC entry "${entry}": write npc:<id>:<match|tough>`);
    const name = `npc-${short}-base`;
    if (out.some(row => row.name === name)) continue;
    out.push({ name, kind: 'npc', rule: null, npc: { id: `npc:${short}`, type, quirk: false } });
  }
  out.push({ name: 'boss-none', kind: 'boss', rule: null });
  out.push({ name: 'boss-house', kind: 'boss', rule: BOSS_HOUSE_RULES[tower].join('+') });
  out.push({ name: 'boss-house-noshop', kind: 'boss', rule: BOSS_HOUSE_RULES[tower].join('+'), shop: false });
  return out;
}

const implemented = modifierRegistry.getAll().map(def => def.id);

/** The named opponents that carry a fixed Quirk, by Tower, with their node type. */
const NPC_QUIRK_ROWS: Partial<Record<TowerId, [string, 'match' | 'tough'][]>> = {
  3: [['npc:mortimer-mole', 'tough']],
  5: [['npc:sid', 'tough'], ['npc:geraldine', 'match']],
};

/** The match a row plays for game `g`: built through the real run setup (storyMatchSetup). */
function setupFor(tower: TowerId, row: Row, g: number): StoryMatchSetup | null {
  const seed = 5000 + g;
  const record: RunRecord = {
    version: 3, id: `house-${tower}-${g}`, tower, seed, teachingMap: false, bonuses: {}, implemented,
    boonPool: [], napkinPool: [], housePool: row.rule ? Object.values(H) : [], actions: [],
    ...(row.npc?.quirk ? { npcQuirks: NPC_QUIRK_RULES } : {}),
  };
  const session = newSession(record, recordContext(record));
  const colour = (g & 1 ? 'black' : 'white') as 'white' | 'black';
  let node: MapNode;
  if (row.kind === 'boss') node = session.map.floors[session.map.floors.length - 1][0];
  else if (row.kind === 'gate') node = { id: `f${GATE_FLOOR}n0`, floor: GATE_FLOOR, type: 'tough', next: [], content: GATEKEEPERS[tower], ...(tower > 1 ? { color: colour } : {}) };
  else if (row.kind === 'npc') node = { id: `f6n${g % 3}`, floor: 6, type: row.npc!.type, next: [], content: row.npc!.id, ...(tower > 1 ? { color: colour } : {}) };
  else {
    // Floor and colour vary apart (colour on g, floor on g / 2), so their effects can be told apart.
    const floor = mapRules(tower).toughFloors[0] + ((g >> 1) % 2);
    node = { id: `f${floor}n${g % 3}`, floor, type: 'tough', next: [], ...(tower === 5 ? { content: T5_TOUGH[(g >> 2) % 2] } : {}), ...(tower > 1 ? { color: colour } : {}), ...(row.rule ? { elite: row.rule } : {}) };
  }
  const at: RunSession = { ...session, at: node.id, pending: { t: 'match', node, seed: seed * 31 + 7 } };
  return storyMatchSetup(at, record);
}

/** A number setting, or undefined when unset or empty; anything else that is not a number stops the run. */
function envNumber(name: string): number | undefined {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`${name}="${raw}" is not a number`);
  return value;
}

/** A `key=value` pair from a comma list setting; a pair without `=` stops the run. */
function envPair(name: string, pair: string): [string, string] {
  const at = pair.indexOf('=');
  if (at <= 0) throw new Error(`${name} entry "${pair}": write <card>=<value>`);
  return [pair.slice(0, at), pair.slice(at + 1)];
}

/**
 * HOUSE_CARD_RULES (`MOD-E012=1,MOD-B001=1`): older card rules for every game.
 * Other changed cards in the game stay on today's rules.
 */
const CARD_RULES: RulesVersions | undefined = process.env.HOUSE_CARD_RULES?.trim()
  ? Object.fromEntries(process.env.HOUSE_CARD_RULES.split(',').map(pair => {
    const [card, version] = envPair('HOUSE_CARD_RULES', pair);
    if (!/^[1-9]\d*$/.test(version)) throw new Error(`HOUSE_CARD_RULES entry "${pair}": the version must be a whole number from 1`);
    return [card, Number(version)];
  }))
  : undefined;

/** The card rules a game plays on: today's, with HOUSE_CARD_RULES on top. */
function gameCardRules(cards: readonly string[]): RulesVersions | undefined {
  return CARD_RULES ? { ...(currentRules(cards) ?? {}), ...CARD_RULES } : undefined;
}

/** Umbrella on Viktor's most valuable attacked piece (worth 3 or more), once a match. */
function napkinPlay(state: GameState, viktor: Color): GameState | null {
  if (napkinBlocker(state)) return null;
  const foe: Color = viktor === 'white' ? 'black' : 'white';
  const target = [...state.pieces.values()]
    .filter((p: Piece) => p.color === viktor && p.type !== 'king' && pieceValue(p) >= 300 && isSquareAttacked(state, p.square, foe))
    .sort((a, b) => pieceValue(b) - pieceValue(a))[0];
  return target ? playMatchNapkin(state, MATCH_NAPKINS.umbrella, [target.square]) : null;
}

/** HOUSE_SWAP_CARD (`MOD-E012=MOD-C010`): the opponent brings the second card instead of the first. */
const SWAP = process.env.HOUSE_SWAP_CARD?.trim() ? envPair('HOUSE_SWAP_CARD', process.env.HOUSE_SWAP_CARD) : undefined;

function play(setup: StoryMatchSetup, seed: number, cap: number, shop = true) {
  // An empty second card (`MOD-E011=`) drops the first.
  if (SWAP) setup = { ...setup, opponentCards: setup.opponentCards.map(id => (id === SWAP[0] ? SWAP[1] : id)).filter(id => id !== '') };
  const viktor = setup.viktor;
  const boss = setup.kind === 'boss';
  // Match Boons are off in boss fights (section 1.2, owner answer 1).
  const boons = boss ? [] : [{ id: MATCH_BOONS.picnicBlanket }, { id: MATCH_BOONS.pawnHelmet, target: 'e2' as const }];
  const foe: Color = viktor === 'white' ? 'black' : 'white';
  // HOUSE_NPC_QUIRK: the opponent brings this Quirk instead of its own (none: no Quirk).
  const npcQuirk = process.env.HOUSE_NPC_QUIRK?.trim();
  const foeRelics = npcQuirk === undefined || npcQuirk === ''
    ? [...(setup.opponentRelics ?? [])]
    : [...(setup.opponentRelics ?? []).filter(id => !id.startsWith('quirk:')), ...(npcQuirk === 'none' ? [] : [npcQuirk])];
  const build = (foeList: string[]) => {
    const relics = { [viktor]: [...setup.relics], ...(foeList.length ? { [foe]: foeList } : {}) };
    return viktor === 'white'
      ? startReplayState(`house-${seed}`, setup.seed, [], setup.opponentCards, relics, storyStreakRules(setup.kind), gameCardRules(setup.opponentCards), { white: boons })
      : startReplayState(`house-${seed}`, setup.seed, setup.opponentCards, [], relics, storyStreakRules(setup.kind), gameCardRules(setup.opponentCards), { black: boons });
  };
  let state = build(foeRelics);
  // A Quirk with a start choice (Tailor's Choice): the opponent picks as the bot does, then the start is built again.
  for (const quirk of quirkChoicesNeeded(state, foe)) {
    const pick = quirk === CLOAK_QUIRKS.tailorsChoice ? tailorsChoicePick(state, foe) : null;
    if (pick) state = build(withQuirkChoice(foeRelics, quirk, pick));
  }
  state = withNapkins(state, viktor, { boss });
  const random = seededRandom(seed * 7919 + 17);
  const slip = envNumber('HOUSE_NPC_SLIP') ?? (setup.npc.bot === 'magnus' ? envNumber('HOUSE_MAGNUS_SLIP') : undefined) ?? setup.npc.slip;
  const enemy = { bot: setup.npc.bot, depth: setup.npc.depth ?? (setup.npc.bot === 'magnus' ? MAGNUS_DEPTH : undefined), slip, timeBudgetMs: Infinity };
  let napkins = 0;
  let steps = 0;
  while (state.status === 'active' && state.moveHistory.length < cap && steps++ < cap * 3) {
    const choice = resolveBossChoice(state) ?? resolvePlayerChoice(state);
    if (choice) {
      const next = applyBossChoice(state, choice);
      if (!next) break;
      state = next;
      continue;
    }
    if (shop && state.turn === viktor) {
      const played = napkinPlay(state, viktor);
      if (played) {
        state = played;
        napkins++;
      }
    }
    let move;
    if (state.turn === viktor) {
      if (random() < 0.05) {
        const moves = listBotMoves(state, viktor);
        move = moves.length ? moves[Math.floor(random() * moves.length)] : null;
      } else move = botPayoffMove(state, viktor) ?? getPigeonBotMove(state, viktor, { depth: 2, timeBudgetMs: Infinity, random });
    } else move = storyBotMove(state, state.turn, enemy);
    if (move) state = chessEngine.applyMove(state, move);
    else if (chessEngine.canShooGerald(state)) state = chessEngine.shooGerald(state);
    else state = chessEngine.passTurn(state);
  }
  // Every way a game ends (checkmate, the capture-streak payoff, a draw); a game at the cap counts as a draw.
  const winner = state.status === 'active' ? 'draw' : matchWinner(state) ?? 'draw';
  const result = winner === 'draw' ? 'draw' : winner === viktor ? 'win' : 'loss';
  // House Rule effects that happened (uses), and feed lines, for each rule in the match.
  const house: Record<string, { uses: number; lines: number }> = {};
  for (const m of state.activeModifiers) {
    if (!m.id.startsWith('house:')) continue;
    house[m.id] = { uses: getHouseState(state, m.id)?.uses ?? 0, lines: state.eventHistory.filter(e => e.modifierId === m.id).length };
  }
  return { result, status: state.status, plies: state.moveHistory.length, napkins, house, npc: setup.npc.id, viktor };
}

it('runs the House Rule balance harness', () => {
  const env = process.env;
  const tower = Number(env.HOUSE_TOWER ?? 1) as TowerId;
  const games = Number(env.HOUSE_GAMES ?? 10);
  const seed0 = Number(env.HOUSE_SEED ?? 0);
  const cap = Number(env.HOUSE_PLIES ?? 200);
  const only = env.HOUSE_ROWS ? env.HOUSE_ROWS.split(',') : null;
  const out = env.HOUSE_OUT ?? `house-balance-t${tower}.jsonl`;
  writeFileSync(out, '');
  const summary: string[] = [];
  for (const row of rows(tower)) {
    if (only && !only.includes(row.name)) continue;
    const tally = { win: 0, loss: 0, draw: 0, capped: 0, uses: 0, lines: 0, napkins: 0, ms: 0 };
    for (let i = 0; i < games; i++) {
      const g = seed0 + i;
      const setup = setupFor(tower, row, g);
      if (!setup) continue;
      const started = Date.now();
      const r = play(setup, g, cap, row.shop !== false);
      const ms = Date.now() - started;
      tally[r.result as 'win' | 'loss' | 'draw']++;
      if (r.plies >= cap) tally.capped++;
      tally.uses += Object.values(r.house).reduce((n, h) => n + h.uses, 0);
      tally.lines += Object.values(r.house).reduce((n, h) => n + h.lines, 0);
      tally.napkins += r.napkins;
      tally.ms += ms;
      appendFileSync(out, `${JSON.stringify({ tower, row: row.name, game: g, ...r, ms })}\n`);
    }
    const n = tally.win + tally.loss + tally.draw;
    const pct = (k: number) => `${Math.round((100 * k) / Math.max(1, n))}%`;
    const line = `T${tower} ${row.name}: ${n} games, win ${pct(tally.win)}, loss ${pct(tally.loss)}, draw ${pct(tally.draw)}, capped ${tally.capped}, House Rule effects ${(tally.uses / Math.max(1, n)).toFixed(2)}/game (feed lines ${(tally.lines / Math.max(1, n)).toFixed(2)}), Napkins ${(tally.napkins / Math.max(1, n)).toFixed(2)}/game, ${(tally.ms / Math.max(1, n) / 1000).toFixed(1)} s/game`;
    summary.push(line);
    console.log(line);
    appendFileSync(`${out}.summary.txt`, `${line}\n`);
  }
});
