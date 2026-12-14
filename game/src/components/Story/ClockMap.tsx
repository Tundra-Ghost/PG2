import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { MapNode } from '@pigeon-chess/game-core';
import { BRASS, ClockNodeIcon, Gear, GreatClock, Pendulum } from './ClockArt';
import { eliteName, hopStyle, NODE_LABEL, nodeState, runKey, segmentsOf, STATE_WORDS, START, type PathKind, type TowerMapProps } from './TowerMap';
import { hourTag, type Point } from './towerMapTheme';
import FloorCards, { NARROW_FLOOR, type FloorCardsEntry } from './FloorCards';
import { captionName, npcCardNames } from './mapCaption';
import styles from './ClockMap.module.css';
import { useScrollToNext } from './scrollToNext';
import { useMapMotion } from './mapMotion';
import motionStyles from './mapMotion.module.css';

const BOSS_NAME = 'The Archivist';
const BOSS_CARDS = 'Forgive Me, For I Have Moved, Heavy Is The Crown';

interface Geometry {
  width: number;
  height: number;
  out: Record<string, Point>;
  in: Record<string, Point>;
}

/** Chain paths: next is bright brass, taken is cream, the rest is a dim chain. */
const CHAIN: Record<PathKind, { color: string; width: number; dash: string }> = {
  faint: { color: '#6e5440', width: 2.4, dash: '5 4' },
  taken: { color: BRASS.cream, width: 3.4, dash: '7 3' },
  next: { color: BRASS.light, width: 3.8, dash: '7 3' },
};

function nodeName(node: MapNode): string {
  return node.type === 'boss' ? BOSS_NAME : NODE_LABEL[node.type];
}

/**
 * Tower 2: the map is drawn up the inside of a pendulum case. Each floor is an
 * hour mark (floor 1 is one o'clock, the boss is twelve), the path is a chain,
 * and a brass pendulum swings at the bottom (still with Reduce Motion).
 */
export default function ClockMap({ session, visited, showCards, scoutedFloor, opponentOf, cardName, onGo }: TowerMapProps) {
  const caseRef = useRef<HTMLDivElement>(null);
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
    const box = caseRef.current;
    if (!box) return;
    const base = box.getBoundingClientRect();
    const out: Record<string, Point> = {};
    const into: Record<string, Point> = {};
    for (const [id, el] of outs.current) {
      const r = el.getBoundingClientRect();
      out[id] = { x: r.left - base.left + r.width / 2, y: r.top - base.top };
    }
    for (const [id, el] of ins.current) {
      const r = el.getBoundingClientRect();
      into[id] = { x: r.left - base.left + r.width / 2, y: r.bottom - base.top + 1 };
    }
    setGeo({ width: base.width, height: base.height, out, in: into });
  }, []);

  useLayoutEffect(() => {
    measure();
    const box = caseRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(box);
    return () => observer.disconnect();
  }, [measure, session.map, session.at]);

  const segments = segmentsOf(session, visited);
  const motion = useMapMotion(caseRef, runKey(session), session.at, segments.filter(seg => seg.kind === 'next').length);
  const hop = hopStyle(motion, geo, session.at);
  useScrollToNext(caseRef, session.at, motion.from !== null);
  let inkIndex = 0;

  return (
    <div className={styles.case} ref={caseRef}>
      <span className={`${styles.gear} ${styles.gearA}`}>
        <Gear teeth={12} />
      </span>
      <span className={`${styles.gear} ${styles.gearB}`}>
        <Gear teeth={9} />
      </span>
      <span className={`${styles.gear} ${styles.gearC}`}>
        <Gear teeth={14} />
      </span>

      {geo && (
        <svg className={styles.paths} width={geo.width} height={geo.height} viewBox={`0 0 ${geo.width} ${geo.height}`} aria-hidden="true" focusable="false">
          {segments.map(seg => {
            const a = geo.out[seg.from];
            const b = geo.in[seg.to];
            if (!a || !b) return null;
            const { color, width, dash } = CHAIN[seg.kind];
            const ink = seg.kind === 'next' && motion.live;
            // A newly open chain fades in on a group, so its own looping tick along keeps running.
            return (
              <g key={seg.key} className={ink ? motionStyles.inkFade : undefined} style={ink ? motion.ink(inkIndex++) : undefined}>
                <line
                  className={seg.kind === 'next' ? styles.next : undefined}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={color}
                  strokeWidth={width}
                  strokeDasharray={dash}
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </svg>
      )}

      <div className={styles.title} aria-hidden="true">
        <span className={styles.titleName}>The Clocktower</span>
        <span className={styles.titleSub}>{session.map.long ? 'Each floor is an hour, or a quarter of one.' : 'One floor is one hour.'} The Archivist waits at twelve.</span>
      </div>

      <ol className={styles.floors} aria-label="Tower floors, top first">
        {floors.map(floor => {
          const boss = floor.some(node => node.type === 'boss');
          const no = floor[0].floor;
          // Three narrow nodes: their card names go on lines under the floor (FloorCards.tsx).
          const narrow = floor.length >= NARROW_FLOOR;
          const floorCards: FloorCardsEntry[] = [];
          return (
            <li key={no} className={styles.floor}>
              {(() => {
                const tag = hourTag(no, session.map.long === true);
                return (
                  <span className={`${styles.hour} ${tag.minutes ? styles.hourQuarter : ''}`} aria-hidden="true">
                    {tag.hour}
                    {tag.minutes && <span className={styles.minutes}>{tag.minutes}</span>}
                  </span>
                );
              })()}
              {boss && (
                <span className={styles.greatClock}>
                  <GreatClock />
                </span>
              )}
              <div className={styles.nodes}>
                {floor.map(node => {
                  const state = nodeState(session, visitedSet, node);
                  const npc = opponentOf(node);
                  const name = eliteName(node, nodeName(node));
                  const who = npc && node.type !== 'boss' ? npc.name : null;
                  const cards = (showCards || Boolean(scoutedFloor?.(node.floor)))
                    ? node.type === 'boss'
                      ? npc
                        ? npcCardNames(npc.cards, cardName)
                        : BOSS_CARDS
                      : npc
                        ? npcCardNames(npc.cards, cardName)
                        : null
                    : null;
                  const side = node.color && node.type !== 'boss' ? (node.color === 'white' ? 'You play White' : 'You play Black') : null;
                  if (cards && narrow) floorCards.push({ id: node.id, who: npc ? captionName(npc) : name, cards });
                  const label = [`${name}${who ? `: ${who}` : ''}`, `Floor ${node.floor}`, side, STATE_WORDS[state], cards ? `Cards: ${cards}` : null]
                    .filter(Boolean)
                    .join('. ');
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={`${styles.node} ${styles[state]} ${node.type === 'boss' ? styles.bossNode : ''}`}
                      disabled={state !== 'open'}
                      aria-current={state === 'here' ? 'step' : undefined}
                      aria-label={label}
                      onClick={() => onGo(node.id)}
                      ref={keep(ins.current, node.id)}
                    >
                      <span className={styles.badge} ref={keep(outs.current, node.id)}>
                        <ClockNodeIcon type={node.type} dim={state === 'locked'} />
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
        <span className={styles.start} ref={keep(outs.current, START)}>
          start
        </span>
        <span className={styles.pendulum}>
          <Pendulum />
        </span>
      </div>
    </div>
  );
}
