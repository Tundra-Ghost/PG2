import { Search, X } from 'lucide-react';
import { DraftEffects } from '../ModifierEffects/ModifierEffects';
import { RadioGroup } from '../../a11y/radioGroup';
import { useModalSheet } from '../../a11y/useModalSheet';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { motionScale } from '../../settings';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import {
  ALL_MODIFIERS,
  CATEGORY_COLORS,
  CATEGORY_NAMES,
  type ModifierCard,
  type ModifierCategory,
} from '@pigeon-chess/game-core';
import { modifierRegistry, seededRandom } from '@pigeon-chess/game-core';
import { getModifierSummary, getQuirk, isSharedDraftModifier, twoVsOneBlocker } from '@pigeon-chess/game-core';
import { playCardDeal, playCardFlip, playClick } from '../../sound';
import { useFavoriteModifiers } from '../../favorites';
import { readProgression } from '../../progression';
import { loadProfile } from '../../profile';
import { masteryLevel } from '../../gameCoreLite';
import { Picker } from '../ParkUI/Picker';
import { DRAFT_SORTS, masteryFor, removalBreaksBudget, readDraftSort, rankedDraftCards, rankedOutNote, searchHitsRankedOut, visibleDraftCards, recentCardIds, sortDraftCards, writeDraftSort, type DraftSort } from './draftSort';
import { opponentDraftStatus } from '../../online/draftView';
import type { DraftSnapshot } from '../../savedBotGames';
import styles from './DraftScreen.module.css';
import PrototypeRules from '../PrototypeRules/PrototypeRules';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import { ModCardFace, ModRulesHead, catStyle, modCardClass } from '../ModCard/ModCard';
import PointsMeter from './PointsMeter';
import { useJustRemoved, useRisingPulse, useTick } from './draftMotion';
import { noteAddsDetail, pickNote, pointsLeftText, shortNote } from './draftNotes';
import { DraftSide } from './DraftSide';
import { warmMatchBoard } from '../PhaserBoard/warmBoard';
import { getCurseLabel, getTierLabel } from '../../modifiers/presentation';
import { BackButton } from '../ParkUI/ParkUI';
import {
  BUDGET,
  MAX_COUNT,
  MAX_PER_CATEGORY,
  getSelectedCards,
  getValidOptions,
  pickBlocker,
  RANKED_BANNED,
  pickRandomCard,
  runRandomDraft,
} from './draftRules';


type DraftTurn = 'player' | 'opponent' | 'done';

/** An online draft: the server owns the picks, this screen only shows and sends them. */
export interface OnlineDraftControls {
  myPicks: string[];
  theirPicks: string[];
  turn: DraftTurn;
  /** This side has stopped picking. */
  iAmDone: boolean;
  theyAreDone: boolean;
  /** The server picks at random on this side's turns. */
  iAmRandom: boolean;
  theyAreRandom: boolean;
  /** A Ranked room: cards kept out of Ranked are not offered. */
  ranked?: boolean;
  onPick: (modifierId: string) => void;
  onFinish: () => void;
  onRandom: () => void;
  opponent: { avatar: string | null; rating: number | null; away: boolean };
}

/** 2v1: the same draft screen with three seats. Passed with `online` (whose "them" is the bot). */
export interface TeamDraftExtras {
  /** Your seat: the 2v1 card list and caps are worked out for it. */
  seat: 'A' | 'B';
  /** Cards this seat may draft, ignoring whose turn it is. */
  allowed: readonly string[];
  /** Who is picking now, for the turn line ("Sam is picking"). Null when it is you or the draft is over. */
  pickerName: string | null;
  /** Your friend's side. */
  partner: { name: string; picks: string[]; status: string; active: boolean };
  /** The bot's side: its status and its bigger limits. */
  bot: { status: string; budget: number; max: number };
  /** The pick order, said once under the rules. */
  orderNote: string;
  /** Cards held back in 2v1, shown under the rules. */
  heldNote?: ReactNode;
}


interface DraftScreenProps {
  /** `random`: the player's picks came from the Random draft. */
  onStartMatch?: (playerSelectedIds: string[], opponentSelectedIds: string[], draft: { random: boolean }) => void;
  onBack: () => void;
  opponentName?: string;
  opponentModifierIds?: string[];
  online?: OnlineDraftControls;
  /** Docked full width just above the bottom bar (sticky at the bottom on desktop), e.g. Leave unrated. */
  banner?: ReactNode;
  /** 2v1 (with `online`): a third seat and the 2v1 card list. */
  team?: TeamDraftExtras;
  /** VS Bots practice (GDD): no limits, and you pick for both sides. */
  practice?: boolean;
  /** A saved bot draft to pick up where it was left. Read once, when the screen opens. */
  saved?: DraftSnapshot;
  /** Bot drafts: called after every change so the draft can be saved. */
  onDraftChange?: (snapshot: DraftSnapshot) => void;
  /** The signed-in account's username, or null for a guest. Keys the saved sort and Mastery. */
  account?: string | null;
  /** Your name and pigeon, for your side of the draft. */
  playerName?: string;
  playerAvatar?: string | null;
  /** A bot's portrait. Online drafts send the opponent's pigeon in `online.opponent`. */
  opponentAvatar?: string | null;
  /**
   * Quirks by card for each side, where Quirks are on in this game (modifier-upgrades.md 6.2).
   * Player: the Quirk each card would bring. Opponent: the Quirks on their picks.
   */
  quirks?: { player?: Record<string, string>; opponent?: Record<string, string> };
}

/** A seeded source that counts its draws, so a saved draft resumes the same sequence. */
function countedRandom(seed: number, draws: number) {
  const next = seededRandom(seed);
  for (let i = 0; i < draws; i++) next();
  const source = { seed, draws, random: () => 0 };
  source.random = () => {
    source.draws += 1;
    return next();
  };
  return source;
}

type CategoryFilter = 'ALL' | ModifierCategory;

const NO_IDS: string[] = [];

const CATEGORY_FILTERS: { key: CategoryFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'A', label: 'Board' },
  { key: 'B', label: 'Cursed' },
  { key: 'C', label: 'Abilities' },
  { key: 'D', label: 'Fog' },
  { key: 'E', label: 'Army' },
];

function StarIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z"
        fill={on ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CursePips({ level }: { level: 0 | 1 | 2 | 3 }) {
  return (
    <span className={styles.cursePips} aria-label={`Curse level ${level}`}>
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className={`${styles.pip} ${i < level ? styles.pipFilled : styles.pipEmpty}`}
        />
      ))}
    </span>
  );
}

export default function DraftScreen({
  onStartMatch,
  onBack,
  opponentName = 'Opponent',
  opponentModifierIds = [],
  online,
  team,
  practice = false,
  saved,
  onDraftChange,
  account = null,
  playerName = 'You',
  playerAvatar = null,
  opponentAvatar = null,
  quirks,
  banner,
}: DraftScreenProps) {
  const [localPlayerIds, setPlayerSelectedIds] = useState<string[]>(() => saved?.playerIds ?? []);
  const [localBotIds, setBotSelectedIds] = useState<string[]>(() => saved?.botIds ?? opponentModifierIds);
  // One seeded source per draft, so bot picks and the random draft are replayable.
  const [randomSource] = useState(() => countedRandom(saved?.seed ?? Date.now() | 0, saved?.draws ?? 0));
  const draftRandom = randomSource.random;
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('ALL');
  const [hideUnavailable, setHideUnavailable] = useState(true);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  /** Off by default: cards this side can't pay for stay out of the grid until points free up. */
  const [showUnaffordable, setShowUnaffordable] = useState(false);
  const { favorites, toggle: toggleFavorite } = useFavoriteModifiers();
  // Sort by the stars as they were when the list was last set up, so a card
  // doesn't jump away from the finger the moment its star is tapped.
  const [sortedFavorites, setSortedFavorites] = useState(favorites);
  /** The sort is remembered per player: the signed-in account, or this browser's guest. */
  const [sort, setSortState] = useState<DraftSort>(() => readDraftSort(account));
  const setSort = (next: DraftSort) => {
    setSortState(next);
    writeDraftSort(account, next);
  };
  // Mastery and recent matches, read once when the screen opens.
  const [sortData] = useState(() => ({
    mastery: masteryFor(readProgression(), account, masteryLevel),
    recent: recentCardIds(loadProfile()?.matchHistory ?? []),
  }));
  const [localTurn, setDraftTurn] = useState<DraftTurn>(() => saved?.turn ?? 'player');
  const playerSelectedIds = online ? online.myPicks : localPlayerIds;
  const botSelectedIds = online ? online.theirPicks : localBotIds;
  const draftTurn = online ? online.turn : practice ? 'player' : localTurn;
  /** Practice only: whose draft a pick goes into. */
  const [practiceSide, setPracticeSide] = useState<'player' | 'opponent'>('player');
  const forBot = practice && practiceSide === 'opponent';
  const sideIds = forBot ? botSelectedIds : playerSelectedIds;
  const otherSideIds = forBot ? playerSelectedIds : botSelectedIds;
  const ranked = online?.ranked === true;
  // The capture streak is on in every drafted game but Practice and Ranked.
  const streakOn = !practice && !ranked;
  const ruleOptions = { unlimited: practice, online: !!online, ranked, streakOn };

  /** Why this side can't take this card, ignoring whose turn it is. */
  const partnerIds = team?.partner.picks ?? NO_IDS;
  const blockerFor = (card: ModifierCard) => {
    if (team) {
      if (team.allowed.includes(card.id)) return null;
      if (isSharedDraftModifier(card.id) && partnerIds.includes(card.id)) return `${team.partner.name} has it.`;
      const holder = isSharedDraftModifier(card.id) && otherSideIds.includes(card.id) ? opponentName : 'Another player';
      return pickBlocker(card, sideIds, [...otherSideIds, ...partnerIds], implementedIds, holder, {
        ...ruleOptions, online: true, twoVsOneSeat: team.seat, opponentIds: otherSideIds,
      }) ?? 'Not open right now.';
    }
    return pickBlocker(card, sideIds, otherSideIds, implementedIds, forBot ? 'You' : opponentName, ruleOptions);
  };
  /** Set by the random draft. The picks cannot be changed afterwards. */
  const [randomLocked, setRandomLocked] = useState(() => saved?.randomLocked ?? false);
  const implementedIds = useMemo(() => new Set(modifierRegistry.getAll().map(mod => mod.id)), []);

  // The match board loads while the player drafts, so Start match opens on a full board (#967).
  useEffect(() => warmMatchBoard(), []);

  // Report each change of a bot draft so a reload does not lose it.
  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;
  useEffect(() => {
    if (online) return;
    onDraftChangeRef.current?.({
      playerIds: localPlayerIds,
      botIds: localBotIds,
      turn: localTurn,
      randomLocked,
      seed: randomSource.seed,
      draws: randomSource.draws,
    });
  }, [online, localPlayerIds, localBotIds, localTurn, randomLocked, randomSource]);

  const playerSelected = useMemo(() => getSelectedCards(playerSelectedIds), [playerSelectedIds]);
  const botSelected = useMemo(() => getSelectedCards(botSelectedIds), [botSelectedIds]);
  const partnerSelected = useMemo(() => getSelectedCards(team?.partner.picks ?? NO_IDS), [team?.partner.picks]);

  const playerTotalCost = useMemo(
    () => playerSelected.reduce((sum, card) => sum + card.cost, 0),
    [playerSelected],
  );

  const playerValidOptions = useMemo(
    () => getValidOptions(playerSelectedIds, botSelectedIds, implementedIds, { online: !!online, ranked, streakOn }),
    [playerSelectedIds, botSelectedIds, implementedIds, !!online, ranked, streakOn],
  );
  const botValidOptions = useMemo(
    () => getValidOptions(botSelectedIds, playerSelectedIds, implementedIds, { online: !!online, forBot: !online, ranked, streakOn }),
    [botSelectedIds, playerSelectedIds, implementedIds, !!online, ranked, streakOn],
  );
  const draftFinished = draftTurn === 'done';
  /** Random is only offered before anyone has picked, even if picks were later taken back. */
  const draftUntouched = playerSelectedIds.length === 0 && localBotIds.length === opponentModifierIds.length;

  useEffect(() => {
    if (online || practice || draftTurn !== 'opponent') return;

    const timer = setTimeout(() => {
      const botPick = pickRandomCard(botValidOptions, draftRandom);
      const nextBotIds = botPick ? [...botSelectedIds, botPick.id] : botSelectedIds;
      if (botPick) {
        setBotSelectedIds(nextBotIds);
      }

      const nextPlayerOptions = getValidOptions(playerSelectedIds, nextBotIds, implementedIds, { streakOn });
      const nextBotOptions = getValidOptions(nextBotIds, playerSelectedIds, implementedIds, { forBot: true, streakOn });

      if (nextPlayerOptions.length === 0 && nextBotOptions.length === 0) {
        setDraftTurn('done');
      } else {
        setDraftTurn('player');
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [online, practice, draftTurn, botValidOptions, botSelectedIds, implementedIds, playerSelectedIds]);

  useEffect(() => {
    if (online || practice || draftTurn !== 'player') return;
    if (playerValidOptions.length > 0) return;

    if (botValidOptions.length > 0) {
      setDraftTurn('opponent');
    } else {
      setDraftTurn('done');
    }
  }, [online, practice, draftTurn, playerValidOptions, botValidOptions]);

  /** Points the drafting side has left. Practice has no budget. */
  const sideRemaining = BUDGET - getSelectedCards(sideIds).reduce((sum, card) => sum + card.cost, 0);
  const hideUnaffordable = !practice && !showUnaffordable;
  const { cards: filtered, hiddenUnaffordable } = useMemo(() => {
    let list = ALL_MODIFIERS;
    if (hideUnavailable) {
      list = list.filter(card => implementedIds.has(card.id));
    }
    if (ranked) {
      list = rankedDraftCards(list, { banned: RANKED_BANNED, held: [...sideIds, ...otherSideIds, ...partnerIds] });
    }
    // 2v1 shows only its own card list (and anything already picked), not every card.
    if (team) {
      list = list.filter(card => !twoVsOneBlocker(card.id, team.seat) || sideIds.includes(card.id) || otherSideIds.includes(card.id) || partnerIds.includes(card.id));
    }
    if (activeCategory !== 'ALL') {
      list = list.filter(card => card.category === activeCategory);
    }
    if (query.trim()) {
      const needle = query.toLowerCase();
      list = list.filter(
        card =>
          card.name.toLowerCase().includes(needle) ||
          (card.subtitle?.toLowerCase().includes(needle) ?? false) ||
          card.id.toLowerCase().includes(needle) ||
          card.typeLine.toLowerCase().includes(needle),
      );
    }
    if (favoritesOnly) {
      list = list.filter(card => favorites.includes(card.id));
    }
    const shown = visibleDraftCards(list, { picked: sideIds, remaining: sideRemaining, hide: hideUnaffordable });
    return {
      cards: sortDraftCards(shown.cards, sort, { favorites: sortedFavorites, ...sortData }),
      hiddenUnaffordable: shown.hidden,
    };
  }, [activeCategory, hideUnavailable, implementedIds, query, favoritesOnly, favorites, sortedFavorites, sort, sortData, hideUnaffordable, sideIds, sideRemaining, team?.seat, otherSideIds, partnerIds, ranked]);
  const rankedOut = useMemo(
    () => (ranked ? rankedOutNote(ALL_MODIFIERS, { banned: RANKED_BANNED, implemented: implementedIds, held: [...sideIds, ...otherSideIds, ...partnerIds] }) : null),
    [ranked, implementedIds, sideIds, otherSideIds, partnerIds],
  );


  function isCardSelectable(card: ModifierCard): boolean {
    if (draftTurn !== 'player') return false;
    if (practice || team) return blockerFor(card) === null && !playerSelectedIds.includes(card.id);
    return playerValidOptions.some(option => option.id === card.id);
  }

  function handlePlayerPick(card: ModifierCard) {
    if (!isCardSelectable(card)) return;
    if (online) {
      online.onPick(card.id);
      return;
    }
    if (practice) {
      if (forBot) setBotSelectedIds(ids => [...ids, card.id]);
      else setPlayerSelectedIds(ids => [...ids, card.id]);
      return;
    }

    const nextPlayerIds = [...playerSelectedIds, card.id];
    const nextBotOptions = getValidOptions(botSelectedIds, nextPlayerIds, implementedIds, { forBot: true, streakOn });
    setPlayerSelectedIds(nextPlayerIds);

    if (nextBotOptions.length === 0) {
      const nextPlayerOptions = getValidOptions(nextPlayerIds, botSelectedIds, implementedIds, { streakOn });
      setDraftTurn(nextPlayerOptions.length === 0 ? 'done' : 'player');
      return;
    }

    setDraftTurn('opponent');
  }

  function handleRandomDraft() {
    if (draftTurn !== 'player' || !draftUntouched) return;
    playClick();
    const result = runRandomDraft(playerSelectedIds, botSelectedIds, implementedIds, draftRandom, { streakOn });
    setPlayerSelectedIds(result.playerIds);
    setBotSelectedIds(result.botIds);
    setRandomLocked(true);
    setDraftTurn('done');
  }

  function handleFinishDraft() {
    playClick();
    if (online) online.onFinish();
    else onStartMatch?.(playerSelectedIds, botSelectedIds, { random: randomLocked });
  }

  const [detailId, setDetailId] = useState<string | null>(null);
  // The first cards deal in like a hand once, when the screen opens. CSS skips it under Reduce Motion.
  const [dealing, setDealing] = useState(true);
  // Cards picked in the last moment flip once; a filter change does not flip them again.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const seenPicks = useRef<Set<string> | null>(null);
  const allPicksKey = [...playerSelectedIds, ...botSelectedIds, ...partnerIds].join(',');
  /** One-tap picks: the card and time of the last one, so a fast double tap can't pick then
   *  remove (practice), and an online pick isn't sent twice while the server answers. */
  const quickLock = useRef<{ id: string; at: number } | null>(null);
  const pendingPick = useRef(false);
  useEffect(() => {
    pendingPick.current = false;
  }, [allPicksKey, draftTurn]);
  useEffect(() => {
    const now = allPicksKey ? allPicksKey.split(',') : [];
    const seen = seenPicks.current;
    seenPicks.current = new Set(now);
    if (!seen) return;
    const added = now.filter(id => !seen.has(id));
    if (added.length === 0) return;
    playCardFlip();
    setFresh(new Set(added));
    const timer = setTimeout(() => setFresh(new Set()), 400 * motionScale());
    return () => clearTimeout(timer);
  }, [allPicksKey]);
  useEffect(() => {
    playCardDeal();
    const timer = setTimeout(() => setDealing(false), 900 * motionScale());
    return () => clearTimeout(timer);
  }, []);
  // The draft's small beats (draftMotion.ts): your unpicked card settles back down, the picks
  // count ticks, and Start match pulses once when your draft is full.
  const unpicked = useJustRemoved(playerSelectedIds);
  const picksTick = useTick(playerSelected.length);
  const draftFull = !practice && (playerSelected.length >= MAX_COUNT || BUDGET - playerTotalCost <= 0);
  const startPulse = useRisingPulse(draftFull);
  /** Phones: the draft sheet, open on one side's tab. */
  const [summaryOpen, setSummaryOpen] = useState<null | 'you' | 'them' | 'partner'>(null);
  const detailCard = detailId ? ALL_MODIFIERS.find(card => card.id === detailId) ?? null : null;
  // Keyboard (#893): focus moves into each sheet, Escape closes it, Tab stays inside, and focus returns to what opened it.
  const summarySheet = useModalSheet(summaryOpen !== null, () => setSummaryOpen(null));
  const detailSheet = useModalSheet(detailCard !== null, () => setDetailId(null));
  /** Who picks now when it is not you: the opponent, or in 2v1 the bot or your friend. */
  const pickerName = team?.pickerName ?? opponentName;
  const turnLabel = practice
    ? 'Practice · no limits'
    : online?.iAmRandom && !online.iAmDone ? 'Random picks for you'
    : draftTurn === 'player' ? 'Your pick' : draftTurn === 'opponent' ? `${pickerName} is picking…` : 'Draft complete';

  function pickFromDetail(card: ModifierCard) {
    playClick();
    handlePlayerPick(card);
    setDetailId(null);
  }

  /** The card list, for Skip to cards. */
  const gridRef = useRef<HTMLElement>(null);
  /** Each card is one Tab stop. Arrow keys move between the card, its Favorite star and its Draft button. */
  function moveInCard(event: KeyboardEvent<HTMLDivElement>) {
    // Alt+Left and the like stay the browser's (Back, Forward).
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>('button')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const next = buttons[at + step];
    // At either end the key does what it did before (the phone grid scrolls sideways).
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  /** The one-tap Draft button under each card. It calls the same pick as the details sheet.
   *  It is reached with the arrow keys from its card. When it can't be used it stays reachable
   *  (aria-disabled) and says why underneath. */
  function quickPick(card: ModifierCard) {
    const own = sideIds.includes(card.id);
    const reason = own ? null : blockerFor(card);
    const waiting = !own && !reason && !isCardSelectable(card);
    const noteId = `quick-${card.id}`;
    const justPicked = () => quickLock.current?.id === card.id && Date.now() - quickLock.current.at < 500;
    if (own && practice) {
      return (
        <div className={styles.quick}>
          <button className={`${styles.quickBtn} ${styles.quickOn}`} tabIndex={-1} onClick={() => {
              if (!justPicked()) removeFromPractice(card);
            }}
            aria-label={`Remove ${card.name} from ${forBot ? `${opponentName}'s` : 'your'} draft`}
          >
            Drafted ✓ · Remove
          </button>
        </div>
      );
    }
    if (own) {
      return (
        <div className={styles.quick}>
          <button className={`${styles.quickBtn} ${styles.quickOn}`} tabIndex={-1} aria-disabled="true" aria-label={`${card.name} is drafted`}>
            Drafted ✓
          </button>
        </div>
      );
    }
    // The offline bot answers in under half a second: no note for that, just a short pause.
    const botMoment = waiting && !online && !practice && draftTurn === 'opponent';
    // Over budget: say how many points short, so the player knows what to drop (draftNotes.ts).
    const note = pickNote(reason, card.cost, sideRemaining) ?? (waiting && !botMoment
      ? online?.iAmDone ? 'Your draft is done.' : draftFinished ? 'The draft is over.' : `Wait for ${pickerName}.`
      : null);
    const blocked = note !== null || botMoment;
    // The line under the button only shows when it says more than the button does.
    const showNote = note !== null && noteAddsDetail(note);
    const label = forBot ? 'Give' : 'Draft';
    return (
      <div className={styles.quick}>
        <button
          className={`${styles.quickBtn} ${note ? styles.quickBlocked : ''}`}
          tabIndex={-1}
          aria-disabled={blocked ? 'true' : undefined}
          aria-label={note ? `${label} ${card.name}: ${shortNote(note)}` : `${label} ${card.name}`}
          aria-describedby={showNote ? noteId : undefined}
          onClick={() => {
            if (blocked || justPicked() || (online && pendingPick.current)) return;
            quickLock.current = { id: card.id, at: Date.now() };
            if (online) {
              pendingPick.current = true;
              // If the server turns the pick down, the button frees itself again.
              setTimeout(() => { pendingPick.current = false; }, 3000);
            }
            pickFromDetail(card);
          }}
        >
          {/* Blocked: the button itself says why in a few words; the full reason stays underneath. */}
          {note ? shortNote(note) : `+ ${label}`}
        </button>
        {showNote && <span id={noteId} className={styles.quickNote}>{note}</span>}
      </div>
    );
  }

  /** Who may take a pick back: both sides in practice; you in a bot draft until Random locks it
   *  or while the bot answers. Online picks are the server's, so never there. */
  function canRemove(side: 'player' | 'opponent'): boolean {
    if (practice) return true;
    return !online && !randomLocked && side === 'player';
  }

  /** Why this pick can't be taken back right now, or null. The button stays in place either way. */
  function removeBlocker(card: ModifierCard, side: 'player' | 'opponent'): string | null {
    if (practice) return null;
    if (draftTurn === 'opponent') return `Wait for ${opponentName}.`;
    const picks = side === 'player' ? playerSelected : botSelected;
    if (removalBreaksBudget(picks, card.id, BUDGET)) return 'Your other picks would go over budget.';
    return null;
  }

  function removePick(card: ModifierCard, side: 'player' | 'opponent') {
    if (!canRemove(side) || removeBlocker(card, side)) return;
    playClick();
    if (side === 'opponent') setBotSelectedIds(ids => ids.filter(id => id !== card.id));
    else setPlayerSelectedIds(ids => ids.filter(id => id !== card.id));
    // A bot draft that had ended opens again: the freed points can buy something.
    if (!practice) setDraftTurn('player');
    setDetailId(null);
  }

  function removeFromPractice(card: ModifierCard) {
    removePick(card, forBot ? 'opponent' : 'player');
  }

  // Online Random: the first tap arms it for a few seconds, the second sends it once.
  const [randomArmed, setRandomArmed] = useState(false);
  const [randomSent, setRandomSent] = useState(false);
  useEffect(() => {
    if (!randomArmed) return;
    const timer = setTimeout(() => setRandomArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [randomArmed]);

  const actions = online ? (
    online.iAmDone ? (
      <span className={styles.waitNote}>{team ? 'Waiting for the others to finish.' : `Waiting for ${opponentName} to finish.`}</span>
    ) : (
      <>
        {!team && !online.iAmRandom && !randomSent && (
          <button
            className={styles.secondaryBtn}
            onClick={() => {
              playClick();
              // Random cannot be undone, so the first tap only asks.
              if (!randomArmed) {
                setRandomArmed(true);
                return;
              }
              setRandomSent(true);
              online.onRandom();
            }}
            aria-label={randomArmed ? 'Tap again: random picks for the rest of your draft. This cannot be undone.' : 'Random picks for the rest of your draft'}
          >
            {randomArmed ? 'Sure? Tap again' : 'Random'}
          </button>
        )}
        <button
          className={styles.primaryBtn}
          onClick={handleFinishDraft}
          title={team ? 'Stop drafting. The others can keep picking.' : `Stop drafting. ${opponentName} can keep picking.`}
        >
          Done picking
        </button>
      </>
    )
  ) : practice ? (
    <button className={styles.primaryBtn} onClick={handleFinishDraft}>
      Start match
    </button>
  ) : (
    <>
      {!draftFinished && draftUntouched && (
        <button
          className={styles.secondaryBtn}
          onClick={handleRandomDraft}
          disabled={draftTurn !== 'player'}
          title="Both sides get random picks. You cannot change them."
        >
          Random
        </button>
      )}
      <button className={`${styles.primaryBtn} ${startPulse ? styles.startPulse : ''}`} onClick={handleFinishDraft}>
        Start match
      </button>
    </>
  );

  /** A picked card, tapped in either draft list: its rules open over everything else. */
  function openPicked(card: ModifierCard, side: 'player' | 'opponent') {
    // sfx-list: opening a card's details is a card flip.
    playCardFlip();
    // Practice: the sheet acts for the side whose list the card came from.
    if (practice) setPracticeSide(side);
    setSummaryOpen(null);
    setDetailId(card.id);
  }

  const youStatus = practice
    ? practiceSide === 'player' ? 'Drafting for you' : undefined
    : randomLocked ? 'Random draft'
    : online?.iAmDone ? 'Ready'
    : draftTurn === 'player' ? 'Your pick' : draftFinished ? 'Done' : 'Waiting';
  const themStatus = team
    ? team.bot.status
    : online
    ? opponentDraftStatus(online)
    : practice
      ? practiceSide === 'opponent' ? `Drafting for ${opponentName}` : undefined
      : draftTurn === 'opponent' ? 'Picking' : draftFinished ? 'Ready' : 'Waiting';
  const themAvatar = online ? online.opponent.avatar : opponentAvatar;
  const themRating = online?.opponent.rating ?? null;
  const limits = practice ? {} : { budget: BUDGET, max: MAX_COUNT };
  const rulesNote = (
    <>
    <p className={styles.rules}>
      {practice
        ? 'Practice: no budget, count or category limits. Shared effects can still only be claimed once.'
        : team
        ? `${MAX_COUNT} modifiers max · ${MAX_PER_CATEGORY} per category · ${BUDGET} pt budget. ${team.orderNote}`
        : `${MAX_COUNT} modifiers max · ${MAX_PER_CATEGORY} per category · ${BUDGET} pt budget. Shared effects can only be
      claimed once; owned effects can be drafted by both sides.`}
    </p>
    {team?.heldNote && (
      <details className={`${styles.rules} ${styles.held}`}>
        <summary>Cards held back in 2v1</summary>
        {team.heldNote}
      </details>
    )}
    </>
  );

  const youSide = (extra?: ReactNode) => (
    <DraftSide
      who="you"
      name={playerName}
      avatar={playerAvatar}
      cards={playerSelected}
      {...limits}
      status={youStatus}
      active={practice ? practiceSide === 'player' : draftTurn === 'player' && !online?.iAmDone}
      empty="Nothing yet. Tap a modifier to read it, then draft it."
      quirks={quirks?.player}
      onOpen={card => openPicked(card, 'player')}
      onRemove={canRemove('player') ? card => removePick(card, 'player') : undefined}
      removeBlocker={card => removeBlocker(card, 'player')}
    >
      {extra}
    </DraftSide>
  );
  const themSide = (
    <DraftSide
      who="them"
      name={themRating !== null ? `${opponentName} · ${themRating}` : opponentName}
      avatar={themAvatar}
      cards={botSelected}
      {...(team ? { budget: team.bot.budget, max: team.bot.max } : limits)}
      status={themStatus}
      badge={online?.theyAreRandom ? 'Random' : undefined}
      active={practice ? practiceSide === 'opponent' : team ? draftTurn === 'opponent' && !team.partner.active : draftTurn === 'opponent'}
      empty={practice ? `Switch to ${opponentName} above to give it modifiers.` : `${opponentName} has not picked yet.`}
      quirks={quirks?.opponent}
      onOpen={card => openPicked(card, 'opponent')}
      onRemove={canRemove('opponent') ? card => removePick(card, 'opponent') : undefined}
      removeBlocker={card => removeBlocker(card, 'opponent')}
    />
  );

  const partnerSide = team && (
    <DraftSide
      who="them"
      name={team.partner.name}
      avatar={null}
      badge="Friend"
      cards={partnerSelected}
      budget={BUDGET}
      max={MAX_COUNT}
      status={team.partner.status}
      active={team.partner.active}
      empty={`${team.partner.name} has not picked yet.`}
      onOpen={card => openPicked(card, 'opponent')}
    />
  );

  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <DraftEffects cards={[...playerSelected, ...botSelected, ...partnerSelected]} />
      <header className={styles.topBar} data-practice={practice || undefined}>
        <div className={styles.topRow}>
          <BackButton
            className={styles.backBtn}
            label={online ? 'Leave' : 'Back'}
            onClick={() => {
              playClick();
              onBack();
            }}
            aria-label={online ? 'Leave the room' : 'Back to bot select'}
          />
          <div className={styles.titleBlock}>
            <h1 className={styles.heading}>Draft modifiers</h1>
            <span className={styles.total} role="status">{filtered.length} cards</span>
            <span className={`${styles.turn} ${draftTurn === 'player' ? styles.turnYou : ''}`} aria-live="polite">
              {randomLocked ? 'Random draft locked in' : turnLabel}
            </span>
          </div>
          {team ? (
            // 2v1: the chip shows your friend; the sheet it opens has tabs for the bot too.
            <OpponentChip
              name={team.partner.name}
              avatar={null}
              rating={null}
              status={team.partner.status}
              random={false}
              picks={partnerSelected.length}
              max={MAX_COUNT}
              cards={partnerSelected}
              onOpen={() => {
                playClick();
                setSummaryOpen('partner');
              }}
            />
          ) : (
          <OpponentChip
            name={opponentName}
            avatar={themAvatar}
            rating={themRating}
            status={themStatus ?? 'Practice'}
            random={online?.theyAreRandom ?? false}
            picks={botSelected.length}
            max={practice ? undefined : MAX_COUNT}
            cards={botSelected}
            onOpen={() => {
              playClick();
              setSummaryOpen('them');
            }}
          />
          )}
          <SettingsGear inline className={styles.settingsGear} />
        </div>

        {practice ? (
          <RadioGroup className={styles.chips} aria-label="Drafting for">
            {(['player', 'opponent'] as const).map(side => (
              <button
                key={side}
                role="radio"
                aria-checked={practiceSide === side}
                aria-label={`Drafting for ${side === 'player' ? 'you' : opponentName}`}
                className={`${styles.chip} ${practiceSide === side ? styles.chipOn : ''}`}
                onClick={() => {
                  playClick();
                  setPracticeSide(side);
                }}
              >
                <span className={styles.draftFor}>Drafting for</span>
                <span className={styles.sideName}>{side === 'player' ? 'you' : opponentName}</span>
              </button>
            ))}
          </RadioGroup>
        ) : null}

        <div className={styles.toolbar}>
          {/* Keyboard: jump past the filters to the first card (keyboard audit). Shown only when focused. */}
          <button type="button" className={styles.skipLink} onClick={() => gridRef.current?.querySelector<HTMLElement>(`.${styles.cardWrap} > button`)?.focus()}>
            Skip to cards
          </button>
          <div className={styles.searchRow}>
            <div className={styles.searchField}>
              <Search size={17} aria-hidden="true" />
              <input
                ref={searchInput}
                className={styles.search}
                type="search"
                placeholder="Search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                aria-label="Search modifiers"
              />
              {query && (
                <button
                  className={styles.clear}
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    playClick();
                    setQuery('');
                    searchInput.current?.focus();
                  }}
                >
                  <X size={17} aria-hidden="true" />
                </button>
              )}
            </div>
          <Picker
            className={styles.sortPicker}
            buttonClassName={styles.sortButton}
            hideLabel
            label="Sort modifiers"
            value={sort}
            onChange={next => {
              playClick();
              setSort(next);
              setSortedFavorites(favorites);
            }}
            options={DRAFT_SORTS.map(option => ({ ...option }))}
          />
          </div>
          <div className={styles.chips} role="group" aria-label="Filters">
            {!practice && (
              <button
                aria-pressed={showUnaffordable}
                className={`${styles.chip} ${showUnaffordable ? styles.chipOn : ''}`}
                onClick={() => {
                  playClick();
                  setShowUnaffordable(show => !show);
                }}
              >
                Show cards I can't afford
                {hiddenUnaffordable > 0 && (
                  <span className={styles.chipCount}>
                    {hiddenUnaffordable}
                    <span className={styles.srOnly}> hidden</span>
                  </span>
                )}
              </button>
            )}
            {CATEGORY_FILTERS.map(({ key, label }) => (
              <button
                key={key}
                aria-pressed={activeCategory === key}
                className={`${styles.chip} ${activeCategory === key ? styles.chipOn : ''}`}
                style={key !== 'ALL' ? ({ '--cat': CATEGORY_COLORS[key] } as CSSProperties) : undefined}
                onClick={() => {
                  playClick();
                  setActiveCategory(key);
                  setSortedFavorites(favorites);
                }}
              >
                {key !== 'ALL' && <span className={styles.chipDot} aria-hidden="true" />}
                {label}
              </button>
            ))}
            <button
              aria-pressed={favoritesOnly}
              className={`${styles.chip} ${favoritesOnly ? styles.chipOn : ''}`}
              onClick={() => {
                playClick();
                setFavoritesOnly(only => !only);
                setSortedFavorites(favorites);
              }}
            >
              <StarIcon on={favoritesOnly} />
              Favorites
            </button>
            {!team && <button
              aria-pressed={!hideUnavailable}
              className={`${styles.chip} ${!hideUnavailable ? styles.chipOn : ''}`}
              onClick={() => {
                playClick();
                setHideUnavailable(hide => !hide);
              }}
            >
              Show upcoming
            </button>}
          </div>
        </div>
      </header>

      <div className={`park-panel ${styles.body}`}>
        <aside className={`${styles.side} ${styles.sideYou}`} aria-label="You">
          {youSide(
            <>
              <div className={styles.sideActions}>{actions}</div>
              {rulesNote}
            </>,
          )}
        </aside>
        <main ref={gridRef} className={`${styles.grid} ${dealing ? styles.dealing : ''}`} aria-label="Modifiers">
          <span id="draft-card-keys" className={styles.srOnly}>Arrow keys reach the star and the pick button.</span>
          {rankedOut && (
            <details className={styles.rankedOut}>
              <summary>{rankedOut.summary}</summary>
              <p>{rankedOut.names.join(', ')}. Play them in Casual.</p>
            </details>
          )}
          {filtered.length === 0 && (
            <p className={styles.empty}>
              {favoritesOnly && favorites.length === 0
                ? 'No favorites yet. Tap the star on a modifier to add it.'
                : ranked && searchHitsRankedOut(ALL_MODIFIERS, query, RANKED_BANNED)
                  ? 'That card is not in Ranked. Play it in Casual.'
                  : hiddenUnaffordable > 0
                    ? `No cards you can afford match. You have ${sideRemaining} pts left.`
                    : 'No modifiers match.'}
              {(query || activeCategory !== 'ALL' || favoritesOnly) && (
                <button className={styles.reset} type="button" onClick={() => {
                  playClick();
                  setQuery('');
                  setFavoritesOnly(false);
                  setActiveCategory('ALL');
                  searchInput.current?.focus();
                }}>
                  Clear search and filters
                </button>
              )}
            </p>
          )}
          {filtered.map((card, index) => {
            const mine = playerSelectedIds.includes(card.id);
            const theirs = botSelectedIds.includes(card.id);
            const friends = partnerIds.includes(card.id);
            const blocked = !sideIds.includes(card.id) && blockerFor(card) !== null;
            const tag = mine
              ? 'Your pick'
              : friends && team
                ? `${team.partner.name}'s pick`
              : theirs
                ? `${opponentName}'s pick`
                : !implementedIds.has(card.id)
                  ? 'Coming soon'
                  : null;
            const favorite = favorites.includes(card.id);
            return (
              <div key={card.id} className={styles.cardWrap} style={{ '--i': Math.min(index, 11) } as CSSProperties} onKeyDown={moveInCard}>
                <button
                  aria-describedby="draft-card-keys"
                  className={`${modCardClass.card} ${modCardClass.tall} ${modCardClass.compact} ${modCardClass.parchment} ${styles.card} ${mine ? modCardClass.mine : ''} ${fresh.has(card.id) ? (mine ? styles.pressLift : styles.flipped) : ''} ${unpicked.has(card.id) ? styles.pressDrop : ''} ${blocked ? modCardClass.muted : ''}`}
                  style={catStyle(card.category)}
                  onClick={() => {
                    playCardFlip();
                    setDetailId(card.id);
                  }}
                >
                  <ModCardFace card={card} tag={tag} tagStrong={mine} costOnArt />
                </button>
                <button
                  className={`${styles.star} ${favorite ? styles.starOn : ''}`}
                  tabIndex={-1}
                  aria-pressed={favorite}
                  aria-label={`Favorite ${card.name}`}
                  onClick={() => {
                    playClick();
                    toggleFavorite(card.id);
                  }}
                >
                  <StarIcon on={favorite} />
                </button>
                {quickPick(card)}
              </div>
            );
          })}
        </main>

        <aside className={`${styles.side} ${styles.sideThem}`} aria-label={team ? 'Your friend and the bot' : 'Opponent'}>
          {partnerSide}
          {themSide}
          <div className={styles.viktor}>
            <p className={styles.viktorText}>
              {practice
                ? '"Practice. Hand out whatever you like. Viktor will pretend this is science."'
                : draftFinished
                ? '"The draft is settled. Viktor has stopped pretending there was a clean answer."'
                : team
                  ? '"You, the bot, your friend, the bot. Round and round until everyone is done. Viktor finds it soothing."'
                : online
                  ? '"White picks first, then you take turns. Tap Done picking when you have enough."'
                  : draftTurn === 'opponent'
                    ? `"${opponentName} is picking now. Viktor trusts the chaos generator more than the birds."`
                    : '"You pick first. The bird picks second. This was the diplomatic compromise."'}
            </p>
            <span className={styles.viktorAttr}>Viktor Crumb</span>
          </div>
        </aside>
      </div>

      {/* Phones: summary and actions live in a bar pinned to the bottom. */}
      <div className={styles.dock}>
        {/* A notice docked full width just above the bottom bar (online: Leave unrated). */}
        {banner}
      <footer className={styles.actionBar} data-draft-bar>
        <button className={styles.picksBtn} onClick={() => { playClick(); setSummaryOpen('you'); }} aria-label={`Your draft: ${playerSelected.length} picks${practice ? '' : `, ${pointsLeftText(BUDGET - playerTotalCost, false)}`}`}>
          <span className={styles.barAvatar} aria-hidden="true">
            {playerAvatar ? <img src={playerAvatar} alt="" /> : playerName.slice(0, 1).toUpperCase()}
          </span>
          <MiniHand cards={playerSelected} />
          <span className={styles.barText}>
            <span><strong key={picksTick.n} className={picksTick.dir === 'up' ? styles.tickUp : picksTick.dir === 'down' ? styles.tickDown : undefined}>{practice ? playerSelected.length : `${playerSelected.length}/${MAX_COUNT}`}</strong> picks</span>
            {!practice && (
              <span className={styles.barLeft}>
                {pointsLeftText(BUDGET - playerTotalCost)}
              </span>
            )}
            {/* The one points meter on phones: each pick a block in its category colour. */}
            {!practice && <PointsMeter cards={playerSelected} budget={BUDGET} label="Your points" className={styles.barMeter} />}
          </span>
        </button>
        {actions}
      </footer>
      </div>

      {summaryOpen && (
        <div className={styles.sheetBackdrop} onClick={() => setSummaryOpen(null)}>
          <div ref={summarySheet} className={styles.sheet} role="dialog" aria-modal="true" aria-label="Draft summary" onClick={e => e.stopPropagation()}>
            <div className={styles.sheetGrip} aria-hidden="true" />
            <div className={styles.sheetTabs} role="group" aria-label="Whose draft">
              {(team ? (['you', 'partner', 'them'] as const) : (['you', 'them'] as const)).map(tab => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={summaryOpen === tab}
                  className={`${styles.sheetTab} ${summaryOpen === tab ? styles.sheetTabOn : ''}`}
                  onClick={() => {
                    playClick();
                    setSummaryOpen(tab);
                  }}
                >
                  {tab === 'you' ? 'You' : tab === 'partner' ? team?.partner.name : opponentName} · {tab === 'you' ? playerSelected.length : tab === 'partner' ? partnerSelected.length : botSelected.length}
                </button>
              ))}
            </div>
            {summaryOpen === 'you' ? youSide() : summaryOpen === 'partner' ? partnerSide : themSide}
            {rulesNote}
            <button className={styles.secondaryBtn} onClick={() => setSummaryOpen(null)}>Close</button>
          </div>
        </div>
      )}

      {detailCard && (
        <div className={styles.sheetBackdrop} onClick={() => setDetailId(null)}>
          <div
            ref={detailSheet}
            className={`${styles.sheet} ${styles.detail} ${modCardClass.parchment}`}
            style={{ '--cat': CATEGORY_COLORS[detailCard.category] } as CSSProperties}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modifier-detail-title"
            onClick={e => e.stopPropagation()}
          >
            <div className={styles.sheetGrip} aria-hidden="true" />
            <ModRulesHead
              card={detailCard}
              titleId="modifier-detail-title"
              end={
                <button
                  className={`${styles.star} ${styles.detailStar} ${favorites.includes(detailCard.id) ? styles.starOn : ''}`}
                  aria-pressed={favorites.includes(detailCard.id)}
                  aria-label={`Favorite ${detailCard.name}`}
                  onClick={() => {
                    playClick();
                    toggleFavorite(detailCard.id);
                  }}
                >
                  <StarIcon on={favorites.includes(detailCard.id)} />
                </button>
              }
            />
            {getModifierSummary(detailCard.id) && (
              <p className={styles.detailSummary}>{getModifierSummary(detailCard.id)}</p>
            )}
            <p className={styles.detailType}>
              {getTierLabel(detailCard.tier)} · {getCurseLabel(detailCard.curseLevel)} <CursePips level={detailCard.curseLevel} />
            </p>
            <p className={styles.detailLabel}>Full rules</p>
            <p className={styles.detailType}>{detailCard.typeLine}</p>
            <p className={styles.detailDesc}>{detailCard.description}</p>
            <PrototypeRules text={detailCard.prototypeRules} />
            {(() => {
              // Quirks change the rules, so the detail shows each side's under the card's rules (modifier-upgrades.md 6.2).
              const lines: { who: string; id: string }[] = [];
              if (quirks?.opponent?.[detailCard.id] && botSelectedIds.includes(detailCard.id)) lines.push({ who: 'Their', id: quirks.opponent[detailCard.id] });
              if (quirks?.player?.[detailCard.id]) lines.push({ who: 'Your', id: quirks.player[detailCard.id] });
              return lines.map(({ who, id }) => {
                const quirk = getQuirk(id);
                return quirk ? (
                  <p key={who} className={styles.quirkNote}>
                    <strong>{who} Quirk: {quirk.name}.</strong> {quirk.text}
                  </p>
                ) : null;
              });
            })()}
            {detailCard.flavor && <p className={styles.flavor}>{detailCard.flavor}</p>}
            {isSharedDraftModifier(detailCard.id) && (
              <p className={styles.note}>Shared: affects both sides, and only one side can draft it.</p>
            )}

            {(() => {
              const mine = sideIds.includes(detailCard.id);
              const reason = mine ? null : pickNote(blockerFor(detailCard), detailCard.cost, sideRemaining);
              const waiting = !mine && !reason && draftTurn !== 'player';
              return (
                <div className={styles.detailActions}>
                  {mine && canRemove(forBot ? 'opponent' : 'player') && removeBlocker(detailCard, forBot ? 'opponent' : 'player') ? (
                    <p className={styles.detailState}>In your draft. {removeBlocker(detailCard, forBot ? 'opponent' : 'player')}</p>
                  ) : mine && canRemove(forBot ? 'opponent' : 'player') ? (
                    <button className={styles.secondaryBtn} onClick={() => removeFromPractice(detailCard)}>
                      Remove from {forBot ? `${opponentName}'s` : 'your'} draft
                    </button>
                  ) : mine ? (
                    <p className={styles.detailState}>In your draft.</p>
                  ) : reason ? (
                    <p className={styles.detailState}>{reason}</p>
                  ) : waiting ? (
                    <p className={styles.detailState}>{online?.iAmDone ? 'Your draft is done.' : draftFinished ? 'The draft is over.' : `Wait for ${pickerName} to pick.`}</p>
                  ) : (
                    <button className={styles.primaryBtn} onClick={() => pickFromDetail(detailCard)}>
                      {forBot ? `Give to ${opponentName}` : 'Draft this modifier'}
                    </button>
                  )}
                  <button className={styles.secondaryBtn} onClick={() => setDetailId(null)}>Close</button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

function OpponentChip({
  name,
  avatar,
  rating,
  status,
  random,
  picks,
  max,
  cards,
  onOpen,
}: {
  name: string;
  avatar: string | null;
  rating: number | null;
  status: string;
  random: boolean;
  picks: number;
  max?: number;
  cards: ModifierCard[];
  onOpen: () => void;
}) {
  const ready = status === 'Ready';
  return (
    <button
      type="button"
      className={styles.opponent}
      onClick={onOpen}
      aria-label={`${name}'s draft: ${status}${random ? ', random picks' : ''}, ${picks} picks. Show it.`}
    >
      <span className={styles.opponentAvatar} aria-hidden="true">
        {avatar ? <img src={avatar} alt="" /> : name.slice(0, 1).toUpperCase()}
      </span>
      <span className={styles.opponentText}>
        <span className={styles.opponentName}>
          {name}
          {rating !== null && <span className={styles.opponentRating}> {rating}</span>}
        </span>
        <span className={styles.opponentMeta} aria-live="polite">
          <span className={`${styles.opponentStatus} ${ready ? styles.opponentReady : ''}`}>{status}</span>
          {random && <span className={styles.opponentRandom}>Random</span>}
          <span>{max === undefined ? picks : `${picks}/${max}`}</span>
          <MiniHand cards={cards} />
        </span>
      </span>
    </button>
  );
}

/** A tiny fan of picks for the phone bar and the opponent chip. */
function MiniHand({ cards: all }: { cards: ModifierCard[] }) {
  if (all.length === 0) return null;
  const cards = all.slice(0, MAX_COUNT);
  const mid = (cards.length - 1) / 2;
  return (
    <span className={styles.miniHand} aria-hidden="true">
      {cards.map((card, i) => (
        <span
          key={card.id}
          className={styles.miniCard}
          style={{ ...catStyle(card.category), '--fan': i - mid } as CSSProperties}
        >
          <ModifierIcon id={card.id} size={14} />
        </span>
      ))}
    </span>
  );
}
