import {
  boonDef,
  napkinDef,
  recordContext,
  stepRun,
  type BoonPieceType,
  type RunAction,
  type RunRecord,
  type RunSession,
  type ShopRarity,
} from '@pigeon-chess/game-core';

/**
 * What the Story screens show of the run shop (docs/design/story-run-shop.md
 * sections 3 and 6). Pure helpers, so the screens stay thin and tests can
 * read them without a browser.
 */

export const RARITY_LABEL: Record<ShopRarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare' };

export const napkinName = (id: string) => napkinDef(id)?.name ?? id;

/** The kind label on a napkin tile: where it is played. */
export function napkinKindLabel(id: string): string {
  return napkinDef(id)?.kind === 'map' ? 'Map Napkin' : 'Match Napkin';
}

/** How a Map Napkin in hand can be played right now. */
export interface MapNapkinPlay {
  id: string;
  /** Null when it can be played now; else why not. */
  reason: string | null;
  /** Trade-In and Eraser: the loadout cards it can act on. Empty for the rest. */
  targets: string[];
}

const NOT_HERE = 'Play it on the map, a reward, the Roost or the Perch.';

/** Map Napkins that act on a card in the loadout. */
const CARD_TARGET: ReadonlySet<string> = new Set(['napkin:trade-in', 'napkin:eraser']);

/**
 * Whether each Map Napkin in hand can be played now. A dry run through the
 * run's own rules (`stepRun`), so the screen never disagrees with the save.
 */
export function mapNapkinPlays(session: RunSession, record: RunRecord): MapNapkinPlay[] {
  const ctx = recordContext(record);
  const tryPlay = (action: RunAction) => stepRun(session, action, ctx).error;
  const seen = new Set<string>();
  const out: MapNapkinPlay[] = [];
  for (const id of session.run.napkins ?? []) {
    if (seen.has(id) || napkinDef(id)?.kind !== 'map') continue;
    seen.add(id);
    if (CARD_TARGET.has(id)) {
      const targets = [...new Set(session.run.loadout)].filter(card => !tryPlay({ t: 'napkin', napkinId: id, target: card }));
      const general = tryPlay({ t: 'napkin', napkinId: id, target: '' });
      const where = general === 'Not now.' ? NOT_HERE : general && !general.startsWith('Pick ') ? general : null;
      const reason = targets.length ? null : where ?? (id === 'napkin:eraser' ? 'No curse to remove.' : 'No card can be traded in now.');
      out.push({ id, reason, targets });
      continue;
    }
    const reason = tryPlay({ t: 'napkin', napkinId: id });
    out.push({ id, reason: reason === 'Not now.' ? NOT_HERE : reason, targets: [] });
  }
  return out;
}

/** One line of the Boons tab. */
export interface BoonRow {
  id: string;
  name: string;
  rule: string;
  /** A Piece Boon's starting square, as White. */
  target?: string;
}

export interface BoonSlots {
  board: BoonRow | null;
  pieces: Record<BoonPieceType, BoonRow | null>;
  perks: BoonRow[];
}

/** The Boons Viktor owns, by slot: one Board Boon, one per piece type, any Perks (section 1.2). */
export function boonSlots(boons: readonly { id: string; target?: string }[] | undefined): BoonSlots {
  const out: BoonSlots = { board: null, pieces: { pawn: null, knight: null, bishop: null, rook: null }, perks: [] };
  for (const b of boons ?? []) {
    const def = boonDef(b.id);
    if (!def) continue;
    const row: BoonRow = { id: b.id, name: def.name, rule: def.rule, ...(b.target ? { target: b.target } : {}) };
    if (def.slot === 'board') out.board = row;
    else if (def.slot === 'perk') out.perks.push(row);
    else {
      const slot = def.pieceSlot ?? pieceSlotOf(b.target, def.targets);
      if (slot) out.pieces[slot] = row;
    }
  }
  return out;
}

/** The piece type a targeted Piece Boon sits on, from its starting square (White's side). */
function pieceSlotOf(target: string | undefined, types: readonly BoonPieceType[] | undefined): BoonPieceType | null {
  if (!types?.length) return null;
  if (types.length === 1 || !target) return types[0];
  const file = target[0];
  if (target[1] === '2') return 'pawn';
  if (file === 'a' || file === 'h') return 'rook';
  if (file === 'b' || file === 'g') return 'knight';
  if (file === 'c' || file === 'f') return 'bishop';
  return types[0];
}
