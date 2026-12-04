import upgradesJson from '../../data/upgrades.json';
import type { Color, GameState } from '../engine/types';
import { ALL_MODIFIERS } from '../modifiers/data';
import type { TrinketEffect } from './catalog';
import { masteryLevel, type MasterySave } from './mastery';

/**
 * Modifier upgrades (docs/design/modifier-upgrades.md). At Mastery 2 a card
 * gets a Style (1 of 2 looks). At Mastery 4 it gets a Quirk (usually 1 of 3
 * side-grades, each with a trade). The data lives in `data/upgrades.json`, so
 * the Godot port and the balance team read the same numbers.
 *
 * In a match, a Quirk rides on the drafting side's match relics
 * (`state.relics`) by its id, like a Trinket, so replays and saved games
 * rebuild it. Styles are looks only and never reach the rules.
 *
 * Quirks never reach ranked or 2v1: only Story, VS Bots with "Upgraded Cards"
 * on, and casual games where both players turned it on pass them in.
 */

export const STYLE_LEVEL = 2;
export const QUIRK_LEVEL = 4;

export interface StyleDef {
  id: string;
  name: string;
  /** Tint for the card's icon on the dark match panel. Light, so it keeps 3:1 there. */
  tint: string;
}

export interface QuirkDef {
  id: string;
  name: string;
  /** One line, shown under the card's rules. */
  text: string;
  /** The Quirk's numbers, by name. Balance changes are made here only. */
  values: Record<string, number>;
  /** Changes to a number a Trinket can also change. Counted with Trinkets under one clamp (trinkets.ts MAX_STEP). */
  effects?: TrinketEffect[];
  /** False while the Quirk waits for the in-match picker (design 6.3). It cannot be picked or brought. */
  ready?: boolean;
  /**
   * The player makes this Quirk's choice at the end of the draft, before the board
   * is shown (Tailor's Choice). The choice rides on the relics as a `choice:` entry.
   */
  choiceAtStart?: boolean;
}

interface UpgradesData {
  styles?: Record<string, StyleDef[]>;
  quirks?: Record<string, QuirkDef[]>;
}

const DATA = upgradesJson as unknown as UpgradesData;
const STYLES: Record<string, StyleDef[]> = DATA.styles ?? {};
const QUIRKS: Record<string, QuirkDef[]> = DATA.quirks ?? {};
const CARD_IDS = new Set(ALL_MODIFIERS.map(card => card.id));

const QUIRK_CARD = new Map<string, string>();
const QUIRK_BY_ID = new Map<string, QuirkDef>();
for (const [cardId, list] of Object.entries(QUIRKS)) for (const quirk of list) {
  QUIRK_CARD.set(quirk.id, cardId);
  QUIRK_BY_ID.set(quirk.id, quirk);
}
const STYLE_CARD = new Map<string, string>();
const STYLE_BY_ID = new Map<string, StyleDef>();
for (const [cardId, list] of Object.entries(STYLES)) for (const style of list) {
  STYLE_CARD.set(style.id, cardId);
  STYLE_BY_ID.set(style.id, style);
}

/** A card's two Styles, or none. */
export function stylesFor(cardId: string): readonly StyleDef[] {
  return STYLES[cardId] ?? [];
}

/** A card's Quirks (ready or not), or none. */
export function quirksFor(cardId: string): readonly QuirkDef[] {
  return QUIRKS[cardId] ?? [];
}

export function getQuirk(id: string): QuirkDef | undefined {
  return QUIRK_BY_ID.get(id);
}

export function getStyle(id: string): StyleDef | undefined {
  return STYLE_BY_ID.get(id);
}

/** The card a Quirk belongs to. */
export function quirkCard(id: string): string | undefined {
  return QUIRK_CARD.get(id);
}

/** The card a Style belongs to. */
export function styleCard(id: string): string | undefined {
  return STYLE_CARD.get(id);
}

