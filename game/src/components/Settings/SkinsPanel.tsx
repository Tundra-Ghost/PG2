import type { Color, PieceType } from '@pigeon-chess/game-core';
import { NewTag } from '../NewHere/NewHere';
import PieceArt from '../Piece/PieceArt';
import { emptyProgression, ownedItems } from '../../gameCoreLite';
import { readAchievements } from '../../achievements';
import { readProgression, storyClearItems } from '../../progression';
import { setSkinChoice, useSkinChoice } from '../../skins/choice';
import { GERALD_LOOKS } from '../../skins/packs';
import { BOARD_THEME_LIST, MOVE_EFFECT_LIST, PIECE_SET_LIST, boardTheme, type BoardThemePack } from '../../skins/packs';
import { setStatus, wholeSetChoice, wholeSetNote, wholeSetOf } from '../../skins/wholeSet';
import { playClick } from '../../sound';
import { useState } from 'react';
import styles from './SkinsPanel.module.css';
import { RadioGroup } from '../../a11y/radioGroup';

/** Four squares with pieces on them, in a board theme and piece set. */
function Strip({ theme, set, pieces }: { theme: BoardThemePack; set: string; pieces: [PieceType, Color][] }) {
  return (
    <span className={styles.strip} aria-hidden="true">
      {pieces.map(([type, color], i) => (
        <span key={i} className={styles.square} style={{ background: i % 2 ? theme.dark : theme.light }}>
          <PieceArt type={type} color={color} set={set} className={styles.piece} />
        </span>
      ))}
    </span>
  );
}

function Option({ selected, label, blurb, onPick, children, isNew = false }: {
  selected: boolean;
  /** Just arrived (unlocks.ts): a New tag by its name. */
  isNew?: boolean;
  label: string;
  blurb: string;
  onPick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      className={`${styles.option} ${selected ? styles.selected : ''}`}
      onClick={() => {
        playClick();
        onPick();
      }}
    >
      {children}
      <span className={styles.text}>
        <span className={styles.name}>{label}{isNew && <NewTag />}</span>
        <span className={styles.blurb}>{blurb}</span>
      </span>
      <span className={styles.tick} aria-hidden="true">{selected ? '✓' : ''}</span>
    </button>
  );
}

/**
 * Item ids this browser knows the player owns: the starter packs, found items,
 * achievement rewards and Tower clear rewards. Reward packs only show once owned; the server
 * checks the choice again for an account.
 */
export function ownedLookIds(): Set<string> {
  const save = readProgression()?.save ?? emptyProgression();
  const unlocked = readAchievements()?.progress.unlocked ?? {};
  return new Set([...Object.keys(ownedItems(save, unlocked)), ...storyClearItems()]);
}

/**
 * Settings, Looks tab (#245): piece sets, board themes and move effects.
 * Every pack is free. Choices are saved to the account, or this browser for a guest.
 */
export interface SkinsPanelProps {
  /** False on the Skins page, where the set builder shows the piece sets. */
  withPieces?: boolean;
  /** Opens the Skins page. Left out in a match and on the Skins page itself. */
  onOpenSkins?: () => void;
  /** Item ids that just arrived ("board:playroom"), tagged New. */
  newIds?: ReadonlySet<string>;
}

