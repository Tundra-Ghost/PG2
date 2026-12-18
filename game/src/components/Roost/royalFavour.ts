import type { Battle, Fighter } from './types';
import { squareName } from './ArenaProjection';

// Extra actions and double replies share a turn. The pact breaks only at
// the turn boundary, after the rivals have finished their whole reply.
export function favourLeft(b: Battle, piece?: Fighter) {
  if (!piece?.charmedUntil || piece.enemy || piece.hidden) return 0;
  return Math.max(0, piece.charmedUntil - b.turn);
}

export function favourDetails(b: Battle, p: Fighter) {
  const left = favourLeft(b, p);
  if (!left) return '';
  return (
    (left === 1 ? 'Last turn under your control. ' : 'Under your control this turn and next. ') +
    'If still on the board, this ' +
    p.kind +
    ' rejoins the rivals at the start of turn ' +
    p.charmedUntil +
    '. Extra actions share the same timer.' +
    (b.spec.goal === 'clear' ? ' A charmed rival still counts toward clearing the board.' : '')
  );
}

export function favourPrompt(b: Battle, selected: Fighter | undefined) {
  const breaking = b.fx.find((f) => f.cue === 'release');
  if (breaking && !selected) {
    const at = squareName(breaking.at, b.w, b.h);
    return at + ' · Charm ended. Rival again.';
  }
  const recipient =
    selected ??
    b.units.filter((p) => favourLeft(b, p)).sort((p, q) => favourLeft(b, p) - favourLeft(b, q))[0];
  const left = favourLeft(b, recipient);
  if (!recipient || !left) return '';
  const at = squareName(recipient.at, b.w, b.h);
  return left === 1
    ? at + ' · Last turn as your ally'
    : at + ' · Your ally through turn ' + (recipient.charmedUntil! - 1);
}
