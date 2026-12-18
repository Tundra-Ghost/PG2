import { Hallmark } from '../PawnShop/Hallmark';
import { Crown, CalendarDays, Trophy, Layers } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import NewHere from '../NewHere/NewHere';
import type { UnlockNotice } from '../../unlocks';
import {
  ACHIEVEMENTS,
  createProfile,
  getAchievementCompletion,
  getDaysOnPigeonChess,
  getFavoriteModifiers,
  getLockedTitles,
  getProfileLevel,
  getSelectedTitle,
  getTotalModeStats,
  getProfileXp,
  PROFILE_LEVEL_XP,
  getUnlockedTitles,
  ownedTitleItems,
  getWinRate,
  finishedGames,
  saveProfile,
  updateProfile,
  type LocalProfile,
  type ModeStats,
} from '../../profile';
import { Portrait } from './Portrait';
import { MatchHistory } from './MatchHistory';
import { DeviceCity } from './DeviceCity';
import { fieldsChanged, localCity, staleProfile } from './profileReview';
import { useFieldVisibility } from './editHelp';
import type { AchievementProgress } from '../../gameCoreLite';
import AchievementList from '../Achievements/AchievementList';
import { ALL_MODIFIERS } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { prefersCalm } from '../../settings';
import { takeRoostPulse } from '../../levelMoment';
import styles from './ProfileSetup.module.css';
import type { SessionState } from '../../online/useAccount';
import { Picker } from '../ParkUI/Picker';
import PlayerStats from '../PlayerStats/PlayerStats';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import { ModRulesSheet, catStyle } from '../ModCard/ModCard';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import { BackButton, ParkEmpty } from '../ParkUI/ParkUI';

