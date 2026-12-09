import { useEffect, useRef, useState } from 'react';
import { handLimit, type RunState, type ShopItem } from '@pigeon-chess/game-core';
import PieceArt from '../Piece/PieceArt';
import { boonOnSquare, boonReplaces, boonTile, napkinTile, PICKER_ROWS, RARITY_SHAPE, RARITY_WORD, type ShopTileView } from '../../story/shopView';
import { ShopIcon } from '../ModifierIcon/ModifierIcon';
import styles from './BoonShop.module.css';
import { playClick } from '../../sound';

/**
 * The Story shop's Boon and Napkin screens (story-run-shop.md section 6):
 * the Roost's shelves, the Bread Cart strip and the Piece Boon picker.
 */

type Run = Pick<RunState, 'boons' | 'feathers' | 'flags' | 'napkins'>;

interface ShopActions {
  buyBoon: (boonId: string, target?: string) => void;
  buyNapkin: (napkinId: string) => void;
}

/** The rarity tag: a word and a shape, never colour alone. */
function RarityTag({ rarity }: Pick<ShopTileView, 'rarity'>) {
  const shape = RARITY_SHAPE[rarity];
  return (
    <span className={`${styles.rarity} ${styles[rarity]}`}>
      <svg className={styles.shape} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
        {shape === 'circle' && <circle cx="6" cy="6" r="4.5" />}
        {shape === 'diamond' && <path d="M6 0.8 11.2 6 6 11.2 0.8 6Z" />}
        {shape === 'star' && <path d="M6 0.6 7.6 4.2 11.5 4.6 8.6 7.2 9.4 11.1 6 9.1 2.6 11.1 3.4 7.2 0.5 4.6 4.4 4.2Z" />}
      </svg>
      {RARITY_WORD[rarity]}
    </span>
  );
}

/** One Boon or Napkin for sale. */
function ShopTile({ tile, onBuy, note }: { tile: ShopTileView; onBuy: () => void; note?: string | null }) {
  const [confirm, setConfirm] = useState(false);
  const buyRef = useRef<HTMLButtonElement>(null);
  const replaceRef = useRef<HTMLButtonElement>(null);
  const label = tile.targets.length ? 'Buy and pick a piece' : 'Buy';
  // A purchase elsewhere can change what this one replaces or whether it is affordable: ask again.
  useEffect(() => setConfirm(false), [tile.replaces, tile.blocked]);
  useEffect(() => {
    if (confirm) replaceRef.current?.focus();
  }, [confirm]);
  const keep = () => {
    setConfirm(false);
    requestAnimationFrame(() => buyRef.current?.focus());
  };
  return (
    <li className={`${styles.tile} ${tile.kind === 'napkin' ? styles.napkin : ''}`}>
      <div className={styles.tileHead}>
        <ShopIcon id={tile.id} size={36} className={styles.icon} />
        <span className={styles.name}>{tile.name}</span>
        <RarityTag rarity={tile.rarity} />
      </div>
      <p className={styles.short}>{tile.short}</p>
      <details className={styles.full}>
        <summary>Full rules</summary>
        <p>{tile.rule}</p>
      </details>
      {tile.replaces && <p className={styles.replaces}>Replaces {tile.replaces}.</p>}
      {note && <p className={styles.replaces}>{note}</p>}
      <div className={styles.buyRow}>
        <span className={styles.price}>
          {tile.price} Feathers
          {tile.fullPrice !== undefined && <span className={styles.was}> (Coupon, was {tile.fullPrice})</span>}
        </span>
        {confirm ? (
          <span className={styles.confirm} role="group" aria-label={`Replace ${tile.replaces}?`}>
            <button ref={replaceRef} type="button" className={styles.buy} disabled={tile.blocked !== null} onClick={() => { setConfirm(false); onBuy(); }}>Replace</button>
            <button type="button" className={styles.cancel} onClick={keep}>Keep</button>
          </span>
        ) : (
          <button
            ref={buyRef}
            type="button"
            className={styles.buy}
            disabled={tile.blocked !== null}
            aria-label={`${tile.blocked ?? label}: ${tile.name}, ${tile.price} Feathers`}
            onClick={() => (tile.replaces ? setConfirm(true) : onBuy())}
          >
            {tile.blocked ?? label}
          </button>
        )}
      </div>
    </li>
  );
}

