import { ArrowLeft } from 'lucide-react';
import { illustration } from '../ModCard/illustration';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Color, GameState, ModifierInstance } from '@pigeon-chess/game-core';
import {
  ALL_MODIFIERS,
  MODIFIER_IDS,
  movesUntilLava,
  isHistoryBlackout,
  CATEGORY_COLORS,
  CATEGORY_NAMES,
  masteryFlair,
  getStyle,
  modifierName,
  quirksOnCard,
  trinketsOnCard,
  type ModifierCategory,
} from '@pigeon-chess/game-core';
import {
  getModifierDisplayBucket,
  getModifierOwnershipLabel,
} from '../../modifiers/presentation';
import { playClick } from '../../sound';
import styles from './ModifierPanel.module.css';
import PrototypeRules from '../PrototypeRules/PrototypeRules';
import { ModifierIcon, ShopIcon } from '../ModifierIcon/ModifierIcon';
import { blip, cardFired, eventMark, firedSince, type FiredCard } from './firedCards';

interface ModifierPanelProps {
  state: GameState;
  collapsed?: boolean;
  selection?: [string | null, (key: string | null) => void];
  onToggleCollapsed?: () => void;
  playerLabel?: string;
  opponentLabel?: string;
  /** Mastery levels per side and card, for flair. Left out: no flair shows. */
  mastery?: Partial<Record<Color, Record<string, number>>>;
  /** Each side's Style per card (looks only): tints the card's icon and names the Style. */
  cardStyles?: Partial<Record<Color, Record<string, string>>>;
  /** The side "Your Draft" lists. Required: Story and online put you on Black too (#858). */
  playerColor: Color;
}

interface ModifierDisplay extends ModifierInstance {
  category?: ModifierCategory;
  categoryName?: string;
  color?: string;
  description?: string;
  prototypeRules?: string;
  typeLine?: string;
}

/**
 * The category colours as the drawer draws them, on its navy panel. Cursed red, Fog purple and
 * Ability blue are lighter here (same hue) so their icons stay at 3:1 or more down to the panel's
 * lightest, bottom edge (#1f4d87); on the cards they keep --cat-ink. Board and Army already pass.
 */
export const DRAWER_COLORS: Record<ModifierCategory, string> = {
  ...CATEGORY_COLORS,
  B: '#f08a7e',
  C: '#62b3f2',
  D: '#bb9bf5',
};

const modifierMeta = new Map(
  ALL_MODIFIERS.map(mod => [
    mod.id,
    {
      category: mod.category,
      categoryName: CATEGORY_NAMES[mod.category],
      color: DRAWER_COLORS[mod.category],
      description: mod.description,
      prototypeRules: mod.prototypeRules,
      typeLine: mod.typeLine,
    },
  ]),
);


const CATEGORY_LABELS: Record<ModifierCategory, string> = {
  A: 'Board',
  B: 'Curse',
  C: 'Ability',
  D: 'Fog',
  E: 'Army',
};

function modKey(mod: ModifierDisplay): string {
  return `${mod.id}-${mod.sourceColor ?? 'both'}-${mod.activeFor}`;
}

function bucketModifiers(
  modifiers: ModifierInstance[],
): Record<Color | 'both', ModifierDisplay[]> {
  const buckets: Record<Color | 'both', ModifierDisplay[]> = {
    white: [],
    both: [],
    black: [],
  };

  for (const mod of modifiers) {
    const meta = modifierMeta.get(mod.id);
    const bucket = getModifierDisplayBucket(mod);
    buckets[bucket].push({
      ...mod,
      category: meta?.category,
      categoryName: meta?.categoryName,
      color: meta?.color,
      description: meta?.description,
      prototypeRules: meta?.prototypeRules,
      typeLine: meta?.typeLine,
    });
  }

  for (const key of Object.keys(buckets) as Array<Color | 'both'>) {
    buckets[key].sort((a, b) => a.name.localeCompare(b.name));
  }

  return buckets;
}

