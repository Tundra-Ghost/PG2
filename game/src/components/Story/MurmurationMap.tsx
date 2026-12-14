import { useCallback, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { MapNode } from '@pigeon-chess/game-core';
import { FlockBird, PigeonNode, SittingBird, Spire, TwelvePerches } from './MurmurationArt';
import { eliteName, hopStyle, isMaskHidden, NODE_LABEL, nodeState, runKey, segmentsOf, STATE_WORDS, START, type PathKind, type TowerMapProps } from './TowerMap';
import { flockDrift, sanctumFloor, sanctumShortFloor, wobbleSeed, wobblyPath, type Point } from './towerMapTheme';
import { captionName, maskCaption, overgrownCaption, npcCardNames } from './mapCaption';
import styles from './MurmurationMap.module.css';
import { useScrollToNext } from './scrollToNext';
import { useMapMotion } from './mapMotion';
import motionStyles from './mapMotion.module.css';

const BOSS_NAME = 'The Flock';
const BOSS_CARDS = 'The Birds';

interface Geometry {
  width: number;
  height: number;
  out: Record<string, Point>;
  in: Record<string, Point>;
  /** Where the settled part of the tower starts: the top of Viktor's floor. */
  settledY: number;
}

/** Flight paths: next is bright and draws on, taken is navy, the rest a faint dashed slate. */
const PATH: Record<PathKind, { color: string; width: number; dash?: string }> = {
  faint: { color: '#9fadbf', width: 2.2, dash: '4 5' },
  taken: { color: '#1f5590', width: 3.4 },
  next: { color: '#2a64a8', width: 4 },
};

/** The murmuration over the title: a loose swirl of small birds, in % of the title box. */
const CLOUD: readonly [number, number][] = [
  [8, 30], [14, 18], [19, 40], [24, 10], [28, 28], [70, 12], [74, 34], [79, 20], [84, 44], [88, 8], [92, 28], [16, 60], [82, 62],
];

/** A node's name on this map: the Sanctum's own places where the spec names them. */
function nodeName(node: MapNode, hidden: boolean, long: boolean): string {
  if (node.type === 'boss') return BOSS_NAME;
  if (hidden) return 'Masked';
  if (node.type === 'roost') return 'The Bread Stall';
  if (node.type === 'perch') {
    const short = sanctumShortFloor(node.floor, long);
    return short === 7 ? 'The Nave' : short === 14 ? 'The Gallery Steps' : short === null ? sanctumFloor(node.floor, long).name : NODE_LABEL.perch;
  }
  return NODE_LABEL[node.type];
}

/** Class names joined, leaving out any a state has no rule for. */
function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

function driftStyle(drift: NonNullable<ReturnType<typeof flockDrift>>): CSSProperties {
  return {
    '--dx': `${drift.dx}px`,
    '--dy': `${drift.dy}px`,
    '--rot': `${drift.rot}deg`,
    animationDuration: `${drift.dur}s`,
    animationDelay: `${drift.delay}s`,
  } as CSSProperties;
}

/**
 * Tower 5: a murmuration over the Pigeon Sanctum. Every node is a pigeon.
 * Floors above Viktor are still in the air and drift slowly; once he reaches
 * a floor, its pigeons land and sit still, and the stone of the tower fills
 * in behind them. A brass floor directory by the stairs names each floor.
 * With Reduce Motion nothing drifts and every pigeon is already settled.
 */
export default function MurmurationMap({ session, visited, showCards, scoutedFloor, opponentOf, cardName, onGo, overgrownCardOf, maskedShown }: TowerMapProps) {
  const skyRef = useRef<HTMLDivElement>(null);
  const outs = useRef(new Map<string, HTMLElement>());
  const ins = useRef(new Map<string, HTMLElement>());
  const rows = useRef(new Map<number, HTMLElement>());
  const [geo, setGeo] = useState<Geometry | null>(null);
  const dirTitleId = useId();
  const floors = [...session.map.floors].reverse();
  const visitedSet = new Set(visited);
  const hereFloor = session.map.floors.flat().find(n => n.id === session.at)?.floor ?? 0;

  const keep = <K,>(store: Map<K, HTMLElement>, id: K) => (el: HTMLElement | null) => {
    if (el) store.set(id, el);
    else store.delete(id);
  };

  const measure = useCallback(() => {
    const box = skyRef.current;
    if (!box) return;
    const base = box.getBoundingClientRect();
    const out: Record<string, Point> = {};
    const into: Record<string, Point> = {};
    for (const [id, el] of outs.current) {
      const r = el.getBoundingClientRect();
      out[id] = { x: r.left - base.left + r.width / 2, y: r.top - base.top + 2 };
    }
    for (const [id, el] of ins.current) {
      const r = el.getBoundingClientRect();
      into[id] = { x: r.left - base.left + r.width / 2, y: r.bottom - base.top + 1 };
    }
    // The stone starts just above Viktor's floor, or at the front steps before floor 1.
    const row = rows.current.get(hereFloor) ?? outs.current.get(START);
    const settledY = row ? row.getBoundingClientRect().top - base.top - 10 : base.height;
    setGeo({ width: base.width, height: base.height, out, in: into, settledY });
  }, [hereFloor]);

  useLayoutEffect(() => {
    measure();
    const box = skyRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(box);
    return () => observer.disconnect();
  }, [measure, session.map, session.at]);

  const segments = segmentsOf(session, visited);
  const motion = useMapMotion(skyRef, runKey(session), session.at, segments.filter(seg => seg.kind === 'next').length);
  const hop = hopStyle(motion, geo, session.at);
  useScrollToNext(skyRef, session.at, motion.from !== null);
  let inkIndex = 0;

  return (
    <div className={styles.sky} ref={skyRef}>
      {/* The stone of the tower, filled in up to Viktor's floor. */}
      <div className={styles.tower} aria-hidden="true" style={geo ? { transform: `translateY(${Math.round(geo.settledY)}px)` } : { visibility: 'hidden' }} />

      {geo && (
        <svg className={styles.paths} width={geo.width} height={geo.height} viewBox={`0 0 ${geo.width} ${geo.height}`} aria-hidden="true" focusable="false">
          {segments.map(seg => {
            const a = geo.out[seg.from];
            const b = geo.in[seg.to];
            if (!a || !b) return null;
            const { color, width, dash } = PATH[seg.kind];
            return (
              <path
                key={seg.key}
                className={seg.kind === 'next' && motion.live ? styles.next : undefined}
                  style={seg.kind === 'next' && motion.live ? motion.ink(inkIndex++) : undefined}
                d={wobblyPath(a, b, seg.key)}
                fill="none"
                stroke={color}
                strokeWidth={width}
                strokeDasharray={dash}
                strokeLinecap="round"
                pathLength={seg.kind === 'next' ? 1 : undefined}
              />
            );
          })}
        </svg>
      )}

      <div className={styles.title} aria-hidden="true">
        <span className={styles.cloud}>
          {CLOUD.map(([x, y], i) => {
            const r = wobbleSeed(`cloud${i}`);
            const dur = Math.round((8 + r * 6) * 10) / 10;
            return (
              <span
                key={i}
                className={styles.cloudBird}
                style={{ left: `${x}%`, top: `${y}%`, animationDuration: `${dur}s`, animationDelay: `${-Math.round(r * dur * 10) / 10}s` }}
              >
                <FlockBird />
              </span>
            );
          })}
        </span>
        <span className={styles.spire}>
          <Spire />
        </span>
        <span className={styles.titleName}>The Pigeon Sanctum</span>
        <span className={styles.titleSub}>{session.map.floors.length === 15 ? 'Fifteen' : 'Eighteen'} floors. The Flock sits at the top.</span>
      </div>

      <ol className={styles.floors} aria-label="Tower floors, top first">
        {floors.map(floor => {
          const no = floor[0].floor;
          const landed = no <= hereFloor + 1;
          return (
            <li key={no} className={cx(styles.floor, !landed && styles.flying)} ref={keep(rows.current, no)}>
              <span className={styles.plate} aria-hidden="true">
                {no}
              </span>
              <div className={styles.nodes}>
                {floor.map(node => {
                  const state = nodeState(session, visitedSet, node);
                  const boss = node.type === 'boss';
                  // A Masked node hides what it is until Viktor arrives (tower-4.md section 3).
                  const hidden = isMaskHidden(node, session.at, visited, maskedShown);
                  const npc = hidden ? null : opponentOf(node);
                  const name = hidden ? nodeName(node, hidden, session.map.long === true) : eliteName(node, nodeName(node, hidden, session.map.long === true));
                  const who = npc && !boss ? npc.name : null;
                  const maskLine = node.masked ? (hidden ? 'Match, Tough Match or Event. +15 Feathers' : 'Masked: +15 Feathers') : null;
                  const extra = node.overgrown ? overgrownCardOf?.(node) ?? null : null;
                  const overgrownGain = node.overgrown ? (extra ? `+ ${cardName(extra)}` : '+1 board card') : null;
                  const overgrownShort = node.overgrown ? overgrownCaption(extra ? cardName(extra) : null) : null;
                  const maskShort = node.masked ? maskCaption(hidden) : null;
                  const overgrown = overgrownGain ? `Overgrown: ${overgrownGain}` : null;
                  const cards = (showCards || Boolean(scoutedFloor?.(node.floor))) && !hidden ? (npc && !boss ? npcCardNames(npc.cards, cardName) : boss ? BOSS_CARDS : null) : null;
                  const side = node.color && !boss && !hidden ? (node.color === 'white' ? 'You play White' : 'You play Black') : null;
                  const label = [`${name}${who ? `: ${who}` : ''}`, `Floor ${no}`, side, maskLine, overgrown, STATE_WORDS[state], cards ? `Cards: ${cards}` : null]
                    .filter(Boolean)
                    .join('. ');
                  // Only pigeons Viktor cannot reach yet drift: a node he can tap sits still.
                  const drift = state === 'locked' ? flockDrift(node.id, no, hereFloor) : null;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={cx(styles.node, styles[state], boss && styles.boss, node.masked && styles.masked, node.overgrown && styles.overgrown)}
                      disabled={state !== 'open'}
                      aria-current={state === 'here' ? 'step' : undefined}
                      aria-label={label}
                      onClick={() => onGo(node.id)}
                      ref={keep(ins.current, node.id)}
                    >
                      <span className={styles.badge} ref={keep(outs.current, node.id)}>
                        <span className={drift ? styles.drift : styles.still} style={drift ? driftStyle(drift) : undefined}>
                          {boss ? <TwelvePerches state={state} /> : <PigeonNode type={node.type} state={state} masked={hidden} fly={styles.fly} rest={styles.rest} />}
                        </span>
                        {(state === 'done' || state === 'here') && (
                          <span className={`${styles.tick} ${state === 'here' && motion.from ? motionStyles.stamp : ''}`} style={state === 'here' && motion.from ? motion.play : undefined} aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </span>
                      <span className={styles.name}>{name}</span>
                      {npc && who && <span className={styles.sub}>{captionName(npc)}</span>}
                      {side && (
                        <span className={styles.sub}>
                          <span aria-hidden="true">{node.color === 'white' ? '♙ ' : '♟ '}</span>
                          {side.replace('You play ', '')}
                        </span>
                      )}
                      {maskShort && <span className={styles.maskLine}>{maskShort}</span>}
                      {overgrownShort && <span className={styles.ivy}>Overgrown {overgrownShort}</span>}
                      {cards && <span className={styles.cards}>{cards}</span>}
                      {state === 'here' && <span className={`${styles.youTag} ${hop ? motionStyles.hop : ''}`} style={hop ?? undefined}>You are here</span>}
                    </button>
                  );
                })}
              </div>
              {/* One more pigeon on the tower wall: sitting once the floor is reached, in the air above. */}
              <span className={styles.wall} aria-hidden="true">
                <span className={styles.wallSit}>
                  <SittingBird />
                </span>
                {!landed && (
                  <span className={styles.wallFly} style={{ animationDelay: `${-Math.round(wobbleSeed(`wall${no}`) * 100) / 10}s` }}>
                    <FlockBird />
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>

      <div className={styles.startRow} aria-hidden="true">
        <span className={styles.door} ref={keep(outs.current, START)} />
        <span className={styles.start}>start</span>
      </div>

      {/* The brass floor directory by the stairs, top floor first. */}
      <section className={styles.directory} aria-labelledby={dirTitleId}>
        <h3 className={styles.dirTitle} id={dirTitleId}>
          Floor directory
        </h3>
        <ol className={styles.dirList}>
          {floors.map(floor => {
            const no = floor[0].floor;
            const entry = sanctumFloor(no, session.map.long === true);
            const here = no === hereFloor;
            return (
              <li key={no} className={cx(styles.dirRow, here && styles.dirHere)} aria-current={here ? 'location' : undefined}>
                <span className={styles.dirNo}>{no}</span>
                <span className={styles.dirText}>
                  <span className={styles.dirName}>{entry.name}.</span>
                  {entry.note && <> {entry.note}</>}
                  {here && <span className={styles.dirYou}> You are here.</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
