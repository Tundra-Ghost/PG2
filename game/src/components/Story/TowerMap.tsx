import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { canGo, type MapNode, type RunSession, type StoryNpc } from '@pigeon-chess/game-core';
import CharacterAvatar from '../CharacterAvatar/CharacterAvatar';
import ClockMap from './ClockMap';
import GardenMap from './GardenMap';
import MirrorMap from './MirrorMap';
import MurmurationMap from './MurmurationMap';
import { BellTower, CRAYON, CrayonDefs, CrayonNodeIcon, DoneTick, HereScribble, Pigeon, Star } from './CrayonArt';
import { mapThemeFor, wobblyPath, type Point } from './towerMapTheme';
import { captionName, maskCaption, overgrownCaption, npcCardNames } from './mapCaption';
import styles from './TowerMap.module.css';
import { useScrollToNext } from './scrollToNext';
import { useMapMotion, type MapMotion } from './mapMotion';
import motionStyles from './mapMotion.module.css';

export const NODE_LABEL: Record<MapNode['type'], string> = {
  match: 'Match',
  tough: 'Tough Match',
  event: 'Flock Event',
  roost: 'The Roost',
  perch: 'The Perch',
  boss: 'Boss',
};

const NODE_MARK: Record<MapNode['type'], string> = {
  match: '♞',
  tough: '♛',
  event: '✦',
  roost: '◍',
  perch: '⌇',
  boss: '★',
};

/** A boss's fixed cards as the map's scouting line, by Tower. */
const BOSS_CARDS: Record<number, string> = {
  1: 'Hatoful Gambit, Make-Believe',
  2: 'Forgive Me, For I Have Moved, Heavy Is The Crown, It Is Written',
  3: 'The Roomba (her mower), Pruning Season',
  4: 'Poker Face, Sus, Terms',
};

export interface TowerMapProps {
  session: RunSession;
  /** Node ids Viktor walked to, in order. */
  visited: readonly string[];
  showCards: boolean;
  /** A Scout Note (Story Napkin) shows the opponent cards on this floor only. */
  scoutedFloor?: (floor: number) => boolean;
  opponentOf: (node: MapNode) => StoryNpc | null;
  cardName: (id: string) => string;
  onGo: (nodeId: string) => void;
  /** An Overgrown node's extra card when the map may show it (the Trowel), else null. */
  overgrownCardOf?: (node: MapNode) => string | null;
  /** Masked nodes (Tower 4) show what they are: the Forged Invitation or a Scout. */
  maskedShown?: boolean;
}

export type NodeState = 'here' | 'done' | 'open' | 'locked';

export function nodeState(session: RunSession, visited: ReadonlySet<string>, node: MapNode): NodeState {
  if (session.at === node.id) return 'here';
  if (visited.has(node.id)) return 'done';
  if (canGo(session, node.id)) return 'open';
  return 'locked';
}

/** A Masked node hides what it is until Viktor arrives, unless the Forged Invitation or a Scout shows it (tower-4.md section 3). */
export function isMaskHidden(node: Pick<MapNode, 'id' | 'masked'>, at: string | null | undefined, visited: readonly string[], maskedShown?: boolean): boolean {
  return Boolean(node.masked) && !maskedShown && at !== node.id && !visited.includes(node.id);
}

export const STATE_WORDS: Record<NodeState, string> = {
  here: 'You are here',
  done: 'Cleared',
  open: 'You can go here',
  locked: 'Locked',
};

function nodeName(node: MapNode, boss?: StoryNpc | null): string {
  return eliteName(node, node.type === 'boss' ? boss?.name ?? 'Boss' : NODE_LABEL[node.type]);
}

/** An Elite Tough Match says so on every map (story-run-shop.md section 2.1). The artist's horn icon comes later. */
export function eliteName(node: Pick<MapNode, 'elite' | 'type'>, name: string): string {
  return node.elite && node.type === 'tough' ? `Elite ${name}` : name;
}

/** The run map. Each Tower picks its look from MAP_THEMES. */
export default function TowerMap(props: TowerMapProps) {
  const theme = mapThemeFor(props.session.run.tower);
  if (theme === 'crayon') return <CrayonMap {...props} />;
  if (theme === 'clockwork') return <ClockMap {...props} />;
  if (theme === 'garden') return <GardenMap {...props} />;
  if (theme === 'mirror') return <MirrorMap {...props} />;
  if (theme === 'murmuration') return <MurmurationMap {...props} />;
  return <ClassicMap {...props} />;
}

