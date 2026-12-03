import { isDirection, replyLines } from '../../story/replyLines';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ALL_MODIFIERS,
  RELICS,
  TOWER_1_ARRIVAL,
  TOWER_1_PROLOGUE,
  TOWER_1_RUN_END,
  TOWER_1_TEXT,
  TOWER_1_TIPS,
  PRODIGY_DRAFT_BLOCKS,
  choiceStatus,
  curseRemovalPrice,
  isCurse,
  lockedPicks,
  loadoutOptions,
  loadoutPointsLeft,
  madness,
  madnessState,
  matchRelicIds,
  opponentCardsShown,
  bossAnnounceLead,
  perchOptions,
  prodigyCards,
  roostPrices,
  runPrestige,
  storyNpc,
  towerSettings,
  storyOpponent,
  tower1Opponent,
  type RunRecord,
  validateLoadoutPicks,
  type MapNode,
  type RunAction,
  type RunSession,
  type StoryLine,
  type StoryNpc,
  FIRST_ANNOUNCE_ROUND,
  PRETEND_RULES,
  PRODIGY_PHASES,
  type TowerId,
} from '@pigeon-chess/game-core';
import { applyRunAction, checkStoryRun, isServerRun, newRun, readStorySave, sessionOf, type StorySave } from '../../story/storySave';
import { onStoryPaid } from '../../progression';
import { startStoryRun } from '../../online/account';
import { avatarForSpeaker } from '../../characters';
import CharacterAvatar from '../CharacterAvatar/CharacterAvatar';
import styles from './StoryScreen.module.css';
import TowerMap from './TowerMap';
import { setMusic } from '../../music';
import { visitedNodes } from './towerMapTheme';
import { ModCardFace, catStyle, firstSentence, modCardClass, oneLine } from '../ModCard/ModCard';

/** What the app needs to start a Story match. Viktor is White. */
export interface StoryMatchSpec {
  npcId: string;
  /** The Tower this match is in. Picks the board frame look (Tower 2: the clock bezel). */
  tower?: TowerId;
  npcName: string;
  /** One line on who they are, for the match banner. */
  npcWho?: string;
  bot: 'egg' | 'chick' | 'pigeon';
  depth?: number;
  /** Chance of a small seeded mistake per move (Wren). */
  slip?: number;
  playerCards: string[];
  opponentCards: string[];
  seed: number;
  relics: string[];
  /** Viktor's Trinkets, added by the app on top of the run's relics. Sent with the match so the server can replay it. */
  trinkets?: string[];
  boss: boolean;
  /** First run: in-match tutorial tips 14 and 15 show. */
  tutorial?: boolean;
  /** Madness 51+: Viktor's unravelling lines. */
  unravelling?: boolean;
}

interface StoryScreenProps {
  onPlayMatch: (spec: StoryMatchSpec) => void;
  onBack: () => void;
  /** Signed in: new runs are started and checked by the server (docs/progression.md section 10). */
  signedIn?: boolean;
  /** The Story match that just ended, so its closing lines play. */
  lastMatch?: { npcId: string; result: 'win' | 'loss' | 'draw'; drawReason?: string } | null;
}

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));
const cardName = (id: string) => CARDS.get(id)?.name ?? id;
const relicName = (id: string) => (RELICS as Record<string, { name: string } | undefined>)[id]?.name ?? id;
const relicRule = (id: string) => (RELICS as Record<string, { rule: string } | undefined>)[id]?.rule ?? '';
const text = (id: string) => TOWER_1_TEXT[id] ?? id;

function CardLine({ id, extra, strong }: { id: string; extra?: string; strong?: boolean }) {
  const card = CARDS.get(id);
  if (!card) return <span className={styles.cardName}>{cardName(id)}</span>;
  const curse = card.curseLevel > 0 ? <span className={styles.curseBadge}>Curse {card.curseLevel}</span> : null;
  return <ModCardFace card={card} iconSize={36} tag={extra} tagStrong={strong} extra={curse} />;
}

/** Frame classes and category colour for a button that shows a card. */
function cardHost(id: string, picked = false): { className: string; style?: CSSProperties } {
  const card = CARDS.get(id);
  return {
    className: `${modCardClass.card} ${modCardClass.row} ${styles.cardOption} ${picked ? modCardClass.mine : ''}`,
    style: card ? catStyle(card.category) : undefined,
  };
}

