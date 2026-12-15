import { storyView } from './storyView';
import NewHere from '../NewHere/NewHere';
import type { UnlockNotice } from '../../unlocks';
import { opponentCardsLine } from './opponentCardsLine';
import type { BoonPick } from '@pigeon-chess/game-core';
import { BreadCartStrip, RoostShelf } from './BoonShop';
import { isDirection, replyLines } from '../../story/replyLines';
import { loadSettings } from '../../settings';
import { warmHandFont } from '../../lazyScreens';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ALL_MODIFIERS,
  STALEMATE_REMATCHES,
  RELICS,
  TOWER_1_ARRIVAL,
  TOWER_1_PROLOGUE,
  TOWER_1_RUN_END,
  TOWER_1_TEXT,
  COACH_CAMEO_LINE,
  TOWER_1_TIPS,
  tower1Tip,
  TOWER_2_ARRIVAL,
  TOWER_2_RUN_END,
  TOWER_2_TEXT,
  TOWER_2_TIPS,
  TOWER_3_ARRIVAL,
  TOWER_3_RUN_END,
  TOWER_3_TEXT,
  TOWER_3_TIPS,
  TOWER_4_ARRIVAL,
  TOWER_4_RUN_END,
  TOWER_4_TEXT,
  TOWER_4_TIPS,
  TOWER_5_ARRIVAL,
  TOWER_5_RUN_END,
  TOWER_5_TEXT,
  TOWER_5_SUBS,
  TOWER_5_TIPS,
  tower5FloorAside,
  runFloors,
  longFloor,
  addedFloors,
  tower5Npc,
  storyLineText,
  MAGNUS_ID,
  OLD_FRIENDS,
  BLOC_DEFS,
  MOTIONS,
  SITTINGS,
  FLOCK_TUNING,
  REFLECTION_ID,
  SESSIONS,
  TREATIES,
  DIPLOMAT_TUNING,
  MASKED_FEATHERS,
  maskedShown,
  matchOpponentCards,
  recoatOptions,
  relicRoom,
  pouchHeld,
  tower4Npc,
  HEDGE_PIGEON_ID,
  GROUNDSKEEPER_TUNING,
  SEASONS,
  overgrownFeathers,
  overgrownCard,
  overgrownCardShown,
  sellPrice,
  swapOptions,
  cardCost,
  runCosts,
  withCosts,
  type CardCosts,
  cardTier,
  runTiers,
  withTiers,
  type CardTiers,
  tower2Npc,
  tower3Npc,
  FOOTNOTES,
  CHAPTERS,
  FIRST_SCRIPT_ROUND,
  REGINALD_ID,
  storyMatchSetup,
  type TowerId,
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
  roostPrices,
  runPrestige,
  storyNpc,
  towerSettings,
  storyOpponent,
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
  handLimit,
  ENGINE_NAPKINS,
  HOUSE_RULE_LABEL,
  houseRuleDef,
  boonDef,
  scoutNoteShows,
  getQuirk,
  quirkCard,
} from '@pigeon-chess/game-core';
import { NapkinDiscard, NapkinPick, PackReveal, Satchel, SatchelButton } from './Satchel';
import { applyRunAction, buyLocalTree, checkStoryRun, isFirstRun, isServerRun, newRun, readStorySave, sessionOf, takeEpilogue, writeStorySave, type StorySave } from '../../story/storySave';
import RedemptionTree, { TokenIcon } from './RedemptionTree';
import TowerCard from './TowerCard';
import { storyMatchElsewhere } from '../../story/storyTabLock';
import { Picker } from '../ParkUI/Picker';
import type { QuirkMenu } from '../../quirkBadge';
import { onStoryPaid } from '../../progression';
import { buyStoryTree, fetchStoryTree, startStoryRun } from '../../online/account';
import { avatarForSpeaker } from '../../characters';
import CharacterAvatar from '../CharacterAvatar/CharacterAvatar';
import { ShopIcon } from '../ModifierIcon/ModifierIcon';
import styles from './StoryScreen.module.css';
import { DealIn, dealClass, dealStyle, usePickConfirm } from './floorMotion';
import RunStats from './RunStats';
import type { RulesVersions } from '../../gameCoreLite';
import TowerMap, { eliteName } from './TowerMap';
import { setMusic } from '../../music';
import { visitedNodes } from './towerMapTheme';
import Credits from '../Credits/Credits';
import { devLongCards, longestCardIds } from '../../story/devLongCards';
import { ModCardFace, catStyle, firstSentence, modCardClass, oneLine } from '../ModCard/ModCard';
import { BackButton } from '../ParkUI/ParkUI';
import { playClick } from '../../sound';
import { storyTokenView } from './storyTokens';
import { LoadError } from '../LoadState/LoadState';

/** What the app needs to start a Story match. */
export interface StoryMatchSpec {
  /** Viktor's colour: White in Tower 1 and every boss fight, seeded per node from Tower 2. */
  viktor?: 'white' | 'black';
  /** The Tower the match is in. Also picks the board frame look (Tower 2: the clock bezel). */
  tower?: number;
  npcId: string;
  npcName: string;
  /** One line on who they are, for the match banner. */
  npcWho?: string;
  bot: StoryNpc['bot'];
  depth?: number;
  /** Chance of a small seeded mistake per move (Wren). */
  slip?: number;
  playerCards: string[];
  /** Cards Viktor has outside his loadout (Full Flock at Madness 100). Not part of the match proof's cards. */
  playerExtra?: string[];
  opponentCards: string[];
  seed: number;
  relics: string[];
  /** Viktor's Trinkets, added by the app on top of the run's relics. Sent with the match so the server can replay it. */
  trinkets?: string[];
  /** Viktor's Quirks, added by the app after the Trinkets. Sent with the match too, so the run records which were on. */
  quirks?: string[];
  /** The opponent's match relics: a named opponent's one fixed Quirk. */
  opponentRelics?: string[];
  /** Viktor's match Boons from the run, targets as White (never in a boss fight). */
  boons?: BoonPick[];
  /** Version 3 runs: Napkins are on in this match. The Match Napkins in Viktor's hand, one of which he may play. */
  napkins?: string[];
  /** Card rules versions when the match started (docs/replays.md). Sent with the proof, so the server replays it under them. */
  rules?: RulesVersions;
  /**
   * Runs with stalemate rematches (RunRecord.stalemateRematch): rematches played so far for this
   * match and the cap, so the result card can offer a rematch after a stalemate.
   */
  stalemateRematch?: { played: number; cap: number };
  /** A rematch after a stalemate: the Trinkets and Quirks Viktor brought the first time, kept the same. */
  rematchKit?: { trinkets: string[]; quirks: string[] };
  boss: boolean;
  /** The run's card costs (story/costs.ts), so achievements judge the draft as the server does. */
  costs?: CardCosts;
  /** First run: in-match tutorial tips 14 and 15 show. */
  tutorial?: boolean;
  /** Madness 51+: Viktor's unravelling lines. */
  unravelling?: boolean;
  /** Viktor has 1 Composure left: a boss draw ends the run (the Diplomat's Final Offer says so). */
  lastLife?: boolean;
  /** The run this match belongs to and how many choices it held when the match began (Story achievements). */
  run?: { id: string; at: number };
  /** The floor the match is on, for the Replays list. */
  floor?: number;
}

interface StoryScreenProps {
  /** New Rare Napkins since the last visit: a line under the heading. */
  newHere?: readonly UnlockNotice[];
  onPlayMatch: (spec: StoryMatchSpec) => void;
  onBack: () => void;
  /** Signed in: new runs are started and checked by the server (docs/progression.md section 10). */
  signedIn?: boolean;
  /** The Story match that just ended, so its closing lines play. */
  /** `closingRead`: how many of the opponent's closing lines were already read on the result card. */
  lastMatch?: { npcId: string; result: 'win' | 'loss' | 'draw'; drawReason?: string; closingRead?: number } | null;
  /** Another tab is playing the Story match, so this one cannot. */
  openElsewhere?: boolean;
  /** Tries to open the match again, once the other tab let it go. */
  onRetry?: () => void;
  /** Coach lessons done: two Tower 1 beats get shorter (tutorial-coach.md section 8). */
  coachLessons?: readonly string[];
  /** The Coach sent the player here and the Pigeon's cameo has not played yet. */
  coachCameo?: boolean;
  onCameoSeen?: () => void;
  /** The name of the Quirk a card brings into Story matches (picked and unlocked), or null. Shown as a badge in the loadout. */
  quirkOf?: (cardId: string) => string | null;
  /** The Quirks a card can switch between from the loadout badge, or null below Mastery 4. */
  quirkMenu?: (cardId: string) => QuirkMenu | null;
  /** Switches a card's Quirk (null: the base card). Saved like a Scrapbook pick. */
  onPickQuirk?: (cardId: string, quirkId: string | null) => void;
}

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));
type PerchPick = 'recover' | 'removeCurse' | 'scout';
const cardName = (id: string) => CARDS.get(id)?.name ?? id;
const relicName = (id: string) => (RELICS as Record<string, { name: string } | undefined>)[id]?.name ?? id;
const relicRule = (id: string) => (RELICS as Record<string, { rule: string } | undefined>)[id]?.rule ?? '';
/** Subtitles (Settings): Tower 5's coos show their meaning. Read once per render of StoryScreen. */
let subtitlesOn = false;
/** Coach lessons done, for the Tower 1 beats. Set once per render of StoryScreen. */
let coachLessonsDone: readonly string[] = [];
/** The card costs of the run on screen (its own, see story/costs.ts), for the cost badges. */
let shownCosts: CardCosts | undefined;
/** The card Tiers of the run on screen (its own, see story/tiers.ts), for the Tier line. */
let shownTiers: CardTiers | undefined;
const text = (id: string) => (subtitlesOn ? TOWER_5_SUBS[id] : undefined) ?? TOWER_1_TEXT[id] ?? TOWER_2_TEXT[id] ?? TOWER_3_TEXT[id] ?? TOWER_4_TEXT[id] ?? TOWER_5_TEXT[id] ?? id;
/** Any Tower's opponent by id. */
const anyNpc = (id: string) => storyNpc(id) ?? tower2Npc(id) ?? tower3Npc(id) ?? tower4Npc(id) ?? tower5Npc(id);

