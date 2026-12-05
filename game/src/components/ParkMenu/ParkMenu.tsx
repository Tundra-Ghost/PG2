import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { prefersCalm } from '../../settings';
import { playClick } from '../../sound';
import geraldSheet from '../../assets/park/gerald-walk.webp';
import pigeonSheet from '../../assets/park/pigeon-peck.webp';
import coachPigeon from '../../assets/characters/pigeon/south-west.png';
import defaultFrame from '../../assets/park/default-frame.png';
import { LAYERS, PROPS, Sprite } from './ParkArt';
import { parkTimeFor } from './parkTime';
import { DISCORD_INVITE_URL } from '../../community';
import styles from './ParkMenu.module.css';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';

export interface ParkMenuProps {
  onPlay: (mode: 'run' | 'quick') => void;
  onStory: () => void;
  onPuzzles: () => void;
  onOnline: () => void;
  onFriends: () => void;
  onAchievements?: () => void;
  onReplays: () => void;
  onSettings: () => void;
  onCollection: () => void;
  onScrapbook?: () => void;
  /** The bread stall: change your pieces, board and pigeon. */
  onSkins?: () => void;
  /** Opens the list of bot games in progress. */
  onOngoing: () => void;
  /** How many bot games are in progress; 0 hides Resume. */
  ongoingCount: number;
  /** Switches to the plain list menu and saves that choice. */
  onList: () => void;
  onProfile: () => void;
  onStats: () => void;
  /** Opens the Roadmap: what is new and what is coming. */
  onRoadmap?: () => void;
  /** Opens the Coach (the Pigeon by his chalkboard). */
  onTutorial: () => void;
  /** A new Coach lesson is open: a dot on his sign. */
  coachDot?: boolean;
  /** Guests only: opens the account form. */
  onLinkAccount?: () => void;
  /** Admins only. */
  onAdmin?: () => void;
  profileName: string;
  /** The player's pigeon avatar parts. Empty: the default pigeon. A frame part draws too. */
  pigeon: Partial<Record<string, string>>;
  /** Friend requests plus unread messages; 0 hides the badge. */
  friendsBadge: number;
}

type Layer = 'far' | 'back' | 'mid' | 'front';

interface ParkObject {
  id: string;
  label: string;
  layer: Layer;
  art: ReactNode;
  action: () => void;
  /** On phones this one lives in the thumb dock at the bottom. */
  dock?: boolean;
  /** On phones in portrait this one leaves the scene and lives in the More list, so the lawn stays tidy. */
  phoneMore?: boolean;
  badge?: number;
}

const PHONE_QUERY = '(max-aspect-ratio: 4/5)';

/** Lets a wrapped name break between its words and before its number ("Crafty|Gambit|8408"),
 *  never inside them (#632). Very long single words still break where they must. */
export function nameParts(name: string): ReactNode {
  // Lookahead only: older iOS Safari has no lookbehind.
  const parts = name.replace(/([a-z])(?=[A-Z])/g, '$1\u0000').replace(/(\D)(?=\d+$)/, '$1\u0000').split('\u0000');
  if (parts.length < 2) return name;
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {/* A short number stays whole; a very long one may still wrap. */}
      {/^\d{1,6}$/.test(part) ? <span className={styles.nameNum}>{part}</span> : part}
    </Fragment>
  ));
}

/** Max shift in px for each layer (art direction 15.3). */
const DEPTH: Record<Layer | 'sky' | 'skyline' | 'ground', number> = {
  sky: 0, skyline: 4, far: 4, back: 8, mid: 14, ground: 18, front: 24,
};

/**
 * The Park menu (art direction 15), the default main menu. Each menu item is an object in a park scene,
 * and the object itself is the button, named by the painted sign under it. The scene drifts a
 * few pixels with the pointer or tilt. Reduce Motion makes it still.
 */