/** True when the Quirk can be picked and brought into a match now. */
export function quirkReady(id: string): boolean {
  const quirk = QUIRK_BY_ID.get(id);
  return quirk !== undefined && quirk.ready !== false;
}

/** One of a Quirk's numbers. Throws on a missing value, so a data typo fails the tests, not a match. */
export function quirkValue(id: string, key: string): number {
  const value = QUIRK_BY_ID.get(id)?.values[key];
  if (typeof value !== 'number') throw new Error(`Quirk ${id} has no value ${key}`);
  return value;
}

/** A player's Style and Quirk pick per card. */
export interface CardPick {
  style?: string;
  quirk?: string;
}
export type Picks = Record<string, CardPick>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads saved picks, keeping only known cards and ids that belong to their card.
 * A Quirk still waiting for its picker is dropped. Mastery is checked separately
 * (prunePicks), where the copy of Mastery that counts is known.
 */
export function normalizePicks(raw: unknown): Picks {
  const out: Picks = {};
  if (!isRecord(raw)) return out;
  for (const [cardId, value] of Object.entries(raw).slice(0, 200)) {
    if (!CARD_IDS.has(cardId) || !isRecord(value)) continue;
    const pick: CardPick = {};
    if (typeof value.style === 'string' && STYLE_CARD.get(value.style) === cardId) pick.style = value.style;
    if (typeof value.quirk === 'string' && QUIRK_CARD.get(value.quirk) === cardId && quirkReady(value.quirk)) pick.quirk = value.quirk;
    // An empty pick is kept: it records that the player cleared the card, so a merge can't bring an old pick back.
    out[cardId] = pick;
  }
  return out;
}

function levelOf(cardId: string, mastery: MasterySave): number {
  return masteryLevel(mastery.cards[cardId]?.xp ?? 0);
}

/** Drops picks the card's Mastery has not unlocked yet (Style at 2, Quirk at 4). */
export function prunePicks(picks: Picks, mastery: MasterySave): Picks {
  const out: Picks = {};
  for (const [cardId, pick] of Object.entries(picks)) {
    const level = levelOf(cardId, mastery);
    const kept: CardPick = {};
    if (pick.style && level >= STYLE_LEVEL) kept.style = pick.style;
    if (pick.quirk && level >= QUIRK_LEVEL && quirkReady(pick.quirk)) kept.quirk = pick.quirk;
    out[cardId] = kept;
  }
  return out;
}

/** The Quirk a card really carries: picked, ready, and unlocked by its Mastery. */
export function activeQuirk(cardId: string, picks: Picks, mastery: MasterySave): string | null {
  const id = picks[cardId]?.quirk;
  if (!id || QUIRK_CARD.get(id) !== cardId || !quirkReady(id) || levelOf(cardId, mastery) < QUIRK_LEVEL) return null;
  return id;
}

/** The Style a card shows: picked and unlocked by its Mastery. */
export function activeStyle(cardId: string, picks: Picks, mastery: MasterySave): string | null {
  const id = picks[cardId]?.style;
  if (!id || STYLE_CARD.get(id) !== cardId || levelOf(cardId, mastery) < STYLE_LEVEL) return null;
  return id;
}

/** Quirk ids to bring into a match for the drafted cards (one per card). */
export function matchQuirks(drafted: readonly string[], picks: Picks, mastery: MasterySave): string[] {
  const ids: string[] = [];
  for (const cardId of new Set(drafted)) {
    const id = activeQuirk(cardId, picks, mastery);
    if (id) ids.push(id);
  }
  return ids;
}

/** Styles for the drafted cards, by card. Looks only. */
export function matchStyles(drafted: readonly string[], picks: Picks, mastery: MasterySave): Record<string, string> {
  const out: Record<string, string> = {};
  for (const cardId of new Set(drafted)) {
    const id = activeStyle(cardId, picks, mastery);
    if (id) out[cardId] = id;
  }
  return out;
}