/** The plain map, kept for Towers that have no look of their own yet. */
function ClassicMap({ session, showCards, scoutedFloor, opponentOf, cardName, onGo, overgrownCardOf, maskedShown, visited }: TowerMapProps) {
  const floors = [...session.map.floors].reverse();
  const listRef = useRef<HTMLOListElement>(null);
  useScrollToNext(listRef, session.at);
  return (
    <ol className={styles.map} aria-label="Tower floors, top first" ref={listRef}>
      {floors.map(floor => (
        <li key={floor[0].floor} className={styles.floor}>
          <span className={styles.floorNo}>{floor[0].floor}</span>
          <div className={styles.nodes}>
            {floor.map(node => {
              const reachable = canGo(session, node.id);
              const here = session.at === node.id;
              // A Masked node hides what it is until Viktor arrives (tower-4.md section 3).
              const hidden = isMaskHidden(node, session.at, visited, maskedShown);
              const npc = hidden ? null : opponentOf(node);
              if (hidden) {
                return (
                  <button
                    key={node.id}
                    type="button"
                    className={`${styles.node} ${reachable ? styles.reachable : ''}`}
                    disabled={!reachable}
                    aria-label={`Masked. Floor ${node.floor}. A Match, Tough Match or Event. Pays 15 more Feathers.`}
                    onClick={() => onGo(node.id)}
                  >
                    <span className={styles.nodeMark} aria-hidden="true">?</span>
                    <span className={styles.nodeName}>Masked</span>
                    <span className={styles.nodeSub}>{maskCaption(true)}</span>
                  </button>
                );
              }
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`${styles.node} ${here ? styles.here : ''} ${reachable ? styles.reachable : ''}`}
                  disabled={!reachable}
                  aria-current={here ? 'step' : undefined}
                  // The captions are short; the label keeps the full words.
                  aria-label={[
                    `${nodeName(node, npc)}${npc && node.type !== 'boss' ? `: ${npc.name}` : ''}`,
                    `Floor ${node.floor}`,
                    node.color && node.type !== 'boss' ? `You play ${node.color === 'white' ? 'White' : 'Black'}` : null,
                    node.masked ? 'Masked: pays 15 more Feathers' : null,
                    node.overgrown ? `Overgrown: + ${overgrownCardOf?.(node) ? cardName(overgrownCardOf(node)!) : '1 board card'}` : null,
                    here ? 'You are here' : null,
                    npc && (showCards || Boolean(scoutedFloor?.(node.floor))) && node.type !== 'boss' ? `Cards: ${npcCardNames(npc.cards, cardName)}` : null,
                  ].filter(Boolean).join('. ')}
                  onClick={() => onGo(node.id)}
                >
                  {npc ? (
                    <CharacterAvatar id={npc.id} size={28} />
                  ) : (
                    <span className={styles.nodeMark} aria-hidden="true">
                      {NODE_MARK[node.type]}
                    </span>
                  )}
                  <span className={styles.nodeName}>{nodeName(node, npc)}</span>
                  {npc && node.type !== 'boss' && <span className={styles.nodeSub}>{captionName(npc)}</span>}
                  {node.color && node.type !== 'boss' && (
                    <span className={styles.nodeSub}>
                      <span aria-hidden="true">{node.color === 'white' ? '♙' : '♟'}</span> You play {node.color === 'white' ? 'White' : 'Black'}
                    </span>
                  )}
                  {node.masked && <span className={styles.nodeSub}><span aria-hidden="true">?</span> {maskCaption(false)}</span>}
                  {node.overgrown && (
                    <span className={styles.nodeSub}>
                      <span aria-hidden="true">❦</span> Overgrown {overgrownCaption(overgrownCardOf?.(node) ? cardName(overgrownCardOf(node)!) : null)}
                    </span>
                  )}
                  {npc && (showCards || Boolean(scoutedFloor?.(node.floor))) && node.type !== 'boss' && <span className={styles.nodeSub}>{npcCardNames(npc.cards, cardName)}</span>}
                  {(showCards || Boolean(scoutedFloor?.(node.floor))) && node.type === 'boss' && <span className={styles.nodeSub}>{BOSS_CARDS[session.run.tower] ?? ''}</span>}
                </button>
              );
            })}
          </div>
        </li>
      ))}
    </ol>
  );
}