function CategoryBadge({ mod, tint }: { mod: ModifierDisplay; tint?: string }) {
  if (!mod.category) return null;
  return (
    <div className={styles.categoryBadgeWrap}>
      <span
        className={styles.categoryTag}
        style={{
          color: mod.color,
          borderColor: `${mod.color}66`,
          background: `${mod.color}14`,
        }}
      >
        <ModifierIcon id={mod.id} size={22} {...(tint ? { style: { color: tint } } : {})} />
      </span>
      <span className={styles.categoryLabel}>{CATEGORY_LABELS[mod.category]}</span>
    </div>
  );
}

const FRAME_NAME = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' } as const;

function CompactCard({
  mod,
  level,
  quirkLine,
  styleId,
  onExpand,
  fired,
}: {
  mod: ModifierDisplay;
  /** Changes each time this card makes an event: the card blips once. */
  fired?: number;
  /** The drafter's Style for this card. */
  styleId?: string;
  /** The drafting player's Mastery level for this card, when known. */
  level?: number;
  /** The Quirks on this card, by side ("Their Quirk: Long Throw"). */
  quirkLine?: string;
  onExpand: () => void;
}) {
  const flair = level ? masteryFlair(mod.id, level) : null;
  const style = styleId ? getStyle(styleId) : undefined;
  const ref = useRef<HTMLButtonElement>(null);
  // Only a new event after it mounted: a list mounting again (expand, closing a card) stays still.
  const firedAtMount = useRef(fired);
  useEffect(() => {
    if (fired && fired !== firedAtMount.current) blip(ref.current, mod.color ?? 'rgb(240 192 64 / 0.8)', 1.015, true);
  }, [fired, mod.color]);
  return (
    <button
      ref={ref}
      type="button"
      className={styles.modCard}
      data-card-key={modKey(mod)}
      style={mod.color ? ({ '--accent-color': mod.color } as React.CSSProperties) : undefined}
      onClick={() => {
        playClick();
        onExpand();
      }}
      title="Read card"
    >
      <div className={styles.modTopRow}>
        <span className={styles.thumbnail} style={illustration(mod.id)} aria-hidden="true" />
        <div className={styles.modTitleBlock}>
          <span className={styles.modName}>{modifierName(mod.id, mod.name)}</span>
          {mod.typeLine && <span className={styles.typeLine}>{mod.typeLine}</span>}
          {/* Story House Rules: enemy-only powers, never a card (story-run-shop.md section 2.2). */}
          {mod.id.startsWith('house:') && <span className={styles.typeLine}><ShopIcon id={mod.id} size={16} style={{ verticalAlign: '-3px' }} /> House Rule · Enemy only</span>}
          {flair?.frame && (
            // Mastery flair (docs/progression.md 1.2): looks only.
            <span className={styles.typeLine}>
              Mastery {flair.level} · {FRAME_NAME[flair.frame]}
              {flair.title ? ` · ${flair.title}` : ''}
            </span>
          )}
          {style && <span className={styles.typeLine}>Style · {style.name}</span>}
          {quirkLine && <span className={styles.quirkLine}>{quirkLine}</span>}
        </div>
        <CategoryBadge mod={mod} tint={style?.tint} />
      </div>
    </button>
  );
}

