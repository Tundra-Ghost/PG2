import { Trace } from '../Mural/Trace';
import { Hallmark } from '../PawnShop/Hallmark';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import NewHere, { NewShine, NewTag } from '../NewHere/NewHere';
import { useNewMoments } from '../NewHere/newMoment';
import type { UnlockNotice } from '../../unlocks';
import { fetchHeld } from '../../online/account';
import { masteryFlair, type CollectionItem, type ProgressionSave } from '../../gameCoreLite';
import { playClick, playPageTurn } from '../../sound';
import { BOARD_THEME_LIST, GERALD_LOOKS, boardTheme } from '../../skins/packs';
import { readNapkinAlbum, type NapkinAlbum } from '../../story/napkinAlbum';
import { albumCount, albumNapkins, newFindsPage, scrapbookPages, cardMastery, equippable, foundCount, pageCount, pageItems, pick, socket, type ItemView } from './scrapbookView';
import PieceArt from '../Piece/PieceArt';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';
import { Picker } from '../ParkUI/Picker';
import { ParkTopBar } from '../ParkUI/ParkUI';
import { StylePreview, previewLook } from './StylePreview';
import { GOLD_MASTERY } from '../../skins/cardLooks';
import { clearNewPick, readNewPicks } from '../../newPicks';
import { ModifierIcon, ShopIcon } from '../ModifierIcon/ModifierIcon';
import type { SessionState } from '../../online/useAccount';
import { savedLine } from '../../online/savedLine';
import styles from './Scrapbook.module.css';

interface ScrapbookProps {
  /** What was new here when the page opened: a line at the top. */
  newHere?: readonly UnlockNotice[];
  save: ProgressionSave;
  owned: Record<string, string>;
  /** Where the saved session stands: the sign-in line shows only once the player is known to be signed out. */
  session: SessionState;
  onChange: (change: (save: ProgressionSave) => ProgressionSave) => void;
  onBack: () => void;
  /** Opens the Skins page, where found looks are put on. */
  onSkins?: () => void;
  /** The open page, kept by App so it survives a trip to Skins. */
  page?: number;
  onPage?: (page: number) => void;
  /** A card to show first on the Card Mastery page, e.g. from the level-up list. */
  focusCard?: string | null;
}

const FRAME_NAME = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' } as const;
const RARITY_LABEL = { common: 'Common', rare: 'Rare', epic: 'Epic', mythic: 'Mythic' } as const;
const COLOUR_LABEL = { blue: 'Blue', green: 'Green', grey: 'Grey', gold: 'Gold', white: 'White' } as const;
const KIND_WORD: Partial<Record<CollectionItem['kind'], string>> = { title: 'Title', keepsake: 'Keepsake', trinket: 'Trinket', move: 'Move' };

function foundOn(at: string): string {
  if (!at) return 'Yours from the start';
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? 'Found' : `Found ${date.toLocaleDateString()}`;
}

/** The picture on an item's card: its art, or a stamp for items without art. */
function Thumb({ item }: { item: CollectionItem }) {
  const name = item.id.slice(item.id.indexOf(':') + 1);
  const sq = (bg: string, child?: React.ReactNode, key?: number) => (
    <span key={key} className={styles.thumbSq} style={{ background: bg }}>
      {child}
    </span>
  );
  const light = boardTheme('harbour').light;
  switch (item.kind) {
    case 'pieces':
      return (
        <>
          {sq(light, <PieceArt type="king" color="white" set={item.set!} className={styles.thumbPiece} />)}
          {sq(boardTheme('harbour').dark, <PieceArt type="knight" color="black" set={item.set!} className={styles.thumbPiece} />)}
        </>
      );
    case 'piece':
      return sq(light, <PieceArt type={item.pieceType!} color="white" set={item.set!} className={styles.thumbPiece} />);
    case 'board': {
      // A board without a theme yet (coming soon) gets a stamp, not Harbour's colours.
      if (!hasArt(item)) return <span className={styles.stamp}>Board</span>;
      const theme = boardTheme(name);
      return <span className={styles.thumbBoard}>{[0, 1, 2, 3].map(i => sq(i === 0 || i === 3 ? theme.light : theme.dark, undefined, i))}</span>;
    }
    case 'avatar':
      return <PigeonAvatar parts={{ [item.slot ?? 'held']: item.id }} size={64} />;
    case 'frame':
      return <PigeonAvatar parts={{ frame: item.id }} size={64} />;
    case 'companion': {
      const look = GERALD_LOOKS.find(g => `companion:gerald_${g.id}` === item.id);
      return look ? <img className={styles.thumbImg} src={look.sprite} alt="" /> : null;
    }
    default:
      return <span className={`${styles.stamp} ${item.colour ? styles[`c_${item.colour}`] : ''}`}>{KIND_WORD[item.kind] ?? 'Item'}</span>;
  }
}