/** A most-played modifier: icon and name. A tap opens its full rules. */
function ModChip({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const card = ALL_MODIFIERS.find(mod => mod.id === id);
  if (!card) return <span className={styles.chip}>{id}</span>;
  return (
    <button
      type="button"
      className={styles.modChip}
      style={catStyle(card.category)}
      aria-label={`${card.name}: full rules`}
      onClick={() => {
        playClick();
        onOpen(id);
      }}
    >
      <ModifierIcon id={id} size={22} className={styles.modChipIcon} />
      <span>{card.name}</span>
    </button>
  );
}

/** Linked shows a badge; not linked offers a button that links (never signs in, never makes an account). */
export type OwnDiscord =
  { linked: true; username: string } | { linked: false; onLink: () => Promise<string | null> };

/** The Discord row on the player's own profile card. */
function DiscordRow({
  discord,
  requestExit,
}: {
  discord: OwnDiscord;
  requestExit: (leave: () => void) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (discord.linked) {
    return (
      <div className={styles.discordRow}>
        <span className={styles.discordBadge}>Discord · Linked</span>
        <span className={styles.discordName}>{discord.username} (only you see this)</span>
      </div>
    );
  }
  return (
    <div className={styles.discordRow}>
      <button
        type="button"
        className={styles.secondaryBtn}
        disabled={busy}
        onClick={() =>
          requestExit(async () => {
            playClick();
            setBusy(true);
            setError(null);
            try {
              setError(await discord.onLink());
            } catch {
              setError('Could not link Discord. Try again.');
            } finally {
              // Back from Discord can restore the page from the browser cache.
              setBusy(false);
            }
          })
        }
      >
        {busy ? 'One moment…' : 'Link Discord'}
      </button>
      {error && (
        <span className={styles.discordError} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

interface ProfileSetupProps {
  /** What was new here when the page opened (new titles): a line under the heading. */
  newHere?: readonly UnlockNotice[];
  /** False inside a match (the profile viewer): keeps the plain cover, not the park. */
  parkSkin?: boolean;
  profile: LocalProfile | null;
  editable?: boolean;
  /** Someone else's profile: titles come only from the profile, not this browser's items. */
  notMine?: boolean;
  /** The Roost: after a level-up, the Level chip pulses once here (levelMoment.ts). */
  levelPulse?: boolean;
  onSave?: (profile: LocalProfile) => void;
  onBack: () => void;
  browserBack?: { current: (() => void) | null };
  heading?: string;
  subtitle?: string;
  /** Not signed in: shows the prompt to link an account. */
  guest?: boolean;
  onLinkAccount?: () => void;
  /** Guest only, when the server has Discord: makes an account from Discord. */
  onDiscordSignUp?: () => void;
  /**
   * The signed-in player's own Discord link, passed only on their own profile and only when the server has
   * Discord. The name is the player's private Discord name: it never reaches anyone else's view.
   */
  discord?: OwnDiscord;
  /** This player's achievements (#275). Left out (another player's profile), the tab reads the profile's unlocks. */
  achievements?: AchievementProgress;
  /** Opens the full Achievements screen, with tracking. */
  onOpenAchievements?: () => void;
  /** The pigeon avatar parts to show. Left out or empty: the default pigeon. */
  pigeon?: Partial<Record<string, string>> | null;
  /** A bot's own portrait art. Bots and story characters keep it instead of a pigeon. */
  portraitSrc?: string | null;
  /** Opens the pigeon editor (Scrapbook > Pigeons). Gets the profile with any unsaved edits saved first. */
  onEditPigeon?: (saved: LocalProfile | null) => void;
  /** The tab to open on: Edit profile when coming back from dressing the pigeon (#1094). Read once, when the screen opens. */
  initialTab?: 'edit';
  /** The Stats screen: show the server's full stats and the Records page (PlayerStats). Opens on the Stats tab. */
  serverStats?: { signedIn: boolean; session?: SessionState; onRetrySession?: () => void };
}

type TabId = 'overview' | 'stats' | 'titles' | 'achievements' | 'history' | 'edit';

/** Tab names as shown. One way in to editing (#1094): the Edit profile tab holds the form and the pigeon. */
const TAB_LABELS: Record<TabId, string> = {
  overview: 'Overview',
  stats: 'Stats',
  titles: 'Titles',
  achievements: 'Achievements',
  history: 'History',
  edit: 'Edit profile',
};

const REGIONS = [
  'North America',
  'South America',
  'Europe',
  'Middle East',
  'Africa',
  'East Asia',
  'South Asia',
  'Southeast Asia',
  'Oceania',
  'Local Bot Pool',
];

/** The empty card's line when no games are finished. Another player's profile has no "your" stats to promise. */
export function deviceEmptyText(notMine: boolean): string {
  return notMine
    ? 'No games finished yet.'
    : 'No games finished yet. Finish a game and your stats show here.';
}

function StatCard({ label, stats, placeholder }: { label: string; stats: ModeStats; placeholder?: string }) {
  // Finished games, the same count the wins, losses and draws add up to (#1059).
  const games = finishedGames(stats);

  return (
    <article className={styles.statCard}>
      <span className={styles.statCardLabel}>{label}</span>
      {games > 0 ? (
        <>
          <div className={styles.statMain}>
            {games} <small>{games === 1 ? 'game' : 'games'}</small>
          </div>
          <div className={styles.score} aria-hidden>
            <i style={{ flex: stats.wins }} />
            <i style={{ flex: stats.draws }} />
            <i style={{ flex: stats.losses }} />
          </div>
          <div className={styles.statGrid}>
            <span>Wins {stats.wins}</span>
            <span>Losses {stats.losses}</span>
            <span>Draws {stats.draws}</span>
            <span>Win rate {getWinRate(stats)}%</span>
          </div>
        </>
      ) : (
        <p className={styles.placeholder}>{placeholder ?? 'No data yet.'}</p>
      )}
    </article>
  );
}

export default function ProfileSetup({
  parkSkin = true,
  profile,
  editable = true,
  notMine = false,
  levelPulse: levelPulseHere = false,
  onSave,
  onBack,
  browserBack,
  heading,
  subtitle,
  guest = false,
  onLinkAccount,
  onDiscordSignUp,
  discord,
  achievements,
  onOpenAchievements,
  pigeon,
  portraitSrc,
  onEditPigeon,
  initialTab,
  serverStats,
  newHere = [],
}: ProfileSetupProps) {
  const seedProfile = useMemo(
    () =>
      profile ??
      createProfile({
        displayName: '',
        motto: '',
        region: 'North America',
        country: '',
        selectedTitleId: 'title_street_pigeon',
      }),
    [profile],
  );
  const [draftName, setDraftName] = useState(profile?.displayName ?? '');
  const [draftMotto, setDraftMotto] = useState(profile?.motto ?? '');
  const [draftRegion, setDraftRegion] = useState(profile?.region ?? 'North America');
  const [draftCountry, setDraftCountry] = useState(profile?.country ?? '');
  const [draftSelectedTitleId, setDraftSelectedTitleId] = useState(
    profile?.selectedTitleId ?? 'title_street_pigeon',
  );
  const tabs: TabId[] = editable
    ? ['overview', 'stats', 'titles', 'achievements', 'history', 'edit']
    : ['overview', 'stats', 'titles', 'achievements', 'history'];
  const [activeTab, setActiveTab] = useState<TabId>(
    initialTab && editable ? initialTab : serverStats ? 'stats' : 'overview',
  );
  const tabBarRef = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const ids = useId();
  const [departure, setDeparture] = useState<{ leave: () => void } | null>(null);
  const exit = useRef<HTMLDialogElement>(null);
  const [saveProblem, setProblem] = useState('');
  const problem = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!saveProblem) return;
    problem.current?.focus({ preventScroll: true });
    problem.current?.scrollIntoView?.({ block: 'nearest' });
  }, [saveProblem]);
  useFieldVisibility(scroll);
  useLayoutEffect(() => {
    if (!departure) return;
    const modal = exit.current;
    modal?.showModal();
    return () => modal?.close();
  }, [departure]);
  function revert() {
    setDraftName(seedProfile.displayName);
    setDraftMotto(seedProfile.motto);
    setDraftRegion(seedProfile.region);
    setDraftCountry(seedProfile.country);
    setDraftSelectedTitleId(seedProfile.selectedTitleId);
    setDeparture(null);
    setProblem('');
  }
  // A route change can reuse this component for the read-only Stats screen.
  // Never expose a stale Edit tab or unsaved profile details in the viewer.
  useLayoutEffect(() => {
    if (!editable) {
      revert();
      if (activeTab === 'edit') setActiveTab(serverStats ? 'stats' : 'overview');
    }
  }, [editable]);

  const previous = useRef(seedProfile);
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = seedProfile;
    if (fieldsChanged(old, seedProfile)) revert();
  }, [seedProfile]);
  const city = useMemo(
    () => (parkSkin && !notMine && (activeTab === 'stats' || activeTab === 'history') ? localCity() : null),
    [parkSkin, notMine, activeTab],
  );

  function activate(tab: TabId) {
    playClick();
    flushSync(() => setActiveTab(tab));
    const bar = tabBarRef.current;
    if (!bar || !panel.current || !scroll.current) return;
    bar.querySelector<HTMLElement>('[data-tab="' + tab + '"]')?.focus({ preventScroll: true });
    // A wrapped tab bar and the beginning of the panel should fit together,
    // even when opening Edit from the portrait or switching in landscape.
    const bounds = bar.getBoundingClientRect();
    if (bounds.top < 4 || panel.current.getBoundingClientRect().top > window.innerHeight - 140) {
      scroll.current.scrollTop += bounds.top - 10;
    }
  }
  const [rulesId, setRulesId] = useState<string | null>(null);
  const rulesCard = rulesId ? (ALL_MODIFIERS.find(mod => mod.id === rulesId) ?? null) : null;

  const viewProfile = useMemo<LocalProfile>(
    () => ({
      ...seedProfile,
      displayName: draftName.trim() || seedProfile.displayName || 'Player',
      motto: draftMotto.trim(),
      region: draftRegion,
      country: draftCountry.trim(),
      selectedTitleId: draftSelectedTitleId,
    }),
    [seedProfile, draftName, draftMotto, draftRegion, draftCountry, draftSelectedTitleId],
  );

  const level = getProfileLevel(viewProfile);
  // After a level-up, the player's own Level chip on the Roost pulses once, the next time it shows (levelMoment.ts).
  const [levelPulse, setLevelPulse] = useState(false);
  useEffect(() => {
    // Seen either way: with Reduce Motion it is used up without a pulse.
    if (levelPulseHere && !notMine && takeRoostPulse() && !prefersCalm()) setLevelPulse(true);
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const daysOn = getDaysOnPigeonChess(viewProfile);
  const selectedTitle = getSelectedTitle(viewProfile);
  const totalStats = getTotalModeStats(viewProfile);
  const owned = useMemo(
    () => (notMine ? new Set<string>() : ownedTitleItems(seedProfile)),
    [notMine, seedProfile],
  );
  const unlockedTitles = getUnlockedTitles(viewProfile, owned);
  // The title being worn is never listed as locked, even before its items load.
  const lockedTitles = getLockedTitles(viewProfile, owned).filter(
    title => title.id !== viewProfile.selectedTitleId,
  );
  const earned = achievements
    ? ACHIEVEMENTS.filter(item => achievements.unlocked[item.id]).length
    : getAchievementCompletion(viewProfile).unlocked.length;
  const favoriteAllTime = useMemo(() => getFavoriteModifiers(seedProfile, 'all'), [seedProfile]);
  const favoriteRecent = useMemo(() => getFavoriteModifiers(seedProfile, 'recent'), [seedProfile]);
  const xp = getProfileXp(viewProfile) % PROFILE_LEVEL_XP;
  const canSave = editable && draftName.trim().length >= 2;
  // Something to save (#1026): Save shows on the card, and is live in Edit, only after a change.
  const dirty =
    !profile ||
    draftName.trim() !== profile.displayName ||
    draftMotto.trim() !== (profile.motto ?? '') ||
    draftRegion !== profile.region ||
    draftCountry.trim() !== (profile.country ?? '') ||
    draftSelectedTitleId !== profile.selectedTitleId;

  const pending = editable && dirty;
  useEffect(() => {
    if (!pending) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  // App owns same-document navigation, including the Settings overlay.
  // Only the active editor can intercept Back. Disarm before replaying it.
  useLayoutEffect(() => {
    if (!pending || !browserBack) return;
    browserBack.current = () => setDeparture({
      leave() {
        browserBack.current = null;
        window.history.back();
      },
    });
    return () => { browserBack.current = null; };
  }, [pending, browserBack]);

  function requestExit(leave: () => void) {
    if (pending) setDeparture({ leave });
    else leave();
  }

  // After Save the player stays here (round 17 retest): a short "Profile saved." where they
  // pressed Save takes the focus, since that button goes away or turns into "Saved".
  const [savedFrom, setSavedFrom] = useState<'card' | 'edit' | null>(null);
  const savedNote = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (dirty) setSavedFrom(null);
    else setProblem('');
  }, [dirty]);
  useEffect(() => {
    if (savedFrom) {
      savedNote.current?.focus({ preventScroll: true });
      savedNote.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [savedFrom]);
  const savedLine = (from: 'card' | 'edit') =>
    savedFrom === from ? (
      <p ref={savedNote} className={styles.savedNote} role="status" tabIndex={-1}>
        Profile saved.
      </p>
    ) : null;

  const titleLabel = heading ?? (editable ? 'Your profile' : `${viewProfile.displayName} profile`);
  const Heading = parkSkin ? 'h1' : 'h2';

  function commit() {
    setProblem('');
    try {
      if (profile && staleProfile(profile)) {
        setProblem('This profile changed elsewhere. Refresh to see the latest progress before editing.');
        return null;
      }
      const patch = {
        displayName: draftName.trim(),
        motto: draftMotto.trim(),
        region: draftRegion,
        country: draftCountry.trim(),
        selectedTitleId: draftSelectedTitleId,
      };
      return profile ? updateProfile(profile, patch) : saveProfile(patch);
    } catch {
      setProblem('Could not save on this device. Check available storage and try again.');
      return null;
    }
  }

  function handleEditPigeon() {
    if (!onEditPigeon || !editable || !canSave) return;
    if (!dirty) {
      onEditPigeon(null);
      return;
    }
    const saved = commit();
    if (saved) onEditPigeon(saved);
  }

  function handleSave(from: 'card' | 'edit') {
    if (!editable || !onSave || !canSave || !dirty) return;
    const next = commit();
    if (next) {
      setSavedFrom(from);
      onSave(next);
    }
  }

  return (
    <div className={`${styles.root} menu-theme ${parkSkin ? 'park-screen' : ''}`}>
      <div className={styles.scroll} ref={scroll}>
        <div className={`${parkSkin ? 'park-panel' : ''} ${styles.content}`}>
          <header className={styles.header}>
            <BackButton
              className={styles.backBtn}
              aria-label="Back"
              onClick={() => {
                playClick();
                requestExit(onBack);
              }}
            />
            <div className={styles.heading}>
              {editable && guest && <span className={styles.kicker}>Guest · On this device</span>}
              <Heading className={styles.title}>{titleLabel}</Heading>
              {!serverStats && subtitle && <p className={styles.sub}>{subtitle}</p>}
            </div>
            {/* This screen scrolls in its own box, so the corner gear would sit over it: the gear lives in the header row instead.
                Not in the profile viewer over a match (parkSkin false): the match has its own gear, and Settings would open under the viewer. */}
            {parkSkin && (
              <div className={styles.gear}>
                {activeTab === 'stats' && <Hallmark id="sand" />}
                <SettingsGear inline />
              </div>
            )}
          </header>
          <NewHere notices={newHere} note={newHere.length ? 'Choose one under Edit.' : undefined} />

          <div className={styles.dashboard}>
            <section className={`on-dark ${styles.heroCard}`}>
              <Portrait
                name={viewProfile.displayName}
                portraitSrc={portraitSrc}
                pigeon={pigeon}
                reversible={parkSkin && !notMine}
              />
              <div className={styles.heroCopy}>
                <div className={styles.heroTop}>
                  <span className={styles.heroName}>{viewProfile.displayName || 'Player'}</span>
                  <span className={styles.heroTitle}>{selectedTitle.name}</span>
                </div>
                <div className={styles.heroMeta}>
                  <span className={`${styles.chip} ${levelPulse ? styles.chipPulse : ''}`} data-level-chip="">
                    Level {level}
                  </span>
                  <span className={styles.chip}>Elo {viewProfile.elo}</span>

                  <span className={styles.chip}>
                    {viewProfile.region}
                    {viewProfile.country ? ` · ${viewProfile.country}` : ''}
                  </span>
                </div>
                {viewProfile.motto && <p className={styles.heroMotto}>{viewProfile.motto}</p>}
                {editable && discord && <DiscordRow discord={discord} requestExit={requestExit} />}
              </div>

              {/* The Edit profile tab has its own pigeon button and Save under the form, so the card's pair hides there (#1045). */}
              {editable && activeTab !== 'edit' ? (
                <div className={styles.heroActions}>
                  {/* One way in (#1094): the card's button opens the Edit profile tab, where the pigeon is dressed too. */}
                  <button className={styles.secondaryBtn} onClick={() => activate('edit')}>
                    Edit profile
                  </button>
                  {dirty && (
                    <button
                      className={styles.primaryBtn}
                      onClick={() => {
                        playClick();
                        handleSave('card');
                      }}
                      disabled={!canSave}
                    >
                      Save profile
                    </button>
                  )}
                  {savedLine('card')}
                  {saveProblem && (
                    <p ref={problem} className={styles.problem} tabIndex={-1} role="alert">
                      {saveProblem}
                    </p>
                  )}
                  {!canSave && <p className={styles.problem}>Edit your name to save.</p>}
                </div>
              ) : null}
            </section>

            <div
              className={styles.tabBar}
              role="tablist"
              aria-label="Profile"
              ref={tabBarRef}
              onKeyDown={event => {
                if (event.altKey || event.ctrlKey || event.metaKey) return;
                const current = tabs.indexOf(activeTab);
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? tabs.length - 1
                      : event.key === 'ArrowRight'
                        ? (current + 1) % tabs.length
                        : event.key === 'ArrowLeft'
                          ? (current + tabs.length - 1) % tabs.length
                          : null;
                if (next !== null) {
                  event.preventDefault();
                  activate(tabs[next]);
                }
              }}
            >
              {tabs.map(tab => (
                <button
                  key={tab}
                  role="tab"
                  id={ids + tab}
                  aria-controls={ids + 'panel'}
                  tabIndex={activeTab === tab ? 0 : -1}
                  aria-selected={activeTab === tab}
                  data-tab={tab}
                  className={`${styles.tab} ${activeTab === tab ? styles.tabActive : ''}`}
                  onClick={() => activate(tab)}
                >
                  {TAB_LABELS[tab]}
                </button>
              ))}
            </div>

            <section
              ref={panel}
              role="tabpanel"
              tabIndex={0}
              id={ids + 'panel'}
              aria-labelledby={ids + activeTab}
              className={styles.panel}
            >
              {activeTab === 'overview' && (
                <div className={styles.panelGrid}>
                  <article className={styles.infoCard}>
                    {parkSkin && <Hallmark id="mirror" />}
                    <span className={styles.sectionTitle}>
                      <Crown aria-hidden size={19} />
                      Current Title
                    </span>
                    <div className={styles.infoMain}>{selectedTitle.name}</div>
                    <p className={styles.infoBody}>{selectedTitle.unlockText}</p>
                  </article>

                  <article className={styles.infoCard}>
                    <span className={styles.sectionTitle}>
                      <CalendarDays aria-hidden size={19} />
                      Days On Pigeon Chess
                    </span>
                    <div className={styles.infoMain}>{daysOn}</div>
                    <p className={styles.infoBody}>
                      Level {level} · {xp} / {PROFILE_LEVEL_XP} XP to level {level + 1}
                    </p>
                    <progress
                      className={styles.meter}
                      aria-label={'XP to level ' + (level + 1)}
                      value={xp}
                      max={PROFILE_LEVEL_XP}
                    />
                  </article>

                  <article className={styles.infoCard}>
                    <span className={styles.sectionTitle}>
                      <Layers aria-hidden size={19} />
                      Most Played Modifiers
                    </span>
                    <div className={styles.infoList}>
                      <div>
                        <span className={styles.infoMinorLabel}>Match history</span>
                        <div className={styles.inlineList}>
                          {favoriteAllTime.length > 0 ? (
                            favoriteAllTime.map(id => <ModChip key={id} id={id} onOpen={setRulesId} />)
                          ) : (
                            <span className={styles.placeholderInline}>
                              {notMine
                                ? 'No recorded cards.'
                                : 'Finish a match with cards to see your favourites here.'}
                            </span>
                          )}
                        </div>
                      </div>
                      {viewProfile.matchHistory.length > 10 && (
                        <div>
                          <span className={styles.infoMinorLabel}>Last 10 Games</span>
                          <div className={styles.inlineList}>
                            {favoriteRecent.length > 0 ? (
                              favoriteRecent.map(id => <ModChip key={id} id={id} onOpen={setRulesId} />)
                            ) : (
                              <span className={styles.placeholderInline}>None yet.</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </article>

                  <article className={styles.infoCard}>
                    <span className={styles.sectionTitle}>
                      <Trophy aria-hidden size={19} />
                      Achievement Gallery
                    </span>
                    <div className={styles.infoMain}>
                      {earned}/{ACHIEVEMENTS.length}
                    </div>
                    <progress
                      className={styles.meter}
                      aria-label="Achievements unlocked"
                      value={earned}
                      max={ACHIEVEMENTS.length}
                    />
                    <p className={styles.infoBody}>
                      {notMine ? 'Achievements unlocked.' : 'See all badges under Achievements.'}
                    </p>
                  </article>
                </div>
              )}

              {activeTab === 'stats' &&
                (() => {
                  // No games on this device: one empty card, not four boxes that each say so.
                  const deviceEmpty = finishedGames(totalStats) === 0;
                  const deviceCards = (
                    <div className={styles.panelGrid}>
                      <StatCard label="Overall" stats={totalStats} placeholder="No games finished yet." />
                      <StatCard
                        label="Tower Story"
                        stats={viewProfile.stats.modes.story}
                        placeholder="No Story matches finished yet."
                      />
                      <StatCard
                        label="Quick play"
                        stats={viewProfile.stats.modes.quick}
                        placeholder="No quick play games finished yet."
                      />
                      <StatCard
                        label="Online"
                        stats={viewProfile.stats.modes.online}
                        placeholder="No online games finished yet."
                      />
                    </div>
                  );
                  const campaign = city ? <DeviceCity city={city} /> : null;
                  const local = deviceEmpty ? (
                    <ParkEmpty>
                      {city
                        ? 'Quick play, Tower Story and online matches will appear here.'
                        : deviceEmptyText(notMine)}
                    </ParkEmpty>
                  ) : (
                    <>
                      <h3 className={styles.deviceHeading}>
                        {notMine ? 'Match results' : 'Matches · On this device'}
                      </h3>
                      {deviceCards}
                    </>
                  );
                  return serverStats ? (
                    <PlayerStats
                      key={seedProfile.createdAt}
                      signedIn={serverStats.signedIn}
                      session={serverStats.session}
                      onRetrySession={serverStats.onRetrySession}
                      campaign={campaign}
                      deviceEmpty={deviceEmpty}
                      deviceStats={local}
                    />
                  ) : (
                    <>
                      {campaign}
                      {local}
                    </>
                  );
                })()}

              {activeTab === 'titles' && (
                <div className={styles.titleGrid}>
                  <section className={styles.titleSection}>
                    <div className={styles.sectionHead}>
                      <span className={styles.sectionTitle}>Unlocked Titles</span>
                    </div>
                    {editable && (
                      <p className={styles.infoBody}>Pick a title to preview it. Save profile to wear it.</p>
                    )}
                    <div className={styles.titleList}>
                      {unlockedTitles.map(title => {
                        const selected = title.id === draftSelectedTitleId;
                        return (
                          <button
                            key={title.id}
                            className={`${styles.titleCard} ${selected ? styles.titleCardSelected : ''}`}
                            onClick={() => {
                              if (!editable) return;
                              playClick();
                              setDraftSelectedTitleId(title.id);
                            }}
                            aria-pressed={selected}
                            disabled={!editable}
                          >
                            <span className={styles.titleCardName}>{title.name}</span>
                            <span className={styles.titleCardRule}>{title.unlockText}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className={styles.titleSection}>
                    <div className={styles.sectionHead}>
                      <span className={styles.sectionTitle}>Locked Titles</span>
                    </div>
                    <div className={styles.titleList}>
                      {lockedTitles.map(title => (
                        <article key={title.id} className={`${styles.titleCard} ${styles.titleCardLocked}`}>
                          <span className={styles.titleCardName}>{title.name}</span>
                          <span className={styles.titleCardRule}>{title.unlockText}</span>
                        </article>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {activeTab === 'achievements' && achievements && (
                <div>
                  {onOpenAchievements && (
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      style={{ marginBottom: '1rem' }}
                      onClick={() => requestExit(onOpenAchievements)}
                    >
                      Open Achievements to track progress
                    </button>
                  )}
                  <AchievementList progress={achievements} />
                </div>
              )}

              {activeTab === 'achievements' && !achievements && (
                <div className={styles.achievementGrid}>
                  {ACHIEVEMENTS.map(item => {
                    const unlockedAt = viewProfile.unlockedAchievements[item.id];
                    const hidden = Boolean(item.secret) && !unlockedAt;
                    return (
                      <article
                        key={item.id}
                        className={`${styles.achievementCard} ${unlockedAt ? styles.achievementUnlocked : styles.achievementLocked}`}
                      >
                        <span className={styles.achievementName}>{hidden ? '???' : item.name}</span>
                        <span className={styles.achievementCategory}>{item.category}</span>
                        <p className={styles.achievementBody}>
                          {hidden ? 'A secret. Keep playing to find it.' : item.description}
                        </p>
                        <span className={styles.achievementMeta}>
                          {unlockedAt ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}` : 'Locked'}
                        </span>
                      </article>
                    );
                  })}
                </div>
              )}

              {activeTab === 'history' && (
                <MatchHistory games={viewProfile.matchHistory} mine={!notMine} hasCity={!!city} />
              )}

              {activeTab === 'edit' && editable && (
                <div className={styles.editGrid}>
                  <label className={styles.field}>
                    <span className={styles.label}>Display Name</span>
                    <input
                      className={styles.input}
                      value={draftName}
                      ref={nameField}
                      autoComplete="nickname"
                      aria-invalid={!canSave}
                      aria-describedby={!canSave ? ids + 'name-help' : undefined}
                      maxLength={20}
                      onChange={e => setDraftName(e.target.value)}
                      placeholder="Enter player name"
                    />
                    {!canSave && (
                      <span role="alert" id={ids + 'name-help'} className={styles.problem}>
                        Use at least two characters.
                      </span>
                    )}
                  </label>

                  <Picker
                    className={styles.field}
                    labelClassName={styles.label}
                    label="Title"
                    value={draftSelectedTitleId}
                    onChange={setDraftSelectedTitleId}
                    /* A kept title whose items have not loaded yet still shows, so saving keeps it. */
                    options={(unlockedTitles.some(t => t.id === selectedTitle.id)
                      ? unlockedTitles
                      : [selectedTitle, ...unlockedTitles]
                    ).map(title => ({
                      value: title.id,
                      label: title.name,
                      description: title.unlockText,
                    }))}
                  />

                  <Picker
                    className={styles.field}
                    labelClassName={styles.label}
                    label="Region"
                    value={draftRegion}
                    onChange={setDraftRegion}
                    options={REGIONS.map(region => ({ value: region, label: region }))}
                  />

                  <label className={styles.field}>
                    <span className={styles.label}>Country</span>
                    <input
                      className={styles.input}
                      value={draftCountry}
                      maxLength={32}
                      onChange={e => setDraftCountry(e.target.value)}
                      placeholder="Optional country"
                    />
                  </label>

                  <label className={`${styles.field} ${styles.fieldWide}`}>
                    <span className={styles.label}>Motto</span>
                    <textarea
                      className={styles.textarea}
                      value={draftMotto}
                      maxLength={120}
                      rows={4}
                      onChange={e => setDraftMotto(e.target.value)}
                      placeholder="What does your flock stand for?"
                    />
                  </label>

                  <div className={styles.editActions}>
                    {dirty && canSave && onEditPigeon && (
                      <span className={styles.note}>Dressing your pigeon also saves these changes.</span>
                    )}
                    {onEditPigeon && (
                      <button
                        className={styles.secondaryBtn}
                        onClick={() => {
                          playClick();
                          handleEditPigeon();
                        }}
                        disabled={!canSave}
                      >
                        Dress your pigeon
                      </button>
                    )}
                    <button
                      className={styles.primaryBtn}
                      onClick={() => {
                        playClick();
                        handleSave('edit');
                      }}
                      disabled={!canSave || !dirty}
                    >
                      {dirty ? 'Save changes' : 'Saved'}
                    </button>
                    {savedLine('edit')}
                    {saveProblem && (
                      <p ref={problem} className={styles.problem} tabIndex={-1} role="alert">
                        {saveProblem}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
          {guest && onLinkAccount && (
            <section className={styles.linkBanner}>
              <p className={styles.linkBannerText}>
                This guest profile lives only on this device. Link an account to save it and play online.
              </p>
              <button
                className={styles.primaryBtn}
                onClick={() => {
                  requestExit(onLinkAccount);
                }}
              >
                Link account
              </button>
              {onDiscordSignUp && (
                <button
                  className={styles.secondaryBtn}
                  onClick={() => {
                    playClick();
                    requestExit(onDiscordSignUp);
                  }}
                >
                  Sign up with Discord
                </button>
              )}
            </section>
          )}
        </div>
      </div>
      {departure && (
        <dialog
          ref={exit}
          className={styles.leave}
          aria-labelledby={ids + 'leave'}
          onCancel={() => setDeparture(null)}
        >
          <h2 id={ids + 'leave'}>Unsaved changes</h2>
          <p>Leaving now discards your profile edits.</p>
          <button
            type="button"
            onClick={() => {
              playClick();
              setDeparture(null);
              if (!canSave && activeTab === 'edit') nameField.current?.focus();
            }}
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={() => {
              playClick();
              revert();
              departure.leave();
            }}
          >
            Discard and leave
          </button>
        </dialog>
      )}
      {rulesCard && <ModRulesSheet card={rulesCard} onClose={() => setRulesId(null)} parchment={parkSkin} />}
    </div>
  );
}
