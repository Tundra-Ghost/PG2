/** A House Rule: an enemy-only power (docs/design/story-run-shop.md section 2). */
export interface HouseRuleDef {
  id: string;
  name: string;
  /** The rule in plain words, as the Draft screen shows it. */
  rule: string;
}

/** The built House Rules. A run keeps the ids built when it started (`housePool`). Never offered to Viktor. */
export const HOUSE_RULES: readonly HouseRuleDef[] = [];

export function houseRuleDef(id: string): HouseRuleDef | undefined {
  return HOUSE_RULES.find(h => h.id === id);
}
