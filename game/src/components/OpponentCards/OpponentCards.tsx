import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Color, GameState } from '@pigeon-chess/game-core';
import { ModifierIcon, ShopIcon } from '../ModifierIcon/ModifierIcon';
import { playClick } from '../../sound';
import { opponentCardRows } from './opponentCards';
import styles from './OpponentCards.module.css';

interface OpponentCardsProps {
  state: GameState;
  /** The opponent's colour: their owned cards are listed. */
  opponent: Color;
  /** Their name, for the sheet's heading. */
  name: string;
}

/**
 * A small cards icon with a count on the opponent's strip. Tap it for a short
 * sheet of their active modifiers; tap a row for its full rules. Shows only
 * what the Modifiers drawer shows this player. Nothing when they brought none.
 */
export default function OpponentCards({ state, opponent, name }: OpponentCardsProps) {
  const rows = opponentCardRows(state, opponent);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const shut = () => {
    setOpen(false);
    chip.current?.focus();
  };
  const shutRef = useRef(shut);
  shutRef.current = shut;

  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') shutRef.current();
      if (e.key !== 'Tab' || !sheet.current) return;
      // Keep Tab inside the sheet (as ModRulesSheet does).
      const items = sheet.current.querySelectorAll<HTMLElement>('button');
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (rows.length === 0) return null;
  const anyMore = rows.some(row => row.rules && row.rules !== row.line);

  return (
    <>
      <button
        ref={chip}
        type="button"
        className={styles.chip}
        aria-label={`${name}'s modifiers: ${rows.length}`}
        aria-haspopup="dialog"
        onClick={e => {
          // The strip may open the opponent's dossier; this button only opens the sheet.
          e.stopPropagation();
          playClick();
          setExpanded(null);
          setOpen(true);
        }}
      >
        <CardsGlyph />
        <span className={styles.count}>{rows.length}</span>
      </button>
      {/* On the page body: the strip's corner is moved with a transform, which would trap a fixed layer. */}
      {open && createPortal(
        <div className={styles.backdrop} onClick={shut}>
          <div
            ref={sheet}
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="opponent-cards-title"
            onClick={e => e.stopPropagation()}
          >
            <div className={styles.head}>
              <h2 id="opponent-cards-title" className={styles.title}>
                {name}'s modifiers
              </h2>
              <button ref={close} type="button" className={styles.close} onClick={shut} aria-label="Close">
                ×
              </button>
            </div>
            <ul className={styles.list}>
              {rows.map(row => {
                const isOpen = expanded === row.id;
                const more = Boolean(row.rules && row.rules !== row.line);
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      className={styles.row}
                      {...(more ? { 'aria-expanded': isOpen } : {})}
                      onClick={() => {
                        if (!more) return;
                        playClick();
                        setExpanded(isOpen ? null : row.id);
                      }}
                    >
                      <span className={styles.icon} aria-hidden="true">
                        {row.house ? <ShopIcon id={row.id} size={28} /> : <ModifierIcon id={row.id} size={28} />}
                      </span>
                      <span className={styles.text}>
                        <span className={styles.name}>
                          {row.name}
                          {row.house ? <span className={styles.tag}> · House Rule</span> : null}
                        </span>
                        <span className={styles.line}>{row.line}</span>
                        {isOpen && more ? <span className={styles.rules}>{row.rules}</span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {anyMore ? <p className={styles.hint}>Tap a card for its full rules.</p> : null}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Two stacked cards, line style like the modifier icons. */
function CardsGlyph() {
  return (
    <svg className={styles.glyph} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="7" y="3" width="12" height="16" rx="2" />
      <path d="M5 7v12a2 2 0 0 0 2 2h9" />
    </svg>
  );
}
