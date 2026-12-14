import { forwardRef, useEffect, useRef, useState, type ReactNode } from 'react';
import { motionScale } from '../../settings';
import { napkinDef, type RunAction, type RunRecord, type RunSession } from '@pigeon-chess/game-core';
import { boonSlots, mapNapkinPlays, napkinKindLabel, napkinName, RARITY_LABEL, type BoonRow } from './napkinView';
import { ShopIcon } from '../ModifierIcon/ModifierIcon';
import styles from './Satchel.module.css';
import { playClick } from '../../sound';

/**
 * The Story run shop's screens for Napkins (docs/design/story-run-shop.md
 * sections 3 and 6): the Satchel (Napkins and Boons), the starting pack
 * reveal, the Napkin pick and the full-hand discard.
 */

/**
 * The pack reveal: each napkin turns over 45 ms after the one before, 200 ms
 * each, so five are done in under 400 ms. A tap shows them all at once.
 */
export const PACK_STAGGER_MS = 45;
export const PACK_FLIP_MS = 200;

/** One napkin, drawn on a napkin shape so it never looks like a card. */
export function NapkinTile({ id, children, flip }: { id: string; children?: ReactNode; flip?: number }) {
  const def = napkinDef(id);
  return (
    <div className={`${styles.napkin} ${flip !== undefined ? styles.flip : ''}`} style={flip !== undefined ? { animationDelay: `${flip * PACK_STAGGER_MS * motionScale()}ms`, animationDuration: `${PACK_FLIP_MS * motionScale()}ms` } : undefined} data-rarity={def?.rarity ?? 'common'}>
      <ShopIcon id={id} size={40} className={styles.napkinIcon} />
      <p className={styles.napkinType}>
        {napkinKindLabel(id)} · {RARITY_LABEL[def?.rarity ?? 'common']}
      </p>
      <h3 className={styles.napkinName}>{napkinName(id)}</h3>
      <p className={styles.napkinRule}>{def?.rule ?? ''}</p>
      {children}
    </div>
  );
}

/** The Satchel button for the run's top bar, with the Napkin count. */
export const SatchelButton = forwardRef<HTMLButtonElement, { count: number; onOpen: () => void }>(function SatchelButton({ count, onOpen }, ref) {
  return (
    <button ref={ref} type="button" className={styles.satchelButton} onClick={() => { playClick(); onOpen(); }} aria-label={`Satchel: ${count} Napkin${count === 1 ? '' : 's'}`}>
      <ShopIcon id="napkin" size={22} /> Satchel <span className={styles.count} aria-hidden="true">{count}</span>
    </button>
  );
});

interface SatchelProps {
  session: RunSession;
  record: RunRecord;
  cardName: (id: string) => string;
  onAct: (action: RunAction) => void;
  onClose: () => void;
}

