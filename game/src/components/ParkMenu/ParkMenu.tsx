import { trapTab } from '../../a11y/useModalSheet';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { prefersCalm } from '../../settings';
import { playClick } from '../../sound';
import geraldSheet from '../../assets/park/gerald-walk.webp';
import pigeonSheet from '../../assets/park/pigeon-peck.webp';
import coachPigeon from '../../assets/characters/pigeon/south-west.png';
import defaultFrame from '../../assets/park/default-frame.png';
import { LAYERS, PROPS, Sprite } from './ParkArt';
import { parkTimeFor } from './parkTime';
import { startIdleLoop } from './idleLoop';
import { useParkCovered } from './parkPause';
import FlockSweep, { type Sweep } from '../FlockSweep/FlockSweep';
import { DISCORD_INVITE_URL } from '../../community';
import styles from './ParkMenu.module.css';
import PigeonAvatar, { pigeonLayers } from '../PigeonAvatar/PigeonAvatar';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';

export interface ParkMenuProps {
  /** The flock crossing the sky on the way back to the park (FlockSweep), drawn under the signs. */
  flock?: Sweep | null;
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
  onClubhouse?: () => void;
  onLostProperty?: () => void;
  onProfile: () => void;
  onStats: () => void;
  /** Opens the Roadmap: what is new and what is coming. */
  onRoadmap?: () => void;
  /** Opens the Coach (the Pigeon by his chalkboard). */
  onTutorial: () => void;
  /** A new Coach lesson is open: a dot on his sign. */
  coachDot?: boolean;
  /** A first-time player: the Coach's sign reads "New here? / Learn to play" and bobs gently, and
      tapping him opens the first lesson (onNewHere). */
  newHere?: boolean;
  onNewHere?: () => void;
  /** Places with a new unlock the player has not looked at yet (unlocks.ts): a dot on each. */
  newDots?: ReadonlySet<'skins' | 'scrapbook' | 'story' | 'profile' | 'coach'>;
  /** Guests only: opens the account form. */
  onLinkAccount?: () => void;
  /** Admins only. */
  onAdmin?: () => void;
  profileName: string;
  /** The player's pigeon avatar parts. Empty: the default pigeon. A frame part draws too. */
  pigeon: Partial<Record<string, string>>;
  /** Friend requests plus unread messages; 0 hides the badge. */
  friendsBadge: number;
  /** The Modifier of the Week: a small banner under the title. Tapping opens the card's Coach lesson. */
  weeklyCard?: { id: string; name: string } | null;
  onWeeklyCard?: (id: string) => void;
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
  /** Something new inside: a small dot with no number. */
  dot?: boolean;
  /** A sign with more than its label (the Coach's "New here?"), and the button's name for it. */
  signContent?: ReactNode;
  ariaLabel?: string;
  signClass?: string;
}

/** The "something new" dot, with words for screen readers. */
function NewDot({ className }: { className?: string }) {
  return (
    <span className={`${styles.badge} ${styles.newDot} ${className ?? ''}`}>
      <span className={styles.srOnly}> new</span>
    </span>
  );
}

const PHONE_QUERY = '(max-aspect-ratio: 4/5)';

/** The name ribbon: its smallest font size, widest width, and the space kept before the title sign (px). */
const RIBBON_MIN = 9;
const RIBBON_MAX = 240;
/** Clears the right tail (10px) and leaves 8px before the title. */
const RIBBON_GAP = 18;

/** What a tap on the Coach opens: the first lesson while the player is new, else the Coach. */
export function coachTarget(props: Pick<ParkMenuProps, 'newHere' | 'onNewHere' | 'onTutorial'>): () => void {
  return props.newHere && props.onNewHere ? props.onNewHere : props.onTutorial;
}