export default function ParkMenu(props: ParkMenuProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  // The More list closes on a tap outside it or on Escape.
  useEffect(() => {
    if (!moreOpen) return;
    const away = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMoreOpen(false);
      moreButton.current?.focus();
    };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc);
    };
  }, [moreOpen]);
  const time = parkTimeFor(new Date().getHours());
  // Must match the phone media query in ParkMenu.module.css. There the dock repeats Play,
  // Story and Puzzles, so their objects leave the tab order (no double stops). They keep
  // their signs and stay in the accessibility tree, so a screen reader can still tap them.
  const [docked, setDocked] = useState(() => window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE_QUERY);
    const on = () => setDocked(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  /** Handlers that play their own click pass `false`, so it never plays twice. */
  const go = (fn: () => void, click = true) => () => {
    if (click) playClick();
    fn();
  };

  /** A More item: closes the list, then acts. */
  const shut = (fn: () => void, click = true) => go(() => {
    setMoreOpen(false);
    fn();
  }, click);

  const objects: ParkObject[] = [
    { id: 'bench', label: 'Play', layer: 'front', art: <Sprite id="bench" />, action: go(() => props.onPlay('run')), dock: true },
    { id: 'belltower', label: 'Story', layer: 'far', art: <Sprite id="belltower" />, action: go(props.onStory), dock: true },
    { id: 'chess', label: 'Puzzles', layer: 'front', art: <Sprite id="chess" />, action: go(props.onPuzzles), dock: true },
    { id: 'clocktower', label: 'Online', layer: 'back', art: <Sprite id="clocktower" />, action: go(props.onOnline) },
    { id: 'coop', label: 'Friends', layer: 'mid', art: <Sprite id="coop" />, action: go(props.onFriends), badge: props.friendsBadge },
    ...(props.onAchievements
      ? [{ id: 'notice', label: 'Achievements', layer: 'mid' as const, art: <Sprite id="notice" />, action: go(props.onAchievements, false), phoneMore: true }]
      : []),
    { id: 'stall', label: 'Skins', layer: 'mid', art: <Sprite id="stall" />, action: go(props.onSkins ?? props.onScrapbook ?? props.onCollection, false) },
    ...(props.onScrapbook
      ? [{ id: 'stump', label: 'Scrapbook', layer: 'mid' as const, art: <Sprite id="stump" />, action: go(props.onScrapbook, false), phoneMore: true }]
      : []),
    {
      id: 'coach',
      label: 'Coach',
      layer: 'front',
      // The Pigeon, Street Theory Grandmaster, by his chalkboard (tutorial-coach.md 5.3).
      art: (
        <span className={styles.coachArt}>
          <span className={styles.chalkboard} />
          <img src={coachPigeon} alt="" className={styles.coachBird} decoding="async" />
        </span>
      ),
      action: go(props.onTutorial),
      badge: props.coachDot ? 1 : 0,
    },
    { id: 'lost', label: 'Replays', layer: 'front', art: <Sprite id="lost" />, action: go(props.onReplays, false), phoneMore: true },
  ];

  // Gerald walks at about 30px a second on any screen, so his steps match the ground he covers.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const set = () => root.style.setProperty('--walk-dur', `${((window.innerWidth * 0.52 + 60) / 13.2).toFixed(1)}s`);
    set();
    window.addEventListener('resize', set);
    return () => window.removeEventListener('resize', set);
  }, []);

  // Parallax: ease towards the pointer (or the tilt) with transforms only.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let frame = 0;
    const step = () => {
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      root.style.setProperty('--px', x.toFixed(3));
      root.style.setProperty('--py', y.toFixed(3));
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const aim = (nx: number, ny: number) => {
      if (prefersCalm()) {
        tx = ty = x = y = 0;
        root.style.setProperty('--px', '0');
        root.style.setProperty('--py', '0');
        return;
      }
      tx = Math.max(-1, Math.min(1, nx));
      ty = Math.max(-1, Math.min(1, ny));
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      aim((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      aim(e.gamma / 30, (e.beta - 45) / 30);
    };
    window.addEventListener('pointermove', onPointer);
    // Tilt only where it needs no permission prompt (not iOS Safari).
    const Orientation = (window as Window & { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent;
    const tilt = Orientation !== undefined && typeof Orientation.requestPermission !== 'function';
    if (tilt) window.addEventListener('deviceorientation', onTilt);
    return () => {
      window.removeEventListener('pointermove', onPointer);
      if (tilt) window.removeEventListener('deviceorientation', onTilt);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const layerStyle = (depth: number) => ({ '--depth': depth } as CSSProperties);

  /** Every object is a real button, in reading order (Play first). Each one rides its own
   *  depth for parallax, so the tab order does not follow the layers. */
  const objectButtons = () =>
    objects.map(o => (
        <button
          key={o.id}
          type="button"
          className={`${styles.obj} ${styles[`o_${o.id}`]} ${styles[`z_${o.layer}`]} ${o.phoneMore ? styles.phoneMore : ''}`}
          style={layerStyle(DEPTH[o.layer])}
          tabIndex={docked && o.dock ? -1 : undefined}
          onClick={o.action}
        >
          {o.art}
          <span className={styles.sign}>
            {o.label}
            {o.badge ? <span className={styles.badge}>
                {o.id === 'coach' ? '' : o.badge}
                <span className={styles.srOnly}> new</span>
              </span> : null}
          </span>
        </button>
    ));

  const prop = (src: string, cls: string) => (
    <span className={`${styles.prop} ${cls}`} aria-hidden="true">
      <img src={src} alt="" decoding="async" />
    </span>
  );

  return (
    <main ref={rootRef} className={`${styles.root} ${styles[time]}`} aria-label="Park menu" data-park-time={time}>
      <div className={styles.sky} aria-hidden="true">
        {/* Night: a field of stars that twinkles slowly. The sun becomes a crescent moon. */}
        <span className={styles.stars} />
        <span className={styles.sun} />
        <img src={LAYERS.clouds} alt="" className={styles.cloud} decoding="async" />
      </div>

      <div className={`${styles.layer} ${styles.skylineLayer}`} style={layerStyle(DEPTH.skyline)}>
        <div className={styles.skyline} style={{ backgroundImage: `url(${LAYERS.skyline})` }} aria-hidden="true" />
        <div className={`${styles.skyline} ${styles.windows}`} style={{ backgroundImage: `url(${LAYERS.skylineWindows})` }} aria-hidden="true" />
      </div>
      <div className={`${styles.layer} ${styles.backLayer}`} style={layerStyle(DEPTH.back)}>
        <div className={styles.back} style={{ backgroundImage: `url(${LAYERS.back})` }} aria-hidden="true" />
        <div className={styles.haze} aria-hidden="true" />
        <div className={`${styles.back} ${styles.windows}`} style={{ backgroundImage: `url(${LAYERS.backWindows})` }} aria-hidden="true" />
        {prop(PROPS.tree, styles.treeA)}
        {prop(PROPS.tree, styles.treeB)}
      </div>
      <div className={`${styles.layer} ${styles.groundLayer}`} style={layerStyle(DEPTH.ground)} aria-hidden="true">
        <img src={LAYERS.ground} alt="" className={styles.ground} decoding="async" />
        {/* Bushes along the far edge of the lawn hide the join with the railings. */}
        <div className={`${styles.verge} ${styles.vergeL}`} style={{ backgroundImage: `url(${LAYERS.verge})` }} />
        <div className={`${styles.verge} ${styles.vergeR}`} style={{ backgroundImage: `url(${LAYERS.verge})` }} />
        {prop(PROPS.fountain, styles.fountain)}
        {prop(PROPS.lamp, `${styles.lamp} ${styles.lampA}`)}
        {prop(PROPS.lamp, `${styles.lamp} ${styles.lampB}`)}
      </div>
      <div className={`${styles.layer} ${styles.frontLayer}`} style={layerStyle(DEPTH.front)}>
        <div className={styles.hedge} style={{ backgroundImage: `url(${LAYERS.front})` }} aria-hidden="true" />
        {/* Ambient pigeons (15.5): Gerald walks in, stops to peck and look round, walks on.
            The one by the bench pecks and looks up. Frames come from their own sprites. */}
        <span aria-hidden="true" className={styles.pecker} style={{ backgroundImage: `url(${pigeonSheet})` }} />
        <span aria-hidden="true" className={styles.walker} style={{ '--sheet': `url(${geraldSheet})` } as CSSProperties}>
          <span className={styles.gWalk} />
          <span className={styles.gPeck} />
          <span className={styles.gTurn} />
        </span>
        {/* Two more park pigeons wander through on their own paths (plain grey, so Gerald stays Gerald). */}
        {(['wanderA', 'wanderB'] as const).map(id => (
          <span key={id} aria-hidden="true" className={`${styles.wanderer} ${styles[id]}`} style={{ '--sheet': `url(${geraldSheet})` } as CSSProperties}>
            <span className={styles.gWalk} />
            <span className={styles.gPeck} />
            <span className={styles.gTurn} />
          </span>
        ))}
      </div>

      {/* Top-left corner: the player's pigeon and name. Opens the profile. Before the header, so Tab order follows the screen. */}
      <button
        type="button"
        className={styles.me}
        onClick={go(props.onProfile, false)}
        aria-label={`Profile: ${props.profileName}`}
        title="Profile"
      >
        {/* The pigeon in its frame. With no frame earned, a plain default one. */}
        <span className={styles.badgeArt}>
          {!props.pigeon.frame && <img src={defaultFrame} alt="" className={styles.defaultFrame} decoding="async" />}
          <PigeonAvatar parts={props.pigeon} size={56} className={styles.mePigeon} />
        </span>
        {/* The name on a ribbon banner under the badge. */}
        <span className={styles.ribbon} aria-hidden="true">
          <span className={styles.name}>{nameParts(props.profileName)}</span>
        </span>
      </button>

      {/* UI layer: never moves. The title sign sits in the middle with one board of controls
          under it, so the top reads as a single tidy sign post. */}
      <header className={styles.top}>
        <h1 className={styles.title}>Pigeon Chess</h1>
        <div className={styles.cluster}>
          {/* Phones in portrait reach the list menu from More, so the top board stays short. */}
          <button type="button" className={`${styles.plank} ${styles.wideOnly}`} onClick={go(props.onList)}>
            List
          </button>
          <div
            className={styles.more}
            ref={moreRef}
            onBlur={e => {
              if (!moreRef.current?.contains(e.relatedTarget as Node | null)) setMoreOpen(false);
            }}
          >
            <button
              ref={moreButton}
              type="button"
              className={styles.plank}
              aria-expanded={moreOpen}
              aria-controls="park-more"
              onClick={go(() => setMoreOpen(o => !o))}
            >
              More
            </button>
            {/* Kept in the page (hidden when shut) so aria-controls always points at it. */}
            <div id="park-more" className={styles.moreList} hidden={!moreOpen}>
              {/* Phones in portrait: the objects that left the lawn open from here. */}
              {objects.filter(o => o.phoneMore).map(o => (
                <button key={o.id} type="button" className={`${styles.plank} ${styles.phoneItem}`} onClick={shut(o.action, false)}>
                  {o.label}
                </button>
              ))}
              <button type="button" className={styles.plank} onClick={shut(props.onStats, false)}>Stats</button>
              {/* The Skins sign opens the Scrapbook now (#410), so the card vault lives here. */}
              {props.onScrapbook && (
                <button type="button" className={styles.plank} onClick={shut(props.onCollection, false)}>Modifier Vault</button>
              )}
              <button type="button" className={styles.plank} onClick={shut(props.onTutorial)}>How to play</button>
              {props.onRoadmap && (
                <button type="button" className={styles.plank} onClick={shut(props.onRoadmap)}>Roadmap</button>
              )}
              {props.onLinkAccount && (
                <button type="button" className={styles.plank} onClick={shut(props.onLinkAccount, false)}>Link account</button>
              )}
              {props.onAdmin && (
                <button type="button" className={styles.plank} onClick={shut(props.onAdmin)}>Admin</button>
              )}
              <button type="button" className={styles.plank} onClick={shut(props.onList)}>List menu</button>
            </div>
          </div>
          <button type="button" className={styles.plank} onClick={go(props.onSettings, false)}>
            Settings
          </button>
        </div>
        {props.ongoingCount > 0 && (
          <button type="button" className={`${styles.plank} ${styles.resume}`} onClick={go(props.onOngoing, false)}>
            Resume ({props.ongoingCount})
          </button>
        )}
      </header>

      {/* A small corner sign: the Discord invite, out of the way of the menus. */}
      <a
        className={`${styles.plank} ${styles.discord}`}
        href={DISCORD_INVITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Join our Discord"
        title="Join our Discord"
        onClick={() => playClick()}
      >
        <svg viewBox="2 2 20 20" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7.5 6.5c1.4-.7 2.9-1 4.5-1s3.1.3 4.5 1c1.6 2.3 2.5 5 2.7 8.2-1.3 1.2-2.9 2-4.6 2.6l-.9-1.7M7.5 6.5c-1.6 2.3-2.5 5-2.7 8.2 1.3 1.2 2.9 2 4.6 2.6l.9-1.7M8.2 15c2.5 1 5.1 1 7.6 0" />
          <circle cx="9.6" cy="11.6" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="14.4" cy="11.6" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      </a>

      <nav className={styles.objects} aria-label="Park">
        {objectButtons()}
      </nav>

      <nav className={styles.dock} aria-label="Main" style={{ '--hedge': `url(${LAYERS.front})` } as CSSProperties}>
        {objects
          .filter(o => o.dock)
          .map(o => (
            <button key={o.id} type="button" className={`${styles.plank} ${styles.dockSign}`} onClick={o.action}>
              {o.label}
            </button>
          ))}
      </nav>
    </main>
  );
}
