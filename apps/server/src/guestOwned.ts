import { DEFAULT_ITEM_IDS } from '@pigeon-chess/game-core';

/**
 * What any guest owns online: the starter items. The server can't see a guest's
 * collection, so their skins, Gerald and pigeon are checked against this.
 */
export const GUEST_OWNED: Record<string, string> = Object.fromEntries(DEFAULT_ITEM_IDS.map(id => [id, '']));