/** A board without a theme yet (coming soon) has no picture, only a stamp. */
function hasArt(item: CollectionItem): boolean {
  return item.kind !== 'board' || BOARD_THEME_LIST.some(board => `board:${board.id}` === item.id);
}

/** The Napkin Album: each Story Napkin once played, with its rule. Not yet played: a blank napkin. */
function NapkinAlbumPage({ album }: { album: NapkinAlbum }) {
  return (
    <>
      <p className={styles.how}>Every Napkin you play in a Story run lands here the first time. Looks only. Saved on this device.</p>
      <ul className={styles.grid}>
        {albumNapkins(album).map(({ napkin, playedAt }) => (
          <li key={napkin.id} className={`${styles.item} ${styles.napkin} ${playedAt ? styles.found : styles.locked}`}>
            <span className={styles.thumb} aria-hidden="true">
              {playedAt ? <ShopIcon id={napkin.id} size={48} /> : <span className={styles.blank}>?</span>}
            </span>
            <div className={styles.itemHead}>
              <span className={styles.itemName}>{playedAt ? napkin.name : '???'}</span>
              <span className={styles.rarity}>{NAPKIN_RARITY[napkin.rarity]}</span>
            </div>
            {playedAt && <p className={styles.flavour}>{napkin.rule}</p>}
            <p className={styles.how}>{playedAt ? playedOn(playedAt) : `A ${napkin.kind === 'map' ? 'Map' : 'Match'} Napkin you have not played yet.`}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

function playedOn(at: string): string {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? 'Played' : `First played ${date.toLocaleDateString()}`;
}

const NAPKIN_RARITY = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare' } as const;

function ItemCard({ view, held, onSkins, isNew = false }: { view: ItemView; held: number | undefined; onSkins?: () => void; isNew?: boolean }) {
  const { item, owned, hidden } = view;
  const fresh = isNew && owned;
  // Art shows as a silhouette when locked; stamps and secrets show a blank slot.
  const art = item.kind in KIND_WORD || hidden || !hasArt(item) ? null : <Thumb item={item} />;
  return (
    <li className={`${styles.item} ${styles[item.rarity]} ${owned ? styles.found : styles.locked}`} {...(fresh ? { 'data-new-moment': 'shine', 'data-new-id': `item:${item.id}` } : {})}>
      {fresh && <NewShine />}
      {owned && item.rarity === 'mythic' && <span className={styles.mythicShine} aria-hidden="true" />}
      <span className={`${styles.thumb} ${!owned && art ? styles.silhouette : ''}`} aria-hidden="true">
        {owned || art ? (art ?? <Thumb item={item} />) : <span className={styles.blank}>?</span>}
      </span>
      <div className={styles.itemHead}>
        <span className={styles.itemName}>
          {hidden ? '???' : item.name}
          {fresh && <NewTag />}
        </span>
        <span className={styles.rarity}>{RARITY_LABEL[item.rarity]}</span>
      </div>
      {owned && <p className={styles.flavour}>{item.flavour}</p>}
      {owned && item.kind === 'trinket' && (
        <p className={styles.rule}>
          <span className={`${styles.chip} ${styles[`c_${item.colour}`]}`}>{COLOUR_LABEL[item.colour!]}</span> {item.text}
        </p>
      )}
      <p className={styles.how}>
        {owned ? foundOn(view.foundAt) : hidden ? 'How to get it: ???' : `How to get it: ${item.source.hint}`}
        {item.planned && <span className={styles.soon}> Art coming soon.</span>}
      </p>
      {held !== undefined && item.rarity !== 'common' && <p className={styles.held}>Held by {held < 1 ? 'under 1' : held}% of players</p>}
      {owned && onSkins && equippable(item) && (
        <button
          type="button"
          className={styles.useButton}
          aria-label={`Use in Skins: ${item.name}`}
          onClick={() => {
            playClick();
            onSkins();
          }}
        >
          Use in Skins
        </button>
      )}
    </li>
  );
}

function CardsTab({ save, owned, onChange, focusCard, newCards }: Pick<ScrapbookProps, 'save' | 'owned' | 'onChange' | 'focusCard'> & { newCards: ReadonlySet<string> }) {
  const cards = cardMastery(save, owned);
  // Cards the level-up list opened a pick on, until the player looks (newPicks.ts).
  const [fresh, setFresh] = useState(() => readNewPicks());
  const seen = (id: string) => {
    clearNewPick(id);
    setFresh(readNewPicks());
  };
  // From the level-up list: the card's row comes into view (App redoes it after its scroll reset).
  const focusRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    focusRow.current?.scrollIntoView({ block: 'center' });
  }, [focusCard]);
  return (
    <>
      <p className={styles.lede}>
        Cards level up as you use them well: captures, effects that fire and wins earn the most. A Style opens at Mastery 2, a
        Quirk at Mastery 4, and Trinket slots at 3 and 5. Styles are looks and show everywhere. Quirks and Trinkets work in
        Story, in bot games with Upgraded cards on, and in casual games when both players turn it on. Never in ranked.
      </p>
      <ul className={styles.cards}>
        {cards.map(card => (
          <li
            key={card.id}
            ref={card.id === focusCard ? focusRow : undefined}
            {...(card.id === focusCard ? { 'data-card-focus': '' } : {})}
            className={`${styles.cardRow} ${card.id === focusCard ? styles.cardFocus : ''}`}
            {...(newCards.has(card.id) ? { 'data-new-moment': 'shine', 'data-new-id': `card:${card.id}` } : {})}
          >
            {newCards.has(card.id) && <NewShine />}
            <div className={styles.cardHead}>
              <ModifierIcon id={card.id} size={32} className={styles.cardIcon} />
              <span className={styles.cardName}>{card.name}</span>
              {fresh.includes(card.id) && <span className={styles.newPick}>New pick</span>}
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
                {/* Cards with a board Style: it turns gold at Mastery 5. */}
                {previewLook(card.id, null) ? (card.level >= GOLD_MASTERY ? ' · Gold Style' : ` · Gold Style at Mastery ${GOLD_MASTERY}`) : ''}
                {masteryFlair(card.id, card.level).title ? ` · Title: ${masteryFlair(card.id, card.level).title}` : ''}
              </span>
            )}
            <div className={styles.slots}>
              {card.style && (
                <div className={styles.slot}>
                  <span className={`${styles.chip} ${styles.c_grey}`}>Style</span>
                  {card.style.open ? (
                    <Picker
                      className={styles.picker}
                      hideLabel
                      label={`${card.name}: Style`}
                      value={card.style.picked ?? ''}
                      onChange={value => {
                        playClick();
                        onChange(current => pick(current, card.id, 'style', value || null));
                        seen(card.id);
                      }}
                      options={[
                        { value: '', label: 'Base look', icon: <StylePreview cardId={card.id} styleId={null} /> },
                        ...card.style.options.map(s => ({
                          value: s.id,
                          label: s.name,
                          icon: previewLook(card.id, s.id)
                            ? <StylePreview cardId={card.id} styleId={s.id} gold={card.level >= GOLD_MASTERY} />
                            : <span className={styles.swatch} style={{ background: s.tint }} aria-hidden="true" />,
                        })),
                      ]}
                    />
                  ) : (
                    <span className={styles.closed}>Opens at Mastery {card.style.level}</span>
                  )}
                </div>
              )}
              {card.quirk && (
                <div className={styles.slot}>
                  <span className={`${styles.chip} ${styles.c_gold}`}>Quirk</span>
                  {card.quirk.open ? (
                    <Picker
                      className={styles.picker}
                      hideLabel
                      label={`${card.name}: Quirk`}
                      value={card.quirk.picked ?? ''}
                      onChange={value => {
                        playClick();
                        onChange(current => pick(current, card.id, 'quirk', value || null));
                        seen(card.id);
                      }}
                      options={[
                        { value: '', label: 'Base card', description: 'No Quirk.' },
                        ...card.quirk.options.map(({ quirk, ready }) => ({
                          value: quirk.id,
                          label: quirk.name,
                          description: quirk.text,
                          ...(ready ? {} : { disabled: true, disabledReason: 'Coming later.' }),
                        })),
                      ]}
                    />
                  ) : (
                    <span className={styles.closed}>Opens at Mastery {card.quirk.level}</span>
                  )}
                </div>
              )}
              {card.slots.map(({ slot, open, socketed, choices }, index) => (
                <div key={index} className={styles.slot}>
                  <span className={`${styles.chip} ${styles[`c_${slot.colour}`]}`}>{COLOUR_LABEL[slot.colour]}</span>
                  {open ? (
                    <Picker
                      className={styles.picker}
                      hideLabel
                      label={`${card.name}: ${COLOUR_LABEL[slot.colour]} slot`}
                      value={socketed?.id ?? ''}
                      onChange={value => {
                        playClick();
                        onChange(current => socket(current, card.id, index, value || null));
                      }}
                      options={[
                        { value: '', label: choices.length ? 'Empty' : 'No Trinkets yet' },
                        ...(socketed && !choices.some(t => t.id === socketed.id)
                          ? [{ value: socketed.id, label: `${socketed.name} (not usable here)`, disabled: true }]
                          : []),
                        ...choices.map(t => ({ value: t.id, label: t.name, description: t.text })),
                      ]}
                    />
                  ) : (
                    <span className={styles.closed}>Opens at Mastery {slot.level}</span>
                  )}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * The Scrapbook (the Park's stump): a log of everything found, page by page, with
 * blank slots and hints for the rest (docs/progression.md section 2). Looks are put on
 * in Skins; the Card Mastery page still sockets Trinkets.
 */
export default function Scrapbook({ save, owned, session, onChange, onBack, onSkins, page: startPage = 0, onPage, focusCard = null, newHere = [] }: ScrapbookProps) {
  const saved = savedLine(session, 'it');
  // From the level-up list: open on Card Mastery.
  // The Napkin Album page joins once a Story Napkin has been played.
  const [album] = useState<NapkinAlbum>(() => readNapkinAlbum());
  const pages = scrapbookPages(album);
  const [index, setIndex] = useState(focusCard ? pages.findIndex(page => page.id === 'cards') : Math.max(0, Math.min(pages.length - 1, startPage)));
  const sheet = useRef<HTMLElement>(null);
  // App keeps the open page, so Back from Skins returns to Card Mastery too.
  useEffect(() => {
    if (focusCard) onPage?.(index);
    // Only when a card is opened from the level-up list.
  }, [focusCard]);
  // New finds open on the first page that has one (#1161), so the "New:" line is about this page.
  // App passes them an effect after this mounts, so the page is chosen the first time they arrive.
  const [newDecided, setNewDecided] = useState(false);
  const [newChosen, setNewChosen] = useState<number | null>(null);
  const choice = newFindsPage(pages, newHere.map(n => n.key), newDecided, Boolean(focusCard));
  if (choice.decided && !newDecided) {
    setNewDecided(true);
    if (choice.page !== null && choice.page !== index) {
      setIndex(choice.page);
      setNewChosen(choice.page);
    }
  }
  useEffect(() => {
    if (newChosen !== null) onPage?.(newChosen);
  }, [newChosen]);
  const [held, setHeld] = useState<Record<string, number>>({});
  // New finds since the last visit (unlocks.ts): items shine on their page, new Styles and Quirks on Card Mastery (newMoment.ts).
  const newItems = new Set(newHere.filter(n => n.key.startsWith('item:')).map(n => n.key.slice(5)));
  const newCards = new Set(newHere.filter(n => n.kind === 'style' || n.kind === 'quirk').map(n => n.key.replace(/^(style|quirk):/, '')));
  useNewMoments(sheet, newHere.length ? `${index}:${newHere.map(n => n.key).join(',')}` : '');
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
  const page = pages[index];
  const count = page.id === 'napkins' ? albumCount(album) : pageCount(page, owned);
  const last = pages.length - 1;

  const turn = (to: number) => {
    const next = Math.max(0, Math.min(last, to));
    if (next === index) return;
    // A page turned by hand wins over new finds that arrive later.
    setNewDecided(true);
    playPageTurn();
    setIndex(next);
    onPage?.(next);
    // Focus moves to the new page, so the arrow keys keep turning and focus is never lost
    // when a button that was used goes away (the last page has no Next page button).
    requestAnimationFrame(() => sheet.current?.focus({ preventScroll: true }));
  };
  const countText = (p: (typeof pages)[number]) => {
    const c = p.id === 'napkins' ? albumCount(album) : pageCount(p, owned);
    return c ? `${c.found} of ${c.total} found` : 'Mastery and Trinkets';
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowRight') turn(index + 1);
    if (event.key === 'ArrowLeft') turn(index - 1);
  };

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.page} ${styles.book}`}>
        <ParkTopBar venue="album"
          onBack={() => {
            playClick();
            onBack();
          }}
        />
        <h1 className={styles.title}>Scrapbook</h1>
        <NewHere notices={newHere} note={newHere.some(n => n.kind === 'style' || n.kind === 'quirk') ? 'Styles and Quirks live on Card Mastery.' : undefined} />
        <p className={styles.lede}>
          <Hallmark id="post" />
          {found} of {total} found.{saved && ` ${saved}`}
          {onSkins && ' Put looks on in Skins.'}
        </p>
        <nav className={styles.pager} aria-label="Scrapbook pages">
          <button type="button" className={styles.flip} onClick={() => turn(index - 1)} disabled={index === 0} aria-label="Previous page">
            {'<'}
          </button>
          <Picker
            className={styles.contents}
            hideLabel
            label="Go to page"
            value={page.id}
            onChange={id => turn(pages.findIndex(p => p.id === id))}
            options={pages.map(p => ({ value: p.id, label: p.label, description: countText(p) }))}
          />
          <button type="button" className={styles.flip} onClick={() => turn(index + 1)} disabled={index === last} aria-label="Next page">
            {'>'}
          </button>
        </nav>
        <section ref={sheet} className={styles.sheet} aria-labelledby="scrapbook-page-title" tabIndex={0} onKeyDown={onKey}>
          <div className={styles.sheetHead}>
            <h2 id="scrapbook-page-title" className={styles.h2}>{page.label}</h2>
            <span className={styles.pageNo}>
              Page {index + 1} of {pages.length}
              {count && ` · ${count.found} of ${count.total} found`}
            </span>
          </div>
          {count && (
            <span
              className={styles.bar}
              role="progressbar"
              aria-label={`${page.label} found`}
              aria-valuemin={0}
              aria-valuemax={count.total}
              aria-valuenow={count.found}
            >
              <span className={styles.fill} style={{ width: `${count.total ? (count.found / count.total) * 100 : 0}%` }} />
            </span>
          )}
          {page.id === 'cards' ? (
            <CardsTab save={save} owned={owned} onChange={onChange} focusCard={focusCard} newCards={newCards} />
          ) : page.id === 'napkins' ? (
            <NapkinAlbumPage album={album} />
          ) : (
            // Keyed by page: each page's cards are its own, so an item on two pages (a Mythic Story
            // find) is not carried across a turn and counted as a jump.
            <ul key={page.id} className={styles.grid}>
              {pageItems(page, owned).map(view => (
                <ItemCard key={view.item.id} view={view} held={held[view.item.id]} onSkins={onSkins} isNew={newItems.has(view.item.id)} />
              ))}
            </ul>
          )}
          {index > 0 && <Trace id="register" label="Wet ink" />}
          {index < last && (
            <button
              type="button"
              className={styles.nextPage}
              onClick={() => {
                turn(index + 1);
                requestAnimationFrame(() => document.getElementById('scrapbook-page-title')?.scrollIntoView({ block: 'start' }));
              }}
            >
              Next page: {pages[index + 1].label} {'->'}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