/**
 * Checks Quirks a Story match brought: each ready, on a card brought, one per
 * card, and unlocked by Mastery (plus `bonusXp`, the most the run could have
 * added since the save the server holds).
 */
export function quirksAllowed(cards: readonly string[], quirks: readonly string[], mastery: MasterySave, bonusXp = 0): boolean {
  const used = new Set<string>();
  const chosen = new Set<string>();
  for (const id of quirks) {
    // A start choice (Tailor's Choice) rides with the Quirks: one per Quirk that takes one, and that Quirk brought too.
    if (id.startsWith(QUIRK_CHOICE_PREFIX)) {
      const choice = parseQuirkChoice(id);
      if (!choice || !quirkNeedsChoice(choice.quirk) || !quirks.includes(choice.quirk) || chosen.has(choice.quirk)) return false;
      chosen.add(choice.quirk);
      continue;
    }
    const cardId = QUIRK_CARD.get(id);
    if (!cardId || !quirkReady(id) || !cards.includes(cardId) || used.has(cardId)) return false;
    if (masteryLevel((mastery.cards[cardId]?.xp ?? 0) + bonusXp) < QUIRK_LEVEL) return false;
    used.add(cardId);
  }
  return true;
}

/**
 * Start choices (docs/design/modifier-upgrades.md 11). A Quirk with `choiceAtStart`
 * asks its player for a choice at the end of the draft, before the board is shown.
 * The choice rides on that side's relics as `choice:<quirk id>=<value>`, so replays,
 * saved games and Story proofs rebuild it. The card checks the value when it starts
 * and falls back to its base rule on a value it cannot use. The opponent is never
 * sent the entry while the game runs (net/redact.ts).
 */
export const QUIRK_CHOICE_PREFIX = 'choice:';

/** True when the Quirk asks for a choice before the board is shown. */
export function quirkNeedsChoice(id: string): boolean {
  return QUIRK_BY_ID.get(id)?.choiceAtStart === true && quirkReady(id);
}

/** The relic entry that carries a start choice. */
export function quirkChoiceRelic(quirkId: string, value: string): string {
  return `${QUIRK_CHOICE_PREFIX}${quirkId}=${value}`;
}

/** A start choice entry split into its Quirk and value, or null when it is not one. */
export function parseQuirkChoice(relic: string): { quirk: string; value: string } | null {
  if (!relic.startsWith(QUIRK_CHOICE_PREFIX)) return null;
  const body = relic.slice(QUIRK_CHOICE_PREFIX.length);
  const at = body.indexOf('=');
  if (at <= 0 || at === body.length - 1 || body.length > 60) return null;
  return { quirk: body.slice(0, at), value: body.slice(at + 1) };
}

/** The start choice `color` made for this Quirk, if any. */
export function quirkChoice(state: GameState, color: Color, quirkId: string): string | null {
  for (const relic of state.relics?.[color] ?? []) {
    const choice = parseQuirkChoice(relic);
    if (choice?.quirk === quirkId) return choice.value;
  }
  return null;
}

/** Quirks in this relic list that still wait for their start choice. */
export function pendingQuirkChoices(relics: readonly string[]): string[] {
  const chosen = new Set(relics.map(parseQuirkChoice).filter(c => c !== null).map(c => c!.quirk));
  return [...new Set(relics.filter(id => quirkNeedsChoice(id) && !chosen.has(id)))];
}

/** True when `color` brought any Quirk into this match. */
export function hasQuirks(state: GameState, color: Color): boolean {
  return state.relics?.[color]?.some(id => id.startsWith('quirk:')) ?? false;
}