/** The first sentence of a card's text: the short line on the draft and Roost (#347). */
export function shortRule(text: string): string {
  return firstSentence(text);
}

/** A card's short line: its one-line summary, or the first sentence of what it does. */
function shortLine(id: string): string {
  const card = CARDS.get(id);
  return card ? oneLine(card) : '';
}

/** The card's full rules, folded under its option until tapped. */
function CardDetails({ id }: { id: string }) {
  const card = CARDS.get(id);
  if (!card) return null;
  const full = card.prototypeRules ?? card.description;
  if (full === shortLine(id)) return null;
  return (
    <details className={styles.details}>
      <summary aria-label={`Full rules: ${cardName(id)}`}>Full rules</summary>
      <p>{full}</p>
    </details>
  );
}

/** Lines shown one at a time, like a dialogue box. */
function Scene({ lines, onDone, doneLabel = 'Continue' }: { lines: readonly StoryLine[]; onDone: () => void; doneLabel?: string }) {
  const [at, setAt] = useState(0);
  const line = lines[Math.min(at, lines.length - 1)];
  const last = at >= lines.length - 1;
  if (!line) return null;
  return (
    <div className={styles.scene} role="group" aria-label="Story scene">
      <div className={styles.sceneLine}>
        {line.speaker && <CharacterAvatar src={avatarForSpeaker(line.speaker)} size={48} />}
        <div className={styles.sceneText}>
          {line.speaker ? <p className={styles.speaker}>{line.speaker}</p> : null}
          {/* A speaker's stage direction, e.g. Margaret's "(bows back)", reads as a direction, not speech (#345). */}
          <p className={line.speaker && !isDirection(line.text) ? styles.line : styles.direction} aria-live="polite">
            {line.speaker && !isDirection(line.text) ? `“${line.text}”` : line.text}
          </p>
        </div>
      </div>
      <div className={styles.row}>
        <button type="button" className={styles.primary} onClick={() => (last ? onDone() : setAt(at + 1))}>
          {last ? doneLabel : 'Next'}
        </button>
        {!last && (
          <button type="button" className={styles.ghost} onClick={onDone}>
            Skip
          </button>
        )}
      </div>
    </div>
  );
}

const DRAW_REASON: Record<string, string> = {
  stalemate: 'stalemate',
  '50-move': 'the 50-move rule',
  threefold: 'the same position three times',
  insufficient: 'not enough pieces to mate',
  agreement: 'agreement',
  'timeout-insufficient': 'time ran out with no mate possible',
};

/** What a drawn Story match cost, in plain words (#341). */
export function drawNote(reason: string | undefined, boss: boolean, composure: number, over: boolean): string {
  const why = reason && DRAW_REASON[reason] ? ` by ${DRAW_REASON[reason]}` : '';
  const cost = `Draw${why}. A draw costs 1 Composure.`;
  if (over) return `${cost} No Composure is left, so the run ends.`;
  return boss ? `${cost} The fight starts again with a new seed. Composure left: ${composure}.` : `${cost} Composure left: ${composure}.`;
}

function Tip({ show, id }: { show: boolean; id: string }) {
  if (!show || !TOWER_1_TIPS[id]) return null;
  return <p className={styles.tip}>{TOWER_1_TIPS[id]}</p>;
}

/** The lines Viktor sees, dropping 51+ lines unless Madness is high. */
function visibleLines(lines: readonly StoryLine[] | undefined, mad: number): StoryLine[] {
  return (lines ?? []).filter(l => l.variant !== '51+' || mad >= 51);
}

/** Friendly lines about account rewards for this run. Never an error. */
const LOCAL_ONLY = 'This run counts on this device only, so it gives no account rewards.';
const NO_SERVER = "Couldn't reach the server, so this run counts on this device only.";

