import type { MoveRecord, PieceType, Square } from '@pigeon-chess/game-core';
import { MODIFIER_IDS as M } from '../../gameCoreLite';
import { createSoundTracker, getEventSound, soundsForUpdate, type SoundUpdate } from '../../sfx';
import { signature, type Spell } from './signatures';

export type Beat = 'pick' | 'opening' | 'ability' | 'trigger';
export type Strike = { spell: Spell; squares: Square[]; beat: Beat; sound: boolean };

export function newCards(before: readonly string[], after: readonly string[]) {
  // Two seats may own the same card. Count picks, including unpick/re-pick.
  const old = [...before];
  return after.flatMap((id) => {
    const i = old.indexOf(id);
    if (i >= 0) {
      old.splice(i, 1);
      return [];
    }
    const spell = signature(id);
    return spell ? [spell] : [];
  });
}

const specialPieces: Partial<Record<PieceType, string>> = {
  pigeon: M.hatofulGambit,
  chancellor: M.chancellor,
  archbishop: M.holyKnight,
  camel: M.lawrenceOfArabia,
  grasshopper: M.hopscotch,
  cannon: M.overseasHire,
  royal_guard: M.threeKings,
  nightrider: M.knightRider,
  elephant: M.elephantInTheRoom,
  bodyguard: M.theBodyguard,
  egg: M.hatchery,
};

function passive(move: MoveRecord) {
  const {
    pieceMoved,
    move: { from, to },
  } = move;
  if (pieceMoved.type === 'pawn') {
    if (from[1] === to[1]) return M.crabRave;
    if (Math.abs(+from[1] - +to[1]) === 2 && from[1] !== (pieceMoved.color === 'white' ? '2' : '7'))
      return M.zergRush;
  }
  if (
    pieceMoved.type === 'queen' &&
    pieceMoved.isAmazon &&
    Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) * Math.abs(+from[1] - +to[1]) === 2
  )
    return M.slayQueen;
  return specialPieces[pieceMoved.type];
}

export function createEffectsTracker() {
  return { audio: createSoundTracker(), cards: [] as string[], lastPassive: new Map<string, number>() };
}
type Update = Omit<SoundUpdate, 'events'> & {
  events: readonly { id: string; modifierId: string; ply: number; title?: string; squares?: Square[] }[];
  cards: string[];
  last?: MoveRecord;
  visible: (square: Square) => boolean;
};

/** Resolve only fresh, public effects. Never pull locations from the underlying hidden piece state. */
export function strikesForUpdate(memory: ReturnType<typeof createEffectsTracker>, u: Update) {
  const { audio } = memory;
  const first = u.gameId !== audio.gameId;
  const moved = !first && audio.plies < u.plies;
  const fresh = first ? [] : u.events.filter((e) => !audio.heard?.has(e.id) && !u.hidden?.(e));
  const opening = first && u.plies > 0 ? [] : newCards(first ? [] : memory.cards, u.cards);
  memory.cards = u.cards;
  if (first || audio.plies > u.plies) memory.lastPassive.clear();
  const last = moved && !u.last?.hidden ? u.last : undefined;
  const ability = last?.move.ability;
  const selected = new Set<string>();
  const samples = soundsForUpdate(audio, u, { ability, selected });
  const strikes: Strike[] = [];
  if (u.silent) return { samples, strikes };
  const played = new Set<string>();
  const add = (id: string, beat: Beat, squares: Square[], canSound: boolean) => {
    const spell = signature(id);
    if (!spell) return;
    const prior = strikes.find((s) => s.spell === spell || s.spell.id === id);
    const visible = squares.every(u.visible) ? squares : [];
    if (prior) {
      if (!prior.squares.length) prior.squares = visible;
      return;
    }
    if (canSound) played.add(id);
    strikes.push({ spell, squares: visible, beat, sound: canSound });
  };
  // Reserve a melodic slot for an explicit move even if its sample is
  // displaced by a bigger hit. Merge the event's more precise coordinates.
  if (last && ability && u.cards.includes(ability) && !u.hidden?.({ modifierId: ability })) {
    const event = fresh.find((e) => e.modifierId === ability);
    add(ability, 'ability', event?.squares?.length ? event.squares : [last.move.from, last.move.to], true);
  }
  for (const event of fresh) {
    if (event.modifierId === M.rubberBanding && !getEventSound(event.modifierId, event.title)) continue;
    add(
      event.modifierId,
      event.modifierId === ability ? 'ability' : 'trigger',
      event.squares ?? [],
      selected.has(event.modifierId) && played.size < 2,
    );
  }
  if (last && !ability) {
    const id = passive(last);
    if (id && u.cards.includes(id) && !u.hidden?.({ modifierId: id })) {
      const audible = u.plies - (memory.lastPassive.get(id) ?? -Infinity) >= 6;
      add(id, 'trigger', [last.move.from, last.move.to], audible && played.size < 2);
      if (played.has(id)) memory.lastPassive.set(id, u.plies);
    }
  }
  if (u.active)
    for (const { id } of opening) {
      if (!u.hidden?.({ modifierId: id })) add(id, 'opening', [], true);
    }
  return { samples, strikes };
}