/** What each open Tower says on the start screen. */
const TOWER_INTRO: Record<1 | 2 | 3 | 4 | 5, { lede: string; arrival: readonly StoryLine[]; runEnd: readonly StoryLine[]; shop: { name: string; scene: string; composure: string } }> = {
  1: {
    lede: "Climb Tower 1, The Beginner's Gauntlet. A bell tower full of the Saturday Juniors chess club. Wren, the Prodigy, waits at the top.",
    arrival: TOWER_1_ARRIVAL,
    runEnd: TOWER_1_RUN_END,
    shop: { name: 'The Roost', scene: 'A pigeon in a paper hat runs the tuck shop. It does not speak. It points.', composure: 'Juice box: recover 1 Composure' },
  },
  2: {
    lede: 'Climb Tower 2, The Clocktower. Fifteen floors of the Municipal Chess Archive. You play both colours here. The Archivist waits at midnight.',
    arrival: TOWER_2_ARRIVAL,
    runEnd: TOWER_2_RUN_END,
    shop: { name: 'The Clock Shop', scene: 'A pigeon in a jeweller\'s loupe runs a shop full of clocks. Every clock shows a different time. It points at prices with a tiny screwdriver.', composure: 'Tea at four o\'clock: recover 1 Composure' },
  },
  3: {
    lede: 'Climb Tower 3, The Fungal Board. Sixteen floors of the Old Palm House, badly overgrown. The board itself grows here. The Groundskeeper waits in the top bed.',
    arrival: TOWER_3_ARRIVAL,
    runEnd: TOWER_3_RUN_END,
    shop: { name: 'The Potting Shed', scene: 'A pigeon in a straw hat sells things out of seed trays. Everything smells of tomato leaves.', composure: 'Cup of tea on an upturned bucket: recover 1 Composure' },
  },
  4: {
    lede: 'Climb Tower 4, The Mirror Palace. Seventeen floors of mirrored halls. Fog arrives here: nobody sees the whole board. The Diplomat waits in the treaty chamber.',
    arrival: TOWER_4_ARRIVAL,
    runEnd: TOWER_4_RUN_END,
    shop: { name: 'The Cloakroom', scene: 'A pigeon in white gloves stands behind the cloakroom counter. Everything for sale is on a hanger.', composure: 'A glass of something fizzy: recover 1 Composure' },
  },
  5: {
    lede: 'Climb Tower 5, The Pigeon Sanctum. Eighteen floors of the old cathedral, where pigeons run everything. Every card is in play. The Flock waits at the top, voting.',
    arrival: TOWER_5_ARRIVAL,
    runEnd: TOWER_5_RUN_END,
    shop: { name: "Mrs. Dumpling's Bread Stall", scene: 'A round pigeon in a floral pinafore runs the stall. The old woman from the door works the till for her and calls her "Mrs. D".', composure: 'A warm roll: recover 1 Composure' },
  },
};

/** Towers open to start: Tower 1, then each Tower after a clear of the one before (README section 1). */
export function openTowers(cleared: readonly number[]): (1 | 2 | 3 | 4 | 5)[] {
  const open: (1 | 2 | 3 | 4 | 5)[] = [1];
  for (const t of [2, 3, 4, 5] as const) {
    if (!cleared.includes(t - 1)) break;
    open.push(t);
  }
  return open;
}

/** Shown when another tab moved the run on since this tab read it: nothing was changed here. */
export const RUN_CHANGED = 'This run moved on in another tab. Here it is now. Nothing you tapped was changed.';

/** True when `latest` (just read from storage) is not the run this tab is showing. */
export function runChanged(shown: Pick<StorySave, 'record'>, latest: Pick<StorySave, 'record'>): boolean {
  const a = shown.record;
  const b = latest.record;
  if (!a || !b) return a !== b;
  return a.id !== b.id || a.actions.length !== b.actions.length;
}

/** Shown when "Abandon run" is tapped while another tab plays this run's match. */
export const ABANDON_ELSEWHERE = "This run's match is being played in another tab. Finish or leave it there, then you can abandon the run.";

/** No Quirk picked yet: the Picker shows its placeholder. */
const NO_QUIRK = '__none';

/**
 * A card's Quirk badge in the Story loadout (modifier-upgrades.md 6.1): tap it
 * to switch Quirks before the match. The same choices as the Scrapbook, as a
 * bottom sheet on phones. Shows nothing below Mastery 4. With no Quirk picked it
 * is a quiet outline, "Pick a Quirk", so it never competes with the card name.
 */
export function QuirkBadge({ cardId, menu, onPick }: { cardId: string; menu: QuirkMenu | null; onPick?: (cardId: string, quirkId: string | null) => void }) {
  if (!menu || !onPick) return null;
  const name = cardName(cardId);
  return (
    <Picker
      className={styles.quirkPicker}
      buttonClassName={menu.active ? styles.quirkBadge : styles.quirkBadgeEmpty}
      hideLabel
      label={`${name}: Quirk`}
      placeholder="Pick a Quirk"
      valueText={option => `Quirk: ${option.label}`}
      value={menu.active ?? NO_QUIRK}
      onChange={value => onPick(cardId, value === '' ? null : value)}
      options={[
        ...menu.options.map(q => ({
          value: q.id,
          label: q.name,
          description: q.text,
          ...(q.ready ? {} : { disabled: true, disabledReason: 'Coming later.' }),
        })),
        { value: '', label: 'No Quirk', description: 'Play the base card.' },
      ]}
    />
  );
}

function CardLine({ id, extra, strong, quirk }: { id: string; extra?: string; strong?: boolean; quirk?: string | null }) {
  const card = CARDS.get(id);
  if (!card) return <span className={styles.cardName}>{cardName(id)}</span>;
  const curse = card.curseLevel > 0 ? <span className={styles.curseBadge}>Curse {card.curseLevel}</span> : null;
  // The card's active Quirk (modifier-upgrades.md 6.1): it comes into the match with the card.
  const badge = quirk ? <span className={styles.quirkBadge}>Quirk: {quirk}</span> : null;
  const cost = cardCost(id, shownCosts) ?? card.cost;
  const tier = cardTier(id, shownTiers) ?? card.tier;
  return <ModCardFace card={cost === card.cost && tier === card.tier ? card : { ...card, cost, tier }} iconSize={36} tag={extra} tagStrong={strong} extra={curse || badge ? <>{curse}{badge}</> : null} />;
}

