import { useEffect, useRef, useState } from 'react';
import { TREE_BRANCHES, TREE_NODES, treeBlocker, type TreeNode } from '@pigeon-chess/game-core';
import styles from './RedemptionTree.module.css';
import story from './StoryScreen.module.css';
import { playClick } from '../../sound';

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
  /** The account's tree could not be read: say so instead of showing nothing owned. */
  error?: string | null;
}

/** A blocker as a label: "Needs Thick Skin." reads "Needs Thick Skin". */
const label = (why: string | null) => (why ?? '').replace(/\.$/, '');

type NodeState = 'owned' | 'buy' | 'locked';

function stateOf(node: TreeNode, owned: readonly string[], prestige: number): { state: NodeState; why: string | null } {
  if (owned.includes(node.id)) return { state: 'owned', why: null };
  const blocker = treeBlocker(owned, prestige, node.id);
  if (node.needs && !owned.includes(node.needs)) return { state: 'locked', why: blocker };
  return { state: 'buy', why: blocker };
}

export default function RedemptionTree({ prestige, owned, onBuy, onBack, source, loading = false, error = null }: RedemptionTreeProps) {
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

  const noteRef = useRef<HTMLParagraphElement>(null);
  const buyButtons = useRef(new Map<string, HTMLButtonElement>());
  /** After the confirm closes, where focus goes: the note, or the node's Buy button again. */
  const [refocus, setRefocus] = useState<{ to: 'note' } | { to: 'buy'; id: string } | null>(null);

  useEffect(() => {
    if (!refocus) return;
    if (refocus.to === 'note') noteRef.current?.focus();
    else buyButtons.current.get(refocus.id)?.focus();
    setRefocus(null);
  }, [refocus]);

  async function confirm(node: TreeNode) {
    setBusy(true);
    const failed = await onBuy(node.id);
    setBusy(false);
    setAsking(null);
    setNote(failed ?? `${node.name} bought. It applies from your next run.`);
    setRefocus(failed ? { to: 'buy', id: node.id } : { to: 'note' });
  }

  function cancel(node: TreeNode) {
    setAsking(null);
    setRefocus({ to: 'buy', id: node.id });
  }

  const frozen = loading || Boolean(error);

  return (
    <div className={story.section}>
      <h2 ref={heading} tabIndex={-1} className={story.h2}>
        Redemption Tree
      </h2>
      <p className={styles.balance}>
        <TokenIcon /> <strong>{loading || error ? '…' : prestige}</strong> Prestige Tokens
      </p>
      <p className={story.meta}>{source} Upgrades apply to runs you start after buying them.</p>
      {error && (
        <p className={story.tip} role="alert">
          {error}
        </p>
      )}
      {/* Always mounted, so a screen reader announces the text when it changes. */}
      <p ref={noteRef} tabIndex={-1} className={note ? story.tip : styles.hidden} role="status">
        {note ?? ''}
      </p>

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
                    {!frozen && state === 'owned' && (
                      <p className={styles.stateLine}>
                        <CheckIcon /> Owned
                      </p>
                    )}
                    {!frozen && state === 'locked' && (
                      <p className={styles.stateLine}>
                        <LockIcon /> Locked: {label(why)}
                      </p>
                    )}
                    {!frozen && state === 'buy' && why !== null && (
                      // Not enough Prestige: said as plain text, not a faded button.
                      <p className={styles.stateLine}>
                        <TokenIcon /> {label(why)}
                      </p>
                    )}
                    {!frozen && state === 'buy' && why === null && asking?.id !== node.id && (
                      <button
                        ref={el => {
                          if (el) buyButtons.current.set(node.id, el);
                          else buyButtons.current.delete(node.id);
                        }}
                        type="button"
                        className={story.primary}
                        disabled={frozen || busy}
                        onClick={() => { setNote(null); setAsking(node); }}
                      >
                        {`Buy (${node.cost})`}
                      </button>
                    )}
                    {!frozen && state === 'buy' && why === null && asking?.id === node.id && (
                      // The confirm sits in the tapped node, where the player is looking.
                      <div className={styles.confirm} role="group" aria-labelledby={`confirm-${node.id}`}>
                        <p id={`confirm-${node.id}`} className={styles.confirmText}>
                          Spend {node.cost} Prestige on {node.name}?
                        </p>
                        <div className={styles.confirmButtons}>
                          <button ref={spendButton} type="button" className={story.primary} disabled={busy} onClick={() => void confirm(node)}>
                            Spend {node.cost}
                          </button>
                          <button type="button" className={story.ghost} disabled={busy} onClick={() => cancel(node)}>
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

      <button type="button" className={story.ghost} onClick={() => { playClick(); onBack(); }}>
        Back to the towers
      </button>
    </div>
  );
}

/** A Prestige Token: a star in a ring. Also on the Story start screen's token badge. */
export function TokenIcon({ className }: { className?: string }) {
  return (
    <svg className={className ?? styles.icon} viewBox="0 0 24 24" aria-hidden="true">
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
