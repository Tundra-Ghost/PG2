import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { prefersCalm } from '../../settings';
import { playClick } from '../../sound';
import geraldSprite from '../../assets/characters/gerald/west.png';
import pigeonSprite from '../../assets/characters/pigeon/south-east.png';
import { LAYERS, Sprite } from './ParkArt';
import { parkTimeFor } from './parkTime';
import styles from './ParkMenu.module.css';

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
  /** Opens the list of bot games in progress. */
  onOngoing: () => void;
  /** How many bot games are in progress; 0 hides Resume. */
  ongoingCount: number;
  /** Opens the plain list menu. */
  onList: () => void;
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
  badge?: number;
}

/** Max shift in px for each layer (art direction 15.3). */
const DEPTH: Record<Layer | 'sky' | 'skyline' | 'ground', number> = {
  sky: 0, skyline: 4, far: 4, back: 8, mid: 14, ground: 18, front: 24,
};

/**
 * Preview of the Park menu (art direction 15). Each menu item is an object in a park scene.
 * The labels are the real buttons and never move; the art behind them drifts a little with
 * the pointer or tilt. Reduce Motion makes the scene still.
 */
export default function ParkMenu(props: ParkMenuProps) {
  const rootRef = useRef<HTMLElement>(null);
  const time = parkTimeFor(new Date().getHours());

  /** Handlers that play their own click pass `false`, so it never plays twice. */
  const go = (fn: () => void, click = true) => () => {
    if (click) playClick();
    fn();
  };

  const objects: ParkObject[] = [
    { id: 'bench', label: 'Play', layer: 'front', art: <Sprite id="bench" />, action: go(() => props.onPlay('run')), dock: true },
    { id: 'belltower', label: 'Story', layer: 'far', art: <Sprite id="belltower" />, action: go(props.onStory), dock: true },
    { id: 'chess', label: 'Puzzles', layer: 'front', art: <Sprite id="chess" />, action: go(props.onPuzzles), dock: true },
    { id: 'clocktower', label: 'Ranked', layer: 'back', art: <Sprite id="clocktower" />, action: go(props.onOnline) },
    { id: 'coop', label: 'Friends', layer: 'mid', art: <Sprite id="coop" />, action: go(props.onFriends), badge: props.friendsBadge },
    ...(props.onAchievements
      ? [{ id: 'notice', label: 'Achievements', layer: 'mid' as const, art: <Sprite id="notice" />, action: go(props.onAchievements, false) }]
      : []),
    { id: 'stall', label: 'Skins', layer: 'mid', art: <Sprite id="stall" />, action: go(props.onCollection, false) },
    { id: 'lost', label: 'Replays', layer: 'front', art: <Sprite id="lost" />, action: go(props.onReplays, false) },
  ];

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

  const artFor = (layer: Layer) =>
    objects
      .filter(o => o.layer === layer)
      .map(o => (
        <button
          key={o.id}
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className={`${styles.art} ${styles[`o_${o.id}`]}`}
          onClick={o.action}
        >
          {o.art}
        </button>
      ));

  return (
    <main ref={rootRef} className={`${styles.root} ${styles[time]}`} aria-label="Park menu (preview)" data-park-time={time}>
      <div className={styles.sky} aria-hidden="true">
        <span className={styles.sun} />
        <img src={LAYERS.clouds} alt="" className={styles.cloud} decoding="async" />
      </div>

      <div className={`${styles.layer} ${styles.skylineLayer}`} style={layerStyle(DEPTH.skyline)}>
        <div className={styles.skyline} style={{ backgroundImage: `url(${LAYERS.skyline})` }} />
        {artFor('far')}
      </div>
      <div className={`${styles.layer} ${styles.backLayer}`} style={layerStyle(DEPTH.back)}>
        <div className={styles.back} style={{ backgroundImage: `url(${LAYERS.back})` }} />
        {artFor('back')}
      </div>
      <div className={styles.layer} style={layerStyle(DEPTH.ground)}>
        <img src={LAYERS.ground} alt="" className={styles.ground} decoding="async" />
      </div>
      <div className={styles.layer} style={layerStyle(DEPTH.mid)}>
        {artFor('mid')}
      </div>
      <div className={styles.layer} style={layerStyle(DEPTH.front)}>
        {artFor('front')}
        <img src={pigeonSprite} alt="" aria-hidden="true" className={styles.pecker} />
        <img src={geraldSprite} alt="" aria-hidden="true" className={styles.walker} />
      </div>

      {/* UI layer: never moves. */}
      <header className={styles.top}>
        <button type="button" className={styles.chip} onClick={go(props.onList)}>
          List
        </button>
        <h1 className={styles.title}>Pigeon Chess</h1>
        <button type="button" className={styles.chip} onClick={go(props.onSettings, false)}>
          Settings
        </button>
      </header>
      {props.ongoingCount > 0 && (
        <button type="button" className={`${styles.chip} ${styles.resume}`} onClick={go(props.onOngoing, false)}>
          Resume ({props.ongoingCount})
        </button>
      )}

      <nav className={styles.labels} aria-label="Park">
        {objects.map(o => (
          <button
            key={o.id}
            type="button"
            className={`${styles.label} ${styles[`o_${o.id}`]} ${o.dock ? styles.dockable : ''}`}
            onClick={o.action}
          >
            {o.label}
            {o.badge ? <span className={styles.badge}>
                {o.badge}
                <span className={styles.srOnly}> new</span>
              </span> : null}
          </button>
        ))}
      </nav>

      <nav className={styles.dock} aria-label="Main">
        {objects
          .filter(o => o.dock)
          .map(o => (
            <button key={o.id} type="button" className={`${styles.chip} ${styles.dockChip}`} onClick={o.action}>
              {o.label}
            </button>
          ))}
      </nav>
    </main>
  );
}
