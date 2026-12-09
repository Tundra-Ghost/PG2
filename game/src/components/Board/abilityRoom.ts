/**
 * Whether the board leaves room for the ability bar (Board.module.css .withAbilities), so it does
 * not grow or shrink as the bar comes and goes (#951).
 *
 * - The bar shows (abilities and the board is not read-only): room.
 * - reserve: the screen will show the bar at times (a lesson between its talk and its tasks, a 2v1
 *   board on a teammate's turn): room from the start, so the board never jumps when it appears.
 * - Once the bar has shown on this board (shownBefore), room for as long as it is mounted.
 * - A board that only ever shows (a replay) never leaves room: it keeps the full size.
 *
 * hasAbilityCards counts every ability the side has, Quirk choices included (Board works those out
 * even while read-only when it reserves room).
 */
export function leavesAbilityRoom(hasAbilityCards: boolean, readOnly: boolean, reserve: boolean, shownBefore: boolean): boolean {
  return shownBefore || (hasAbilityCards && (!readOnly || reserve));
}