export default function SkinsPanel({ withPieces = true, onOpenSkins, newIds }: SkinsPanelProps) {
  const isNew = (id: string) => Boolean(newIds?.has(id));
  const choice = useSkinChoice();
  const theme = boardTheme(choice.board);
  const owned = ownedLookIds();
  const has = (id: string) => owned.has(id);
  const whole = wholeSetOf(choice);
  // The note only shows while the set it is about is still the whole set.
  const [note, setNote] = useState<{ set: string; text: string } | null>(null);
  const noteText = note && whole === note.set ? note.text : '';
  // The current pick always shows, so the list never hides what is in use.
  const pieceSets = PIECE_SET_LIST.filter(set => owned.has(`pieces:${set.id}`) || set.id === choice.pieces);
  const boards = BOARD_THEME_LIST.filter(board => owned.has(`board:${board.id}`) || board.id === choice.board);
  const moves = MOVE_EFFECT_LIST.filter(effect => owned.has(`move:${effect.id}`) || effect.id === choice.move);
  // Gerald's companion skins (tower-5.md section 11): shown once one is owned.
  const companions = GERALD_LOOKS.filter(c => c.id === 'gerald' || owned.has(`companion:gerald_${c.id}`) || c.id === choice.companion);
  return (
    <div className={styles.panel}>
      {withPieces && (
        <>
          <p className={styles.note}>Looks only: nothing here changes the rules. Find more in Story and achievements.</p>
          {onOpenSkins && (
            <button
              type="button"
              className={styles.openSkins}
              onClick={() => {
                playClick();
                onOpenSkins();
              }}
            >
              Open the Skins page: mix pieces and dress your pigeon
            </button>
          )}
          <h3 className={styles.heading} id="skins-pieces">Piece set (whole set)</h3>
          <p className={styles.setStatus}>
            <span className={whole ? styles.statusWhole : styles.statusMixed}>{whole ? 'Whole' : 'Mixed'}</span>
            <span>{setStatus(choice)}{whole ? '' : ' Picking a set here uses it for every piece. Mix pieces on the Skins page.'}</span>
          </p>
          <p className={styles.wholeNote} role="status" aria-live="polite">{noteText}</p>
          <RadioGroup aria-labelledby="skins-pieces" className={styles.group}>
            {pieceSets.map(set => (
              <Option
                key={set.id}
                selected={whole === set.id}
                label={set.name}
                blurb={set.blurb}
                onPick={() => {
                  const text = wholeSetNote(choice, set.id, has);
                  setNote(text ? { set: set.id, text } : null);
                  setSkinChoice(wholeSetChoice(set.id));
                }}
              >
                <Strip theme={theme} set={set.id} pieces={[['king', 'white'], ['knight', 'white'], ['queen', 'black'], ['pawn', 'black']]} />
              </Option>
            ))}
          </RadioGroup>
        </>
      )}

      <h3 className={styles.heading} id="skins-board">Board</h3>
      <RadioGroup aria-labelledby="skins-board" className={styles.group}>
        {boards.map(board => (
          <Option key={board.id} selected={choice.board === board.id} isNew={isNew(`board:${board.id}`)} label={board.name} blurb={board.blurb} onPick={() => setSkinChoice({ board: board.id })}>
            <Strip theme={board} set={choice.pieces} pieces={[['rook', 'white'], ['bishop', 'black'], ['pawn', 'white'], ['king', 'black']]} />
          </Option>
        ))}
      </RadioGroup>

      <h3 className={styles.heading} id="skins-move">Move effect</h3>
      <RadioGroup aria-labelledby="skins-move" className={styles.group}>
        {moves.map(effect => {
          const selected = choice.move === effect.id;
          return (
            <Option key={effect.id} selected={selected} isNew={isNew(`move:${effect.id}`)} label={effect.name} blurb={effect.blurb} onPick={() => setSkinChoice({ move: effect.id })}>
              {/* The chosen effect plays on a loop; Reduce Motion shows the piece standing still. */}
              <span className={`${styles.strip} ${styles.demo} ${selected ? styles[`fx-${effect.id}`] : ''}`} aria-hidden="true">
                {[0, 1, 2, 3].map(i => (
                  <span key={i} className={styles.square} style={{ background: i % 2 ? theme.dark : theme.light }} />
                ))}
                <span className={styles.feathers}><i /><i /><i /></span>
                <span className={styles.ring} />
                <span className={styles.typed} />
                <span className={styles.mover}>
                  <PieceArt type="knight" color="white" set={choice.pieces} className={styles.piece} />
                </span>
              </span>
            </Option>
          );
        })}
      </RadioGroup>

      {companions.length > 1 && (
        <>
          <h3 className={styles.heading} id="skins-gerald">Gerald</h3>
          <RadioGroup aria-labelledby="skins-gerald" className={styles.group}>
            {companions.map(c => (
              <Option key={c.id} selected={(choice.companion ?? 'gerald') === c.id} isNew={isNew(`companion:gerald_${c.id}`)} label={c.name} blurb={c.blurb} onPick={() => setSkinChoice({ companion: c.id === 'gerald' ? undefined : c.id })}>
                <span className={styles.strip} aria-hidden="true">
                  <span className={styles.square} style={{ background: theme.light }}>
                    <img className={styles.bird} src={c.sprite} alt="" />
                  </span>
                </span>
              </Option>
            ))}
          </RadioGroup>
        </>
      )}
    </div>
  );
}
