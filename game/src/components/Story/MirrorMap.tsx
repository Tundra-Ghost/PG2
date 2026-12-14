import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Chandelier, MIRROR, MirrorNodeIcon, TreatySeal } from './MirrorArt';
import { eliteName, hopStyle, isMaskHidden, NODE_LABEL, nodeState, runKey, segmentsOf, STATE_WORDS, START, type PathKind, type TowerMapProps } from './TowerMap';
import { wobblyPath, type Point } from './towerMapTheme';
import { captionName, fitWords, maskCaption, npcCardNames } from './mapCaption';
import FloorCards, { NARROW_FLOOR, type FloorCardsEntry } from './FloorCards';
import styles from './MirrorMap.module.css';
import { useScrollToNext } from './scrollToNext';
import { useMapMotion } from './mapMotion';
import motionStyles from './mapMotion.module.css';

/**
 * Card names in a node shrink once their longest word passes this many letters, never below
 * 9.6 px (0.72rem x 0.84). On floors with three nodes the nodes are too narrow for long names
 * at that size, so the names go on their own line under the floor (map-label-check.cjs).
 */
const CARD_WORD_BUDGET = 10;
const CARD_MIN_SCALE = 0.84;

const BOSS_NAME = 'The Diplomat';
const BOSS_CARDS = 'Poker Face, Sus, Terms';

interface Geometry {
  width: number;
  height: number;
  out: Record<string, Point>;
  in: Record<string, Point>;
  /** How far down the hall Viktor's node sits, for the reflection in the mirror. */
  hereY: number | null;
}

/** Gold thread on the stair carpet: next is bright and draws on, taken is gold, the rest a dim dashed silver. */
const THREAD: Record<PathKind, { color: string; width: number; dash?: string }> = {
  faint: { color: '#5c5a7a', width: 2.2, dash: '4 5' },
  taken: { color: MIRROR.gold, width: 3.4 },
  next: { color: MIRROR.silver, width: 4 },
};

/**
 * Tower 4: a grand staircase in the Mirror Palace, with a tall mirror beside
 * it. Nodes are oval mirrors; Masked nodes wear a domino mask until Viktor
 * arrives. In the side mirror Viktor's reflection follows him a beat late
 * (it snaps with Reduce Motion) and never shows anything the map does not.
 */