/** Frame classes and category colour for a button that shows a card. */
function cardHost(id: string, picked = false): { className: string; style?: CSSProperties } {
  const card = CARDS.get(id);
  return {
    className: `${modCardClass.card} ${modCardClass.row} ${modCardClass.parchment} ${styles.cardOption} ${picked ? modCardClass.mine : ''}`,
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
function Scene({ lines: raw, onDone, doneLabel = 'Continue' }: { lines: readonly StoryLine[]; onDone: () => void; doneLabel?: string }) {
  const [at, setAt] = useState(0);
  // Subtitles (Settings): a coo shows its meaning, and lines only for subtitles appear.
  const lines = useMemo(() => raw.flatMap(l => {
    const shown = storyLineText(l, subtitlesOn);
    return shown === null ? [] : [{ ...l, text: shown }];
  }), [raw]);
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
        <button type="button" className={styles.primary} onClick={() => { playClick(); (last ? onDone() : setAt(at + 1)); }}>
          {last ? doneLabel : 'Next'}
        </button>
        {!last && (
          <button type="button" className={styles.ghost} onClick={() => { playClick(); onDone(); }}>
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
  const text = tower1Tip(id, coachLessonsDone);
  if (!show || !text) return null;
  return <p className={styles.tip}>{text}</p>;
}

/** The lines Viktor sees, dropping 51+ lines unless Madness is high. */
function visibleLines(lines: readonly StoryLine[] | undefined, mad: number): StoryLine[] {
  return (lines ?? []).filter(l => l.variant !== '51+' || mad >= 51);
}

/** Friendly lines about account rewards for this run. Never an error. */
const LOCAL_ONLY = 'This run counts on this device only, so it gives no account rewards.';
const NO_SERVER = "Couldn't reach the server, so this run counts on this device only.";

export default function StoryScreen({ newHere = [], onPlayMatch, onBack, signedIn = false, lastMatch = null, openElsewhere = false, onRetry, coachLessons = [], coachCameo = false, onCameoSeen, quirkOf, quirkMenu, onPickQuirk }: StoryScreenProps) {
  coachLessonsDone = coachLessons;
  // The map's handwriting font, before the map shows (lazyScreens.ts warmHandFont).
  useEffect(() => void warmHandFont(), []);
  const [save, setSave] = useState<StorySave>(() => readStorySave());
  const [error, setError] = useState<string | null>(null);
  /** The save this tab wrote last, so its own quick second tap is never taken for another tab's change. */
  const lastWrite = useRef<StorySave | null>(null);
  /** Why "Abandon run" did nothing (another tab is playing the match). Shown by the button. */
  const [abandonNote, setAbandonNote] = useState<string | null>(null);
  /** "Abandon run" asks first, in the panel; Keep playing is the safe default (Story audit). */
  const [askAbandon, setAskAbandon] = useState(false);
  const abandonButton = useRef<HTMLButtonElement>(null);
  const [scene, setScene] = useState<StoryLine[] | null>(null);
  // The credits: after the epilogue (first Flock win), or on request once seen.
  const [showCredits, setShowCredits] = useState(false);
  const openCredits = () => {
    setShowCredits(true);
    setSave(prev => {
      if (!prev.creditsPending) return prev;
      const next = { ...prev, creditsPending: false };
      writeStorySave(next);
      return next;
    });
  };
  // Owed credits (the player left during the epilogue): play them on the next visit.
  useEffect(() => {
    if (!lastMatch && save.creditsPending) openCredits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [picks, setPicks] = useState<string[]>([]);
  const [replaceFor, setReplaceFor] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Two or more curses: Viktor picks which one goes (#343). */
  const [cursePick, setCursePick] = useState<{ choiceId: string; reply?: string } | 'perch' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [starting, setStarting] = useState(false);
  /** The Redemption Tree screen is open. Signed in: the account's tree (null while it loads). */
  const [showTree, setShowTree] = useState(false);
  /** The run has ended and the player went back to the tower list (#849). */
  const [showHub, setShowHub] = useState(false);
  const [accountTree, setAccountTree] = useState<{ prestige: number; tree: string[] } | null>(null);
  const [treeError, setTreeError] = useState<string | null>(null);

  /** The account's tokens and upgrades (signed in only): for the Upgrades screen and the start badge (#1087). */
  /** The latest load: an older answer that arrives late (after a purchase) is ignored. */
  const treeLoad = useRef(0);
  function loadAccountTree() {
    if (!signedIn) return;
    const load = ++treeLoad.current;
    setAccountTree(null);
    setTreeError(null);
    // Let a finished run's check pay first, so the Prestige shown includes it.
    void checkStoryRun()
      .catch(() => undefined)
      .then(() => fetchStoryTree().catch(() => null))
      .then(t => {
        if (load !== treeLoad.current) return;
        if (t) setAccountTree(t);
        else setTreeError("Couldn't reach the server, so your account's upgrades can't be shown. Try again later.");
      });
  }

  function openTree() {
    setShowTree(true);
    loadAccountTree();
  }


  async function buyTree(id: string): Promise<string | null> {
    if (signedIn) {
      const out = await buyStoryTree(id).catch(() => ({ ok: false as const, note: "Couldn't reach the server. Try again." }));
      if (!out.ok) return out.note;
      // The purchase's answer is the newest: a load still in flight must not overwrite it.
      treeLoad.current += 1;
      setAccountTree({ prestige: out.prestige, tree: out.tree });
      return null;
    }
    const next = buyLocalTree(readStorySave(), id);
    if (typeof next === 'string') return next;
    writeStorySave(next);
    setSave(next);
    return null;
  }
  const [startNote, setStartNote] = useState<string | null>(null);
  /** The Time Capsule's "Add something": which card to sell. */
  const [sellPick, setSellPick] = useState<string | null>(null);
  /** Grandfather's Key: the first of two Perch options. */
  const [perchFirst, setPerchFirst] = useState<string | null>(null);
  /** Grandfather's Key: the second pick, held while Viktor chooses which curse goes. */
  const [perchSecond, setPerchSecond] = useState<string | null>(null);
  /** The run shop (version 3 runs with Napkins): the Satchel sheet, and the starting pack reveal once. */
  const [satchelOpen, setSatchelOpen] = useState(false);
  const [packReveal, setPackReveal] = useState<string[] | null>(null);
  const satchelButton = useRef<HTMLButtonElement>(null);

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
  // The start badge shows the account's tokens: load them when the tower list shows.
  const hubShowing = showHub || !run;
  useEffect(() => {
    if (signedIn && hubShowing) loadAccountTree();
    // loadAccountTree reads only signedIn, which is a dependency.
  }, [signedIn, hubShowing]);
  const pending = session?.pending ?? null;
  // The starting, reward and relic picks confirm before they count (floorMotion.tsx); each offer starts clean.
  const offerKey = pending && (pending.t === 'reward' || pending.t === 'relic' || pending.t === 'startPick') ? `${save.record?.id ?? ''}:${save.record?.actions.length ?? 0}:${pending.t}:${pending.offer.join(',')}` : 'none';
  const confirm = usePickConfirm(offerKey);
  /** The newest act, so a pick that counts after its confirm acts on the newest save (a Satchel use may come first). */
  const actLatest = useRef<(action: RunAction, after?: StoryLine[]) => void>(() => undefined);
  const tower = (save.record?.tower ?? 1) as 1 | 2 | 3 | 4 | 5;
  /** Tower 1's first run: the teaching map and its tips. */
  const tutorial = Boolean(save.record?.teachingMap) && tower === 1;
  /** Tower 2's first run: its new tips (tower-2.md section 12). */
  const firstT2 = Boolean(save.record?.teachingMap) && tower === 2;
  /** Tower 3's first run: its new tips (tower-3.md section 12). */
  const firstT3 = Boolean(save.record?.teachingMap) && tower === 3;
  /** Tower 4's first run: its new tips (tower-4.md section 12). */
  const firstT4 = Boolean(save.record?.teachingMap) && tower === 4;
  /** Tower 5's first run: its tips (tower-5.md section 12). */
  const firstT5 = Boolean(save.record?.teachingMap) && tower === 5;
  subtitlesOn = loadSettings().subtitles;
  shownCosts = save.record ? runCosts(save.record) : undefined;
  shownTiers = save.record ? runTiers(save.record) : undefined;
  const intro = TOWER_INTRO[tower] ?? TOWER_INTRO[1];
  const mad = run ? madness(run.loadout) : 0;

  useEffect(() => heading.current?.focus(), [pending?.t]);
  // The tower's theme, or the shop tune in the Roost (docs/audio/music-list.md).
  useEffect(() => setMusic(pending?.t === 'roost' ? 'roost-shop' : tower === 5 ? 'tower-5' : tower === 4 ? 'tower-4' : tower === 3 ? 'tower-3' : tower === 2 ? 'tower-2' : 'tower-1'), [pending?.t, tower]);
  const pickHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (cursePick || sellPick) pickHeading.current?.focus();
  }, [cursePick, sellPick]);

  // Back from a match: the opponent's closing lines.
  useEffect(() => {
    if (!lastMatch) return;
    const npc = anyNpc(lastMatch.npcId);
    const all = lastMatch.result === 'win' ? npc?.onLose : lastMatch.result === 'loss' ? npc?.onWin : undefined;
    // Lines read on the result card are not said again (they are counted after the same filters).
    const lines = all ? visibleLines(all, mad).filter(l => storyLineText(l, subtitlesOn) !== null).slice(lastMatch.closingRead ?? 0) : undefined;
    // The Flock beaten for the first time: the epilogue follows (tower-5.md section 10).
    const { save: seen, lines: epilogue } = takeEpilogue(save, npc?.id, lastMatch.result);
    if (epilogue.length) {
      writeStorySave(seen);
      setSave(seen);
    }
    const shown = visibleLines([...(lines ?? []), ...epilogue], mad);
    if (shown.length) setScene(shown);
    const rematch = session?.pending.t === 'match' ? session.pending.rematch : undefined;
    // A stalemate rematch is explained by the banner above the cards, so no draw note.
    setNotice(lastMatch.result === 'draw' && run && lastMatch.drawReason === 'stalemate' && rematch
      ? null
      : lastMatch.result === 'draw' && run
      ? drawNote(lastMatch.drawReason, npc?.id === 'npc:wren' || npc?.id === 'npc:archivist' || npc?.id === 'npc:groundskeeper' || npc?.id === 'npc:diplomat' || npc?.id === 'npc:flock', run.composure, run.status !== 'active')
      : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMatch]);

  // Curses are always brought; start each match with them picked.
  const matchKey = pending?.t === 'match' ? `${pending.node.id}:${pending.seed}` : null;
  useEffect(() => {
    // A rematch after a stalemate brings the same cards again.
    if (run && matchKey) setPicks(pending?.t === 'match' && pending.rematch ? [...pending.rematch.cards] : lockedPicks(run.loadout));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchKey]);

  actLatest.current = (action, after) => act(action, after);
  function act(action: RunAction, after?: StoryLine[]) {
    // Another tab may have moved this run on (a match played, a reward picked) since this tab read it.
    // Never write over that: show the run as it is now instead (BUGS.md, known limits).
    const latest = readStorySave();
    // A second tap before the screen caught up: this tab's own last write, not another tab's. Ignore it.
    if (runChanged(save, latest) && lastWrite.current && !runChanged(lastWrite.current, latest)) return;
    if (runChanged(save, latest)) {
      setSave(latest);
      // The screen jumps to the run's current step, so the note goes at the top with it.
      setAbandonNote(null);
      setAskAbandon(false);
      setNotice(RUN_CHANGED);
      return;
    }
    setAbandonNote(null);
    setAskAbandon(false);
    const result = applyRunAction(save, action);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError(null);
    setNotice(null);
    setReplaceFor(null);
    setCursePick(null);
    setSellPick(null);
    setPerchFirst(null);
    setPerchSecond(null);
    lastWrite.current = result.save;
    setSave(result.save);
    // The starting pack opens right after the free card (story-run-shop.md section 3.2).
    if (action.t === 'start' && result.save.record) {
      const pack = sessionOf(result.save.record).run.napkins ?? [];
      if (pack.length) setPackReveal([...pack]);
    }
    // Tutorial beat 8 on the first curse, whatever brought it: a reward, an event or the Roost (#342).
    const cursesBefore = run ? run.loadout.filter(isCurse).length : 0;
    const gained = result.save.record ? sessionOf(result.save.record).run.loadout.filter(isCurse).length > cursesBefore : false;
    const tip: StoryLine[] = tutorial && gained && cursesBefore === 0 ? [{ id: 'tip.curse', speaker: null, text: tower1Tip('curse', coachLessonsDone) ?? TOWER_1_TIPS.curse }] : [];
    const lines = [...(after ?? []), ...tip];
    if (lines.length) setScene(lines);
  }

  async function startRun(pick: TowerId = tower) {
    if (starting) return;
    let issued: RunRecord | null = null;
    setStartNote(null);
    if (signedIn) {
      setStarting(true);
      const teachingMap = isFirstRun(save, pick);
      issued = (await startStoryRun(pick, teachingMap).catch(() => null)) as RunRecord | null;
      setStarting(false);
      if (!issued || typeof issued.id !== 'string' || !Array.isArray(issued.implemented)) {
        issued = null;
        setStartNote(NO_SERVER);
      }
    }
    // A signed-in player's local fallback run gets no upgrades: theirs live on the account.
    const fresh = newRun(readStorySave(), pick, issued, signedIn && !issued);
    setShowTree(false);
    setShowHub(false);
    // Kept at once, so the run's first choice finds it in storage (act() re-reads it).
    writeStorySave(fresh);
    lastWrite.current = fresh;
    setSave(fresh);
    const arrival = (TOWER_INTRO[pick as 1 | 2 | 3 | 4 | 5] ?? TOWER_INTRO[1]).arrival;
    setScene(fresh.record!.teachingMap && pick === 1 ? [...TOWER_1_PROLOGUE, ...arrival] : [...arrival]);
  }

  /** Who Viktor plays at a node. First run ever: gentler opponents where they have a first-run version (Coach Plover). */
  function nodeOpponent(node: MapNode): StoryNpc | null {
    return session ? storyOpponent(session, node, tutorial) : null;
  }

  /** An Overgrown node's card, shown on the map only with the Trowel (tower-3.md section 7). */
  function nodeOvergrownCard(node: MapNode): string | null {
    if (!session || !run || !node.overgrown || !overgrownCardShown(run)) return null;
    const npc = storyOpponent(session, node, false);
    return npc ? overgrownCard(node, run, npc.cards, new Set(save.record!.implemented)) : null;
  }

  const checkNote = save.checked && save.checked.runId === save.record?.id ? save.checked.note : null;
  const accountNote = checkNote ?? startNote ?? (signedIn && save.record && !isServerRun(save.record) && pending?.t !== 'over' ? LOCAL_ONLY : null);

  /** The tower list: no run, or the last run has ended and the player asked for the towers (#849). */
  const view = storyView({ hasRun: Boolean(session && run && pending), over: pending?.t === 'over', showHub, showTree });
  const atHub = view.screen === 'hub';
  /** The run's header and Satchel belong to a run in play, or its end card: never the tree or the tower list. */
  const showRunBar = view.runBar;
  // Going to the tower list removes the button that had focus: land screen readers on the new title.
  useEffect(() => {
    if (atHub) heading.current?.focus();
  }, [atHub]);
  // A different run loaded: its end card shows first, never the tower list left over from the last.
  const recordId = save.record?.id;
  useEffect(() => setShowHub(false), [recordId]);
  // The abandon question belongs to the step it was asked on: a new step or run closes it.
  useEffect(() => setAskAbandon(false), [pending?.t, recordId]);
  const header = run && showRunBar && (
    <RunStats
      composure={run.composure}
      maxComposure={run.maxComposure}
      feathers={run.feathers}
      madness={mad}
      madnessState={madnessState(mad)}
      floor={run.floor}
      floors={runFloors(run)}
    />
  );
  /** A run with the shop: the Satchel is in the top bar on every step. */
  const hasShop = Boolean(run && run.napkins && (save.record?.napkinPool?.length || save.record?.boonPool?.length));

  function body() {
    if (showCredits) return <Credits onDone={() => setShowCredits(false)} />;
    if (scene) {
      const endScene = () => {
        setScene(null);
        if (save.creditsPending) openCredits();
      };
      return <Scene lines={scene} onDone={endScene} />;
    }
    if (packReveal) return <PackReveal pack={packReveal} onDone={() => { setPackReveal(null); heading.current?.focus(); }} />;

    if (view.screen === 'tree') {
      return (
        <RedemptionTree
          prestige={signedIn ? accountTree?.prestige ?? 0 : save.prestige}
          owned={signedIn ? accountTree?.tree ?? [] : save.tree ?? []}
          loading={signedIn && !accountTree && !treeError}
          error={signedIn ? treeError : null}
          source={signedIn ? "Your account's Prestige, from checked runs." : "This device's Prestige."}
          onBuy={buyTree}
          // Back to the tower list, so another Tower can be started with the new upgrade (#849).
          onBack={() => {
            setShowTree(false);
            setShowHub(true);
          }}
        />
      );
    }

    if (atHub || !session || !run || !pending) {
      const tokenView = storyTokenView({ signedIn, account: accountTree?.prestige ?? null, device: save.prestige });
      return (
        <div className={styles.section}>
          <Tip show={save.runsFinished === 0} id="start" />
          {/* Tokens as a badge, with the Upgrades plank beside it (#1024). */}
          <div className={styles.tokenRow}>
            <p className={styles.tokenBadge}>
              <TokenIcon className={styles.tokenIcon} />
              <strong>{tokenView.count ?? '…'}</strong> {tokenView.label}
            </p>
            {(signedIn || save.runsFinished > 0 || save.prestige > 0) && (
              <button type="button" className={`park-plank ${styles.treePlank}`} onClick={() => { playClick(); openTree(); }}>
                Upgrades: Redemption Tree
              </button>
            )}
          </div>
          {signedIn && treeError && !accountTree && (
            <LoadError what="Your tokens" message="Couldn't reach the server to show your account's tokens." onRetry={loadAccountTree} />
          )}
          {save.epilogueSeen && (
            <button type="button" className={`park-plank ${styles.treePlank}`} onClick={() => { playClick(); openCredits(); }}>
              Watch the credits
            </button>
          )}
          {openTowers(save.cleared).map((t, i, open) => (
            <TowerCard key={t} tower={t} lede={TOWER_INTRO[t].lede}>
              {/* The newest tower is the one blue call to action; earlier ones are wood. */}
              <button
                type="button"
                className={`park-plank ${i === open.length - 1 ? 'is-primary' : ''} ${styles.startPlank}`}
                disabled={starting}
                onClick={() => { playClick(); void startRun(t); }}
              >
                Start Tower {t}
              </button>
            </TowerCard>
          ))}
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
                      ? act(perchFirst && perchSecond
                        ? { t: 'perch', choice: perchFirst as PerchPick, second: perchSecond as PerchPick, curseId: id }
                        : { t: 'perch', choice: 'removeCurse', curseId: id })
                      : act({ t: 'choose', choiceId: pick.choiceId, curseId: id }, pick.reply ? replyLines(pick.reply, text(pick.reply)) : undefined)
                  }
                >
                  <CardLine id={id} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.ghost} onClick={() => { setCursePick(null); setPerchSecond(null); }}>
            Back
          </button>
        </div>
      );
    }

    if (sellPick && pending.t === 'event') {
      const choiceId = sellPick;
      const pickChoice = pending.event.choices.find(c => c.id === choiceId);
      const sale = pickChoice?.effects.find(e => e.t === 'sellCard');
      const swapFx = pickChoice?.effects.find(e => e.t === 'swapCard');
      const swap = Boolean(swapFx);
      const implemented = new Set(save.record!.implemented);
      const pickable = run.loadout.filter(id => (sale?.t === 'sellCard' && sale.curses) || (!isCurse(id) && (!swap || withCosts(runCosts(save.record!), () => swapOptions(run, id, implemented, swapFx?.t === 'swapCard' ? swapFx.same : false)).length > 0)));
      const pickTitle = swap ? 'Which card do you swap?' : pending.event.id === 'compost-day' ? 'Which card goes on the compost?' : 'Which card goes in the capsule?';
      return (
        <div className={styles.section}>
          <h2 ref={pickHeading} tabIndex={-1} className={styles.h2}>{pickTitle}</h2>
          <ul className={styles.list}>
            {pickable.map(id => (
              <li key={id}>
                <button type="button" {...cardHost(id)} onClick={() => act({ t: 'choose', choiceId, cardId: id }, pickChoice?.reply ? replyLines(pickChoice.reply, text(pickChoice.reply)) : undefined)}>
                  <CardLine id={id} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.ghost} onClick={() => setSellPick(null)}>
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
            {firstT4 && <p className={styles.tip}>{TOWER_4_TIPS.fogCard}</p>}
            <DealIn key={offerKey}>
              <ul className={styles.list}>
                {pending.offer.map((id, i) => (
                  <li key={id} className={`${dealClass} ${confirm.classFor(id)}`} style={dealStyle(i)}>
                    <button type="button" {...cardHost(id, confirm.picked === id)} onClick={() => confirm.pick(id, () => actLatest.current({ t: 'start', cardId: id }))}>
                      <CardLine id={id} />
                    </button>
                    <CardDetails id={id} />
                  </li>
                ))}
              </ul>
            </DealIn>
          </div>
        );

      case 'napkinPick':
        return <NapkinPick offer={pending.offer} onPick={napkinId => act({ t: 'pickNapkin', napkinId })} />;

      case 'discard':
        return <NapkinDiscard incoming={pending.incoming} hand={run.napkins ?? []} limit={handLimit(run)} onThrow={napkinId => act({ t: 'discard', napkinId })} />;

      case 'map': {
        const floors = [...session.map.floors].reverse();
        // Dev only: `?story=…:long` shows the longest card names everywhere (story/devLongCards.ts).
        const worstCase = devLongCards();
        const showCards = worstCase || opponentCardsShown(run);
        const longest = worstCase ? longestCardIds() : [];
        const mapOpponent: typeof nodeOpponent = worstCase
          ? node => {
              const npc = nodeOpponent(node);
              return npc ? { ...npc, cards: [...longest] } : npc;
            }
          : nodeOpponent;
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>The tower</h2>
            {session.rainCheck && (run.napkins ?? []).includes('napkin:rain-check') && (
              <div className={styles.tip} role="note">
                <p>Rain Check: play the last match again from a fresh start. You keep your Composure. Doing anything else first gives up the Rain Check.</p>
                <button type="button" className={styles.ghost} onClick={() => act({ t: 'napkin', napkinId: 'napkin:rain-check' })}>
                  Play Rain Check
                </button>
              </div>
            )}
            <Tip show={tutorial && run.floor <= 1} id="map" />
            <Tip show={tutorial && run.floor === 3} id="path" />
            {firstT2 && run.floor <= 2 && <p className={styles.tip}>{TOWER_2_TIPS.black}</p>}
            {firstT3 && session.map.floors.flat().some(n => n.overgrown && n.floor === run.floor) && <p className={styles.tip}>{TOWER_3_TIPS.overgrown}</p>}
            {firstT4 && session.map.floors.flat().some(n => n.masked && n.floor === run.floor) && <p className={styles.tip}>{TOWER_4_TIPS.masked}</p>}
            {firstT4 && run.floor === 8 && <p className={styles.tip}>{TOWER_4_TIPS.reflection}</p>}
            {firstT5 && run.floor === (run.longMap ? longFloor(5, 12) : 12) && <p className={styles.tip}>{TOWER_5_TIPS.oldFriends}</p>}
            {tower === 5 && visibleLines(tower5FloorAside(run.floor, run.longMap === true), mad).slice(-1).map(l => (
              <p key={l.id} className={styles.direction}>Viktor, to himself: “{l.text}”</p>
            ))}
            {tower === 5 && madness(run.loadout) >= 100 && <p className={styles.tip}>{TOWER_5_TIPS.fullFlock}</p>}
            {run.flags.includes('secret-passage') && <p className={styles.tip}>The Secret Passage: your next move may go to any node on the next floor, linked or not.</p>}
            {run.flags.includes('hedge-shortcut') && <p className={styles.tip}>The Hedge Maze Shortcut: your next move may skip a floor. Nodes two floors up are open.</p>}
            <TowerMap
              session={session}
              visited={visitedNodes(save.record?.actions ?? [])}
              showCards={showCards}
              scoutedFloor={floor => scoutNoteShows(run, floor)}
              opponentOf={mapOpponent}
              overgrownCardOf={nodeOvergrownCard}
              maskedShown={maskedShown(run)}
              cardName={cardName}
              onGo={nodeId => { playClick(); act({ t: 'go', nodeId }); }}
            />
            {showCards && tower === 2 && run.floor >= floors[0][0].floor - 1 && (
              <div className={styles.tip} role="note" aria-label="Scouting report">
                <strong>Scouting report: the Archivist.</strong> He brings Forgive Me, For I Have Moved and Heavy Is The Crown.
                It Is Written: from round {FIRST_SCRIPT_ROUND} he shows his next 3 moves and a Footnote. Make a scripted move impossible to break the Script and strike the Footnote out.
                Chapter 1 Footnotes: {CHAPTERS[1].deck.map(id => FOOTNOTES[id].name).join(', ')}. Chapter 2 adds {CHAPTERS[2].deck.filter(id => !CHAPTERS[1].deck.includes(id)).map(id => FOOTNOTES[id].name).join(' and ')}, and a Prophecy.
              </div>
            )}
            {showCards && tower === 3 && run.floor >= floors[0][0].floor - 1 && (
              <div className={styles.tip} role="note" aria-label="Scouting report">
                <strong>Scouting report: the Groundskeeper.</strong> She brings The Roomba (her mower). Pruning Season: from round {GROUNDSKEEPER_TUNING.firstPlantRound} she plants a row of seedlings; a round later each one left grows into a hedge that blocks both sides for {GROUNDSKEEPER_TUNING.hedgeRounds} rounds.
                Land on a seedling to trample it. {GROUNDSKEEPER_TUNING.trample} tramples in one Season start the next. {SEASONS[2].name} brings rows of 3 and compost; {SEASONS[3].name} brings Fairy Rings.
              </div>
            )}
            {showCards && tower === 4 && run.floor >= floors[0][0].floor - 1 && (
              <div className={styles.tip} role="note" aria-label="Scouting report">
                <strong>Scouting report: the Diplomat.</strong> They bring Poker Face and Sus{run.flags.includes('gossip-heard') ? '; thanks to the Gossip, their first Treaty comes a round early' : ''}{run.flags.includes('dossier-no') ? '; your "No" on the Dossier spends their first Noted' : ''}. Terms: from the end of round {DIPLOMAT_TUNING.firstAnswerRound - 1} they lay a Treaty with an Accept and a Refuse outcome. You answer before your move; it starts a round later. One at a time.
                {' '}{SESSIONS[1].name}: {SESSIONS[1].deck.map(id => TREATIES[id].name).join(', ')}. {SESSIONS[2].name} adds {SESSIONS[2].deck.filter(id => !SESSIONS[1].deck.includes(id)).map(id => TREATIES[id].name).join(', ')}, and Noted refusals cost more. {DIPLOMAT_TUNING.refusals} refusals in a Session start the next. The last Session brings the Final Offer: a draw, or plain chess.
              </div>
            )}
            {showCards && tower === 5 && run.floor >= floors[0][0].floor - 1 && (
              <div className={styles.tip} role="note" aria-label="Scouting report">
                <strong>The programme: the Sitting of the Flock.</strong> The Flock brings The Birds; you may not. The Vote: {(['doves', 'hawks', 'crumbs'] as const).map(b => `${BLOC_DEFS[b].name} (${BLOC_DEFS[b].badge})`).join(', ')}. The bloc with the most pigeons on the board leads and sets how the Flock plays. Gerald abstains.
                {' '}From round {FLOCK_TUNING.firstStartRound} the leading bloc tables a Motion every {SITTINGS[1].every} rounds, a round ahead{bossAnnounceLead(run) > 1 ? ' (two, with your warning relic)' : ''}: {(['doves', 'hawks', 'crumbs'] as const).map(b => `${BLOC_DEFS[b].name}: ${Object.values(MOTIONS).filter(m => m.bloc === b).map(m => m.name).join(', ')}`).join('; ')}.
                {' '}{SITTINGS[2].name}: lose {SITTINGS[2].lost} points or a whole bloc, or reach round {SITTINGS[2].round}. {SITTINGS[3].name}: {SITTINGS[3].lost} points, two blocs or round {SITTINGS[3].round}; then Gerald votes and there is no lean.
              </div>
            )}
            {showCards && tower === 1 && floors[0].some(node => node.type === 'boss') && run.floor >= floors[0][0].floor - 1 && (
              <div className={styles.tip} role="note" aria-label="Scouting report">
                <strong>Scouting report: Wren.</strong> Hatoful Gambit: Wren's knights are Pigeons that hop; Margaret is the one on g8.
                Make-Believe: after round {FIRST_ANNOUNCE_ROUND}, Wren starts announcing Pretend Rules, each {bossAnnounceLead(run) === 1 ? 'one round' : `${bossAnnounceLead(run)} rounds`} before it starts.
                Phase 1 rules: {PRODIGY_PHASES[1].deck.map(id => PRETEND_RULES[id].name).join(', ')}. Later phases add {[...new Set([...PRODIGY_PHASES[2].deck, ...PRODIGY_PHASES[3].deck])].filter(id => !PRODIGY_PHASES[1].deck.includes(id)).map(id => PRETEND_RULES[id].name).join(', ')}.
              </div>
            )}
            {run.loadout.length > 0 && (
              <p className={styles.meta}>
                Loadout: {run.loadout.map(id => {
                  const quirk = quirkOf?.(id);
                  return quirk ? `${cardName(id)} (${quirk})` : cardName(id);
                }).join(', ')}
                {run.relics.length > 0 && <> · Relics: {run.relics.map(relicName).join(', ')}</>}
              </p>
            )}
          </div>
        );
      }

      case 'match': {
        const setup = storyMatchSetup(session, save.record!)!;
        const npc = setup.npc;
        const boss = setup.kind === 'boss';
        // The Reflection copies the cards Viktor brings (tower-4.md section 4).
        const opponentCards = setup.mirror ? matchOpponentCards(setup, picks) : setup.opponentCards;
        const limits = setup.input.limits;
        const input = setup.input;
        const viktor = setup.viktor;
        const rematch = pending.rematch;
        const options = loadoutOptions(picks, input);
        const problems = validateLoadoutPicks(picks, input);
        const left = loadoutPointsLeft(picks, limits, run.relics, input.costs);
        const visibleCards = opponentCards.filter(id => CARDS.has(id));
        return (
          <div className={styles.section}>
            <DealIn key={`${save.record?.actions.length ?? 0}:match`}>
            <h2 className={`${styles.h2} ${dealClass}`} style={dealStyle(0)}>
              {pending.node.type === 'tough' ? eliteName(pending.node, 'Tough Match') : boss ? 'Boss' : 'Match'}: {npc.name}
            </h2>
            <p className={`${styles.lede} ${dealClass}`} style={dealStyle(1)}>{npc.who}</p>
            <Tip show={tutorial && run.floor <= 1} id="loadout" />
            <Tip show={tutorial && pending.node.type === 'tough'} id="tough" />
            <Tip show={tutorial && boss} id="boss" />
            {tower >= 2 && !boss && (
              <p className={styles.meta}>
                You play <strong>{viktor === 'white' ? 'White' : 'Black'}</strong>{viktor === 'black' ? ': the opponent moves first.' : '.'}
              </p>
            )}
            {firstT2 && viktor === 'black' && <p className={styles.tip}>{TOWER_2_TIPS.black}</p>}
            {firstT2 && pending.node.content === REGINALD_ID && <p className={styles.tip}>{TOWER_2_TIPS.gatekeeper}</p>}
            {firstT3 && pending.node.content === HEDGE_PIGEON_ID && <p className={styles.tip}>{TOWER_2_TIPS.gatekeeper}</p>}
            {firstT4 && pending.node.content === REFLECTION_ID && <p className={styles.tip}>{TOWER_4_TIPS.reflection}</p>}
            {firstT4 && opponentCards.some(id => CARDS.get(id)?.category === 'D') && <p className={styles.tip}>{TOWER_4_TIPS.fogMatch}</p>}
            {boss && npc.id === 'npc:diplomat' && firstT4 && <p className={styles.tip}>{TOWER_4_TIPS.treaty}</p>}
            {firstT5 && run.floor <= 1 && <p className={styles.tip}>{TOWER_5_TIPS.start}</p>}
            {firstT5 && pending.node.content === OLD_FRIENDS && <p className={styles.tip}>{TOWER_5_TIPS.oldFriends}</p>}
            {firstT5 && pending.node.content === MAGNUS_ID && <p className={styles.tip}>{TOWER_2_TIPS.gatekeeper}</p>}
            {firstT5 && boss && npc.id === 'npc:flock' && <p className={styles.tip}>{TOWER_5_TIPS.boss}</p>}
            {pending.node.masked && <p className={styles.meta}><strong>Masked:</strong> a Masked node does not show on the map whether it is a Match, a Tough Match or an Event. A win pays {MASKED_FEATHERS} more Feathers.</p>}
            {setup.overgrown && (
              <p className={styles.meta}>
                <strong>Overgrown:</strong> this match adds {cardName(setup.overgrown)}. A win pays {overgrownFeathers(run)} more Feathers.
              </p>
            )}
            <p className={`${styles.meta} ${dealClass}`} style={dealStyle(2)}>
              {setup.mirror
                ? `${npc.short ?? npc.name} ${npc.plural ? 'bring' : 'brings'}: a copy of your owner cards (${visibleCards.map(cardName).join(', ') || 'none yet'}).`
                : opponentCardsLine(npc.short ?? npc.name, npc.plural === true, visibleCards, cardName)}{' '}{npc.gimmick}
            </p>
            {(setup.opponentRelics ?? []).map(id => {
              // A named opponent's fixed Quirk (modifier-upgrades.md section 4): shown before the match, like their cards.
              const quirk = getQuirk(id);
              const card = quirkCard(id);
              return quirk ? (
                <p key={id} className={styles.meta}>
                  <span className={styles.quirkTag}>Quirk</span> <strong>{quirk.name}</strong> on {card ? cardName(card) : 'a card'}: {quirk.text}
                </p>
              ) : null;
            })}
            {setup.houseRules.length > 0 && (
              <div className={styles.houseRules} aria-label="Enemy House Rules">
                <h3 className={styles.h3}>House Rules</h3>
                <ul className={styles.list}>
                  {setup.houseRules.map(id => {
                    const rule = houseRuleDef(id);
                    return rule ? (
                      <li key={id} className={styles.houseRule}>
                        <p className={styles.houseName}>
                          <ShopIcon id={id} size={24} className={styles.houseIcon} /> <strong>{rule.name}</strong> <span className={styles.houseLabel}>{HOUSE_RULE_LABEL}</span>
                        </p>
                        <p className={styles.meta}>{rule.rule}</p>
                        {rule.timed && <p className={styles.meta}>You see it coming: a chip under the board counts down, and the board marks what it acts on 1 round ahead.</p>}
                      </li>
                    ) : null;
                  })}
                </ul>
              </div>
            )}
            {setup.boons.filter(b => boonDef(b.id)?.slot === 'board').map(b => (
              <p key={b.id} className={styles.boonBanner} role="note">
                <strong>Board Boon:</strong> {boonDef(b.id)!.name}. {boonDef(b.id)!.rule}
              </p>
            ))}
            <button type="button" className={styles.ghost} onClick={() => {
              // After the Coach's hand-off, the Pigeon's first intro has his cameo line (tutorial-coach.md section 8).
              if (coachCameo && npc.id === 'npc:street-pigeon') {
                setScene(npc.intro.map(entry => (entry.id === 'street.3' ? { ...entry, text: COACH_CAMEO_LINE } : entry)));
                onCameoSeen?.();
              } else setScene(npc.intro.slice());
            }}>
              Hear {npc.name.split(',')[0]} out
            </button>
            {rematch && (
              <p className={styles.boonBanner} role="note">
                <strong>Stalemate. Rematch {rematch.count} of {STALEMATE_REMATCHES}.</strong> You bring the same cards. No Composure lost.
              </p>
            )}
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
                      disabled={option.locked || Boolean(rematch) || (!on && Boolean(option.blocker))}
                      onClick={() => setPicks(on ? picks.filter(p => p !== option.id) : [...picks, option.id])}
                    >
                      <CardLine id={option.id} strong={on || option.locked} extra={option.locked ? 'Always brought' : rematch ? (on ? 'Bringing again' : 'Not in the rematch') : on ? 'Bringing' : (option.blocker ?? undefined)} />
                    </button>
                    {/* A rematch keeps its Quirks, so they cannot be switched here. */}
                    <QuirkBadge cardId={option.id} menu={rematch ? null : quirkMenu?.(option.id) ?? null} onPick={onPickQuirk} />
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
                  npcName: npc.short ?? npc.name,
                  npcWho: npc.who,
                  bot: npc.bot,
                  ...(npc.depth ? { depth: npc.depth } : {}),
                  ...(npc.slip ? { slip: npc.slip } : {}),
                  playerCards: picks,
                  ...(input.costs ? { costs: input.costs } : {}),
                  ...(setup.viktorExtra.length ? { playerExtra: setup.viktorExtra } : {}),
                  opponentCards,
                  seed: pending.seed,
                  relics: matchRelicIds(run),
                  ...(setup.opponentRelics?.length ? { opponentRelics: setup.opponentRelics } : {}),
                  ...(setup.boons.length ? { boons: setup.boons } : {}),
                  // Napkins are on whenever the run has a hand, so the live match matches the server's replay.
                  ...(setup.napkins ? { napkins: (run.napkins ?? []).filter(id => ENGINE_NAPKINS.has(id)) } : {}),
                  boss,
                  tutorial: tutorial || firstT2 || firstT3 || firstT4 || firstT5,
                  unravelling: mad >= 51,
                  ...(boss && run.composure <= 1 ? { lastLife: true } : {}),
                  viktor,
                  tower,
                  run: { id: save.record!.id, at: save.record!.actions.length },
                  floor: pending.node.floor,
                  ...(save.record!.stalemateRematch !== undefined ? { stalemateRematch: { played: rematch?.count ?? 0, cap: STALEMATE_REMATCHES } } : {}),
                  ...(rematch ? { rematchKit: { trinkets: rematch.trinkets, quirks: rematch.quirks } } : {}),
                })
              }
            >
              Play {npc.name.split(',')[0]}
            </button>
            </DealIn>
          </div>
        );
      }

      case 'reward':
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>Pick a card</h2>
            <Tip show={tutorial} id="reward" />
            <DealIn key={offerKey}>
              <ul className={styles.list}>
                {pending.offer.map((id, i) => (
                  <li key={id} className={`${dealClass} ${confirm.classFor(id)}`} style={dealStyle(i)}>
                    <button type="button" {...cardHost(id, confirm.picked === id)} onClick={() => confirm.pick(id, () => actLatest.current({ t: 'reward', cardId: id }))}>
                      <CardLine id={id} />
                    </button>
                    <CardDetails id={id} />
                  </li>
                ))}
              </ul>
            </DealIn>
            <button type="button" className={styles.ghost} onClick={() => (confirm.busy ? confirm.flush() : act({ t: 'reward', cardId: null }))}>
              {pending.skipPays ? 'Skip for 8 Feathers' : 'Skip'}
            </button>
          </div>
        );

      case 'relic': {
        const full = Boolean(replaceFor ? !relicRoom(run, replaceFor) : run.relics.length >= 3);
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>Pick a relic</h2>
            <Tip show={tutorial} id="relic" />
            <DealIn key={offerKey}>
            <ul className={styles.list}>
              {pending.offer.map((id, i) => (
                <li key={id} className={`${dealClass} ${confirm.classFor(id)}`} style={dealStyle(i)}>
                  <button
                    type="button"
                    className={`${styles.option} ${replaceFor === id || confirm.picked === id ? styles.picked : ''}`}
                    onClick={() => {
                      // A confirm playing: this tap counts it at once (floorMotion.tsx), never starts another choice.
                      if (confirm.busy) return confirm.flush();
                      if (!relicRoom(run, id)) return setReplaceFor(id);
                      setReplaceFor(null);
                      confirm.pick(id, () => actLatest.current({ t: 'relic', relicId: id }));
                    }}
                  >
                    <span className={styles.cardText}>
                      <span className={styles.cardName}>{relicName(id)}</span>
                      <span className={styles.cardRule}>{relicRule(id)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            </DealIn>
            {full && replaceFor && (
              <>
                <h3 className={styles.h3}>You hold {run.relics.length} relics. Replace one:</h3>
                <div className={styles.row}>
                  {run.relics.map(id => (
                    <button key={id} type="button" className={styles.ghost} disabled={pouchHeld(run, id)} onClick={() => (confirm.busy ? confirm.flush() : act({ t: 'relic', relicId: replaceFor, replaceId: id }))}>
                      {relicName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button type="button" className={styles.ghost} onClick={() => (confirm.busy ? confirm.flush() : act({ t: 'relic', relicId: null }))}>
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
                // With the run's own costs and Tiers, as stepRun applies the choice.
                const status = withTiers(shownTiers, () => withCosts(shownCosts, () => choiceStatus(run, choice, implemented)));
                if (!status.visible) return null;
                const needsCurse = choice.effects.some(e => e.t === 'removeCurse') && run.loadout.filter(isCurse).length > 1;
                const needsCard = choice.effects.some(e => (e.t === 'sellCard' && (e.curses ? run.loadout.length : run.loadout.filter(id => !isCurse(id)).length) > 1) || e.t === 'swapCard');
                return (
                  <li key={choice.id}>
                    <button
                      type="button"
                      className={styles.option}
                      disabled={Boolean(status.blocker)}
                      onClick={() =>
                        needsCard
                          ? setSellPick(choice.id)
                          : needsCurse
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
            <h2 className={styles.h2}>{intro.shop.name}</h2>
            <p className={styles.direction}>{intro.shop.scene}</p>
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
              {pending.stock.packet && (
                <li>
                  <button type="button" className={styles.option} disabled={run.feathers < pending.stock.packet.price} onClick={() => act({ t: 'buyPacket' })}>
                    <span className={styles.cardText}>
                      <span className={styles.cardName}>
                        Seed Packet <span className={styles.cost}>· {pending.stock.packet.price} Feathers</span>
                      </span>
                      <span className={styles.cardRule}>A card from the Tower 3 pool. You see which one, and its cost, once it is yours.</span>
                    </span>
                  </button>
                </li>
              )}
              {pending.stock.relic && (
                <li>
                  <button
                    type="button"
                    className={styles.option}
                    disabled={run.feathers < pending.stock.relic.price || !relicRoom(run, pending.stock.relic.id)}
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
                  <span className={styles.cardName}>{intro.shop.composure} · {prices.composure} Feathers</span>
                </button>
              </li>
            </ul>
            {(pending.stock.boons?.length || pending.stock.napkins?.length) ? (
              <RoostShelf
                run={run}
                boons={pending.stock.boons ?? []}
                napkins={pending.stock.napkins ?? []}
                buyBoon={(boonId, target) => act({ t: 'boon', boonId, ...(target ? { target } : {}) })}
                buyNapkin={napkinId => act({ t: 'buyNapkin', napkinId })}
              />
            ) : null}
            {curses.length > 0 && (
              <>
                <h3 className={styles.h3}>Remove a curse ({curseRemovalPrice(run, run.curseDiscount ?? 0)} Feathers)</h3>
                <div className={styles.row}>
                  {curses.map(id => (
                    <button key={id} type="button" className={styles.ghost} disabled={run.feathers < curseRemovalPrice(run, run.curseDiscount ?? 0)} onClick={() => act({ t: 'removeCurse', cardId: id })}>
                      {cardName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {run.loadout.some(id => !isCurse(id)) && (
              <>
                <h3 className={styles.h3}>Sell a card ({sellPrice(run)} Feathers)</h3>
                <div className={styles.row}>
                  {run.loadout.filter(id => !isCurse(id)).map(id => (
                    <button key={id} type="button" className={styles.ghost} onClick={() => act({ t: 'sell', cardId: id })}>
                      {cardName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {prices.repair !== undefined && run.loadout.some(id => !isCurse(id)) && (
              <>
                <h3 className={styles.h3}>Repair a card ({prices.repair} Feathers): swap it for a random card of the same cost</h3>
                <div className={styles.row}>
                  {run.loadout.filter(id => !isCurse(id)).map(id => (
                    <button key={id} type="button" className={styles.ghost} disabled={run.feathers < prices.repair!} onClick={() => act({ t: 'repair', cardId: id })}>
                      {cardName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {prices.recoat !== undefined && run.loadout.some(id => !isCurse(id)) && (
              <>
                <h3 className={styles.h3}>Change of coat ({prices.recoat} Feathers): swap a card for a random one of the same category</h3>
                <div className={styles.row}>
                  {run.loadout.filter(id => !isCurse(id)).map(id => (
                    <button key={id} type="button" className={styles.ghost} disabled={run.feathers < prices.recoat! || !recoatOptions(run, id, new Set(save.record!.implemented)).length} onClick={() => act({ t: 'recoat', cardId: id })}>
                      {cardName(id)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {prices.invite !== undefined && (
              <>
                <h3 className={styles.h3}>Invite the Flock: gain {prices.invite} Feathers and a random curse (rating 1 to 3)</h3>
                <div className={styles.row}>
                  <button type="button" className={styles.ghost} onClick={() => act({ t: 'invite' })}>Invite the Flock</button>
                </div>
              </>
            )}
            <button type="button" className={styles.primary} onClick={() => { playClick(); act({ t: 'leave' }); }}>
              Leave {intro.shop.name.replace(/^The /, 'the ')}
            </button>
          </div>
        );
      }

      case 'cart':
        return (
          <div className={styles.section}>
            <BreadCartStrip
              run={run}
              boon={pending.boon}
              napkin={pending.napkin}
              buyBoon={(boonId, target) => act({ t: 'boon', boonId, ...(target ? { target } : {}) })}
              buyNapkin={napkinId => act({ t: 'buyNapkin', napkinId })}
              onDone={() => act({ t: 'leave' })}
            />
          </div>
        );

      case 'perch': {
        const labels = {
          recover: `Rest: recover ${run.relics.includes('nap-mat') ? 2 : 1} Composure${run.relics.includes('watering-can') ? ' and gain 15 Feathers' : ''}`,
          removeCurse: 'Remove 1 curse',
          scribble: 'Scribble: draw 3 Napkins, keep 1',
          scout: tower === 5 ? 'Scout: take a programme for the Sitting (the Flock, the blocs and their Motions)' : tower === 4 ? "Scout: read up on the Diplomat's cards and Treaties" : tower === 3 ? "Scout: read up on the Groundskeeper's cards and Seasons" : tower === 2 ? "Scout: read up on the Archivist's cards and Footnotes" : 'Scout: read up on Wren\'s cards and Pretend Rules',
        } as const;
        const twoPicks = run.relics.includes('grandfathers-key');
        // The Landing Perch, and on the longer map the second one the added floors bring (towers.ts addedFloors).
        const landing = (tower === 2 && run.floor === 6) || ((tower === 3 || tower === 4 || tower === 5) && run.floor === 7) || (run.longMap === true && tower !== 1 && run.floor === addedFloors(tower)[1]);
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>{landing ? 'The Landing' : 'The Perch'}</h2>
            <Tip show={tutorial} id="perch" />
            {firstT2 && landing && <p className={styles.tip}>{TOWER_2_TIPS.landing}</p>}
            {twoPicks && <p className={styles.meta}>Grandfather's Key: pick two different options.{perchFirst ? ` First pick: ${labels[perchFirst as keyof typeof labels]}.` : ''}</p>}
            <ul className={styles.list}>
              {perchOptions(run).map(option => (
                <li key={option.choice}>
                  <button
                    type="button"
                    className={`${styles.option} ${perchFirst === option.choice ? styles.picked : ''}`}
                    disabled={Boolean(option.blocker) || perchFirst === option.choice}
                    aria-pressed={twoPicks ? perchFirst === option.choice : undefined}
                    onClick={() => {
                      if (twoPicks && !perchFirst) return setPerchFirst(option.choice);
                      if (twoPicks && perchFirst) {
                        // Either pick removes a curse and there are several: Viktor picks which one.
                        if ((perchFirst === 'removeCurse' || option.choice === 'removeCurse') && run.loadout.filter(isCurse).length > 1) {
                          setPerchSecond(option.choice);
                          return setCursePick('perch');
                        }
                        return act({ t: 'perch', choice: perchFirst as typeof option.choice, second: option.choice });
                      }
                      return option.choice === 'removeCurse' && run.loadout.filter(isCurse).length > 1 ? setCursePick('perch') : act({ t: 'perch', choice: option.choice });
                    }}
                  >
                    <span className={styles.cardText}>
                      <span className={styles.cardName}>{labels[option.choice]}</span>
                      {option.blocker && <span className={styles.cardRule}>{option.blocker}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {twoPicks && perchFirst && (
              <button type="button" className={styles.ghost} onClick={() => act({ t: 'perch', choice: perchFirst as 'recover' | 'removeCurse' | 'scout' })}>
                Just the one
              </button>
            )}
          </div>
        );
      }

      case 'over': {
        const won = run.endReason === 'bossWon';
        const tokens = runPrestige(run, won && save.cleared.filter(t => t === run.tower).length === 1);
        const bossNode = session.map.floors[session.map.floors.length - 1][0];
        const wren = storyOpponent(session, bossNode, false)!;
        const ending = run.endReason === 'bossWon' ? wren.onLose : run.endReason === 'bossLost' ? wren.onWin : intro.runEnd;
        return (
          <div className={styles.section}>
            <div className={styles.overHead}>
              <CharacterAvatar id="viktor" size={56} />
              {run.endReason === 'bossWon' || run.endReason === 'bossLost' ? <CharacterAvatar id={wren.id} size={56} /> : null}
              <h2 className={styles.h2}>{won ? `Tower ${run.tower} cleared` : run.endReason === 'abandoned' ? 'Run abandoned' : 'The run is over'}</h2>
            </div>
            <Tip show={tutorial} id="over" />
            <ul className={styles.summary}>
              <li>Floors cleared: {run.floorsCleared}</li>
              <li>Tough Matches won: {run.toughWins}</li>
              {run.endReason === 'composure' && <li>Why it ended: no Composure left.</li>}
              {run.endReason === 'bossLost' && <li>Why it ended: {wren.short ?? wren.name} won the fight. A boss loss ends the run.</li>}
              <li>Composure left: {run.composure}</li>
              <li>Prestige Tokens earned: {tokens}{signedIn ? '' : ` (total ${save.prestige})`}</li>
            </ul>
            <div className={styles.row}>
              {/* The main action first, then the rest, the scene replay last (Story audit). */}
              <button type="button" className={styles.primary} disabled={starting} onClick={() => { playClick(); void startRun(run.tower); }}>
                New run
              </button>
              {run.tower === 1 && won && openTowers(save.cleared).includes(2) && (
                <button type="button" className={styles.primary} disabled={starting} onClick={() => { playClick(); void startRun(2); }}>
                  Climb Tower 2
                </button>
              )}
              {run.tower === 2 && won && openTowers(save.cleared).includes(3) && (
                <button type="button" className={styles.primary} disabled={starting} onClick={() => { playClick(); void startRun(3); }}>
                  Climb Tower 3
                </button>
              )}
              {run.tower === 3 && won && openTowers(save.cleared).includes(4) && (
                <button type="button" className={styles.primary} disabled={starting} onClick={() => { playClick(); void startRun(4); }}>
                  Climb Tower 4
                </button>
              )}
              {run.tower === 4 && won && openTowers(save.cleared).includes(5) && (
                <button type="button" className={styles.primary} disabled={starting} onClick={() => { playClick(); void startRun(5); }}>
                  Climb Tower 5
                </button>
              )}
              <button type="button" className={styles.ghost} onClick={() => { playClick(); openTree(); }}>
                Upgrades
              </button>
              <button type="button" className={styles.ghost} onClick={() => { playClick(); setShowHub(true); }}>
                Back to the towers
              </button>
              <button type="button" className={styles.ghost} onClick={() => setScene(visibleLines(ending, mad))}>
                Replay the last scene
              </button>
            </div>
          </div>
        );
      }
    }
  }

  return (
    <main className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.card}`}>
        {/* The gear sits in the panel's top row, so it never floats over the panel on a phone (#818). */}
        <div className={styles.topRow}>
          <BackButton className={styles.back} label="Menu" aria-label="Back to the menu" onClick={() => { playClick(); onBack(); }} />
          <SettingsGear inline />
        </div>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          {save.record && showRunBar ? `Tower ${tower}: ${towerSettings(tower).name}` : 'Story: the Grandmaster Towers'}
        </h1>
        <NewHere notices={newHere} note={newHere.length ? 'Rare Napkins can now turn up in the shop.' : undefined} />
        {header}
        {/* Not once the run is over: nothing in it can be played any more (Story audit). */}
        {hasShop && showRunBar && !scene && !showCredits && session && save.record && pending?.t !== 'over' && (
          <SatchelButton ref={satchelButton} count={run!.napkins!.length} onOpen={() => setSatchelOpen(true)} />
        )}
        {satchelOpen && session && save.record && (
          <Satchel
            session={session}
            record={save.record}
            cardName={cardName}
            onClose={() => {
              setSatchelOpen(false);
              satchelButton.current?.focus();
            }}
            // A play may change the screen or fail: close the sheet so the new screen or the error is seen.
            onAct={action => {
              setSatchelOpen(false);
              act(action);
            }}
          />
        )}
        {notice && (
          <p className={styles.tip} role="status">
            {notice}
          </p>
        )}
        {openElsewhere && (
          <div className={`${styles.tip} ${styles.elsewhere}`} role="alert">
            <p>This match is open in another tab. Finish or leave it there, then try again.</p>
            {onRetry && (
              <button type="button" className={styles.ghost} onClick={onRetry}>
                Try again
              </button>
            )}
          </div>
        )}
        {accountNote && showRunBar && (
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
        {abandonNote && run && pending && pending.t !== 'over' && !scene && (
          <p className={styles.error} role="alert">
            {abandonNote}
          </p>
        )}
        {run && pending && pending.t !== 'over' && !scene && (
          <button
            ref={abandonButton}
            type="button"
            className={styles.abandon}
            onClick={async () => {
              // A pick still confirming (floorMotion.tsx) counts first; abandoning is a tap after that.
              if (confirm.busy) {
                confirm.flush();
                return;
              }
              // Another tab playing this run's match would lose it: say so here, by the button (BUGS.md, known limits).
              setAbandonNote(null);
              if (await storyMatchElsewhere()) {
                setAbandonNote(ABANDON_ELSEWHERE);
                return;
              }
              playClick();
              setAskAbandon(true);
            }}
          >
            Abandon run
          </button>
        )}
        {run && pending && pending.t !== 'over' && !scene && askAbandon && (
          <div className={styles.confirmBox} role="group" aria-labelledby="abandon-ask">
            <p id="abandon-ask" className={styles.confirmText}>
              Abandon this run? You keep Prestige for the floors cleared.
            </p>
            <div className={styles.row}>
              <button
                type="button"
                className={styles.primary}
                autoFocus
                onClick={() => {
                  playClick();
                  setAskAbandon(false);
                  abandonButton.current?.focus();
                }}
              >
                Keep playing
              </button>
              <button
                type="button"
                className={styles.ghost}
                onClick={async () => {
                  playClick();
                  setAskAbandon(false);
                  // A pick tapped while the question was open counts first.
                  if (confirm.busy) {
                    confirm.flush();
                    return;
                  }
                  // The other tab may have started the match while the question was open.
                  if (await storyMatchElsewhere()) {
                    setAbandonNote(ABANDON_ELSEWHERE);
                    return;
                  }
                  act({ t: 'abandon' });
                }}
              >
                Abandon run
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

