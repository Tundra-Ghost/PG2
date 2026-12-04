import { useEffect, useState } from 'react';
import { fetchHeld } from '../../online/account';
import { COLLECTION_TABS, masteryFlair, type CollectionTab, type ProgressionSave } from '../../gameCoreLite';
import { playClick, playPageTurn } from '../../sound';
import { TAB_LABELS, cardMastery, foundCount, socket, tabItems, type ItemView } from './scrapbookView';
import SetBuilder from './SetBuilder';
import AvatarEditor from './AvatarEditor';
import styles from './Scrapbook.module.css';

type Tab = CollectionTab | 'cards';
const TABS: Tab[] = [...COLLECTION_TABS, 'cards'];

interface ScrapbookProps {
  save: ProgressionSave;
  owned: Record<string, string>;
  signedIn: boolean;
  onChange: (change: (save: ProgressionSave) => ProgressionSave) => void;
  onBack: () => void;
  /** The tab to open on. Profile > Edit Pigeon opens on Pigeons. */
  initialTab?: Tab;
}

const FRAME_NAME = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' } as const;
const RARITY_LABEL = { common: 'Common', rare: 'Rare', epic: 'Epic', mythic: 'Mythic' } as const;
const COLOUR_LABEL = { blue: 'Blue', green: 'Green', grey: 'Grey', gold: 'Gold', white: 'White' } as const;

function foundOn(at: string): string {
  if (!at) return 'Yours from the start';
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? 'Found' : `Found ${date.toLocaleDateString()}`;
}

function ItemCard({ view, held }: { view: ItemView; held: number | undefined }) {
  const { item, owned, hidden } = view;
  return (
    <li className={`${styles.item} ${styles[item.rarity]} ${owned ? '' : styles.locked}`}>
      <div className={styles.itemHead}>
        <span className={styles.itemName}>{hidden ? '???' : item.name}</span>
        <span className={styles.rarity}>{RARITY_LABEL[item.rarity]}</span>
      </div>
      {!hidden && <p className={styles.flavour}>{item.flavour}</p>}
      {item.kind === 'trinket' && !hidden && (
        <p className={styles.rule}>
          <span className={`${styles.chip} ${styles[`c_${item.colour}`]}`}>{COLOUR_LABEL[item.colour!]}</span> {item.text}
        </p>
      )}
      <p className={styles.how}>
        {owned ? foundOn(view.foundAt) : hidden ? 'How to get it: ???' : `How to get it: ${item.source.hint}`}
        {item.planned && <span className={styles.soon}> Art coming soon.</span>}
      </p>
      {held !== undefined && item.rarity !== 'common' && <p className={styles.held}>Held by {held < 1 ? 'under 1' : held}% of players</p>}
    </li>
  );
}

