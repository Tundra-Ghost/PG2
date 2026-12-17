import { illustration } from './illustration';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CATEGORY_COLORS, getModifierSummary, type ModifierCard, type ModifierCategory } from '../../gameCoreLite';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import PrototypeRules from '../PrototypeRules/PrototypeRules';
import { getCurseLabel, getTierLabel } from '../../modifiers/presentation';
import styles from './ModCard.module.css';

/** Short category names for the card badge. */
export const CATEGORY_SHORT: Record<ModifierCategory, string> = {
  A: 'Board',
  B: 'Cursed',
  C: 'Ability',
  D: 'Fog',
  E: 'Army',
};

export function costText(cost: number): string {
  if (cost > 0) return `+${cost} pts`;
  return `${cost} pts`;
}

/** The first sentence of a card's text. */
export function firstSentence(text: string): string {
  const match = /^(.+?[.!?])(?=\s|$)/.exec(text.trim());
  return match ? match[1] : text;
}

/** The one short line a card shows: its summary, or the first sentence of its rules. */
export function oneLine(card: ModifierCard): string {
  return getModifierSummary(card.id) ?? firstSentence(card.prototypeRules ?? card.description);
}

/** Style for any element that hosts a card face: sets the category colour. */
export function catStyle(category: ModifierCategory): CSSProperties {
  return { '--cat': CATEGORY_COLORS[category] } as CSSProperties;
}

/** Class names for the host element (a button or article) of a card face. */
export const modCardClass = {
  card: styles.card,
  tall: styles.tall,
  row: styles.row,
  mine: styles.mine,
  muted: styles.muted,
  /** The park palette: cream, wood and ink (park-skinned screens). */
  parchment: styles.parchment,
  /** Phones: a shorter tall card, so two rows of the draft grid fit on screen. */
  compact: styles.compact,
};

export function CostBadge({ cost }: { cost: number }) {
  return <span className={`${styles.badge} ${styles.cost} ${cost < 0 ? styles.refund : ''}`}>{costText(cost)}</span>;
}

export function CategoryBadge({ category }: { category: ModifierCategory }) {
  return (
    <span className={`${styles.badge} ${styles.catBadge}`}>
      <span className={styles.dot} aria-hidden="true" />
      {CATEGORY_SHORT[category]}
    </span>
  );
}

/**
 * The inside of a modifier card: a strong icon, the name, one short line,
 * and cost and category as badges. The host element supplies the frame
 * (`modCardClass.card` plus `tall` or `row`) and what a tap does.
 */
export function ModCardFace({
  card,
  tag,
  tagStrong,
  extra,
  iconSize,
  costOnArt = false,
}: {
  card: ModifierCard;
  /** A small state badge: "Your pick", "Coming soon". */
  tag?: string | null;
  tagStrong?: boolean;
  /** Extra badge content after the category. */
  extra?: ReactNode;
  iconSize?: number;
  /** The draft: the cost is the deciding number, so it is drawn in the card's top-left corner over the art. */
  costOnArt?: boolean;
}) {
  return (
    <>
      <span className={`${styles.art} ${costOnArt ? styles.artWithCost : ''}`} aria-hidden="true">
        <span className={styles.painting} style={illustration(card.id)} />
        <ModifierIcon id={card.id} size={iconSize ?? 50} className={styles.icon} />
      </span>
      <span className={styles.body}>
        <span className={styles.name}>{card.name}</span>
        {card.subtitle && <span className={styles.subtitle}>{card.subtitle}</span>}
        <span className={`${styles.line} ${costOnArt ? styles.lineDraft : ''}`}>{oneLine(card)}</span>
        <span className={styles.badges}>
          {!costOnArt && <CostBadge cost={card.cost} />}
          <CategoryBadge category={card.category} />
          {tag && <span className={`${styles.badge} ${styles.tag} ${tagStrong ? styles.tagStrong : ''}`}>{tag}</span>}
          {extra}
        </span>
      </span>
      {/* After the name in reading order (screen readers hear the name first), drawn in the corner. */}
      {costOnArt && (
        <span className={styles.costCorner}>
          <CostBadge cost={card.cost} />
        </span>
      )}
    </>
  );
}

/** The full rules of a card in a sheet: for the vault and the Roost. */
/** `parchment` (the default) dresses the sheet in the park palette; a blue screen (the profile
 *  viewer over a match) passes false and keeps the navy sheet. */
export function ModRulesSheet({ card, onClose, preview, parchment = true }: { preview?: ReactNode; card: ModifierCard; onClose: () => void; parchment?: boolean }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  // The card that opened the sheet gets focus back when it closes.
  const openerRef = useRef<HTMLElement | null>(typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null));
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const opener = openerRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key !== 'Tab' || !sheetRef.current) return;
      // Keep Tab inside the sheet.
      const items = sheetRef.current.querySelectorAll<HTMLElement>('button, summary, a[href], [tabindex]:not([tabindex="-1"])');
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
    return () => {
      window.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, []);
  const summary = getModifierSummary(card.id);
  return (
    <div className={`${styles.backdrop} ${parchment ? styles.parchment : ''}`} onClick={onClose}>
      <div
        ref={sheetRef}
        className={`${styles.sheet} ${parchment ? styles.parchment : ''}`}
        style={catStyle(card.category)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mod-rules-title"
        onClick={e => e.stopPropagation()}
      >
        <ModRulesHead card={card} titleId="mod-rules-title" />
        {preview}
        {summary && <p className={styles.sheetSummary}>{summary}</p>}
        <p className={styles.sheetMeta}>
          {getTierLabel(card.tier)} · {getCurseLabel(card.curseLevel)}
        </p>
        <p className={styles.sheetLabel}>Full rules</p>
        <p className={styles.sheetMeta}>{card.typeLine}</p>
        <p className={styles.sheetText}>{card.description}</p>
        <PrototypeRules text={card.prototypeRules} />
        {card.flavor && <p className={styles.sheetFlavor}>{card.flavor}</p>}
        <button type="button" className={styles.close} onClick={onClose} autoFocus>
          Close
        </button>
      </div>
    </div>
  );
}

/** Icon, name and badges at the top of a full-rules sheet. */
export function ModRulesHead({ card, titleId, end }: { card: ModifierCard; titleId: string; end?: ReactNode }) {
  return (
    <div className={styles.head}>
      <span className={`${styles.art} ${styles.headArt}`} aria-hidden="true">
        <span className={styles.painting} style={illustration(card.id)} />
        <ModifierIcon id={card.id} size={48} className={styles.icon} />
      </span>
      <span className={styles.headText}>
        <h3 id={titleId} className={styles.headName}>{card.name}</h3>
        {card.subtitle && <span className={styles.headSubtitle}>{card.subtitle}</span>}
        <span className={styles.badges}>
          <CostBadge cost={card.cost} />
          <CategoryBadge category={card.category} />
        </span>
      </span>
      {end}
    </div>
  );
}