/** The Quirk `color` brought for this card, if any. For an owner card, ask with the owner's colour. */
export function quirkOf(state: GameState, cardId: string, color: Color): string | null {
  // 2v1 never uses Quirks until its own balance run (owner decision 5), whatever the relics say.
  if (state.seats) return null;
  for (const id of state.relics?.[color] ?? []) if (QUIRK_CARD.get(id) === cardId && quirkReady(id)) return id;
  return null;
}

/**
 * The Quirk on a Shared card: the drafter's, for both players (owner decision 8).
 * White's is read first if, somehow, both sides brought one.
 */
export function sharedQuirk(state: GameState, cardId: string): string | null {
  return quirkOf(state, cardId, 'white') ?? quirkOf(state, cardId, 'black');
}

/** True when `color` brought this exact Quirk. */
export function hasQuirk(state: GameState, color: Color, quirkId: string): boolean {
  return quirkOf(state, QUIRK_CARD.get(quirkId) ?? '', color) === quirkId;
}

/** Total change Quirks make to one card's number for `color` (before the shared clamp in trinkets.ts). */
export function quirkEffectDelta(state: GameState, color: Color, cardId: string, type: TrinketEffect['type']): number {
  const id = quirkOf(state, cardId, color);
  if (!id) return 0;
  return (QUIRK_BY_ID.get(id)?.effects ?? []).filter(effect => effect.type === type).reduce((sum, effect) => sum + effect.delta, 0);
}

/** Quirks on a card in this match, by side, so both players can read them. */
export function quirksOnCard(state: GameState, cardId: string): { color: Color; quirk: QuirkDef }[] {
  const out: { color: Color; quirk: QuirkDef }[] = [];
  for (const color of ['white', 'black'] as const) {
    const id = quirkOf(state, cardId, color);
    if (id) out.push({ color, quirk: QUIRK_BY_ID.get(id)! });
  }
  return out;
}

/** Problems in the upgrades data, for a test. */
/** Cards that offer 2 Quirks because the owner dropped one. */
const DROPPED_ONE = new Set(['MOD-D009']);

export function upgradeDataProblems(): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const [cardId, list] of Object.entries(QUIRKS)) {
    if (!CARD_IDS.has(cardId)) problems.push(`${cardId}: unknown card`);
    // 3 a card. The Cloak has 2: the owner dropped Short Cloak, Long Shadow.
    const expected = DROPPED_ONE.has(cardId) ? 2 : 3;
    if (list.length !== expected) problems.push(`${cardId}: needs ${expected} Quirks`);
    for (const quirk of list) {
      if (!quirk.id.startsWith('quirk:')) problems.push(`${quirk.id}: id must start with quirk:`);
      if (seen.has(quirk.id)) problems.push(`${quirk.id}: repeated`);
      seen.add(quirk.id);
      if (!quirk.name || !quirk.text) problems.push(`${quirk.id}: needs a name and text`);
      if (quirk.text.length > 110) problems.push(`${quirk.id}: text is longer than one line`);
      if (/—/.test(quirk.text)) problems.push(`${quirk.id}: no em dashes`);
      const changed = (quirk.effects ?? []).length;
      if (changed > 2) problems.push(`${quirk.id}: changes more than two numbers`);
      for (const effect of quirk.effects ?? []) if (Math.abs(effect.delta) > (effect.type === 'cloakRounds' ? 2 : 1)) problems.push(`${quirk.id}: more than one step`);
    }
  }
  for (const [cardId, list] of Object.entries(STYLES)) {
    if (!CARD_IDS.has(cardId)) problems.push(`${cardId}: unknown card`);
    if (list.length !== 2) problems.push(`${cardId}: needs 2 Styles`);
    for (const style of list) {
      if (!style.id.startsWith('style:')) problems.push(`${style.id}: id must start with style:`);
      if (seen.has(style.id)) problems.push(`${style.id}: repeated`);
      seen.add(style.id);
      if (!/^#[0-9a-f]{6}$/i.test(style.tint)) problems.push(`${style.id}: tint must be a hex colour`);
    }
  }
  return problems;
}