function ExpandedCard({
  mod,
  trinkets,
  quirks,
  playerColor,
  state,
}: {
  state: GameState;
  trinkets: ReturnType<typeof trinketsOnCard>;
  quirks: ReturnType<typeof quirksOnCard>;
  playerColor: Color;
  mod: ModifierDisplay;
}) {
  return (
    <div
      className={styles.expandedCard}
      tabIndex={0}
      role="region"
      aria-label={modifierName(mod.id, mod.name)}
      style={mod.color ? ({ '--accent-color': mod.color } as React.CSSProperties) : undefined}
    >
      <div className={styles.picture} aria-hidden="true">
        <div className={styles.art} style={illustration(mod.id)} />
      </div>
      <div className={styles.expandedTopBar}>
        <div className={styles.expandedTitleBlock}>
          <span className={styles.modName}>{modifierName(mod.id, mod.name)}</span>
          {mod.typeLine && <span className={styles.typeLine}>{mod.typeLine}</span>}
        </div>
      </div>

      {mod.id === MODIFIER_IDS.floorIsLava && (
        <div className={styles.advice}>
          <strong>Lava shifts after {movesUntilLava(state) === 1 ? 'this move' : movesUntilLava(state) + ' moves'}.</strong>
          <span>▲ Cracked tiles burn pieces. Kings survive.</span>
          <span>△ A dashed tile is safe to occupy. Stay there when lava shifts and it goes elsewhere.</span>
        </div>
      )}
      {mod.description && (
        <p className={styles.expandedDescription}>{mod.description}</p>
      )}
      <PrototypeRules text={mod.prototypeRules} />
      {quirks.map(({ color, quirk }) => (
        // A Quirk changes the card's rules, so both players read it, labelled by side (modifier-upgrades.md 6.2).
        <p key={`${color}-${quirk.id}`} className={styles.expandedDescription}>
          <strong>{color === playerColor ? 'Your' : 'Their'} Quirk: {quirk.name}.</strong> {quirk.text}
        </p>
      ))}
      {trinkets.map(({ color, item }) => (
        // Trinkets change the card's text, so both players can read them (docs/progression.md 1.2).
        <p key={`${color}-${item.id}`} className={styles.expandedDescription}>
          <strong>Trinket ({color === 'white' ? 'White' : 'Black'}): {item.name}.</strong> {item.text}
        </p>
      ))}

      <div className={styles.modMeta}>
        <span className={styles.modId}>{mod.id}</span>
        <span className={styles.dot}>•</span>
        <span>{mod.categoryName ?? 'Unclassified'}</span>
        {(mod.sourceColor || mod.activeFor === 'both') && (
          <>
            <span className={styles.dot}>•</span>
            <span>{getModifierOwnershipLabel(mod)}</span>
          </>
        )}
      </div>
    </div>
  );
}