/**
 * The Piece Boon picker: Viktor's home ranks as White. Tap the piece to
 * upgrade, then confirm. Pieces that already hold a Boon wear a badge.
 */
export function PieceBoonPicker({ run, tile, onConfirm, onCancel }: { run: Run; tile: ShopTileView; onConfirm: (target: string) => void; onCancel: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const titleRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => titleRef.current?.focus(), []);
  const replaces = picked ? boonReplaces(run, tile.id, picked) : null;
  return (
    <div className={styles.picker} role="group" aria-label={`Pick a piece for ${tile.name}`}>
      <p ref={titleRef} tabIndex={-1} className={styles.pickerTitle}>{tile.name}: tap the piece to upgrade</p>
      <p className={styles.short}>{tile.short}</p>
      <div className={styles.board}>
        {PICKER_ROWS.flat().map(([square, type]) => {
          const ok = tile.targets.includes(square);
          const held = boonOnSquare(run, square);
          return (
            <button
              key={square}
              type="button"
              className={`${styles.square} ${ok ? styles.target : ''} ${picked === square ? styles.chosen : ''}`}
              disabled={!ok}
              tabIndex={-1}
              aria-hidden="true"
              title={`${type} on ${square}${held ? `, has ${held}` : ''}`}
              onClick={() => setPicked(square)}
            >
              <PieceArt type={type} color="white" className={styles.piece} />
              <span className={styles.coord} aria-hidden="true">{square}</span>
              {held && <span className={styles.badge} aria-hidden="true">B</span>}
            </button>
          );
        })}
      </div>
      <div className={styles.targetRow} role="group" aria-label="Pieces this Boon fits">
        {PICKER_ROWS.flat().filter(([square]) => tile.targets.includes(square)).map(([square, type]) => {
          const held = boonOnSquare(run, square);
          return (
            <button key={square} type="button" className={`${styles.cancel} ${picked === square ? styles.targetPicked : ''}`} aria-pressed={picked === square} onClick={() => setPicked(square)}>
              {type} {square}
              {held ? ` (has ${held})` : ''}
            </button>
          );
        })}
      </div>
      <p className={styles.pickerNote} aria-live="polite">
        {picked ? `${tile.name} on ${picked}.${replaces ? ` Replaces ${replaces}.` : ''}` : 'No piece picked yet. If you play Black, it is the same piece on your side.'}
      </p>
      {tile.blocked && <p className={styles.replaces}>{tile.blocked}.</p>}
      <div className={styles.buyRow}>
        <button type="button" className={styles.cancel} onClick={() => { playClick(); onCancel(); }}>Cancel</button>
        <button type="button" className={styles.buy} disabled={!picked || tile.blocked !== null} onClick={() => picked && onConfirm(picked)}>
          {replaces ? `Replace and buy for ${tile.price} Feathers` : `Buy for ${tile.price} Feathers`}
        </button>
      </div>
    </div>
  );
}

/**
 * The "Bought X." line. It shows only once the purchase went through (the
 * Feathers went down), so a refused purchase never claims success. One live
 * region stays in the page, so screen readers hear each purchase; the icon is
 * keyed, so a second purchase pops again.
 */
function usePurchaseLine(run: Run) {
  const pending = useRef<{ id: string; name: string } | null>(null);
  const feathers = useRef(run.feathers);
  const [bought, setBought] = useState<{ id: string; name: string; n: number } | null>(null);
  useEffect(() => {
    const paid = run.feathers < feathers.current;
    feathers.current = run.feathers;
    const item = pending.current;
    pending.current = null;
    if (paid && item) setBought(b => ({ ...item, n: (b?.n ?? 0) + 1 }));
  }, [run.feathers, run.boons, run.napkins]);
  const line = (
    <p className={styles.bought} role="status">
      {bought && (
        <>
          <ShopIcon key={bought.n} id={bought.id} size={28} className={styles.boughtIcon} /> Bought {bought.name}.
        </>
      )}
    </p>
  );
  return { line, buying: (tile: ShopTileView) => { pending.current = { id: tile.id, name: tile.name }; } };
}

