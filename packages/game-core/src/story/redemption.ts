import type { RunStartBonuses } from './run';
import { towerSettings, type TowerId } from './towers';

/**
 * The Redemption Tree (docs/story/README.md section 7,
 * docs/design/story-longer-towers-and-upgrades.md section 2). Permanent
 * run-start upgrades bought with Prestige Tokens. Each branch has two nodes;
 * the second needs the first. A run copies its upgrades into
 * RunRecord.bonuses when it starts, so buying never changes a run in progress.
 */

export type TreeBranch = 'tactician' | 'survivor' | 'flock';

export interface TreeNode {
  id: string;
  branch: TreeBranch;
  name: string;
  cost: number;
  /** What it does, in plain words. */
  effect: string;
  /** The node it needs first, if any. */
  needs?: string;
}

export const TREE_BRANCHES: readonly { id: TreeBranch; name: string }[] = [
  { id: 'tactician', name: 'Tactician' },
  { id: 'survivor', name: 'Survivor' },
  { id: 'flock', name: 'Flock Whisperer' },
];

export const TREE_NODES: readonly TreeNode[] = [
  { id: 'opening-theory', branch: 'tactician', name: 'Opening Theory', cost: 10, effect: 'Pick your free starting card from 4, not 3.' },
  { id: 'deeper-pockets', branch: 'tactician', name: 'Deeper Pockets', cost: 25, effect: '+1 draft budget in every Tower.', needs: 'opening-theory' },
  { id: 'thick-skin', branch: 'survivor', name: 'Thick Skin', cost: 15, effect: 'Start runs with 1 more Composure (and 1 more max).' },
  { id: 'sweeping-up', branch: 'survivor', name: 'Sweeping Up', cost: 20, effect: 'Curse removal at the Roost costs 10 fewer Feathers.', needs: 'thick-skin' },
  { id: 'bread-in-pocket', branch: 'flock', name: 'Bread in Pocket', cost: 10, effect: 'Start runs with 15 more Feathers.' },
  { id: 'familiar-faces', branch: 'flock', name: 'Familiar Faces', cost: 25, effect: 'Pick 1 of 2 starting relics at run start.', needs: 'bread-in-pocket' },
];

const BY_ID = new Map(TREE_NODES.map(n => [n.id, n]));

export function treeNode(id: string): TreeNode | undefined {
  return BY_ID.get(id);
}

/** Known node ids only, each once, in tree order. Anything else in a save is dropped. */
export function cleanTree(owned: unknown): string[] {
  if (!Array.isArray(owned)) return [];
  return TREE_NODES.filter(n => owned.includes(n.id)).map(n => n.id);
}

/** Why a node cannot be bought now, or null if it can. */
export function treeBlocker(owned: readonly string[], prestige: number, id: string): string | null {
  const node = BY_ID.get(id);
  if (!node) return 'No such upgrade.';
  if (owned.includes(id)) return 'Already owned.';
  if (node.needs && !owned.includes(node.needs)) return `Needs ${BY_ID.get(node.needs)!.name}.`;
  if (prestige < node.cost) return `Needs ${node.cost} Prestige.`;
  return null;
}

export const OPENING_THEORY_CHOICES = 4;
export const BREAD_IN_POCKET_FEATHERS = 15;
export const SWEEPING_UP_DISCOUNT = 10;

/** The run-start bonuses a set of owned nodes gives in a Tower. No nodes: no bonuses (`{}`). */
export function treeBonuses(tower: TowerId, owned: readonly string[]): RunStartBonuses {
  const has = (id: string) => owned.includes(id);
  const settings = towerSettings(tower);
  const out: RunStartBonuses = {};
  if (has('opening-theory')) out.starterChoices = OPENING_THEORY_CHOICES;
  if (has('deeper-pockets')) out.budget = 1;
  if (has('thick-skin')) out.composure = settings.startComposure + 1;
  if (has('sweeping-up')) out.curseDiscount = SWEEPING_UP_DISCOUNT;
  if (has('bread-in-pocket')) out.feathers = settings.startFeathers + BREAD_IN_POCKET_FEATHERS;
  if (has('familiar-faces')) out.starterRelics = true;
  return out;
}
