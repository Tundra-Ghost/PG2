import {
  MIX_PIECE_TYPES,
  PIECE_SET_IDS,
  pieceSetFor,
  type MixPieceType,
  type PieceMix,
  type PieceSetId,
} from '../../gameCoreLite';
import { NewTag } from '../NewHere/NewHere';
import PieceArt from '../Piece/PieceArt';
import { Picker } from '../ParkUI/Picker';
import { setSkinChoice, useSkinChoice } from '../../skins/choice';
import { boardTheme, pieceSet } from '../../skins/packs';
import { setStatus, wholeSetChoice, wholeSetIds, wholeSetNote, wholeSetOf } from '../../skins/wholeSet';
import { playClick } from '../../sound';
import { useState } from 'react';
import styles from '../Skins/SkinsScreen.module.css';

/** Tapping a row's label opens its picker, as a <label> did for the old select. */
export function openNextPicker(event: { currentTarget: Element }) {
  (event.currentTarget.nextElementSibling?.querySelector('button') as HTMLButtonElement | null)?.click();
}

const TYPE_LABEL: Record<MixPieceType, string> = {
  king: 'King',
  queen: 'Queen',
  rook: 'Rooks',
  bishop: 'Bishops',
  knight: 'Knights',
  pawn: 'Pawns',
};

/** Sets the player may use for one piece type: owned whole, or that piece owned alone. */
export function setsFor(type: MixPieceType, owned: Record<string, string>): PieceSetId[] {
  return PIECE_SET_IDS.filter(
    (set) => pieceSet(set).mixable !== false && (`pieces:${set}` in owned || `piece:${set}:${type}` in owned),
  );
}

/**
 * The choice with one type's set changed and every other type kept as it looks
 * now. The King's set is the base (changed-army pieces use it too).
 */
export function withPick(
  choice: { pieces: PieceSetId; mix?: PieceMix },
  type: MixPieceType,
  set: PieceSetId,
  owned: Record<string, string>,
): { pieces: PieceSetId; mix: PieceMix } {
  // A whole-only set never joins a mix: the other types go back to classic.
  const keep = (t: MixPieceType) => {
    const now = pieceSetFor(choice, t);
    return pieceSet(now).mixable === false ? 'classic' : now;
  };
  const full = Object.fromEntries(MIX_PIECE_TYPES.map((t) => [t, t === type ? set : keep(t)])) as Record<
    MixPieceType,
    PieceSetId
  >;
  // The base is the King's set when it is owned whole (changed-army pieces use it); otherwise it stays.
  const base =
    `pieces:${full.king}` in owned
      ? full.king
      : pieceSet(choice.pieces).mixable === false
        ? 'classic'
        : choice.pieces;
  // normalizeSkins drops the entries equal to the base.
  return { pieces: base, mix: full };
}

/**
 * Your own chess set (docs/progression.md section 3): a set per piece type.
 * Colours stay fixed by side in every set, so White and Black always read apart.
 */
/** `newIds`: item ids that just arrived ("pieces:park"), tagged New. */
export default function SetBuilder({
  owned,
  newIds,
}: {
  owned: Record<string, string>;
  newIds?: ReadonlySet<string>;
}) {
  const choice = useSkinChoice();
  const theme = boardTheme(choice.board);

  const has = (id: string) => id in owned;
  const whole = wholeSetOf(choice);
  // The note only shows while the set it is about is still the whole set.
  const [note, setNote] = useState<{ set: PieceSetId; text: string } | null>(null);
  const noteText = note && whole === note.set ? note.text : '';

  const pick = (type: MixPieceType, set: PieceSetId) => {
    playClick();
    setNote(null);
    setSkinChoice(withPick(choice, type, set, owned));
  };

  const applyWhole = (set: PieceSetId) => {
    playClick();
    const text = wholeSetNote(choice, set, has, true);
    setNote(text ? { set, text } : null);
    setSkinChoice(wholeSetChoice(set));
  };

  return (
    <section className={styles.builder} aria-labelledby="set-builder-title">
      <h2 id="set-builder-title" className={styles.h2}>
        Your set
      </h2>
      <p className={styles.lede}>
        Use one set for every piece, or pick a set for each piece. White and Black keep their colours in every set.
        Opponents see your mix unless they turn that off in Settings.
      </p>
      <p className={styles.setStatus}>
        <span className={whole ? styles.statusWhole : styles.statusMixed}>{whole ? 'Whole' : 'Mixed'}</span>
        <span>{setStatus(choice)}</span>
      </p>
      <h3 className={styles.h3} id="whole-set-title">
        Use whole set
      </h3>
      <ul className={styles.wholeSets} aria-labelledby="whole-set-title">
        {wholeSetIds(has).map((set) => {
          const on = whole === set;
          return (
            <li key={set} className={`${styles.wholeSet} ${on ? styles.wholeSetOn : ''}`}>
              <span className={styles.preview} aria-hidden="true">
                <span className={styles.previewSq} style={{ background: theme.light }}>
                  <PieceArt type="king" color="white" set={set} className={styles.previewPiece} />
                </span>
                <span className={`${styles.previewSq} ${styles.wideOnly}`} style={{ background: theme.dark }}>
                  <PieceArt type="pawn" color="black" set={set} className={styles.previewPiece} />
                </span>
              </span>
              <span className={styles.wholeName}>
                {pieceSet(set).name}
                {newIds?.has(`pieces:${set}`) && <NewTag />}
              </span>
              <button
                type="button"
                className={styles.wholeButton}
                aria-current={on ? 'true' : undefined}
                aria-label={`${on ? 'In use' : 'Use whole set'}: ${pieceSet(set).name}`}
                onClick={() => {
                  if (!on) applyWhole(set);
                }}
              >
                {on ? (
                  'In use'
                ) : (
                  <>
                    {/* "Use" on small phones: the heading above already says "Use whole set". */}
                    <span className={styles.wholeLong}>Use whole set</span>
                    <span className={styles.wholeShort} aria-hidden="true">
                      Use
                    </span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.wholeNote} role="status" aria-live="polite">
        {noteText}
      </p>
      <h3 className={styles.h3}>Or pick each piece</h3>
      <div className={styles.builderRows}>
        {MIX_PIECE_TYPES.map((type) => {
          const current = pieceSetFor(choice, type);
          const allowed = setsFor(type, owned);
          // The current set always shows, so the menu never claims a pick that isn't made.
          const options = allowed.includes(current) ? allowed : [current, ...allowed];
          return (
            <div key={type} className={styles.builderRow}>
              <span className={styles.preview} aria-hidden="true">
                <span className={styles.previewSq} style={{ background: theme.light }}>
                  <PieceArt type={type} color="white" set={current} className={styles.previewPiece} />
                </span>
                <span className={styles.previewSq} style={{ background: theme.dark }}>
                  <PieceArt type={type} color="black" set={current} className={styles.previewPiece} />
                </span>
              </span>
              <span className={styles.builderLabel} aria-hidden="true" onClick={openNextPicker}>
                {TYPE_LABEL[type]}
              </span>
              <Picker
                className={styles.picker}
                hideLabel
                label={`${TYPE_LABEL[type]}: piece set`}
                value={current}
                onChange={(set) => pick(type, set)}
                options={options.map((set) => ({ value: set, label: pieceSet(set).name }))}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