/** True when the pigeon will draw an earned frame. An unknown or retired frame id draws none, so the default shows. */
export function hasFrame(pigeon: Partial<Record<string, string>>): boolean {
  return pigeonLayers(pigeon).some(layer => layer.slot === 'frame');
}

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
  // The ambience holds still while the tab is hidden or a dialog covers the park (parkPause.ts).
  const covered = useParkCovered();
  const moreButton = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  /** An action picked in the sheet waits for the sheet's history entry to go, then runs. */
  const afterClose = useRef<(() => void) | null>(null);
  // The More sheet: opening it adds a history entry, so the phone's Back button closes it.
  // Escape, a tap on the scrim and the Close button close it too.
  useEffect(() => {
    if (!moreOpen) return;
    window.history.pushState({ ...(window.history.state ?? {}), parkSheet: true }, '', window.location.href);
    sheetRef.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    const onPop = () => {
      setMoreOpen(false);
      const next = afterClose.current;
      afterClose.current = null;
      if (next) next();
      else moreButton.current?.focus({ preventScroll: true });
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') window.history.back();
      // Tab stays inside the sheet while it is open (#893).
      else if (sheetRef.current) trapTab(e, sheetRef.current);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', esc);
    };
  }, [moreOpen]);
  /** Closes the sheet the same way Back does, then runs `then` (an item's screen) if given. */
  const closeSheet = (then?: () => void) => {
    afterClose.current = then ?? null;
    if (window.history.state?.parkSheet) window.history.back();
    else {
      setMoreOpen(false);
      afterClose.current = null;
      then?.();
    }
  };
  // The name ribbon is one line. It may run past the frame, up to whatever in the top bar sits at
  // the same height (the title sign or the icon buttons); the name shrinks to fit (down to
  // RIBBON_MIN px), and only then ends in an ellipsis.
  const ribbonRef = useRef<HTMLSpanElement>(null);
  const topRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const ribbon = ribbonRef.current;
      const top = topRef.current;
      const name = ribbon?.firstElementChild as HTMLElement | null;
      if (!ribbon || !top || !name || getComputedStyle(ribbon).display === 'none') return;
      ribbon.style.maxWidth = '';
      ribbon.style.fontSize = '';
      const band = ribbon.getBoundingClientRect();
      // The nearest thing to the right that shares the ribbon's rows (plus a little slack).
      let limit = window.innerWidth;
      for (const el of top.querySelectorAll<HTMLElement>(':scope > *, :scope > * > *')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.bottom < band.top - 4 || r.top > band.bottom + 4 || r.left < band.left) continue;
        limit = Math.min(limit, r.left);
      }
      const room = Math.min(RIBBON_MAX, limit - RIBBON_GAP - band.left);
      ribbon.style.maxWidth = `${Math.max(48, room)}px`;
      const start = parseFloat(getComputedStyle(ribbon).fontSize) || 13;
      for (let px = start; px >= RIBBON_MIN; px -= 0.5) {
        ribbon.style.fontSize = `${px}px`;
        if (name.scrollWidth <= name.clientWidth + 0.5) break;
      }
    };
    fit();
    window.addEventListener('resize', fit);
    void document.fonts?.ready.then(fit);
    // Fonts and the title sign can settle after the first paint; fit again whenever the top bar changes size.
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => fit());
    if (topRef.current) watch?.observe(topRef.current);
    return () => {
      window.removeEventListener('resize', fit);
      watch?.disconnect();
    };
  }, [props.profileName]);
  const time = parkTimeFor(new Date().getHours());
  // Must match the phone media query in ParkMenu.module.css. There the dock holds Play, Story
  // and Online, so their park objects become scenery: no sign, no tap, no tab stop, hidden from
  // screen readers. Every place in the menu is then reached exactly once.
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

  /** A More tile: closes the sheet, then acts. */
  const shut = (fn: () => void, click = true) => () => {
    if (click) playClick();
    closeSheet(fn);
  };

  /** The Coach's pigeon, for his idle moves (below). */
  const coachRef = useRef<HTMLSpanElement>(null);
  const objects: ParkObject[] = [
    { id: 'bench', label: 'Play', layer: 'front', art: <Sprite id="bench" />, action: go(() => props.onPlay('run')), dock: true },
    { id: 'belltower', label: 'Campaign', layer: 'far', art: <Sprite id="belltower" />, action: go(props.onStory), dock: true, dot: props.newDots?.has('story') },
    { id: 'chess', label: 'Puzzles', layer: 'front', art: <Sprite id="chess" />, action: go(props.onPuzzles) },
    { id: 'clocktower', label: 'Online', layer: 'back', art: <Sprite id="clocktower" />, action: go(props.onOnline), dock: true },
    { id: 'coop', label: 'Friends', layer: 'mid', art: <Sprite id="coop" />, action: go(props.onFriends), badge: props.friendsBadge },
    ...(props.onAchievements
      ? [{ id: 'notice', label: 'Achievements', layer: 'mid' as const, art: <Sprite id="notice" />, action: go(props.onAchievements, false), phoneMore: true }]
      : []),
    { id: 'stall', label: 'Skins', layer: 'mid', art: <Sprite id="stall" />, action: go(props.onSkins ?? props.onScrapbook ?? props.onCollection, false), dot: props.newDots?.has('skins') },
    ...(props.onScrapbook
      ? [{ id: 'stump', label: 'Scrapbook', layer: 'mid' as const, art: <Sprite id="stump" />, action: go(props.onScrapbook, false), phoneMore: true, dot: props.newDots?.has('scrapbook') }]
      : []),
    {
      id: 'coach',
      label: 'Coach',
      layer: 'front',
      // The Pigeon, Street Theory Grandmaster, by his chalkboard (tutorial-coach.md 5.3).
      art: (
        <span className={styles.coachArt}>
          <span className={styles.chalkboard} />
          {/* His idle moves (idleLoop.ts): the sunglasses catch the light, or a small head bob. */}
          <span ref={coachRef} className={styles.coachBird}>
            <img src={coachPigeon} alt="" decoding="async" />
            <span className={`${styles.glint} ${styles.glintL}`} />
            <span className={`${styles.glint} ${styles.glintR}`} />
          </span>
        </span>
      ),
      action: go(coachTarget(props)),
      // The "New here?" sign is the "new" mark while it shows, so the red dot waits.
      badge: !props.newHere && (props.coachDot || props.newDots?.has('coach')) ? 1 : 0,
      ...(props.newHere
        ? {
            signContent: (
              <>
                <span className={styles.newHereTitle}>New here?</span>
                <span className={styles.newHereSub}>Learn to play</span>
              </>
            ),
            ariaLabel: 'New here? Learn to play. Opens the Coach.',
            signClass: styles.newHereSign,
          }
        : {}),
    },
    { id: 'lost', label: 'Replays', layer: 'front', art: <Sprite id="lost" />, action: go(props.onReplays, false), phoneMore: true },
  ];

  // The Coach's idle moves: a sunglasses glint or a head bob every few seconds, never under Reduce Motion.
  useEffect(() => {
    const el = coachRef.current;
    return el ? startIdleLoop(el) : undefined;
  }, []);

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
          // Scenery, not the header: a top-right popup never moves down for it (onParkScreen.ts).
          data-park-object=""
          className={`${styles.obj} ${styles[`o_${o.id}`]} ${styles[`z_${o.layer}`]} ${o.phoneMore ? styles.phoneMore : ''} ${o.dock ? styles.docked : ''}`}
          style={layerStyle(DEPTH[o.layer])}
          // Phones upright: the dock holds Play, Story and Online, so their park objects are scenery there.
          tabIndex={docked && o.dock ? -1 : undefined}
          aria-hidden={docked && o.dock ? true : undefined}
          onClick={o.action}
          aria-label={o.ariaLabel}
        >
          {o.art}
          <span className={o.signClass ? `${styles.sign} ${o.signClass}` : styles.sign}>
            {o.signContent ?? o.label}
            {o.badge ? <span className={styles.badge}>
                {o.id === 'coach' ? '' : o.badge}
                <span className={styles.srOnly}> new</span>
              </span> : o.dot ? <NewDot /> : null}
          </span>
        </button>
    ));

  const prop = (src: string, cls: string, extra?: ReactNode) => (
    <span className={`${styles.prop} ${cls}`} aria-hidden="true">
      <img src={src} alt="" decoding="async" />
      {extra}
    </span>
  );

  return (
    <main ref={rootRef} className={`${styles.root} ${styles[time]} ${covered ? styles.paused : ''}`} aria-label="Park menu" data-park-time={time}>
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
      <FlockSweep sweep={props.flock ?? null} />
      <div className={`${styles.layer} ${styles.groundLayer}`} style={layerStyle(DEPTH.ground)} aria-hidden="true">
        <img src={LAYERS.ground} alt="" className={styles.ground} decoding="async" />
        {/* Bushes along the far edge of the lawn hide the join with the railings. */}
        <div className={`${styles.verge} ${styles.vergeL}`} style={{ backgroundImage: `url(${LAYERS.verge})` }} />
        <div className={`${styles.verge} ${styles.vergeR}`} style={{ backgroundImage: `url(${LAYERS.verge})` }} />
        {/* The water glints now and then: four one-pixel lights, each on its own beat. */}
        {prop(PROPS.fountain, styles.fountain, (['gA', 'gB', 'gC', 'gD'] as const).map(id => <span key={id} className={`${styles.glintW} ${styles[id]}`} />))}
        {prop(PROPS.lamp, `${styles.lamp} ${styles.lampA}`)}
        {prop(PROPS.lamp, `${styles.lamp} ${styles.lampB}`)}
      </div>
      <div className={`${styles.layer} ${styles.frontLayer}`} style={layerStyle(DEPTH.front)}>
        <div className={styles.hedge} style={{ backgroundImage: `url(${LAYERS.front})` }} aria-hidden="true" />
        {/* Ambient pigeons (15.5): Gerald walks in, stops to peck and look round, walks on.
            The one by the bench pecks and looks up. Frames come from their own sprites. */}
        <span aria-hidden="true" className={styles.pecker} style={{ '--sheet': `url(${pigeonSheet})` } as CSSProperties}>
          <span className={styles.peckStrip} />
        </span>
        <span aria-hidden="true" className={styles.walker} style={{ '--sheet': `url(${geraldSheet})` } as CSSProperties}>
          <span className={styles.gWalk}><span /></span>
          <span className={styles.gPeck}><span /></span>
          <span className={styles.gTurn}><span /></span>
        </span>
        {/* Two more park pigeons wander through on their own paths (plain grey, so Gerald stays Gerald). */}
        {(['wanderA', 'wanderB'] as const).map(id => (
          <span key={id} aria-hidden="true" className={`${styles.wanderer} ${styles[id]}`} style={{ '--sheet': `url(${geraldSheet})` } as CSSProperties}>
            {/* Now and then a quick ruffle of the feathers. */}
            <span className={styles.ruffle}>
              <span className={styles.gWalk}><span /></span>
              <span className={styles.gPeck}><span /></span>
              <span className={styles.gTurn}><span /></span>
            </span>
          </span>
        ))}
      </div>

      {/* Top-left corner: the player's pigeon and name. Opens the profile. Before the header, so Tab order follows the screen. */}
      <button
        type="button"
        className={styles.me}
        onClick={go(props.onProfile, false)}
        aria-label={`Profile: ${props.profileName}${props.newDots?.has('profile') ? ', something new' : ''}`}
        title="Profile"
      >
        {/* The pigeon in its frame. With no frame earned, a plain default one. */}
        <span className={styles.badgeArt}>
          {props.newDots?.has('profile') && <NewDot className={styles.meDot} />}
          {!hasFrame(props.pigeon) && <img src={defaultFrame} alt="" className={styles.defaultFrame} decoding="async" />}
          <PigeonAvatar parts={props.pigeon} size={56} className={styles.mePigeon} />
        </span>
        {/* The name on a ribbon banner under the badge. */}
        <span ref={ribbonRef} className={styles.ribbon} aria-hidden="true">
          <span className={styles.name}>{props.profileName}</span>
        </span>
      </button>

      {/* UI layer: never moves. The title sign sits in the middle with one board of controls
          under it, so the top reads as a single tidy sign post. */}
      <header ref={topRef} className={styles.top} data-park-top="">
        <h1 className={styles.title}>Moonlit Park</h1>
        <div className={styles.cluster}>
          {props.onClubhouse && (
            <button
              type="button"
              className={`${styles.plank} ${styles.iconPlank}`}
              onClick={go(props.onClubhouse)}
              aria-label="Back to Clubhouse"
              title="Back to Clubhouse"
            >
              <MenuIcon name="home" />
              <span className={styles.iconLabel}>Home</span>
            </button>
          )}
          <button
            ref={moreButton}
            type="button"
            className={`${styles.plank} ${styles.iconPlank}`}
            aria-expanded={moreOpen}
            aria-controls="park-more"
            aria-label={docked && objects.some(o => o.phoneMore && o.dot) ? 'More, something new inside' : 'More'}
            data-park-more-button=""
            onClick={go(() => setMoreOpen(true))}
          >
            <MenuIcon name="menu" />
            <span className={styles.iconLabel}>More</span>
            {/* Phones upright move some places into More: its button shows their dot. */}
            {objects.some(o => o.phoneMore && o.dot) && <NewDot className={styles.phoneDot} />}
          </button>
          <button type="button" className={`${styles.plank} ${styles.iconPlank}`} aria-label="Settings" onClick={go(props.onSettings, false)}>
            <MenuIcon name="gear" />
            <span className={styles.iconLabel}>Settings</span>
          </button>
        </div>
        {props.ongoingCount > 0 && (
          <button type="button" className={`${styles.plank} ${styles.resume}`} onClick={go(props.onOngoing, false)}>
            Resume ({props.ongoingCount})
          </button>
        )}
        {props.weeklyCard && props.onWeeklyCard && (
          <button
            type="button"
            className={styles.weekly}
            onClick={go(() => props.onWeeklyCard!(props.weeklyCard!.id))}
            aria-label={`Modifier of the Week: ${props.weeklyCard.name}. Wins with it earn 25% more Mastery this week. Open its lesson`}
            title="Wins with it earn 25% more Mastery this week"
            data-park-weekly=""
          >
            <ModifierIcon id={props.weeklyCard.id} size={30} className={styles.weeklyIcon} />
            <span className={styles.weeklyText}>
              <span className={styles.weeklyKicker}>
                <span className={styles.kickerLong}>Modifier of the Week · +25% Mastery</span>
                <span className={styles.kickerShort}>Week's card · +25%</span>
              </span>
              <span className={styles.weeklyName}>{props.weeklyCard.name}</span>
            </span>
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
              {o.dot && <NewDot />}
            </button>
          ))}
      </nav>

      {/* More: a sheet from the bottom over a dim scrim, with every other place as a tile. */}
      <div className={styles.scrim} hidden={!moreOpen} onClick={() => closeSheet()} aria-hidden="true" />
      <div
        id="park-more"
        ref={sheetRef}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="park-more-title"
        hidden={!moreOpen}
        data-park-sheet=""
        data-park-covers=""
      >
        <div className={styles.sheetHead}>
          <h2 id="park-more-title" className={styles.sheetTitle}>More</h2>
          <button type="button" className={`${styles.plank} ${styles.sheetClose}`} onClick={() => { playClick(); closeSheet(); }}>
            Close
          </button>
        </div>
        {/* Two labelled groups, then the List menu as a quiet way out of the park. */}
        <div className={styles.sheetBody}>
        <h3 id="park-more-yours" className={styles.sheetGroup}>Your things</h3>
        <div className={styles.tiles} role="group" aria-labelledby="park-more-yours">
          {props.onLostProperty && (
            <button type="button" className={styles.tile} onClick={shut(props.onLostProperty)}>
              <MenuIcon name="lost" /> Lost &amp; Found
            </button>
          )}
          {objects.filter(o => o.phoneMore).map(o => (
            <button key={o.id} type="button" className={`${styles.tile} ${styles.phoneItem}`} onClick={shut(o.action, false)}>
              <MenuIcon name={o.id} /> {o.label}
              {o.dot && <NewDot />}
            </button>
          ))}
          <button type="button" className={styles.tile} onClick={shut(props.onStats, false)}><MenuIcon name="stats" /> Stats</button>
          {/* The Skins sign opens the Scrapbook now (#410), so the card vault lives here. */}
          {props.onScrapbook && (
            <button type="button" className={styles.tile} onClick={shut(props.onCollection, false)}><MenuIcon name="vault" /> Modifier vault</button>
          )}
        </div>
        <h3 id="park-more-help" className={styles.sheetGroup}>Help and account</h3>
        <div className={styles.tiles} role="group" aria-labelledby="park-more-help">
          <button type="button" className={styles.tile} onClick={shut(props.onTutorial)}><MenuIcon name="help" /> How to play</button>
          {props.onRoadmap && (
            <button type="button" className={styles.tile} onClick={shut(props.onRoadmap)}><MenuIcon name="roadmap" /> Roadmap</button>
          )}
          {props.onLinkAccount && (
            <button type="button" className={styles.tile} onClick={shut(props.onLinkAccount, false)}><MenuIcon name="link" /> Link account</button>
          )}
          {props.onAdmin && (
            <button type="button" className={styles.tile} onClick={shut(props.onAdmin)}><MenuIcon name="admin" /> Admin</button>
          )}
        </div>
        <button type="button" className={styles.listLink} onClick={shut(props.onList)}><MenuIcon name="list" /> List menu</button>
        </div>
      </div>
    </main>
  );
}