export default function MirrorMap({ session, visited, showCards, scoutedFloor, opponentOf, cardName, onGo, maskedShown }: TowerMapProps) {
  const hallRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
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
    const box = hallRef.current;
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
    const hereEl = outs.current.get(session.at ?? START);
    // Measured inside the mirror, so the reflection lines up with Viktor's node.
    const glass = mirrorRef.current?.getBoundingClientRect();
    const hereBox = hereEl?.getBoundingClientRect();
    const hereY = hereBox && glass ? hereBox.top - glass.top - (mirrorRef.current?.clientTop ?? 0) + hereBox.height / 2 : null;
    setGeo({ width: base.width, height: base.height, out, in: into, hereY });
  }, [session.at]);

  useLayoutEffect(() => {
    measure();
    const box = hallRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(box);
    return () => observer.disconnect();
  }, [measure, session.map, session.at]);

  const segments = segmentsOf(session, visited);
  const motion = useMapMotion(hallRef, runKey(session), session.at, segments.filter(seg => seg.kind === 'next').length);
  const hop = hopStyle(motion, geo, session.at);
  useScrollToNext(hallRef, session.at, motion.from !== null);
  let inkIndex = 0;

  return (
    <div className={styles.hall} ref={hallRef}>
      {/* The tall mirror by the stairs. It shows Viktor's place, a beat late, and nothing else. */}
      <div className={styles.mirror} aria-hidden="true" ref={mirrorRef}>
        {geo?.hereY != null && <span className={styles.reflection} style={{ transform: `translateY(${Math.round(geo.hereY)}px)` }} />}
      </div>

      {geo && (
        <svg className={styles.paths} width={geo.width} height={geo.height} viewBox={`0 0 ${geo.width} ${geo.height}`} aria-hidden="true" focusable="false">
          {segments.map(seg => {
            const a = geo.out[seg.from];
            const b = geo.in[seg.to];
            if (!a || !b) return null;
            const { color, width, dash } = THREAD[seg.kind];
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
        <span className={styles.chandelier}>
          <Chandelier />
        </span>
        <span className={styles.titleName}>The Mirror Palace</span>
        <span className={styles.titleSub}>{session.map.long ? 'Sixteen' : 'Thirteen'} mirrored halls. The Diplomat waits at the top.</span>
      </div>

      <ol className={styles.floors} aria-label="Tower floors, top first">
        {floors.map(floor => {
          const no = floor[0].floor;
          // Three narrow nodes: their card names go on lines under the floor.
          const narrow = floor.length >= NARROW_FLOOR;
          const floorCards: FloorCardsEntry[] = [];
          return (
            <li key={no} className={styles.floor}>
              <span className={styles.step} aria-hidden="true">
                {no}
              </span>
              <div className={narrow ? `${styles.nodes} ${styles.three}` : styles.nodes}>
                {floor.map(node => {
                  const state = nodeState(session, visitedSet, node);
                  const boss = node.type === 'boss';
                  // A Masked node hides what it is until Viktor arrives (tower-4.md section 3).
                  const hidden = isMaskHidden(node, session.at, visited, maskedShown);
                  const npc = hidden ? null : opponentOf(node);
                  const name = boss ? BOSS_NAME : hidden ? 'Masked' : node.type === 'roost' ? 'The Cloakroom' : eliteName(node, NODE_LABEL[node.type]);
                  const who = npc && !boss ? npc.name : null;
                  const maskLine = node.masked ? (hidden ? 'Match, Tough Match or Event. +15 Feathers' : 'Masked: +15 Feathers') : null;
                  const maskShort = node.masked ? maskCaption(hidden) : null;
                  const cards = (showCards || Boolean(scoutedFloor?.(node.floor))) && !hidden ? (npc ? npcCardNames(npc.cards, cardName) : boss ? BOSS_CARDS : null) : null;
                  const side = node.color && !boss && !hidden ? (node.color === 'white' ? 'You play White' : 'You play Black') : null;
                  if (cards && narrow) floorCards.push({ id: node.id, who: npc ? captionName(npc) : name, cards });
                  const label = [`${name}${who ? `: ${who}` : ''}`, `Floor ${no}`, side, maskLine, STATE_WORDS[state], cards ? `Cards: ${cards}` : null]
                    .filter(Boolean)
                    .join('. ');
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={`${styles.node} ${styles[state]} ${boss ? styles.boss : ''} ${node.masked ? styles.masked : ''}`}
                      disabled={state !== 'open'}
                      aria-current={state === 'here' ? 'step' : undefined}
                      aria-label={label}
                      onClick={() => onGo(node.id)}
                      ref={keep(ins.current, node.id)}
                    >
                      <span className={styles.badge} ref={keep(outs.current, node.id)}>
                        {boss ? <TreatySeal state={state} /> : <MirrorNodeIcon type={node.type} state={state} masked={hidden} />}
                        {(state === 'done' || state === 'here') && (
                          <span className={`${styles.tick} ${state === 'here' && motion.from ? motionStyles.stamp : ''}`} style={state === 'here' && motion.from ? motion.play : undefined} aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </span>
                      <span className={styles.name} style={fitWords(name)}>{name}</span>
                      {npc && who && <span className={styles.sub} style={fitWords(captionName(npc), 8)}>{captionName(npc)}</span>}
                      {side && (
                        <span className={styles.sub}>
                          <span aria-hidden="true">{node.color === 'white' ? '♙ ' : '♟ '}</span>
                          {side.replace('You play ', '')}
                        </span>
                      )}
                      {maskShort && <span className={styles.maskLine}>{maskShort}</span>}
                      {cards && !narrow && <span className={styles.cards} style={fitWords(cards.replace(/,/g, ''), CARD_WORD_BUDGET, CARD_MIN_SCALE)}>{cards}</span>}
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
        <span className={styles.door} ref={keep(outs.current, START)} />
        <span className={styles.start}>start</span>
      </div>
    </div>
  );
}
