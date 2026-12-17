import { getFavoriteModifiers, getProfileLevel, getSelectedTitle, type LocalProfile } from '../../profile';
import { ALL_MODIFIERS, LIVE_MODIFIER_COUNT } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { DISCORD_INVITE_URL } from '../../community';
import styles from './MainMenu.module.css';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';
import { ParkTopBar } from '../ParkUI/ParkUI';
import playArt from '../../assets/parkday/A.webp';
import onlineArt from '../../assets/parkday/B.webp';
import puzzlesArt from '../../assets/parkday/C.webp';
import campaignArt from '../../assets/menu/crown.webp';
import ongoingArt from '../../assets/roost/map.webp';

interface MainMenuProps {
  onPlay: (mode: 'run' | 'quick') => void;
  onSettings: () => void;
  onProfile: () => void;
  onRoost: () => void;
  /** Opens the Achievements screen (#275). Without it the Achievements button is hidden. */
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

function getModifierName(id: string): string {
  return ALL_MODIFIERS.find((mod) => mod.id === id)?.name ?? id;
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

  /** One menu row: a name, an optional short line under it, and an optional dot or badge. */
  const row = (
    id: string,
    label: string,
    detail: string | null,
    action: () => void,
    opts: { primary?: boolean; quiet?: boolean; dot?: boolean; badge?: number; art?: string } = {},
  ) => (
    <li key={id}>
      <button
        type="button"
        className={opts.quiet ? styles.quiet : `${opts.primary ? styles.hero : ''} ${styles.plank}`}
        data-menu-card={id}
        onClick={() => {
          playClick();
          action();
        }}
      >
        {opts.art && (
          <span className={styles.thumb} style={{ backgroundImage: `url(${opts.art})` }} aria-hidden="true" />
        )}
        <span className={styles.rowText}>
          <span className={styles.rowName}>
            {label}
            {opts.dot && <NewDot />}
            {!!opts.badge && opts.badge > 0 && (
              <span className={styles.badge} aria-label={`${opts.badge} new`}>
                {opts.badge}
              </span>
            )}
          </span>
          {detail && <span className={styles.rowDetail}>{detail}</span>}
        </span>
      </button>
    </li>
  );

  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <main className={styles.panel} aria-labelledby="main-menu-title">
        <ParkTopBar onBack={onPark} backLabel="Park">
          <h1 id="main-menu-title" className={styles.title}>
            Pigeon Chess
          </h1>
        </ParkTopBar>
        <div className={styles.identity}>
          <button
            type="button"
            className={`park-card ${styles.profile}`}
            aria-label={`Profile: ${profileName}${linked ? '' : ', guest'}, Level ${profileLevel}, Elo ${profile.elo}, ${selectedTitle}${newDots?.has('profile') ? ', something new' : ''}`}
            onClick={() => {
              playClick();
              onProfile();
            }}
          >
            <span className={styles.avatar} aria-hidden="true">
              <PigeonAvatar parts={pigeon} size={48} />
            </span>
            <span className={styles.profileText} aria-hidden="true">
              <span className={styles.profileName}>
                {profileName}
                {!linked && <span className={styles.guest}>Guest</span>}
              </span>
              <span className={styles.profileMeta}>
                Level {profileLevel} · Elo {profile.elo} · {selectedTitle}
              </span>
            </span>
            {newDots?.has('profile') && (
              <span className={`${styles.newDot} ${styles.profileDot}`} aria-hidden="true" />
            )}
          </button>

          {!linked && (
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                playClick();
                onLinkAccount();
              }}
            >
              <span className={styles.rowName}>Link account</span>
              <span className={styles.rowDetail}>Save progress and play online</span>
            </button>
          )}
        </div>
        <section className={styles.games} aria-labelledby="menu-play">
          <h2 id="menu-play" className={styles.group}>
            Play
          </h2>
          <ul className={styles.planks}>
            {row('story', 'Rule the Roost', 'Campaign · Six districts · 60 battles', onStory, {
              primary: true,
              dot: newDots?.has('story'),
              art: campaignArt,
            })}
            {row('play', 'Play', 'Bot duels and practice', () => onPlay('run'), { art: playArt })}
            {row('online', 'Online', 'Challenge a friend', onOnline, { art: onlineArt })}
            {row('puzzles', 'Puzzles', 'Build and share puzzles', onPuzzles, { art: puzzlesArt })}
            {row(
              'ongoing',
              'Ongoing games',
              ongoingCount === 0
                ? 'Bot and online games'
                : `${ongoingCount} bot game${ongoingCount === 1 ? '' : 's'} in progress`,
              onOngoing,
              { art: ongoingArt },
            )}
          </ul>
        </section>

        <section aria-labelledby="menu-yours">
          <h2 id="menu-yours" className={styles.group}>
            Your flock
          </h2>
          <ul className={styles.quiets}>
            {row('stats', 'Stats', null, onRoost, { quiet: true })}
            {onAchievements && row('achievements', 'Achievements', null, onAchievements, { quiet: true })}
            {row('collection', 'Modifier vault', null, onCollection, { quiet: true })}
            {onSkins && row('skins', 'Skins', null, onSkins, { quiet: true, dot: newDots?.has('skins') })}
            {onScrapbook &&
              row('scrapbook', 'Scrapbook', null, onScrapbook, { quiet: true, dot: newDots?.has('scrapbook') })}
            {row('replays', 'Replays', null, onReplays, { quiet: true })}
            {row('friends', 'Friends', null, onFriends, { quiet: true, badge: friendsBadge })}
          </ul>
        </section>

        <section aria-labelledby="menu-help">
          <h2 id="menu-help" className={styles.group}>
            Settings and help
          </h2>
          <ul className={styles.quiets}>
            {row('settings', 'Settings', null, onSettings, { quiet: true })}
            {row('coach', 'How to play', null, onTutorial, { quiet: true, dot: newDots?.has('coach') })}
            {onRoadmap && row('roadmap', 'Roadmap', null, onRoadmap, { quiet: true })}
            <li>
              <a
                className={styles.quiet}
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => playClick()}
              >
                <span className={styles.rowName}>
                  Discord<span className={styles.srOnly}> (opens in a new tab)</span>
                </span>
              </a>
            </li>
            {onAdmin && row('admin', 'Admin', null, onAdmin, { quiet: true })}
          </ul>
        </section>

        <p className={styles.footer}>
          {LIVE_MODIFIER_COUNT} live modifiers · Most played: {favoriteModifierName}
        </p>
      </main>
    </div>
  );
}
