import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { MapNode } from '@pigeon-chess/game-core';
import { BossBud, GARDEN, GardenNodeIcon, HangingFern, VinePot } from './GardenArt';
import { eliteName, hopStyle, NODE_LABEL, nodeState, runKey, segmentsOf, STATE_WORDS, START, type PathKind, type TowerMapProps } from './TowerMap';
import { wobblyPath, type Point } from './towerMapTheme';
import FloorCards, { NARROW_FLOOR, type FloorCardsEntry } from './FloorCards';
import { captionName, overgrownCaption, npcCardNames } from './mapCaption';
import styles from './GardenMap.module.css';
import { useScrollToNext } from './scrollToNext';
import { useMapMotion } from './mapMotion';
import motionStyles from './mapMotion.module.css';

const BOSS_NAME = 'The Groundskeeper';
const BOSS_CARDS = 'The Roomba (her mower), Pruning Season';

interface Geometry {
  width: number;
  height: number;
  out: Record<string, Point>;
  in: Record<string, Point>;
}

/** Vine paths: next is bright new growth, taken is a green stem, the rest is a dim dashed tendril. */
const VINE: Record<PathKind, { color: string; width: number; dash?: string }> = {
  faint: { color: '#4d6e52', width: 2.2, dash: '4 5' },
  taken: { color: GARDEN.leaf, width: 3.6 },
  next: { color: GARDEN.lime, width: 4 },
};

/** Two leaves at the middle of a vine, so it reads as a stem and not a line. */
function leavesAt(a: Point, b: Point, color: string) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <g transform={`translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${angle.toFixed(1)})`}>
      <path d="M0 0c3-7 9-9 13-7-2 5-7 8-13 7z" fill={color} />
      <path d="M-6 0c-3 7-9 9-13 7 2-5 7-8 13-7z" fill={color} />
    </g>
  );
}

/**
 * Tower 3: the map is a vine climbing a trellis up the glass wall of the Old
 * Palm House. Nodes are buds; passed ones are open flowers; the boss is a big
 * closed bud at the top. Condensation runs down the glass (hidden with Reduce Motion).
 */
