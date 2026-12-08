import {
  getFavoriteModifiers,
  getProfileLevel,
  getSelectedTitle,
  type LocalProfile,
} from '../../profile';
import { ALL_MODIFIERS, LIVE_MODIFIER_COUNT } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { DISCORD_INVITE_URL } from '../../community';
import styles from './MainMenu.module.css';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';

interface MainMenuProps {
  onPlay: (mode: 'run' | 'quick') => void;
  onSettings: () => void;
  onProfile: () => void;
  onRoost: () => void;
  /** Opens the Achievements screen (#275). Without it the quick button is hidden. */
  onAchievements?: () => void;
  onCollection: () => void;
  onScrapbook?: () => void;
  onSkins?: () => void;
  onPuzzles: () => void;
  onStory: () => void;
  onOnline: () => void;
  onFriends: () => void;
  /** Set only for an admin account; shows the Admin entry. */
  onAdmin?: () => void;
  onLinkAccount: () => void;
  /** Opens the list of bot games in progress. */
  onOngoing: () => void;
  /** Opens the Replays list (#274). */
  onReplays: () => void;
  /** How many bot games are in progress. */
  ongoingCount: number;
  /** Starts the guided first match against Chick. */
  onTutorial: () => void;
  /** Opens the Roadmap: what is new and what is coming. */
  onRoadmap?: () => void;
  /** Signed in (or still checking). False shows the guest prompt. */
  linked: boolean;
  /** Friend requests plus unread messages; 0 hides the badge. */
  friendsBadge: number;
  profile: LocalProfile;
  /** The player's pigeon avatar parts (Scrapbook > Pigeons). Empty: the default pigeon. */
  pigeon: Partial<Record<string, string>>;
  /** Switches back to the Park menu (the default) and saves that choice. */
  onPark: () => void;
  /** Places with a new unlock not looked at yet (unlocks.ts), plus the Coach's own new-lesson dot: a dot on each. */
  newDots?: ReadonlySet<'skins' | 'scrapbook' | 'story' | 'profile' | 'coach'>;
}

/** The "something new" dot, with words for screen readers. */
function NewDot({ className }: { className?: string }) {
  return (
    <span className={`${styles.newDot} ${className ?? ''}`}>
      <span className={styles.srOnly}> new</span>
    </span>
  );
}

type CardTone = 'olive' | 'blue' | 'sand' | 'plum' | 'slate' | 'steel';
type CardSize = 'standard' | 'settings';

interface MenuCard {
  id: string;
  label: string;
  detail: string;
  status: 'live' | 'soon';
  tone: CardTone;
  size: CardSize;
  artClass: string;
  action?: () => void;
  /** Something new inside: a dot by the name. */
  isNew?: boolean;
}

function getModifierName(id: string): string {
  return ALL_MODIFIERS.find(mod => mod.id === id)?.name ?? id;
}

