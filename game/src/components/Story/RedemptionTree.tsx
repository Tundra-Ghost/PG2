import { useEffect, useRef, useState } from 'react';

/** A blocker as a label: "Needs Thick Skin." reads "Needs Thick Skin". */
const label = (why: string | null) => (why ?? '').replace(/\.$/, '');
import { TREE_BRANCHES, TREE_NODES, treeBlocker, type TreeNode } from '@pigeon-chess/game-core';
import styles from './RedemptionTree.module.css';
import story from './StoryScreen.module.css';

/**
 * The Redemption Tree (docs/design/story-longer-towers-and-upgrades.md section 2):
 * spend Prestige Tokens on permanent run-start upgrades. Three branches of two
 * nodes; the second needs the first. One column on a phone, three on desktop.
 * A node's state is said in words and an icon, never by colour alone.
 */
export interface RedemptionTreeProps {
  prestige: number;
  owned: readonly string[];
  /** Buys a node. Resolves to an error note, or null when bought. */
  onBuy: (id: string) => Promise<string | null>;
  onBack: () => void;
  /** Shown under the balance: whose Prestige this is (account or device). */
  source: string;
  /** True while the account's tree is still loading. */
  loading?: boolean;
}

type NodeState = 'owned' | 'buy' | 'locked';

function stateOf(node: TreeNode, owned: readonly string[], prestige: number): { state: NodeState; why: string | null } {
  if (owned.includes(node.id)) return { state: 'owned', why: null };
  const blocker = treeBlocker(owned, prestige, node.id);
  if (node.needs && !owned.includes(node.needs)) return { state: 'locked', why: blocker };
  return { state: 'buy', why: blocker };
}

export default function RedemptionTree({ prestige, owned, onBuy, onBack, source, loading = false }: RedemptionTreeProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [asking, setAsking] = useState<TreeNode | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const spendButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  // Keyboard and screen reader users land on Spend when the confirm opens.
  useEffect(() => {
    if (asking) spendButton.current?.focus();
  }, [asking]);

  async function confirm(node: TreeNode) {
    setBusy(true);
    const error = await onBuy(node.id);
    setBusy(false);
    setAsking(null);
    setNote(error ?? `${node.name} bought. It applies from your next run.`);
  }

  return (
    <div className={story.section}>
      <h2 ref={heading} tabIndex={-1} className={story.h2}>
        Redemption Tree
      </h2>
      <p className={styles.balance}>
        <TokenIcon /> <strong>{loading ? '…' : prestige}</strong> Prestige Tokens
      </p>
      <p className={story.meta}>{source} Upgrades apply to runs you start after buying them.</p>
      {note && (
        <p className={story.tip} role="status">
          {note}
        </p>
      )}

      <div className={styles.branches}>
        {TREE_BRANCHES.map(branch => (
          <section key={branch.id} className={styles.branch} aria-labelledby={`branch-${branch.id}`}>
            <h3 id={`branch-${branch.id}`} className={styles.branchName}>
              {branch.name}
            </h3>
            <ol className={styles.nodes}>
              {TREE_NODES.filter(n => n.branch === branch.id).map(node => {
                const { state, why } = stateOf(node, owned, prestige);
                return (
                  <li key={node.id} className={`${styles.node} ${styles[state]}`}>
                    <div className={styles.nodeHead}>
                      <span className={styles.nodeName}>{node.name}</span>
                      <span className={styles.cost}>
                        <TokenIcon /> {node.cost}
                      </span>
                    </div>
                    <p className={styles.effect}>{node.effect}</p>
                    {state === 'owned' && (
                      <p className={styles.stateLine}>
                        <CheckIcon /> Owned
                      </p>
                    )}
                    {state === 'locked' && (
                      <p className={styles.stateLine}>
                        <LockIcon /> Locked: {label(why)}
                      </p>
                    )}
                    {state === 'buy' && asking?.id !== node.id && (
                      <button type="button" className={story.primary} disabled={loading || busy || why !== null} onClick={() => { setNote(null); setAsking(node); }}>
                        {why ? label(why) : `Buy (${node.cost})`}
                      </button>
                    )}
                    {state === 'buy' && asking?.id === node.id && (
                      // The confirm sits in the tapped node, where the player is looking.
                      <div className={styles.confirm} role="group" aria-labelledby={`confirm-${node.id}`}>
                        <p id={`confirm-${node.id}`} className={styles.confirmText}>
                          Spend {node.cost} Prestige on {node.name}?
                        </p>
                        <div className={styles.confirmButtons}>
                          <button ref={spendButton} type="button" className={story.primary} disabled={busy} onClick={() => void confirm(node)}>
                            Spend {node.cost}
                          </button>
                          <button type="button" className={story.ghost} disabled={busy} onClick={() => setAsking(null)}>
                            Not now
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>

      <button type="button" className={story.ghost} onClick={onBack}>
        Back to the Towers
      </button>
    </div>
  );
}

function TokenIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 7l1.5 3.2 3.5.4-2.6 2.4.7 3.5L12 14.8 8.9 16.5l.7-3.5L7 10.6l3.5-.4z" fill="currentColor" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