/** Small line icons for the top buttons and the More tiles, drawn like the modifier icons. */
const ICON_PATHS: Record<string, string> = {
  home: 'M3 10l9-7 9 7v10h-6v-7H9v7H3z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  gear: 'M8.8 12a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0M5.4 12a6.6 6.6 0 1 0 13.2 0 6.6 6.6 0 1 0-13.2 0M12 2.5v2.6M12 18.9v2.6M21.5 12h-2.6M5.1 12H2.5M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8M18.7 18.7l-1.8-1.8M7.1 7.1 5.3 5.3',
  notice: 'M8 4h8v4a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 12v4M8 20h8M10 16h4v4h-4z',
  stump: 'M4 6c3-1 5-1 8 1 3-2 5-2 8-1v12c-3-1-5-1-8 1-3-2-5-2-8-1zM12 7v12',
  lost: 'M4 9l8-4 8 4v9H4zM4 9l8 4 8-4M12 13v5',
  stats: 'M5 20V11M10 20V5M15 20v-7M20 20V8M3 20h18',
  vault: 'M7 4h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9 9h6M9 13h6M9 17h3',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01',
  roadmap: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  admin: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
};

function MenuIcon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={styles.icon}>
      <path d={ICON_PATHS[name] ?? ICON_PATHS.list} />
    </svg>
  );
}
