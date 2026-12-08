import { useModalSheet } from '../../a11y/useModalSheet';
import { useState } from 'react';
import type { Color, PieceType } from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import styles from './PromotionModal.module.css';
import PieceArt from '../Piece/PieceArt';

interface PromotionModalProps {
  color: Color;
  /** Piece set id (#245), so the choices match the pieces on the board. */
  pieceSet?: string;
  /** Your own chess set: the set each piece type is drawn in. Overrides `pieceSet` per type. */
  setFor?: (type: string) => string;
  /** Pieces the modifiers allow. Defaults to the four promotion pieces. */
  allowed?: readonly PieceType[];
  /** The second argument is true when the player chose to revive their partner (2v1). */
  onChoose: (piece: PieceType, revive?: boolean) => void;
  /** 2v1: the partner is out, so this promotion may revive them. The new piece goes to the partner. */
  reviveOffer?: boolean;
  /** Also used to pick a Moneyball drop. */
  heading?: string;
  /** Shows a Cancel button. */
  onCancel?: () => void;
}

const CHOICES: { type: PieceType; label: string }[] = [
  { type: 'queen', label: 'Queen' },
  { type: 'rook', label: 'Rook' },
  { type: 'bishop', label: 'Bishop' },
  { type: 'knight', label: 'Knight' },
  { type: 'chancellor', label: 'Chancellor' },
  { type: 'archbishop', label: 'Archbishop' },
  { type: 'elephant', label: 'Elephant' },
  { type: 'camel', label: 'Camel' },
  { type: 'nightrider', label: 'Nightrider' },
  { type: 'egg', label: 'Egg' },
  { type: 'royal_guard', label: 'Royal Guard' },
  { type: 'pigeon', label: 'Pigeon' },
  { type: 'cannon', label: 'Cannon' },
  { type: 'grasshopper', label: 'Grasshopper' },
  { type: 'bodyguard', label: 'Bodyguard' },
  { type: 'pawn', label: 'Pawn' },
];

export default function PromotionModal({ color, allowed, onChoose, heading = 'Promote Pawn', onCancel, pieceSet, setFor, reviveOffer = false }: PromotionModalProps) {
  const [revive, setRevive] = useState(reviveOffer);
  const choices = CHOICES.filter(choice => (allowed ?? CHOICES.slice(0, 4).map(c => c.type)).includes(choice.type));
  // Keyboard (#893): focus goes to the first piece and Tab stays in the picker.
  // Escape only where there is a Cancel (Buy Back). A promotion must pick a piece.
  const sheet = useModalSheet(true, onCancel ?? (() => {}), { escape: Boolean(onCancel) });
  return (
    <div ref={sheet} className={styles.backdrop} role="dialog" aria-modal="true" aria-label={heading}>
      <div className={styles.card}>
        <p className={styles.heading}>{heading}</p>
        <p className={styles.sub}>{color === 'white' ? 'White' : 'Black'} — choose a piece</p>
        {reviveOffer && (
          <label className={styles.revive}>
            <input type="checkbox" checked={revive} onChange={event => setRevive(event.target.checked)} />
            <span>Revive partner. The new piece is theirs.</span>
          </label>
        )}
        <div className={styles.choices}>
          {choices.map(({ type, label }) => (
            <button
              key={type}
              className={`${styles.choice} ${styles[color]}`}
              onClick={() => {
                playClick();
                onChoose(type, reviveOffer && revive);
              }}
              aria-label={heading === 'Promote Pawn' ? `Promote to ${label}` : label}
            >
              <PieceArt type={type} color={color} set={setFor?.(type) ?? pieceSet} className={styles.symbol} />
              <span className={styles.label}>{label}</span>
            </button>
          ))}
        </div>
        {onCancel && (
          <button type="button" className={styles.cancel} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
