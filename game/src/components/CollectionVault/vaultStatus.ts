/**
 * What the Modifier Vault says about build status.
 * While some cards are design-only, it shows counts, a status filter and a badge per card.
 * Once every card is playable, that is noise, so it all goes away.
 */
export interface VaultStatus {
  showStatus: boolean;
  subtitle: string;
}

export function vaultStatus(playable: number, total: number): VaultStatus {
  if (playable < total) {
    return {
      showStatus: true,
      subtitle: `${playable} of ${total} modifiers are playable. The rest are design cards from the modifier bible.`,
    };
  }
  return {
    showStatus: false,
    subtitle: `All ${total} modifiers with their full rules. Search, or pick a category.`,
  };
}