/** A bottom sheet on a phone, a side panel on a desktop. Two tabs: Napkins and Boons. */
export function Satchel({ session, record, cardName, onAct, onClose }: SatchelProps) {
  const [tab, setTab] = useState<'napkins' | 'boons'>('napkins');
  const [targetFor, setTargetFor] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Choosing a card: Escape goes back, not out.
        if (targetFor) setTargetFor(null);
        else onClose();
        return;
      }
      // Keep Tab inside the sheet.
      if (e.key !== 'Tab' || !sheet.current) return;
      const focusable = [...sheet.current.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const inside = sheet.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, targetFor]);

  const hand = session.run.napkins ?? [];
  const plays = new Map(mapNapkinPlays(session, record).map(p => [p.id, p]));
  const picking = targetFor ? plays.get(targetFor) : undefined;
  const slots = boonSlots(session.run.boons);

  const play = (action: RunAction) => {
    setTargetFor(null);
    onAct(action);
  };

  return (
    <div className={styles.backdrop} onClick={e => e.target === e.currentTarget && onClose()}>
      <div ref={sheet} className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="satchel-title">
        <div className={styles.sheetHead}>
          <h2 id="satchel-title" ref={heading} tabIndex={-1} className={styles.title}>Satchel</h2>
          <button type="button" className={styles.close} onClick={() => { playClick(); onClose(); }}>
            Close
          </button>
        </div>
        <div className={styles.tabs} role="tablist">
          <button type="button" role="tab" id="satchel-tab-napkins" aria-controls="satchel-panel" aria-selected={tab === 'napkins'} className={`${styles.tab} ${tab === 'napkins' ? styles.tabOn : ''}`} onClick={() => { playClick(); setTab('napkins'); }}>
            Napkins ({hand.length})
          </button>
          <button type="button" role="tab" id="satchel-tab-boons" aria-controls="satchel-panel" aria-selected={tab === 'boons'} className={`${styles.tab} ${tab === 'boons' ? styles.tabOn : ''}`} onClick={() => { playClick(); setTab('boons'); }}>
            Boons ({session.run.boons?.length ?? 0})
          </button>
        </div>

        {tab === 'napkins' && picking && (
          <div className={styles.panel} id="satchel-panel" role="tabpanel" aria-labelledby={`satchel-tab-${tab}`}>
            <p className={styles.note}>{targetFor === 'napkin:eraser' ? 'Which curse goes?' : 'Which card do you trade in?'}</p>
            <ul className={styles.list}>
              {picking.targets.map(card => (
                <li key={card}>
                  <button type="button" className={styles.option} onClick={() => play({ t: 'napkin', napkinId: picking.id, target: card })}>
                    {cardName(card)}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className={styles.ghost} onClick={() => setTargetFor(null)}>
              Back
            </button>
          </div>
        )}

        {tab === 'napkins' && !picking && (
          <div className={styles.panel} id="satchel-panel" role="tabpanel" aria-labelledby={`satchel-tab-${tab}`}>
            {hand.length === 0 && <p className={styles.note}>No Napkins. Win Tough Matches or shop to get more.</p>}
            {hand.length > 0 && <p className={styles.note}>Map Napkins play from here. Match Napkins play in a match, one per match.</p>}
            <ul className={styles.grid}>
              {hand.map((id, i) => {
                const p = plays.get(id);
                return (
                  <li key={`${id}-${i}`}>
                    <NapkinTile id={id}>
                      {p && (
                        <>
                          <button
                            type="button"
                            className={styles.play}
                            disabled={p.reason !== null}
                            onClick={() => (p.targets.length ? setTargetFor(id) : play({ t: 'napkin', napkinId: id }))}
                          >
                            Play
                          </button>
                          {p.reason && <p className={styles.why}>{p.reason}</p>}
                        </>
                      )}
                    </NapkinTile>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {tab === 'boons' && (
          <div className={styles.panel} id="satchel-panel" role="tabpanel" aria-labelledby={`satchel-tab-${tab}`}>
            <h3 className={styles.slotHead}>Board</h3>
            <BoonLine row={slots.board} empty="No Board Boon" />
            <h3 className={styles.slotHead}>Pieces</h3>
            <ul className={styles.list}>
              {(['pawn', 'knight', 'bishop', 'rook'] as const).map(type => (
                <li key={type} className={styles.slot}>
                  <span className={styles.slotType}>{type}</span>
                  <BoonLine row={slots.pieces[type]} empty="Empty" />
                </li>
              ))}
            </ul>
            <h3 className={styles.slotHead}>Perks</h3>
            {slots.perks.length === 0 ? <p className={styles.note}>No Perks yet.</p> : (
              <ul className={styles.list}>
                {slots.perks.map(row => (
                  <li key={row.id}>
                    <BoonLine row={row} empty="" />
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.note}>Board and Piece Boons stay off in boss fights.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function BoonLine({ row, empty }: { row: BoonRow | null; empty: string }) {
  if (!row) return <p className={styles.empty}>{empty}</p>;
  return (
    <div className={styles.boon}>
      <ShopIcon id={row.id} size={28} className={styles.boonIcon} />
      <strong>{row.name}</strong>
      {row.target && <span className={styles.boonTarget}> on {row.target}</span>}
      <p className={styles.boonRule}>{row.rule}</p>
    </div>
  );
}

/** The starting pack: the napkins flip over one by one (see PACK_STAGGER_MS), none with Reduce Motion. A tap or a key shows them all. */
export function PackReveal({ pack, onDone }: { pack: readonly string[]; onDone: () => void }) {
  const [skipped, setSkipped] = useState(false);
  return (
    <div className={styles.section} onKeyDown={() => setSkipped(true)}>
      <h2 className={styles.h2}>Your Napkins</h2>
      <p className={styles.note}>Viktor scribbled {pack.length} tricks on napkins. Each one works once. They are in your Satchel; Match Napkins play in a match, before your move, one per match.</p>
      {/* A tap anywhere on the pack skips the flip. */}
      <ul className={styles.grid} onPointerDown={() => setSkipped(true)}>
        {pack.map((id, i) => (
          <li key={`${id}-${i}`}>
            <NapkinTile id={id} flip={skipped ? undefined : i} />
          </li>
        ))}
      </ul>
      <button type="button" className={styles.primary} onClick={onDone}>
        Keep going
      </button>
    </div>
  );
}

/** Keep one Napkin from a pick (Tough Match, Elite, Scribble, Fortune Cookie), or none. */
export function NapkinPick({ offer, onPick }: { offer: readonly string[]; onPick: (id: string | null) => void }) {
  return (
    <div className={styles.section}>
      <h2 className={styles.h2}>Keep a Napkin</h2>
      <ul className={styles.grid}>
        {offer.map(id => (
          <li key={id}>
            <NapkinTile id={id}>
              <button type="button" className={styles.play} onClick={() => onPick(id)}>
                Keep
              </button>
            </NapkinTile>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.ghost} onClick={() => onPick(null)}>
        Keep none
      </button>
    </div>
  );
}

/** The hand is full: throw one away, the new one or one in hand. */
export function NapkinDiscard({ incoming, hand, limit, onThrow }: { incoming: string; hand: readonly string[]; limit: number; onThrow: (id: string) => void }) {
  return (
    <div className={styles.section}>
      <h2 className={styles.h2}>Your hand is full</h2>
      <p className={styles.note}>You can hold {limit} Napkins. Throw one away.</p>
      <h3 className={styles.slotHead}>New</h3>
      <ul className={styles.grid}>
        <li>
          <NapkinTile id={incoming}>
            <button type="button" className={`${styles.ghost} ${styles.play}`} onClick={() => onThrow(incoming)}>
              Throw away
            </button>
          </NapkinTile>
        </li>
      </ul>
      <h3 className={styles.slotHead}>In your hand</h3>
      <ul className={styles.grid}>
        {hand.map((id, i) => (
          <li key={`${id}-${i}`}>
            <NapkinTile id={id}>
              <button type="button" className={`${styles.ghost} ${styles.play}`} onClick={() => onThrow(id)}>
                Throw away
              </button>
            </NapkinTile>
          </li>
        ))}
      </ul>
    </div>
  );
}