export default function GardenMap({ session, visited, showCards, scoutedFloor, opponentOf, cardName, onGo, overgrownCardOf }: TowerMapProps) {
  const glassRef = useRef<HTMLDivElement>(null);
  const outs = useRef(new Map<string, HTMLElement>());
  const ins = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<Geometry | null>(null);
  const floors = [...session.map.floors].reverse();
  const visitedSet = new Set(visited);

  const keep = (store: Map<string, HTMLElement>, id: string) => (el: HTMLElement | null) => {
    if (el) store.set(id, el);
    else store.delete(id);
  };

  const measure = useCallback(() => {
    const box = glassRef.current;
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
    setGeo({ width: base.width, height: base.height, out, in: into });
  }, []);

  useLayoutEffect(() => {
    measure();
    const box = glassRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(box);
    return () => observer.disconnect();
  }, [measure, session.map, session.at]);

  const segments = segmentsOf(session, visited);
  const motion = useMapMotion(glassRef, runKey(session), session.at, segments.filter(seg => seg.kind === 'next').length);
  const hop = hopStyle(motion, geo, session.at);
  useScrollToNext(glassRef, session.at, motion.from !== null);
  let inkIndex = 0;

  return (
    <div className={styles.glass} ref={glassRef}>
      <span className={`${styles.fern} ${styles.fernL}`}>
        <HangingFern />
      </span>
      <span className={`${styles.fern} ${styles.fernR}`}>
        <HangingFern />
      </span>
      {[8, 27, 51, 73, 92].map((left, i) => (
        <span key={left} className={styles.drip} style={{ left: `${left}%`, animationDelay: `${i * 1.7}s` }} />
      ))}

      {geo && (
        <svg className={styles.paths} width={geo.width} height={geo.height} viewBox={`0 0 ${geo.width} ${geo.height}`} aria-hidden="true" focusable="false">
          {segments.map(seg => {
            const a = geo.out[seg.from];
            const b = geo.in[seg.to];
            if (!a || !b) return null;
            const { color, width, dash } = VINE[seg.kind];
            return (
              <g key={seg.key}>
                <path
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
                {seg.kind !== 'faint' && leavesAt(a, b, color)}
              </g>
            );
          })}
        </svg>
      )}

      <div className={styles.title} aria-hidden="true">
        <span className={styles.titleName}>The Old Palm House</span>
        <span className={styles.titleSub}>{session.map.long ? 'Sixteen' : 'Thirteen'} beds under glass. The Groundskeeper waits at the top.</span>
      </div>

      <ol className={styles.floors} aria-label="Tower floors, top first">
        {floors.map(floor => {
          const no = floor[0].floor;
          // Three narrow nodes: their card names go on lines under the floor (FloorCards.tsx).
          const narrow = floor.length >= NARROW_FLOOR;
          const floorCards: FloorCardsEntry[] = [];
          return (
            <li key={no} className={styles.floor}>
              <span className={styles.stake} aria-hidden="true">
                {no}
              </span>
              <div className={styles.nodes}>
                {floor.map(node => {
                  const state = nodeState(session, visitedSet, node);
                  const npc = opponentOf(node);
                  const boss = node.type === 'boss';
                  const name = eliteName(node, boss ? BOSS_NAME : node.type === 'roost' ? 'The Potting Shed' : NODE_LABEL[node.type]);
                  const who = npc && !boss ? npc.name : null;
                  const extra = node.overgrown ? overgrownCardOf?.(node) ?? null : null;
                  const overgrown = node.overgrown ? `Overgrown: ${extra ? `+ ${cardName(extra)}` : '+ 1 board card'}` : null;
                  const cards = (showCards || Boolean(scoutedFloor?.(node.floor))) ? (npc ? npcCardNames(npc.cards, cardName) : boss ? BOSS_CARDS : null) : null;
                  const side = node.color && !boss ? (node.color === 'white' ? 'You play White' : 'You play Black') : null;
                  if (cards && narrow) floorCards.push({ id: node.id, who: npc ? captionName(npc) : name, cards });
                  const label = [`${name}${who ? `: ${who}` : ''}`, `Floor ${no}`, side, overgrown, STATE_WORDS[state], cards ? `Cards: ${cards}` : null]
                    .filter(Boolean)
                    .join('. ');
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={`${styles.node} ${styles[state]} ${boss ? styles.boss : ''} ${node.overgrown ? styles.overgrown : ''}`}
                      disabled={state !== 'open'}
                      aria-current={state === 'here' ? 'step' : undefined}
                      aria-label={label}
                      onClick={() => onGo(node.id)}
                      ref={keep(ins.current, node.id)}
                    >
                      <span className={styles.badge} ref={keep(outs.current, node.id)}>
                        {boss ? <BossBud state={state} /> : <GardenNodeIcon type={node.type} state={state} />}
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
                      {overgrown && (
                        <span className={styles.ivy}>
                          <span aria-hidden="true">❦ </span>
                          Overgrown {overgrownCaption(extra ? cardName(extra) : null)}
                        </span>
                      )}
                      {cards && !narrow && <span className={styles.cards}>{cards}</span>}
                      {state === 'here' && <span className={`${styles.youTag} ${hop ? motionStyles.hop : ''}`} style={hop ?? undefined}>You are here</span>}
                    </button>
                  );
                })}
              </div>
              <FloorCards entries={floorCards} className={styles.floorCards} whoClassName={styles.floorCardsWho} />
            </li>
          );
        })}
      </ol>

      <div className={styles.startRow} aria-hidden="true">
        <span className={styles.pot} ref={keep(outs.current, START)}>
          <VinePot />
        </span>
        <span className={styles.start}>start</span>
      </div>
    </div>
  );
}