function SectionCompact({
  title,
  mods,
  emptyLabel,
  mastery,
  cardStyles,
  quirkLine,
  onExpand,
  fired,
}: {
  title: string;
  fired: { token: number; cards: FiredCard[] };
  cardStyles?: ModifierPanelProps['cardStyles'];
  mods: ModifierDisplay[];
  emptyLabel: string;
  mastery?: ModifierPanelProps['mastery'];
  quirkLine: (id: string, source?: Color | null) => string;
  onExpand: (key: string) => void;
}) {
  return (
    <section className={styles.section} data-empty={mods.length === 0 || undefined}>
      <header className={styles.sectionHeader}>
        <span className={styles.sectionTitle}>{title}</span>
        <span className={styles.sectionCount}>{mods.length}</span>
      </header>

      {mods.length === 0 ? (
        <p className={styles.empty}>{emptyLabel}</p>
      ) : (
        <div className={styles.modList}>
          {mods.map(mod => (
            <CompactCard
              key={modKey(mod)}
              mod={mod}
              level={mod.sourceColor ? mastery?.[mod.sourceColor]?.[mod.id] : undefined}
              quirkLine={quirkLine(mod.id, mod.sourceColor)}
              styleId={mod.sourceColor ? cardStyles?.[mod.sourceColor]?.[mod.id] : undefined}
              onExpand={() => onExpand(modKey(mod))}
              fired={cardFired(fired.cards, mod) ? fired.token : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** Same cards, ownership and order as the drawer. An event lights its own
 * card for a round without moving a button out from under the player's finger. */
export function ModifierHand({
  state, playerColor, onInspect,
}: Pick<ModifierPanelProps, 'state' | 'playerColor'> & { onInspect(key: string): void }) {
  const groups = bucketModifiers(state.activeModifiers);
  const other = playerColor === 'white' ? 'black' : 'white';
  const events: FiredCard[] = [];
  const blackout = state.status === 'active' && isHistoryBlackout(state, playerColor);
  for (let i = state.eventHistory.length - 1; !blackout && i >= 0; i--) {
    const event = state.eventHistory[i];
    if (event.ply < state.moveHistory.length - 1) break;
    events.push({ id: event.modifierId, color: event.color ?? null, seat: event.seat ?? null });
  }
  return (
    <div className={styles.hand} role="group" aria-label="Inspect active modifiers" data-modifier-hand>
      {[...groups[playerColor], ...groups.both, ...groups[other]].map(mod => {
        const side = getModifierDisplayBucket(mod);
        const label = side === 'both' ? 'Shared' : side === playerColor ? 'Yours' : 'Theirs';
        const name = modifierName(mod.id, mod.name);
        const active = cardFired(events, mod);
        const timer = mod.id === MODIFIER_IDS.floorIsLava ? lavaTiming(state) : null;
        return (
          <button
            key={modKey(mod)}
            type="button"
            aria-label={['Inspect ' + name, label, timer, active && 'just activated'].filter(Boolean).join(', ')}
            data-fired={active || undefined}
            title={name}
            onClick={() => onInspect(modKey(mod))}
          >
            <span className={styles.handArt} style={illustration(mod.id)} aria-hidden="true" />
            <span className={styles.handWho}>{timer ?? (active ? 'Triggered' : label)}</span>
            <span className={styles.handName}>{name}</span>
          </button>
        );
      })}
    </div>
  );
}

function lavaTiming(state: GameState): string {
  const turns = movesUntilLava(state);
  return turns === 1 ? 'Moves next' : 'In ' + turns + ' moves';
}

export default function ModifierPanel({
  state,
  collapsed = false,
  selection,
  onToggleCollapsed,
  playerLabel = 'Your draft',
  opponentLabel = 'Opponent draft',
  mastery,
  cardStyles,
  playerColor,
}: ModifierPanelProps) {
  const localSelection = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = selection ?? localSelection;
  // A card that makes an event blips (its row, or the count when collapsed), once per new batch.
  const seen = useRef(eventMark(state));
  const [fired, setFired] = useState<{ token: number; cards: FiredCard[] }>({ token: 0, cards: [] });
  useEffect(() => {
    const cards = firedSince(state, seen.current);
    seen.current = eventMark(state);
    if (cards.length) setFired(f => ({ token: f.token + 1, cards }));
  }, [state.id, state.eventHistory]); // eslint-disable-line react-hooks/exhaustive-deps
  const countRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (fired.token && collapsed) blip(countRef.current, 'transparent', 1.18);
  }, [fired.token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset accordion when panel collapses
  useEffect(() => {
    if (collapsed) setExpandedKey(null);
  }, [collapsed, setExpandedKey]);

  const sides = bucketModifiers(state.activeModifiers);
  // Each side's card shows only its own Quirk (both sides may draft the same owner card). A card with no side shows all.
  const quirkLine = (id: string, source?: Color | null) =>
    quirksOnCard(state, id)
      .filter(q => !source || q.color === source)
      .map(({ color, quirk }) => `${color === playerColor ? 'Your' : 'Their'} Quirk: ${quirk.name}`)
      .join(' · ');
  const opponentColor = playerColor === 'white' ? 'black' : 'white';
  const buckets = { white: sides[playerColor], both: sides.both, black: sides[opponentColor] };
  const total = state.activeModifiers.length;
  const ownedCount = buckets.white.length;
  const sharedCount = buckets.both.length;
  const opponentCount = buckets.black.length;

  const allMods = [...buckets.white, ...buckets.both, ...buckets.black];
  const expandedMod = expandedKey ? (allMods.find(m => modKey(m) === expandedKey) ?? null) : null;

  // The accordion unmounts its list. Remember the specific tile, including
  // whether it was the featured painting, without scrolling the board.
  const list = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const origin = useRef<{ key: string; offset: number }>();
  const reopening = useRef<string>();
  const openCard = (key: string, featured = false) => {
    origin.current = { key: featured ? 'feature:' + key : key, offset: list.current?.scrollTop ?? 0 };
    setExpandedKey(key);
  };
  const closeCard = () => {
    if (!expandedKey) return;
    playClick();
    reopening.current = expandedKey;
    setExpandedKey(null);
  };
  useLayoutEffect(() => {
    if (collapsed) {
      origin.current = undefined;
      return;
    }
    if (expandedKey && origin.current) back.current?.focus({ preventScroll: true });
    if (!reopening.current || !list.current) return;
    const body = list.current;
    const tiles = Array.from(body.querySelectorAll<HTMLButtonElement>('[data-card-key]'));
    const tile = tiles.find(t => t.dataset.cardKey === origin.current?.key)
      ?? tiles.find(t => t.dataset.cardKey === reopening.current);
    body.scrollTop = origin.current?.offset ?? 0;
    if (tile) {
      tile.focus({ preventScroll: true });
      const box = tile.getBoundingClientRect();
      const parent = body.getBoundingClientRect();
      if (box.bottom <= parent.top || box.top >= parent.bottom) body.scrollTop += box.top - parent.top;
    }
    origin.current = undefined;
    reopening.current = undefined;
  }, [expandedKey, collapsed]);

  const latest = !isHistoryBlackout(state, playerColor) && fired.cards[fired.cards.length - 1];
  const featured = (latest && allMods.find(mod => cardFired([latest], mod))) ?? buckets.both[0] ?? allMods[0];
  const sections = [
    { title: playerLabel, mods: buckets.white, emptyLabel: 'No player-owned modifiers.' },
    { title: 'Shared effects', mods: buckets.both, emptyLabel: 'No shared modifiers.' },
    { title: opponentLabel, mods: buckets.black, emptyLabel: 'No opponent-owned modifiers.' },
  ];

  return (
    <aside
      className={`on-dark ${styles.panel} ${collapsed ? styles.panelCollapsed : ''}`}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !expandedMod || collapsed) return;
        event.preventDefault();
        event.stopPropagation();
        closeCard();
      }}
    >
      <header className={styles.header}>
        {expandedMod && !collapsed ? (
          <button
            type="button"
            className={styles.backToList}
            ref={back}
            onClick={closeCard}
            aria-label="Collapse modifier"
          >
            <ArrowLeft size={16} aria-hidden /> Cards · {total}
          </button>
        ) : (
          <div className={styles.headerCopy}>
            <span className={styles.headerTitle}>Active modifiers</span>
            {!collapsed && (
              <span className={styles.headerSub}>
                {total > 0
                  ? `${ownedCount} yours · ${sharedCount} shared · ${opponentCount} theirs`
                  : 'Standard rules'}
              </span>
            )}
          </div>
        )}
        <button
          type="button"
          className={styles.collapseBtn}
          onClick={() => {
            playClick();
            onToggleCollapsed?.();
          }}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand modifier panel' : 'Collapse modifier panel'}
        >
          {collapsed ? '←' : '→'}
        </button>
      </header>

      {collapsed ? (
        <div key="collapsed" className={styles.collapsedBody}>
          <span ref={countRef} className={styles.collapsedCount}>{total}</span>
          <span className={styles.collapsedLabel}>mods</span>
          {total > 0 && (
            <div className={styles.collapsedBreakdown}>
              <span className={styles.collapsedBreakdownLine}>Y {ownedCount}</span>
              <span className={styles.collapsedBreakdownLine}>S {sharedCount}</span>
              <span className={styles.collapsedBreakdownLine}>T {opponentCount}</span>
            </div>
          )}
        </div>
      ) : expandedMod ? (
        <div key="card" className={`${styles.body} ${styles.bodyExpanded}`}>
          <ExpandedCard state={state} mod={expandedMod} trinkets={trinketsOnCard(state, expandedMod.id)} quirks={quirksOnCard(state, expandedMod.id)} playerColor={playerColor} />
        </div>
      ) : (
        // Keyed, so collapse, expand and opening a card each mount fresh content, which fades in once.
        <div key="list" className={styles.body} ref={list}>
          {featured && <button key={fired.token} className={styles.feature}
            data-card-key={'feature:' + modKey(featured)}
            onClick={()=> { playClick(); openCard(modKey(featured), true); }}
            style={{'--accent-color':featured.color} as React.CSSProperties}>
            <span className={styles.art} style={illustration(featured.id)}>
              <span>{sections.find(section=>section.mods.includes(featured))?.title} · {featured.categoryName ?? 'Modifier'}</span>
            </span>
            <strong>{modifierName(featured.id,featured.name)}</strong>
            <span>{featured.id === MODIFIER_IDS.floorIsLava
                ? lavaTiming(state) + '. Cracked tiles burn pieces. Occupy a dashed tile to divert the lava.'
                : featured.description}</span>
          </button>}
          {sections.map(section => (
            <SectionCompact quirkLine={quirkLine}
              key={section.title}
              title={section.title}
              mods={section.mods}
              emptyLabel={section.emptyLabel}
              mastery={mastery}
              cardStyles={cardStyles}
              onExpand={openCard}
              fired={fired}
            />
          ))}
        </div>
      )}
    </aside>
  );
}