function cap(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function ModeCard({ card }: { card: MenuCard }) {
  const isDisabled = card.status === 'soon' || !card.action;
  const cardClass = [
    styles.modeCard,
    styles[`tone${cap(card.tone)}`],
    styles[`size${cap(card.size)}`],
    styles[`card${cap(card.id)}`],
    isDisabled ? styles.cardDisabled : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={cardClass}
      data-menu-card={card.id}
      disabled={isDisabled}
      onClick={() => {
        if (isDisabled || !card.action) return;
        playClick();
        card.action();
      }}
    >
      <span className={styles.cardCopy}>
        <span className={styles.cardLabel}>{card.label}{card.isNew && <NewDot className={styles.cardDot} />}</span>
        <span className={styles.cardDetail}>{card.detail}</span>
        {!isDisabled && (
          <span className={styles.cardArrow} aria-hidden="true">
            {'>'}
          </span>
        )}
      </span>

      <span className={`${styles.cardArtSlot} ${styles[card.artClass]}`} aria-hidden="true">
        <span className={styles.artFallback}>
          <span className={styles.artBoard} />
          <span className={styles.artPiece} />
          <span className={styles.artAccent} />
        </span>
      </span>

      {card.status === 'soon' && <span className={styles.soonBadge}>Soon</span>}
    </button>
  );
}

export default function MainMenu({
  onPlay,
  onSettings,
  onProfile,
  onRoost,
  onAchievements,
  onCollection,
  onScrapbook,
  onSkins,
  onPuzzles,
  onStory,
  onOnline,
  onFriends,
  onAdmin,
  onLinkAccount,
  onTutorial,
  onRoadmap,
  onOngoing,
  onReplays,
  ongoingCount,
  linked,
  friendsBadge,
  profile,
  pigeon,
  onPark,
  newDots,
}: MainMenuProps) {
  const profileLevel = getProfileLevel(profile);
  const selectedTitle = getSelectedTitle(profile).name;
  const favoriteModifierId = getFavoriteModifiers(profile, 'all')[0] ?? null;
  const favoriteModifierName = favoriteModifierId ? getModifierName(favoriteModifierId) : 'None yet';
  const profileName = profile.displayName || 'Player';

  const cards: MenuCard[] = [
    {
      id: 'play',
      label: 'Play',
      detail: 'Play a bot, with a modifier draft or standard chess.',
      status: 'live',
      tone: 'olive',
      size: 'standard',
      artClass: 'artPlay',
      action: () => onPlay('run'),
    },
    {
      id: 'story',
      label: 'Story',
      detail: 'Climb the Grandmaster Towers as Viktor Crumb.',
      status: 'live',
      tone: 'steel',
      size: 'standard',
      artClass: 'artStory',
      action: onStory,
      isNew: newDots?.has('story'),
    },
    {
      id: 'puzzles',
      label: 'Puzzles',
      detail: 'Build modifier puzzles and share them with a code.',
      status: 'live',
      tone: 'sand',
      size: 'standard',
      artClass: 'artPuzzles',
      action: onPuzzles,
    },
    {
      id: 'stats',
      label: 'Stats',
      detail: 'Review local profile records, titles, and history.',
      status: 'live',
      tone: 'olive',
      size: 'standard',
      artClass: 'artStats',
      action: onRoost,
    },
    {
      id: 'collection',
      label: 'Collection',
      detail: 'Pieces, boards, and modifier vault.',
      status: 'live',
      tone: 'plum',
      size: 'standard',
      artClass: 'artCollection',
      action: onCollection,
    },
    ...(onSkins
      ? [
          {
            id: 'skins',
            label: 'Skins',
            detail: 'Change your pieces, board, moves and pigeon.',
            status: 'live' as const,
            tone: 'plum' as const,
            size: 'standard' as const,
            artClass: 'artSkins',
            action: onSkins,
            isNew: newDots?.has('skins'),
          },
        ]
      : []),
    ...(onScrapbook
      ? [
          {
            id: 'scrapbook',
            label: 'Scrapbook',
            detail: 'Items found, card Mastery and Trinkets.',
            status: 'live' as const,
            tone: 'plum' as const,
            size: 'standard' as const,
            artClass: 'artScrapbook',
            action: onScrapbook,
            isNew: newDots?.has('scrapbook'),
          },
        ]
      : []),
    {
      id: 'online',
      label: 'Online',
      detail: 'Play a friend with a room code.',
      status: 'live',
      tone: 'blue',
      size: 'standard',
      artClass: 'artOnline',
      action: onOnline,
    },
    {
      id: 'settings',
      label: 'Settings',
      detail: 'Adjust audio, board display, and gameplay options.',
      status: 'live',
      tone: 'slate',
      size: 'settings',
      artClass: 'artSettings',
      action: onSettings,
    },
  ];

  return (
    <div className={styles.root}>
      <div className={styles.scroll}>
        {/* Quick access at the top. It scrolls away with the page, so it never floats over the menu (#638). The larger buttons below stay too. */}
        <nav className={styles.quickBar} aria-label="Quick access">
          {(
            <button
              type="button"
              className={styles.quickButton}
              aria-label="Park menu"
              title="Park menu"
              onClick={() => {
                playClick();
                onPark();
              }}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="9" r="5" />
                <path d="M12 14v7M8 21h8" />
              </svg>
            </button>
          )}
          <span className={styles.quickWrap}>
            <button
              type="button"
              className={styles.quickButton}
              aria-label={`Profile: ${profileName}${newDots?.has('profile') ? ', something new' : ''}`}
              title="Profile"
              onClick={() => {
                playClick();
                onProfile();
              }}
            >
              <span className={styles.quickInitial} aria-hidden="true">
                <PigeonAvatar parts={pigeon} size={40} className={styles.quickAvatar} />
              </span>
            </button>
            {/* Outside the round button, which clips what is inside it. */}
            {newDots?.has('profile') && <span className={`${styles.newDot} ${styles.quickDot}`} aria-hidden="true" />}
          </span>
          {onAchievements && (
            <button
              type="button"
              className={styles.quickButton}
              aria-label="Achievements"
              title="Achievements"
              onClick={() => {
                playClick();
                onAchievements();
              }}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" className={styles.quickIcon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
                <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" />
              </svg>
            </button>
          )}
          <button
            type="button"
            className={styles.quickButton}
            aria-label="Settings"
            title="Settings"
            onClick={() => {
              playClick();
              onSettings();
            }}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" className={styles.quickIcon}>
              <path
                fill="currentColor"
                d="M19.14 12.94c.04-.31.06-.62.06-.94s-.02-.63-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.47.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.74 8.87a.47.47 0 0 0 .12.61l2.03 1.58c-.05.31-.09.63-.09.94s.02.63.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.48.48 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"
              />
            </svg>
          </button>
        </nav>
        <main className={styles.poster} aria-label="Pigeon Chess main menu">
          <section className={styles.brandPanel} aria-labelledby="main-menu-title">
            <div className={styles.brandMark} aria-hidden="true">
              {'\u2654'}
            </div>
            <h1 id="main-menu-title" className={styles.brandTitle}>
              <span>Pigeon</span>
              <span>Chess</span>
            </h1>
            <p className={styles.brandSubtitle}>
              Local roguelike chess with strange modifiers, persistent records, and one very
              confident bot.
            </p>

            <button
              type="button"
              className={styles.profileButton}
              onClick={() => {
                playClick();
                onProfile();
              }}
            >
              <span className={styles.profileInitial} aria-hidden="true">
                <PigeonAvatar parts={pigeon} size={48} className={styles.profileImage} />
              </span>
              <span className={styles.profileText}>
                <span className={styles.profileName}>
                  {profileName}
                  {!linked && <span className={styles.guestTag}>Guest</span>}
                </span>
                <span className={styles.profileMeta}>
                  Lv {profileLevel} / ELO {profile.elo} / {selectedTitle}
                </span>
              </span>
            </button>

            {!linked && (
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => {
                  playClick();
                  onLinkAccount();
                }}
              >
                <span>Link account</span>
                <span className={styles.linkHint}>Save progress and play online</span>
              </button>
            )}

            <button
              type="button"
              className={styles.friendsButton}
              data-menu-card="ongoing"
              onClick={() => {
                playClick();
                onOngoing();
              }}
            >
              <span>Ongoing games</span>
              <span className={styles.linkHint}>
                {ongoingCount === 0 ? 'Bot and online games' : `${ongoingCount} bot game${ongoingCount === 1 ? '' : 's'} in progress`}
              </span>
            </button>

            <button
              type="button"
              className={styles.friendsButton}
              data-menu-card="replays"
              onClick={onReplays}
            >
              <span>Replays</span>
              <span className={styles.linkHint}>Watch finished games again</span>
            </button>

            <button
              type="button"
              className={styles.friendsButton}
              onClick={() => {
                playClick();
                onFriends();
              }}
            >
              <span>Friends</span>
              {friendsBadge > 0 && (
                <span className={styles.friendsBadge} aria-label={`${friendsBadge} new`}>{friendsBadge}</span>
              )}
            </button>

            <button
              type="button"
              className={styles.friendsButton}
              onClick={() => {
                playClick();
                onTutorial();
              }}
            >
              <span>How to play{newDots?.has('coach') && <NewDot />}</span>
              <span className={styles.linkHint}>Guided match vs Chick</span>
            </button>

            {onRoadmap && (
              <button
                type="button"
                className={styles.friendsButton}
                onClick={() => {
                  playClick();
                  onRoadmap();
                }}
              >
                <span>Roadmap</span>
                <span className={styles.linkHint}>What's new and what's coming</span>
              </button>
            )}

            <a
              className={styles.friendsButton}
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playClick()}
            >
              <span>Join our Discord</span>
              <span className={styles.linkHint}>Chat, news and bug reports</span>
            </a>

            {onAdmin && (
              <button
                type="button"
                className={styles.friendsButton}
                onClick={() => {
                  playClick();
                  onAdmin();
                }}
              >
                <span>Admin</span>
                <span className={styles.linkHint}>Stats, surveys and moderation</span>
              </button>
            )}

            <dl className={styles.brandStats}>
              <div>
                <dt>Live Mods</dt>
                <dd>{LIVE_MODIFIER_COUNT}</dd>
              </div>
              <div>
                <dt>Most Played</dt>
                <dd>{favoriteModifierName}</dd>
              </div>
            </dl>
          </section>

          <section className={styles.cardDeck} aria-label="Game modes">
            {cards.map(card => (
              <ModeCard key={card.id} card={card} />
            ))}
          </section>
        </main>
      </div>
    </div>
  );
}