/** Tiles for one shelf, with the picker opening in place of the shelf. */
function Shelf({ run, boons, napkins, actions, title, buying }: { run: Run; boons: readonly ShopItem[]; napkins: readonly ShopItem[]; actions: ShopActions; title?: string; buying: (tile: ShopTileView) => void }) {
  // Only the id is kept: the tile is rebuilt every render, so the price and what is affordable stay current.
  const [pickingId, setPickingId] = useState<string | null>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const buy = (tile: ShopTileView, go: () => void) => {
    buying(tile);
    go();
  };
  const boonTiles = boons.map(item => boonTile(run, item)).filter((t): t is ShopTileView => t !== null);
  const napkinTiles = napkins.map(item => napkinTile(run, item)).filter((t): t is ShopTileView => t !== null);
  const picking = pickingId ? boonTiles.find(t => t.id === pickingId) ?? null : null;
  const handFull = (run.napkins ?? []).length >= handLimit(run);
  const close = () => {
    setPickingId(null);
    // Back to the shelf; if the last tile was bought, to the screen's next button (Done or Leave).
    requestAnimationFrame(() => {
      const target = shelfRef.current?.querySelector<HTMLButtonElement>('button:not([disabled])')
        ?? shelfRef.current?.parentElement?.querySelector<HTMLButtonElement>('button:not([disabled])');
      target?.focus();
    });
  };
  // One wrapper stays in the page whatever is shown, so focus always has somewhere to return.
  if (picking) {
    return (
      <div ref={shelfRef}>
      <PieceBoonPicker
        run={run}
        tile={picking}
        onCancel={close}
        onConfirm={target => {
          close();
          buy(picking, () => actions.buyBoon(picking.id, target));
        }}
      />
      </div>
    );
  }
  if (!boonTiles.length && !napkinTiles.length) return <div ref={shelfRef} />;
  return (
    <div ref={shelfRef}>
    <div className={styles.shelf}>
      {title && <h3 className={styles.shelfTitle}>{title}</h3>}
      {boonTiles.length > 0 && (
        <ul className={styles.tiles} aria-label="Boons for sale">
          {boonTiles.map(tile => (
            <ShopTile key={tile.id} tile={tile} onBuy={() => (tile.targets.length ? setPickingId(tile.id) : buy(tile, () => actions.buyBoon(tile.id)))} />
          ))}
        </ul>
      )}
      {napkinTiles.length > 0 && (
        <ul className={styles.tiles} aria-label="Napkins for sale">
          {napkinTiles.map(tile => (
            <ShopTile key={tile.id} tile={tile} note={handFull ? 'Your hand is full: you will throw one Napkin away.' : null} onBuy={() => buy(tile, () => actions.buyNapkin(tile.id))} />
          ))}
        </ul>
      )}
    </div>
    </div>
  );
}

/** The Roost's Boon shelf and Napkin row, under the cards. */
export function RoostShelf({ run, boons, napkins, ...actions }: { run: Run; boons: readonly ShopItem[]; napkins: readonly ShopItem[] } & ShopActions) {
  const { line, buying } = usePurchaseLine(run);
  return (
    <>
      {line}
      <Shelf run={run} boons={boons} napkins={napkins} actions={actions} title="Boons and Napkins" buying={buying} />
    </>
  );
}

/** The Bread Cart after a Tough Match win: one Boon, one Napkin, and Done. */
export function BreadCartStrip({ run, boon, napkin, onDone, ...actions }: { run: Run; boon: ShopItem | null; napkin: ShopItem | null; onDone: () => void } & ShopActions) {
  const empty = !boon && !napkin;
  // Above the shelf, so the last purchase still shows once the cart is sold out.
  const { line, buying } = usePurchaseLine(run);
  return (
    <div className={styles.cart}>
      <h3 className={styles.shelfTitle}>The Bread Cart</h3>
      {line}
      {empty ? <p className={styles.short}>Sold out. Thank you, Viktor.</p> : <Shelf run={run} boons={boon ? [boon] : []} napkins={napkin ? [napkin] : []} actions={actions} buying={buying} />}
      <p className={styles.feathers}>You have {run.feathers} Feathers.</p>
      <button type="button" className={styles.done} onClick={() => { playClick(); onDone(); }}>Done</button>
    </div>
  );
}