interface Geometry {
  width: number;
  height: number;
  /** Where a path leaves a node: the top of its circle. */
  out: Record<string, Point>;
  /** Where a path arrives: just under the node's label. */
  in: Record<string, Point>;
}

export type PathKind = 'faint' | 'taken' | 'next';

interface Segment {
  key: string;
  from: string;
  to: string;
  kind: PathKind;
}

export const START = 'start';

/** Names a run for the map motion's memory: its Tower and seed. */
export function runKey(session: RunSession): string {
  return `${session.run.tower}:${session.run.seed}`;
}

/**
 * The "You are here" marker's hop, as CSS variables for mapMotion.module.css's .hop: from the node
 * Viktor left to where he stands, by where their paths leave them. Null when nothing hops.
 */
export function hopStyle(motion: MapMotion, geo: { out: Record<string, Point> } | null, at: string | null): CSSProperties | null {
  if (!motion.from || !geo || !at) return null;
  const a = geo.out[motion.from];
  const b = geo.out[at];
  return a && b ? motion.hop(a.x - b.x, a.y - b.y) : null;
}

/** Every link on the map, with how it should be drawn. */
export function segmentsOf(session: RunSession, visited: readonly string[]): Segment[] {
  const taken = new Set<string>();
  [START, ...visited].forEach((id, i, all) => {
    if (i > 0) taken.add(`${all[i - 1]}>${id}`);
  });
  const from = session.at ?? START;
  const out: Segment[] = [];
  const add = (a: string, b: string) => {
    const key = `${a}>${b}`;
    const kind: PathKind = taken.has(key) ? 'taken' : a === from && canGo(session, b) ? 'next' : 'faint';
    out.push({ key, from: a, to: b, kind });
  };
  for (const node of session.map.floors[0] ?? []) add(START, node.id);
  for (const floor of session.map.floors) for (const node of floor) for (const next of node.next) add(node.id, next);
  const order: Record<PathKind, number> = { faint: 0, taken: 1, next: 2 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

const PATH_STYLE: Record<PathKind, { color: string; width: number }> = {
  faint: { color: '#b3bfcd', width: 2.2 },
  taken: { color: CRAYON.navy, width: 3.6 },
  next: { color: CRAYON.blue, width: 3.8 },
};

/** Tower 1: Wren drew this map in crayon on a page of her school notebook. */
function CrayonMap({ session, visited, showCards, scoutedFloor, opponentOf, cardName, onGo }: TowerMapProps) {
  const filter = `crayon${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const paperRef = useRef<HTMLDivElement>(null);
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
    const paper = paperRef.current;
    if (!paper) return;
    const base = paper.getBoundingClientRect();
    const out: Record<string, Point> = {};
    const into: Record<string, Point> = {};
    for (const [id, el] of outs.current) {
      const r = el.getBoundingClientRect();
      out[id] = { x: r.left - base.left + r.width / 2, y: r.top - base.top - 2 };
    }
    for (const [id, el] of ins.current) {
      const r = el.getBoundingClientRect();
      into[id] = { x: r.left - base.left + r.width / 2, y: r.bottom - base.top + 1 };
    }
    setGeo({ width: base.width, height: base.height, out, in: into });
  }, []);

  useLayoutEffect(() => {
    measure();
    const paper = paperRef.current;
    if (!paper || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(paper);
    return () => observer.disconnect();
  }, [measure, session.map, session.at]);

  // Wren's handwriting font can arrive after the first paint and move the nodes.
  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => live && measure()).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [measure]);

  const segments = segmentsOf(session, visited);
  const motion = useMapMotion(paperRef, runKey(session), session.at, segments.filter(seg => seg.kind === 'next').length);
  const hop = hopStyle(motion, geo, session.at);
  useScrollToNext(paperRef, session.at, motion.from !== null);
  let drawIndex = 0;

  return (
    <div className={styles.paper} ref={paperRef}>
      <CrayonDefs id={filter} />
      {geo && (
        <svg className={styles.paths} width={geo.width} height={geo.height} viewBox={`0 0 ${geo.width} ${geo.height}`} aria-hidden="true" focusable="false">
          <g filter={`url(#${filter})`}>
            {segments.map(seg => {
              const a = geo.out[seg.from];
              const b = geo.in[seg.to];
              if (!a || !b) return null;
              const d = wobblyPath(a, b, seg.key, 2);
              const d2 = wobblyPath({ x: a.x + 1.2, y: a.y }, { x: b.x + 1.2, y: b.y }, `${seg.key}#`, 3);
              const { color, width } = PATH_STYLE[seg.kind];
              const draw = seg.kind === 'next' && motion.live;
              const delay = draw ? motion.ink(drawIndex++) : undefined;
              return (
                <g key={`${seg.key}:${session.at ?? START}`} className={draw ? styles.draw : undefined} style={delay}>
                  <path d={d} pathLength={1} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" />
                  <path d={d2} pathLength={1} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={width * 0.6} strokeLinecap="round" />
                </g>
              );
            })}
          </g>
        </svg>
      )}

      <div className={styles.title} aria-hidden="true">
        <span className={styles.titleStar}>
          <Star filter={filter} />
        </span>
        <span>My tower map</span>
        <span className={styles.byline}>by Wren, age 8</span>
        <span className={styles.titleStar}>
          <Star filter={filter} color={CRAYON.red} />
        </span>
      </div>

      <ol className={styles.crayonMap} aria-label="Tower floors, top first">
        {floors.map(floor => {
          const boss = floor.some(node => node.type === 'boss');
          return (
            <li key={floor[0].floor} className={styles.crayonFloor}>
              <span className={styles.crayonFloorNo} aria-hidden="true">
                {floor[0].floor}
              </span>
              {boss && (
                <>
                  <span className={styles.bellTower}>
                    <BellTower filter={filter} />
                  </span>
                  <span className={styles.bossPigeons}>
                    <Pigeon filter={filter} />
                  </span>
                </>
              )}
              <div className={styles.crayonNodes}>
                {floor.map(node => {
                  const state = nodeState(session, visitedSet, node);
                  const npc = opponentOf(node);
                  const name = nodeName(node, opponentOf(node));
                  const who = npc && node.type !== 'boss' ? npc.name : null;
                  const cards = (showCards || Boolean(scoutedFloor?.(node.floor))) ? (node.type === 'boss' ? BOSS_CARDS[session.run.tower] ?? '' : npc ? npcCardNames(npc.cards, cardName) : null) : null;
                  const label = [`${name}${who ? `: ${who}` : ''}`, `Floor ${node.floor}`, STATE_WORDS[state], cards ? `Cards: ${cards}` : null]
                    .filter(Boolean)
                    .join('. ');
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={`${styles.crayonNode} ${styles[state]}`}
                      disabled={state !== 'open'}
                      aria-current={state === 'here' ? 'step' : undefined}
                      aria-label={label}
                      onClick={() => onGo(node.id)}
                      ref={keep(ins.current, node.id)}
                    >
                      <span className={styles.badge} ref={keep(outs.current, node.id)}>
                        <CrayonNodeIcon type={node.type} filter={filter} ring={state === 'locked' ? CRAYON.grey : CRAYON.blue} />
                        {state === 'here' && (
                          <span className={`${styles.scribble} ${hop ? motionStyles.hop : ''}`} style={hop ?? undefined}>
                            <HereScribble filter={filter} />
                          </span>
                        )}
                        {(state === 'done' || state === 'here') && (
                          <span className={`${styles.tick} ${state === 'here' && motion.from ? motionStyles.stamp : ''}`} style={state === 'here' && motion.from ? motion.play : undefined}>
                            <DoneTick filter={filter} />
                          </span>
                        )}
                      </span>
                      <span className={styles.handName}>{name}</span>
                      {npc && who && <span className={styles.handSub}>{captionName(npc)}</span>}
                      {cards && <span className={styles.handCards}>{cards}</span>}
                      {state === 'here' && <span className={`${styles.youTag} ${hop ? motionStyles.hop : ''}`} style={hop ?? undefined}>You are here</span>}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ol>

      <div className={styles.startRow} aria-hidden="true">
        <span className={styles.startStar}>
          <Star filter={filter} />
        </span>
        <span className={styles.start} ref={keep(outs.current, START)}>
          start
        </span>
        <span className={styles.startPigeon}>
          <Pigeon filter={filter} flip />
        </span>
      </div>
    </div>
  );
}