export default function StoryScreen({ onPlayMatch, onBack, signedIn = false, lastMatch = null }: StoryScreenProps) {
  const [save, setSave] = useState<StorySave>(() => readStorySave());
  const [error, setError] = useState<string | null>(null);
  const [scene, setScene] = useState<StoryLine[] | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [replaceFor, setReplaceFor] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Two or more curses: Viktor picks which one goes (#343). */
  const [cursePick, setCursePick] = useState<{ choiceId: string; reply?: string } | 'perch' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [starting, setStarting] = useState(false);
  const [startNote, setStartNote] = useState<string | null>(null);

  // A server-checked run: send anything not yet checked, and pick up its note.
  useEffect(() => {
    const reread = () => setSave(current => {
      const latest = readStorySave();
      return latest.record?.id === current.record?.id ? { ...current, checked: latest.checked } : current;
    });
    void checkStoryRun().then(reread);
    return onStoryPaid(reread);
  }, []);

  const session: RunSession | null = useMemo(() => (save.record ? sessionOf(save.record) : null), [save.record]);
  const run = session?.run ?? null;
  const pending = session?.pending ?? null;
  const tutorial = Boolean(save.record?.teachingMap);
  const mad = run ? madness(run.loadout) : 0;

  useEffect(() => heading.current?.focus(), [pending?.t]);
  // The tower's theme, or the shop tune in the Roost (docs/audio/music-list.md).
  useEffect(() => setMusic(pending?.t === 'roost' ? 'roost-shop' : 'tower-1'), [pending?.t]);
  const pickHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (cursePick) pickHeading.current?.focus();
  }, [cursePick]);

  // Back from a match: the opponent's closing lines.
  useEffect(() => {
    if (!lastMatch) return;
    const npc = storyNpc(lastMatch.npcId);
    const lines = lastMatch.result === 'win' ? npc?.onLose : lastMatch.result === 'loss' ? npc?.onWin : undefined;
    const shown = visibleLines(lines, mad);
    if (shown.length) setScene(shown);
    setNotice(lastMatch.result === 'draw' && run
      ? drawNote(lastMatch.drawReason, npc?.id === 'npc:wren', run.composure, run.status !== 'active')
      : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMatch]);

  // Curses are always brought; start each match with them picked.
  const matchKey = pending?.t === 'match' ? `${pending.node.id}:${pending.seed}` : null;
  useEffect(() => {
    if (run && matchKey) setPicks(lockedPicks(run.loadout));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchKey]);

  function act(action: RunAction, after?: StoryLine[]) {
    const result = applyRunAction(save, action);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError(null);
    setNotice(null);
    setReplaceFor(null);
    setCursePick(null);
    setSave(result.save);
    // Tutorial beat 8 on the first curse, whatever brought it: a reward, an event or the Roost (#342).
    const cursesBefore = run ? run.loadout.filter(isCurse).length : 0;
    const gained = result.save.record ? sessionOf(result.save.record).run.loadout.filter(isCurse).length > cursesBefore : false;
    const tip: StoryLine[] = tutorial && gained && cursesBefore === 0 ? [{ id: 'tip.curse', speaker: null, text: TOWER_1_TIPS.curse }] : [];
    const lines = [...(after ?? []), ...tip];
    if (lines.length) setScene(lines);
  }

  async function startRun() {
    if (starting) return;
    let issued: RunRecord | null = null;
    setStartNote(null);
    if (signedIn) {
      setStarting(true);
      const teachingMap = save.runsFinished === 0;
      issued = (await startStoryRun(1, teachingMap).catch(() => null)) as RunRecord | null;
      setStarting(false);
      if (!issued || typeof issued.id !== 'string' || !Array.isArray(issued.implemented)) {
        issued = null;
        setStartNote(NO_SERVER);
      }
    }
    const fresh = newRun(readStorySave(), 1, issued);
    setSave(fresh);
    setScene(fresh.record!.teachingMap ? [...TOWER_1_PROLOGUE, ...TOWER_1_ARRIVAL] : [...TOWER_1_ARRIVAL]);
  }

  /** Who Viktor plays at a node. First run ever: gentler opponents where they have a first-run version (Coach Plover). */
  function nodeOpponent(node: MapNode): StoryNpc | null {
    return session ? storyOpponent(session, node, tutorial) : null;
  }

  const checkNote = save.checked && save.checked.runId === save.record?.id ? save.checked.note : null;
  const accountNote = checkNote ?? startNote ?? (signedIn && save.record && !isServerRun(save.record) && pending?.t !== 'over' ? LOCAL_ONLY : null);

  const header = run && (
    <div className={styles.stats} aria-label="Run status">
      <span>
        Composure <strong>{run.composure}/{run.maxComposure}</strong>
      </span>
      <span>
        Feathers <strong>{run.feathers}</strong>
      </span>
      <span>
        Madness <strong>{mad}</strong> ({madnessState(mad)})
      </span>
      <span>
        Floor <strong>{Math.min(run.floor, towerSettings(run.tower).floors)}/{towerSettings(run.tower).floors}</strong>
      </span>
    </div>
  );

  function body() {
    if (scene) return <Scene lines={scene} onDone={() => setScene(null)} />;

    if (!session || !run || !pending) {
      return (
        <div className={styles.section}>
          <p className={styles.lede}>
            Climb Tower 1, The Beginner's Gauntlet. Eight floors of the Saturday Juniors chess club. Wren, the Prodigy, waits at the top.
          </p>
          <Tip show={save.runsFinished === 0} id="start" />
          <p className={styles.meta}>Prestige Tokens: {save.prestige}</p>
          <button type="button" className={styles.primary} disabled={starting} onClick={() => void startRun()}>
            Start a run
          </button>
        </div>
      );
    }

    if (cursePick && (pending.t === 'event' || pending.t === 'perch')) {
      const pick = cursePick;
      return (
        <div className={styles.section}>
          <h2 ref={pickHeading} tabIndex={-1} className={styles.h2}>Which curse goes?</h2>
          <ul className={styles.list}>
            {run.loadout.filter(isCurse).map((id, i) => (
              <li key={`${id}-${i}`}>
                <button
                  type="button"
                  {...cardHost(id)}
                  onClick={() =>
                    pick === 'perch'
                      ? act({ t: 'perch', choice: 'removeCurse', curseId: id })
                      : act({ t: 'choose', choiceId: pick.choiceId, curseId: id }, pick.reply ? replyLines(pick.reply, text(pick.reply)) : undefined)
                  }
                >
                  <CardLine id={id} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.ghost} onClick={() => setCursePick(null)}>
            Back
          </button>
        </div>
      );
    }

    switch (pending.t) {
      case 'startPick':
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>Pick a starting card</h2>
            <Tip show={tutorial} id="startPick" />
            <ul className={styles.list}>
              {pending.offer.map(id => (
                <li key={id}>
                  <button type="button" {...cardHost(id)} onClick={() => act({ t: 'start', cardId: id })}>
                    <CardLine id={id} />
                  </button>
                  <CardDetails id={id} />
                </li>
              ))}
            </ul>
          </div>
        );

      case 'map': {
        const floors = [...session.map.floors].reverse();
        const showCards = opponentCardsShown(run);
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>The tower</h2>
            <Tip show={tutorial && run.floor <= 1} id="map" />
            <Tip show={tutorial && run.floor === 3} id="path" />
            <TowerMap
              session={session}
              visited={visitedNodes(save.record?.actions ?? [])}
              showCards={showCards}
              opponentOf={nodeOpponent}
              cardName={cardName}
              onGo={nodeId => act({ t: 'go', nodeId })}
            />
            {showCards && floors[0].some(node => node.type === 'boss') && run.floor >= floors[0][0].floor - 1 && (
              <div className={styles.tip} role="note" aria-label="Scouting report">
                <strong>Scouting report: Wren.</strong> Hatoful Gambit: Wren's knights are Pigeons that hop; Margaret is the one on g8.
                Make-Believe: after round {FIRST_ANNOUNCE_ROUND}, Wren starts announcing Pretend Rules, each {bossAnnounceLead(run) === 1 ? 'one round' : `${bossAnnounceLead(run)} rounds`} before it starts.
                Phase 1 rules: {PRODIGY_PHASES[1].deck.map(id => PRETEND_RULES[id].name).join(', ')}. Later phases add {[...new Set([...PRODIGY_PHASES[2].deck, ...PRODIGY_PHASES[3].deck])].filter(id => !PRODIGY_PHASES[1].deck.includes(id)).map(id => PRETEND_RULES[id].name).join(', ')}.
              </div>
            )}
            {run.loadout.length > 0 && (
              <p className={styles.meta}>
                Loadout: {run.loadout.map(cardName).join(', ')}
                {run.relics.length > 0 && <> · Relics: {run.relics.map(relicName).join(', ')}</>}
              </p>
            )}
          </div>
        );
      }

      case 'match': {
        const npc = nodeOpponent(pending.node)!;
        const boss = pending.node.type === 'boss';
        const opponentCards = boss ? prodigyCards({ margaretIgnored: run.flags.includes('margaret-ignored') }).map(p => p.id) : npc.cards;
        const limits = towerSettings(run.tower).limits;
        const input = {
          loadout: run.loadout,
          opponentIds: opponentCards,
          limits,
          implementedIds: new Set(save.record!.implemented),
          opponentName: npc.name,
          relics: run.relics,
          ...(boss ? { bossBlocks: PRODIGY_DRAFT_BLOCKS } : {}),
        };
        const options = loadoutOptions(picks, input);
        const problems = validateLoadoutPicks(picks, input);
        const left = loadoutPointsLeft(picks, limits, run.relics);
        const visibleCards = opponentCards.filter(id => CARDS.has(id));
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>
              {pending.node.type === 'tough' ? 'Tough Match' : boss ? 'Boss' : 'Match'}: {npc.name}
            </h2>
            <p className={styles.lede}>{npc.who}</p>
            <Tip show={tutorial && run.floor <= 1} id="loadout" />
            <Tip show={tutorial && pending.node.type === 'tough'} id="tough" />
            <Tip show={tutorial && boss} id="boss" />
            <p className={styles.meta}>
              {npc.name} brings: {visibleCards.map(cardName).join(', ') || 'no cards'}. {npc.gimmick}
            </p>
            <button type="button" className={styles.ghost} onClick={() => setScene(npc.intro.slice())}>
              Hear {npc.name.split(',')[0]} out
            </button>
            <h3 className={styles.h3}>
              Bring cards ({left} pts left, up to {limits.count})
            </h3>
            {run.loadout.length === 0 && <p className={styles.meta}>Your loadout is empty. Play standard chess.</p>}
            <ul className={styles.list}>
              {options.map(option => {
                const on = picks.includes(option.id);
                return (
                  <li key={option.id}>
                    <button
                      type="button"
                      {...(() => {
                        const host = cardHost(option.id, on || option.locked);
                        return { ...host, className: `${host.className} ${option.locked ? styles.locked : ''}` };
                      })()}
                      aria-pressed={on}
                      disabled={option.locked || (!on && Boolean(option.blocker))}
                      onClick={() => setPicks(on ? picks.filter(p => p !== option.id) : [...picks, option.id])}
                    >
                      <CardLine id={option.id} strong={on || option.locked} extra={option.locked ? 'Always brought' : on ? 'Bringing' : (option.blocker ?? undefined)} />
                    </button>
                    <CardDetails id={option.id} />
                  </li>
                );
              })}
            </ul>
            {problems.length > 0 && <p className={styles.error}>{problems[0]}</p>}
            <button
              type="button"
              className={styles.primary}
              disabled={problems.length > 0}
              onClick={() =>
                onPlayMatch({
                  npcId: npc.id,
                  tower: run.tower,
                  npcName: npc.short ?? npc.name,
                  npcWho: npc.who,
                  bot: npc.bot,
                  ...(npc.depth ? { depth: npc.depth } : {}),
                  ...(npc.slip ? { slip: npc.slip } : {}),
                  playerCards: picks,
                  opponentCards,
                  seed: pending.seed,
                  relics: matchRelicIds(run),
                  boss,
                  tutorial,
                  unravelling: mad >= 51,
                })
              }
            >
              Play {npc.name.split(',')[0]}
            </button>
          </div>
        );
      }

      case 'reward':
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>Pick a card</h2>
            <Tip show={tutorial} id="reward" />
            <ul className={styles.list}>
              {pending.offer.map(id => (
                <li key={id}>
                  <button type="button" {...cardHost(id)} onClick={() => act({ t: 'reward', cardId: id })}>
                    <CardLine id={id} />
                  </button>
                  <CardDetails id={id} />
                </li>
              ))}
            </ul>
            <button type="button" className={styles.ghost} onClick={() => act({ t: 'reward', cardId: null })}>
              {pending.skipPays ? 'Skip for 8 Feathers' : 'Skip'}
            </button>
          </div>
        );

      case 'relic': {
        const full = run.relics.length >= 3;
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>Pick a relic</h2>
            <Tip show={tutorial} id="relic" />
            <ul className={styles.list}>
              {pending.offer.map(id => (
                <li key={id}>
                  <button
                    type="button"
                    className={`${styles.option} ${replaceFor === id ? styles.picked : ''}`}
                    onClick={() => (full ? setReplaceFor(id) : act({ t: 'relic', relicId: id }))}
                  >
                    <span className={styles.cardText}>
                      <span className={styles.cardName}>{relicName(id)}</span>
                      <span className={styles.cardRule}>{relicRule(id)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {full && replaceFor && (
              <>
                <h3 className={styles.h3}>You hold 3 relics. Replace one:</h3>
                <div className={styles.row}>
                  {run.relics.map(id => (
                    <button key={id} type="button" className={styles.ghost} onClick={() => act({ t: 'relic', relicId: replaceFor, replaceId: id })}>
                      {relicName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button type="button" className={styles.ghost} onClick={() => act({ t: 'relic', relicId: null })}>
              Refuse
            </button>
          </div>
        );
      }

      case 'event': {
        const implemented = new Set(save.record!.implemented);
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>Flock Event</h2>
            <Tip show={tutorial} id="event" />
            <p className={styles.direction}>{text(pending.event.scene)}</p>
            <ul className={styles.list}>
              {pending.event.choices.map(choice => {
                const status = choiceStatus(run, choice, implemented);
                if (!status.visible) return null;
                const needsCurse = choice.effects.some(e => e.t === 'removeCurse') && run.loadout.filter(isCurse).length > 1;
                return (
                  <li key={choice.id}>
                    <button
                      type="button"
                      className={styles.option}
                      disabled={Boolean(status.blocker)}
                      onClick={() =>
                        needsCurse
                          ? setCursePick({ choiceId: choice.id, ...(choice.reply ? { reply: choice.reply } : {}) })
                          : act({ t: 'choose', choiceId: choice.id }, choice.reply ? replyLines(choice.reply, text(choice.reply)) : undefined)
                      }
                    >
                      <span className={styles.cardText}>
                        <span className={styles.cardName}>{text(choice.text)}</span>
                        {status.blocker && <span className={styles.cardRule}>{status.blocker}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      }

      case 'roost': {
        const prices = roostPrices(run.tower);
        const curses = run.loadout.filter(isCurse);
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>The Roost</h2>
            <p className={styles.direction}>A pigeon in a paper hat runs the tuck shop. It does not speak. It points.</p>
            <Tip show={tutorial} id="roost" />
            <ul className={styles.list}>
              {pending.stock.cards.map(item => (
                <li key={item.id}>
                  <button type="button" {...cardHost(item.id)} disabled={run.feathers < item.price} onClick={() => act({ t: 'buyCard', cardId: item.id })}>
                    <CardLine id={item.id} extra={`${item.price} Feathers`} />
                  </button>
                  <CardDetails id={item.id} />
                </li>
              ))}
              {pending.stock.relic && (
                <li>
                  <button
                    type="button"
                    className={styles.option}
                    disabled={run.feathers < pending.stock.relic.price || run.relics.length >= 3}
                    onClick={() => act({ t: 'buyRelic' })}
                  >
                    <span className={styles.cardText}>
                      <span className={styles.cardName}>
                        {relicName(pending.stock.relic.id)} <span className={styles.cost}>· {pending.stock.relic.price} Feathers</span>
                      </span>
                      <span className={styles.cardRule}>{relicRule(pending.stock.relic.id)}</span>
                    </span>
                  </button>
                </li>
              )}
              <li>
                <button type="button" className={styles.option} disabled={run.feathers < prices.composure || run.composure >= run.maxComposure} onClick={() => act({ t: 'juice' })}>
                  <span className={styles.cardName}>Juice box: recover 1 Composure · {prices.composure} Feathers</span>
                </button>
              </li>
            </ul>
            {curses.length > 0 && (
              <>
                <h3 className={styles.h3}>Remove a curse ({curseRemovalPrice(run)} Feathers)</h3>
                <div className={styles.row}>
                  {curses.map(id => (
                    <button key={id} type="button" className={styles.ghost} disabled={run.feathers < curseRemovalPrice(run)} onClick={() => act({ t: 'removeCurse', cardId: id })}>
                      {cardName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {run.loadout.some(id => !isCurse(id)) && (
              <>
                <h3 className={styles.h3}>Sell a card ({prices.sell} Feathers)</h3>
                <div className={styles.row}>
                  {run.loadout.filter(id => !isCurse(id)).map(id => (
                    <button key={id} type="button" className={styles.ghost} onClick={() => act({ t: 'sell', cardId: id })}>
                      {cardName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button type="button" className={styles.primary} onClick={() => act({ t: 'leave' })}>
              Leave the Roost
            </button>
          </div>
        );
      }

      case 'perch': {
        const labels = {
          recover: `Rest: recover ${run.relics.includes('nap-mat') ? 2 : 1} Composure`,
          removeCurse: 'Remove 1 curse',
          scout: 'Scout: read up on Wren\'s cards and Pretend Rules',
        } as const;
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>The Perch</h2>
            <Tip show={tutorial} id="perch" />
            <ul className={styles.list}>
              {perchOptions(run).map(option => (
                <li key={option.choice}>
                  <button type="button" className={styles.option} disabled={Boolean(option.blocker)} onClick={() => (option.choice === 'removeCurse' && run.loadout.filter(isCurse).length > 1 ? setCursePick('perch') : act({ t: 'perch', choice: option.choice }))}>
                    <span className={styles.cardText}>
                      <span className={styles.cardName}>{labels[option.choice]}</span>
                      {option.blocker && <span className={styles.cardRule}>{option.blocker}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      }

      case 'over': {
        const won = run.endReason === 'bossWon';
        const tokens = runPrestige(run, won && save.cleared.filter(t => t === run.tower).length === 1);
        const wren = tower1Opponent({ id: 'boss', type: 'boss', floor: 8 }, run.seed);
        const ending = run.endReason === 'bossWon' ? wren.onLose : run.endReason === 'bossLost' ? wren.onWin : TOWER_1_RUN_END;
        return (
          <div className={styles.section}>
            <div className={styles.overHead}>
              <CharacterAvatar id="viktor" size={56} />
              {run.endReason === 'bossWon' || run.endReason === 'bossLost' ? <CharacterAvatar id={wren.id} size={56} /> : null}
              <h2 className={styles.h2}>{won ? 'Tower 1 cleared' : run.endReason === 'abandoned' ? 'Run abandoned' : 'The run is over'}</h2>
            </div>
            <Tip show={tutorial} id="over" />
            <ul className={styles.summary}>
              <li>Floors cleared: {run.floorsCleared}</li>
              <li>Tough Matches won: {run.toughWins}</li>
              {run.endReason === 'composure' && <li>Why it ended: no Composure left.</li>}
              {run.endReason === 'bossLost' && <li>Why it ended: Wren won the fight. A boss loss ends the run.</li>}
              <li>Composure left: {run.composure}</li>
              <li>Prestige Tokens earned: {tokens} (total {save.prestige})</li>
            </ul>
            <div className={styles.row}>
              <button type="button" className={styles.ghost} onClick={() => setScene(visibleLines(ending, mad))}>
                Replay the last scene
              </button>
              <button type="button" className={styles.primary} disabled={starting} onClick={() => void startRun()}>
                New run
              </button>
            </div>
          </div>
        );
      }
    }
  }

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        <button type="button" className={styles.back} onClick={onBack}>
          ← Menu
        </button>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Tower 1: The Beginner's Gauntlet
        </h1>
        {header}
        {notice && (
          <p className={styles.tip} role="status">
            {notice}
          </p>
        )}
        {accountNote && (
          <p className={styles.tip} role="note">
            {accountNote}
          </p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {body()}
        {run && pending && pending.t !== 'over' && !scene && (
          <button
            type="button"
            className={styles.abandon}
            onClick={() => {
              if (window.confirm('Abandon this run? You keep Prestige for the floors cleared.')) act({ t: 'abandon' });
            }}
          >
            Abandon run
          </button>
        )}
      </div>
    </div>
  );
}

