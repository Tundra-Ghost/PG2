import { Hallmark } from '../PawnShop/Hallmark';
import { useMemo, useState } from 'react';
import {
  ALL_MODIFIERS,
  CATEGORY_COLORS,
  CATEGORY_NAMES,
  type ModifierCard,
  type ModifierCategory,
} from '@pigeon-chess/game-core';
import { modifierRegistry } from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import styles from './CollectionVault.module.css';
import { ModifierPreview } from '../ModifierEffects/ModifierEffects';
import { ModCardFace, ModRulesSheet, catStyle, modCardClass } from '../ModCard/ModCard';
import { vaultStatus } from './vaultStatus';
import { ParkTopBar } from '../ParkUI/ParkUI';

type CategoryFilter = 'ALL' | ModifierCategory;
type StatusFilter = 'all' | 'implemented' | 'design';

interface CollectionVaultProps {
  onBack: () => void;
}

const CATEGORY_FILTERS: { key: CategoryFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'A', label: 'Board' },
  { key: 'B', label: 'Cursed' },
  { key: 'C', label: 'Abilities' },
  { key: 'D', label: 'Fog' },
  { key: 'E', label: 'Army' },
];

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All cards' },
  { key: 'implemented', label: 'Playable' },
  { key: 'design', label: 'Design only' },
];

function VaultCard({
  card,
  implemented,
  showStatus,
  onOpen,
}: {
  card: ModifierCard;
  implemented: boolean;
  showStatus: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className={`${modCardClass.card} ${modCardClass.tall} ${modCardClass.parchment} ${styles.card} ${implemented ? '' : styles.cardDesign}`}
      style={catStyle(card.category)}
      onClick={() => {
        playClick();
        onOpen();
      }}
    >
      <ModCardFace card={card} tag={showStatus ? (implemented ? 'Playable' : 'Design') : null} />
    </button>
  );
}

export default function CollectionVault({ onBack }: CollectionVaultProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const openCard = openId ? (ALL_MODIFIERS.find((card) => card.id === openId) ?? null) : null;
  const implementedIds = useMemo(() => new Set(modifierRegistry.getAll().map((mod) => mod.id)), []);

  const implementedCount = implementedIds.size;
  const designCount = ALL_MODIFIERS.length - implementedCount;
  const { showStatus, subtitle } = vaultStatus(
    ALL_MODIFIERS.filter((card) => implementedIds.has(card.id)).length,
    ALL_MODIFIERS.length,
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return ALL_MODIFIERS.filter((card) => {
      const implemented = implementedIds.has(card.id);
      if (category !== 'ALL' && card.category !== category) return false;
      if (status === 'implemented' && !implemented) return false;
      if (status === 'design' && implemented) return false;
      if (!needle) return true;

      return (
        card.id.toLowerCase().includes(needle) ||
        card.name.toLowerCase().includes(needle) ||
        (card.subtitle?.toLowerCase().includes(needle) ?? false) ||
        card.typeLine.toLowerCase().includes(needle) ||
        card.categoryName.toLowerCase().includes(needle) ||
        card.description.toLowerCase().includes(needle) ||
        card.flavor.toLowerCase().includes(needle)
      );
    });
  }, [category, implementedIds, query, status]);

  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <div className={`park-panel ${styles.panel}`}>
        <header className={`${styles.header} ${showStatus ? '' : styles.headerNoStatus}`}>
          <ParkTopBar
            venue="vault"
            onBack={() => {
              playClick();
              onBack();
            }}
          />

          <div className={styles.titleBlock}>
            <h1 className="park-title">Modifier vault</h1>
            <p className={styles.subtitle}>{subtitle}</p>
          </div>

          {showStatus && (
            <dl className={styles.summary}>
              <div>
                <dt>Playable</dt>
                <dd>{implementedCount}</dd>
              </div>
              <div>
                <dt>Design</dt>
                <dd>{designCount}</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>{ALL_MODIFIERS.length}</dd>
              </div>
            </dl>
          )}
        </header>

        <section
          className={`${styles.controls} ${showStatus ? '' : styles.controlsNoStatus}`}
          aria-label="Vault filters"
        >
          <label className={styles.searchWrap}>
            <span>Search</span>
            <input
              value={query}
              type="search"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a card or effect…"
            />
          </label>

          <div className={styles.filterGroup} role="group" aria-label="Category filter">
            {CATEGORY_FILTERS.map((item) => (
              <button
                key={item.key}
                title={item.key === 'ALL' ? 'All categories' : CATEGORY_NAMES[item.key]}
                type="button"
                aria-pressed={category === item.key}
                className={`${styles.filterButton} ${category === item.key ? `${styles.filterActive} park-chip-on` : ''}`}
                style={
                  item.key !== 'ALL'
                    ? ({ '--filter-color': CATEGORY_COLORS[item.key] } as React.CSSProperties)
                    : undefined
                }
                onClick={() => {
                  playClick();
                  setCategory(item.key);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          {showStatus && (
            <div className={styles.filterGroup} role="group" aria-label="Implementation filter">
              {STATUS_FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={status === item.key}
                  className={`${styles.filterButton} ${status === item.key ? `${styles.filterActive} park-chip-on` : ''}`}
                  onClick={() => {
                    playClick();
                    setStatus(item.key);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </section>

        <main className={styles.content}>
          <section className={styles.gridWrap} aria-label="Modifier cards">
            <div className={styles.resultLine}>
              <span>{filtered.length} cards shown</span>
              {showStatus && <span>{status === 'all' ? 'Playable and design cards' : status}</span>}
              <Hallmark id="die" />
            </div>

            {filtered.length === 0 ? (
              <div className={styles.empty}>
                No matches.{' '}
                <button
                  className="park-quiet"
                  onClick={() => {
                    setCategory('ALL');
                    setQuery('');
                    setStatus('all');
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className={styles.grid}>
                {filtered.map((card) => (
                  <VaultCard
                    key={card.id}
                    card={card}
                    implemented={implementedIds.has(card.id)}
                    showStatus={showStatus}
                    onOpen={() => setOpenId(card.id)}
                  />
                ))}
              </div>
            )}
          </section>
        </main>
        {openCard && (
          <ModRulesSheet
            preview={<ModifierPreview id={openCard.id} />}
            card={openCard}
            onClose={() => setOpenId(null)}
          />
        )}
      </div>
    </div>
  );
}