function CardsTab({ save, owned, onChange }: Pick<ScrapbookProps, 'save' | 'owned' | 'onChange'>) {
  const cards = cardMastery(save, owned);
  return (
    <>
      <p className={styles.lede}>
        Cards level up as you use them well: captures, effects that fire and wins earn the most. Slots open at Mastery 3 and 5.
        Trinkets work in Story, and in bot games with Upgraded Cards on. Never in ranked.
      </p>
      <ul className={styles.cards}>
        {cards.map(card => (
          <li key={card.id} className={styles.cardRow}>
            <div className={styles.cardHead}>
              <span className={styles.cardName}>{card.name}</span>
              <span className={styles.level} aria-label={`Mastery ${card.level} of 5`}>
                M{card.level}
              </span>
            </div>
            <span
              className={styles.bar}
              role="progressbar"
              aria-label={`${card.name} Mastery`}
              aria-valuemin={0}
              aria-valuemax={card.progress?.need ?? 1}
              aria-valuenow={card.progress?.into ?? 1}
              aria-valuetext={card.progress ? `${card.progress.into} of ${card.progress.need} XP to Mastery ${card.level + 1}` : 'Mastered'}
            >
              <span className={styles.fill} style={{ width: `${card.progress ? (card.progress.into / card.progress.need) * 100 : 100}%` }} />
            </span>
            <span className={styles.xp}>{card.progress ? `${card.progress.into} / ${card.progress.need} XP to Mastery ${card.level + 1}` : 'Mastered'}</span>
            {masteryFlair(card.id, card.level).frame && (
              <span className={styles.xp}>
                {FRAME_NAME[masteryFlair(card.id, card.level).frame!]} frame
                {masteryFlair(card.id, card.level).title ? ` · Title: ${masteryFlair(card.id, card.level).title}` : ''}
              </span>
            )}
            <div className={styles.slots}>
              {card.slots.map(({ slot, open, socketed, choices }, index) => (
                <label key={index} className={styles.slot}>
                  <span className={`${styles.chip} ${styles[`c_${slot.colour}`]}`}>{COLOUR_LABEL[slot.colour]}</span>
                  {open ? (
                    <select
                      className={styles.select}
                      value={socketed?.id ?? ''}
                      aria-label={`${card.name}: ${COLOUR_LABEL[slot.colour]} slot`}
                      onChange={event => {
                        playClick();
                        const value = event.target.value || null;
                        onChange(current => socket(current, card.id, index, value));
                      }}
                    >
                      <option value="">{choices.length ? 'Empty' : 'No Trinkets yet'}</option>
                      {socketed && !choices.some(t => t.id === socketed.id) && (
                        <option value={socketed.id} disabled>
                          {socketed.name} (not usable here)
                        </option>
                      )}
                      {choices.map(t => (
                        <option key={t.id} value={t.id}>
                          {t.name}: {t.text}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={styles.closed}>Opens at Mastery {slot.level}</span>
                  )}
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The Collection log (docs/progression.md section 2): items found, how to get the rest, and card Mastery. */
export default function Scrapbook({ save, owned, signedIn, onChange, onBack, initialTab }: ScrapbookProps) {
  const [tab, setTab] = useState<Tab>(initialTab ?? 'pieces');
  const [held, setHeld] = useState<Record<string, number>>({});
  // "Held by X% of players" on rare items. Offline, it just doesn't show.
  useEffect(() => {
    let live = true;
    fetchHeld()
      .then(value => live && setHeld(value))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const { found, total } = foundCount(owned);

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.page}`}>
        <button
          type="button"
          className={styles.back}
          onClick={() => {
            playClick();
            onBack();
          }}
        >
          {'<-'} Back
        </button>
        <h1 className={styles.title}>Scrapbook</h1>
        <p className={styles.lede}>
          {found} of {total} found. {signedIn ? 'Saved on your account.' : 'Saved on this device. Sign in to keep it on every device.'}
        </p>
        <div
          className={styles.tabs}
          role="tablist"
          aria-label="Scrapbook sections"
          onKeyDown={event => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            event.preventDefault();
            const next = TABS[(TABS.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
            playPageTurn();
            setTab(next);
            document.getElementById(`scrapbook-tab-${next}`)?.focus();
          }}
        >
          {TABS.map(id => (
            <button
              key={id}
              id={`scrapbook-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls="scrapbook-panel"
              tabIndex={tab === id ? 0 : -1}
              className={`${styles.tab} ${tab === id ? styles.tabOn : ''}`}
              onClick={() => {
                if (id !== tab) playPageTurn();
                setTab(id);
              }}
            >
              {TAB_LABELS[id]}
            </button>
          ))}
        </div>
        <div role="tabpanel" id="scrapbook-panel" aria-labelledby={`scrapbook-tab-${tab}`}>
          {tab === 'cards' ? (
            <CardsTab save={save} owned={owned} onChange={onChange} />
          ) : (
            <>
              {tab === 'pieces' && <SetBuilder owned={owned} />}
              {tab === 'pigeons' && <AvatarEditor save={save} owned={owned} onChange={onChange} />}
              <ItemsGrid views={tabItems(tab, owned)} held={held} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ItemsGrid({ views, held }: { views: ItemView[]; held: Record<string, number> }) {
  if (views.length === 0) return <p className={styles.lede}>Nothing here yet. Keep playing.</p>;
  return (
    <ul className={styles.grid}>
      {views.map(view => (
        <ItemCard key={view.item.id} view={view} held={held[view.item.id]} />
      ))}
    </ul>
  );
}
