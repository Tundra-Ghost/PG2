/**
 * Every achievement's name and text, in one place so they are easy to rename (#275).
 *
 * - Change `name` and `description` freely. Never change an `id`: players' saved
 *   progress is keyed by it.
 * - `secret: true` shows the card as "???" until it is unlocked.
 * - `comingSoon` hides the card, and stops it unlocking, until that feature is
 *   switched on in LIVE_FEATURES below.
 * - What unlocks each card lives in `rules.ts`, under the same id.
 */

export type AchievementCategory = 'starter' | 'skill' | 'modifier' | 'bot' | 'online' | 'clock' | 'social' | 'mastery' | 'collection' | 'coming';

/** Features some achievements wait for. Set one to true when it ships. */
export const LIVE_FEATURES = {
  /** Match replays (#274). */
  replays: true,
  /** 2v1 games (#256). */
  twoVsOne: true,
  /** The pigeon avatar editor (docs/progression.md section 5). */
  avatar: true,
  /** Seasonal events with their own items. */
  events: false,
  /** The Crayon set's art (Tower 1 reward). */
  crayonSet: true,
};

export type AchievementFeature = keyof typeof LIVE_FEATURES;

/** Kinds of game an achievement can count. */
export type GameScope = 'ranked' | 'strongBot' | 'online' | 'challenge' | 'story' | 'quick';

/** How each kind of game reads on screen. */
export const SCOPE_LABELS: Record<GameScope, string> = {
  ranked: 'Ranked',
  strongBot: 'Pigeon+',
  online: 'Online',
  challenge: 'Friend challenge',
  story: 'Story',
  quick: 'Bot games',
};

/** Bots that count as "Pigeon or stronger". */
export const STRONG_BOTS: readonly string[] = ['pigeon', 'magnus'];

/** The usual rule: ranked online games, or a bot at Pigeon's level or above. */
const SERIOUS: GameScope[] = ['ranked', 'strongBot'];

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  secret?: boolean;
  comingSoon?: AchievementFeature;
  /** Games that count. Left out: every game. */
  where?: GameScope[];
  rare?: boolean;
  /**
   * Mega-rare: the hardest cards. Shown with their own tag, and a player who opts in
   * gets a line in the Discord achievements feed. Always server-checked, so nobody can fake one.
   */
  megaRare?: boolean;
  /** Where to earn it, for cards no game scope covers (Puzzles, Replays, Scrapbook). */
  hint?: string;
  /** The Collection items (catalog ids) the unlock gives. docs/progression.md section 2.2. */
  reward?: string | readonly string[];
}

/**
 * Cards for features the owner has not announced yet (the capture streak). They never go
 * to the Discord feed, and their rewards do not count toward collection goals such as
 * Hall of Frames, until then (CLAUDE.md, Privacy). Remove an id here at launch.
 */
export const UNANNOUNCED_ACHIEVEMENTS: readonly string[] = ['ach_capture_streak', 'ach_big_finish'];

/** Section headings on the Achievements screen, in order. */
export const ACHIEVEMENT_CATEGORIES: { id: AchievementCategory; name: string }[] = [
  { id: 'starter', name: 'Starter' },
  { id: 'skill', name: 'Chess skill' },
  { id: 'modifier', name: 'Modifiers' },
  { id: 'bot', name: 'Bots' },
  { id: 'online', name: 'Online and ranked' },
  { id: 'clock', name: 'Clock' },
  { id: 'social', name: 'Social' },
  { id: 'mastery', name: 'Mastery' },
  { id: 'collection', name: 'Collection' },
  { id: 'coming', name: 'Coming soon' },
];

export const ACHIEVEMENTS: AchievementDefinition[] = [
  // Starter. These ids come from the first 8 achievements: keep them.
  { id: 'ach_first_flight', name: 'First Flight', description: 'Play your first recorded match in Pigeon Chess.', category: 'starter' },
  { id: 'ach_first_win', name: 'First Crumb', description: 'Win your first recorded match.', category: 'starter' },
  { id: 'ach_story_runner', name: 'Tower Walker', description: 'Play 5 Story matches.', category: 'starter', where: ['story'] },
  { id: 'ach_quick_draw', name: 'Lunch Break Tactician', description: 'Play 5 bot matches.', category: 'starter', where: ['quick'] },
  { id: 'ach_ten_games', name: 'Seasoned Forager', description: 'Reach 10 total games played.', category: 'starter' },
  { id: 'ach_three_wins', name: 'Bread Winner', description: 'Earn 3 wins in any mode.', category: 'starter', reward: 'trinket:short_chain' },
  { id: 'ach_modifier_drafter', name: 'Chaos Courier', description: 'Draft modifiers in 3 separate matches.', category: 'starter', reward: 'trinket:warm_up' },
  { id: 'ach_returning_pigeon', name: 'Returning Pigeon', description: 'Stay on Pigeon Chess for 7 days.', category: 'starter' },

  // Chess skill
  { id: 'ach_flawless_feathers', name: 'Flawless Feathers', description: 'Win without losing a piece.', category: 'skill', where: SERIOUS, reward: 'title:untouchable' },
  { id: 'ach_comeback_coo', name: 'Comeback Coo', description: 'Win after being 10 or more points down.', category: 'skill', where: SERIOUS, rare: true, reward: 'title:comeback_kid' },
  { id: 'ach_fowl_play', name: 'Fowl Play', description: 'Capture en passant.', category: 'skill', secret: true, where: SERIOUS, reward: 'title:fowl_player' },
  { id: 'ach_knightmare', name: 'Knightmare', description: 'Promote a pawn to a knight.', category: 'skill', secret: true, where: SERIOUS, rare: true, reward: 'title:knightmare' },
  { id: 'ach_pawn_parade', name: 'Pawn Parade', description: 'Promote 3 pawns in one game.', category: 'skill', where: SERIOUS },
  { id: 'ach_quick_peck', name: 'Quick Peck', description: 'Checkmate in 15 moves or fewer.', category: 'skill', where: SERIOUS },
  { id: 'ach_last_bird', name: 'Last Bird Standing', description: 'Win with only your King and one other piece.', category: 'skill', where: SERIOUS },
  // The capture streak (docs/design/tactical-nuke.md section 5). Placeholder names until the owner announces it.
  { id: 'ach_capture_streak', name: 'Fifteen In A Row', description: 'Capture 15 enemy pieces in a row without losing one.', category: 'skill', where: ['strongBot', 'online', 'story'], rare: true, reward: 'title:on_a_roll' },
  { id: 'ach_big_finish', name: 'Big Finish', description: 'Earn and use the Big Finish.', category: 'skill', where: ['online', 'story'], secret: true, rare: true, megaRare: true, reward: ['title:big_finish', 'frame:breadcrumb_bloom'] },
  { id: 'ach_stale_bread', name: 'Stale Bread', description: 'Draw by stalemate.', category: 'skill', secret: true, where: SERIOUS, reward: 'keepsake:stale_bread' },

  // Modifiers
  { id: 'ach_full_deck', name: 'Full Deck', description: 'Play a game with each of the 100 modifiers.', category: 'modifier', where: SERIOUS, rare: true, reward: 'frame:full_deck' },
  { id: 'ach_collector', name: 'Collector', description: 'Win with 25 different modifiers in your draft.', category: 'modifier', where: SERIOUS, rare: true },
  { id: 'ach_big_spender', name: 'Big Spender', description: 'Use your full draft budget.', category: 'modifier', where: SERIOUS },
  { id: 'ach_bare_beak', name: 'Bare Beak', description: 'Win a drafted match with 0 points drafted.', category: 'modifier', where: SERIOUS },
  { id: 'ach_leap_of_faith', name: 'Blind Draft', description: 'Win after drafting with Random.', category: 'modifier', where: SERIOUS },
  { id: 'ach_feeling_lucky', name: 'Feeling Lucky', description: 'Use Random in 10 drafts.', category: 'modifier', where: SERIOUS },
  { id: 'ach_fog_walker', name: 'Fog Walker', description: 'Win a game with a Fog of War card in play.', category: 'modifier', where: SERIOUS, reward: 'trinket:long_cloak' },
  { id: 'ach_curse_breaker', name: 'Curse Breaker', description: 'Win while a curse is on you.', category: 'modifier', where: SERIOUS, reward: 'title:curse_breaker' },

  // Bots
  { id: 'ach_chick_chaser', name: 'Chick Chaser', description: 'Beat Chick.', category: 'bot' },
  { id: 'ach_pigeon_plucker', name: 'Pigeon Plucker', description: 'Beat Pigeon.', category: 'bot' },
  { id: 'ach_pecking_order', name: 'Pecking Order', description: 'Beat Pigeon 5 times in a row.', category: 'bot', rare: true, reward: 'title:top_pigeon' },

  // Online and ranked
  { id: 'ach_first_contact', name: 'First Contact', description: 'Finish an online game.', category: 'online', where: ['online'] },
  { id: 'ach_ranked_debut', name: 'Ranked Debut', description: 'Finish 5 ranked games.', category: 'online', where: ['ranked'] },
  { id: 'ach_ladder_climber', name: 'Ladder Climber', description: 'Reach 1400 ELO.', category: 'online', reward: 'frame:ladder' },
  { id: 'ach_city_master', name: 'City Master', description: 'Reach 1600 ELO.', category: 'online', rare: true, reward: 'frame:city' },
  { id: 'ach_hot_streak', name: 'Hot Streak', description: 'Win 5 ranked games in a row.', category: 'online', where: ['ranked'], rare: true, reward: 'title:on_fire' },

  // Clock
  { id: 'ach_photo_finish', name: 'Photo Finish', description: 'Win with under 1 second left on your clock.', category: 'clock', where: SERIOUS, rare: true, reward: 'keepsake:stopwatch' },
  { id: 'ach_bullet_proof', name: 'Bullet Proof', description: 'Win 10 Bullet games.', category: 'clock', where: SERIOUS, reward: 'title:bullet_proof' },
  { id: 'ach_flag_bearer', name: 'Flag Bearer', description: 'Win on time.', category: 'clock', where: SERIOUS },

  // Social
  { id: 'ach_flock_together', name: 'Flock Together', description: 'Have 3 friends.', category: 'social' },
  { id: 'ach_challenge_accepted', name: 'Challenge Accepted', description: 'Finish a friend challenge.', category: 'social', where: ['challenge'] },

  // Mastery (docs/progression.md section 6)
  { id: 'ach_first_level', name: 'Level Up, Coo', description: 'Reach Mastery 2 on any card.', category: 'mastery', reward: 'frame:bronze' },
  { id: 'ach_first_master', name: 'Card Shark', description: 'Reach Mastery 5 on any card.', category: 'mastery', reward: 'title:card_shark' },
  { id: 'ach_ten_masters', name: 'House Rules', description: 'Reach Mastery 5 on 10 cards.', category: 'mastery', rare: true, reward: 'title:house_rules' },
  { id: 'ach_grand_master', name: 'Grand Pigeon', description: 'Reach Mastery 5 on 25 cards.', category: 'mastery', rare: true, reward: 'avatar:golden_baguette' },
  { id: 'ach_all_categories', name: 'Well Rounded', description: 'Reach Mastery 3 on a card from each category.', category: 'mastery', reward: 'avatar:graduation_cap' },
  { id: 'ach_first_trinket', name: 'Shiny Thing', description: 'Socket your first Trinket.', category: 'mastery', reward: 'avatar:bottle_cap' },
  // Story runs (docs/story/README.md section 10). Judged from the run's own choices, so a server-checked run counts the same.
  { id: 'ach_tower_1', name: 'Bird-Approved', description: 'Beat Wren, the Prodigy, at the top of Tower 1.', category: 'bot', where: ['story'] },
  { id: 'ach_margaret_respected', name: 'Professional Courtesy', description: 'Beat Wren without capturing Margaret.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_playing_along', name: 'Playing Along', description: 'Checkmate Wren while one of their Pretend Rules is in play.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_not_a_scratch', name: 'Not a Scratch', description: 'Beat any Tower boss with all 16 of your pieces still on the board.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_window_shopping', name: 'Window Shopping', description: 'Clear a Tower without stopping at its shop.', category: 'bot', where: ['story'] },
  { id: 'ach_composed', name: 'Perfectly Composed', description: 'Clear a Tower with Madness at 0 the whole run.', category: 'bot', where: ['story'] },
  { id: 'ach_empty_pockets', name: 'Empty Pockets', description: 'Clear Tower 5 without bringing a Trinket to any match of the run.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_utterly_cuckoo', name: 'Utterly Cuckoo', description: 'Reach 100 Madness in a Story run.', category: 'bot', where: ['story'] },
  { id: 'ach_crumb_hoarder', name: 'Crumb Hoarder', description: 'Hold 100 Feathers at once in a Story run.', category: 'bot', where: ['story'] },
  { id: 'ach_first_run', name: 'The Long Way Up', description: 'Play a Story run through to its last match, win or lose.', category: 'bot', where: ['story'] },
  { id: 'ach_tower_2', name: 'On Schedule', description: 'Beat the Archivist at the top of Tower 2.', category: 'bot', where: ['story'] },
  { id: 'ach_rewritten', name: 'Rewritten', description: 'Beat the Archivist without letting a single Footnote happen.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_defy_prophecy', name: 'Not Today', description: 'Refuse 3 of the Archivist\'s Prophecies in one fight and win.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_tower_3', name: 'Green Fingers', description: 'Beat the Groundskeeper at the top of Tower 3.', category: 'bot', where: ['story'] },
  { id: 'ach_light_footed', name: 'Light Footed', description: 'Beat the Groundskeeper without trampling a seedling.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_tower_4', name: 'Plenipotentiary', description: 'Beat the Diplomat at the top of Tower 4.', category: 'bot', where: ['story'] },
  { id: 'ach_no_deal', name: 'No Deal', description: 'Beat the Diplomat having refused every Treaty.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_tower_5', name: 'World Champion', description: 'Beat the Flock at the top of Tower 5.', category: 'bot', where: ['story'] },
  { id: 'ach_quorum', name: 'Quorum', description: 'Beat the Flock with every bloc still holding a voter.', category: 'bot', where: ['story'], rare: true, reward: 'piece:geralds_crown:king' },
  { id: 'ach_gerald_votes', name: 'Gerald Votes', description: 'Reach the Full Flock Sitting against the Flock.', category: 'bot', where: ['story'] },
  { id: 'ach_mirror_match', name: 'Mirror Match', description: 'Beat your Reflection while bringing 5 cards.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_hedge_fund', name: 'Hedge Fund', description: 'Win a Tower 3 boss fight in which 6 or more hedges grew.', category: 'bot', where: ['story'], rare: true },
  { id: 'ach_full_sockets', name: 'Fully Loaded', description: 'Win a Story match with a card holding 2 Trinkets.', category: 'mastery', where: ['story'], reward: 'avatar:gold_chain' },
  { id: 'ach_curse_master', name: 'Pact Keeper', description: 'Reach Mastery 5 on a curse.', category: 'mastery', reward: 'avatar:suspicious_eyes' },
  { id: 'ach_base_instinct', name: 'Purist', description: 'Win 10 ranked games with a Mastery 5 card in your draft.', category: 'mastery', where: ['ranked'], rare: true, reward: 'frame:parchment_gold' },

  // Collection
  { id: 'ach_first_find', name: 'Finders Keepers', description: 'Add your first item to the Scrapbook.', category: 'collection' },
  { id: 'ach_fifty_items', name: 'Magpie Envy', description: 'Collect 50 items.', category: 'collection', reward: 'avatar:pied_feathers' },
  { id: 'ach_hundred_items', name: 'Feather Storm', description: 'Collect 100 items.', category: 'collection', rare: true, reward: 'move:feather_storm' },
  { id: 'ach_full_set', name: 'Complete Set', description: 'Collect a whole piece set beyond the starter sets.', category: 'collection', reward: 'frame:full_set' },
  { id: 'ach_all_boards', name: 'Floor Plan', description: 'Collect every board theme.', category: 'collection', rare: true, reward: 'board:gilded_gerald' },
  { id: 'ach_mixed_set', name: 'Mismatched Socks', description: 'Win with pieces from 3 different sets.', category: 'collection', where: SERIOUS, reward: 'avatar:odd_socks' },
  { id: 'ach_dress_up', name: 'Dressed To Peck', description: 'Equip a feather, a hat and an item on your pigeon.', category: 'collection', comingSoon: 'avatar', reward: 'keepsake:tiny_trophy' },
  { id: 'ach_crayon_court', name: 'Fridge Worthy', description: 'Win a Story match using the full Crayon set.', category: 'collection', where: ['story'], secret: true, comingSoon: 'crayonSet', reward: 'frame:fridge_magnet' },
  { id: 'ach_event_bird', name: 'Seasonal Migrant', description: 'Collect an item from an event.', category: 'collection', comingSoon: 'events', reward: 'avatar:winter_beanie' },
  { id: 'ach_crumb_crown', name: 'Crumb Royalty', description: 'Unlock every Modifiers achievement.', category: 'collection', rare: true, reward: 'avatar:crumb_crown' },

  // Mythic goals
  { id: 'ach_sky_king', name: 'King of the Sky', description: 'Reach 1800 ELO.', category: 'online', rare: true, reward: 'title:pigeon_king' },
  { id: 'ach_century', name: 'Century Flock', description: 'Win 100 games.', category: 'starter', rare: true, reward: 'board:moonlit_park' },
  { id: 'ach_magnus_slayer', name: 'Giant Slayer', description: 'Beat Magnus 10 times.', category: 'bot', rare: true, reward: 'avatar:golden_feathers' },
  { id: 'ach_completionist', name: 'Scrapbook Keeper', description: 'Unlock 50 achievements.', category: 'collection', rare: true, reward: 'frame:aurora' },
  // Uber-rare goals: the hardest collections, each with an animated Mythic.
  { id: 'ach_mythic_hoard', name: 'Mythic Hoard', description: 'Hold 10 Mythic items.', category: 'collection', hint: 'Scrapbook', rare: true, megaRare: true, reward: 'pieces:phosphor' },
  { id: 'ach_hall_of_frames', name: 'Hall of Frames', description: 'Collect every avatar frame.', category: 'collection', hint: 'Scrapbook', rare: true, megaRare: true, reward: 'avatar:prism_feathers' },
  { id: 'ach_fully_feathered', name: 'Fully Feathered', description: 'Fill the Pigeon parts page of the Scrapbook.', category: 'collection', hint: 'Scrapbook', rare: true, megaRare: true, reward: 'avatar:halo' },

  // More goals: the Coach, 2v1, piece sets, the Scrapbook, Mastery, online, puzzles and replays.
  { id: 'ach_coach_graduate', name: 'Top of the Class', description: 'Finish a Coach graduation match.', category: 'starter', where: ['quick'], hint: 'Coach graduation match' },
  { id: 'ach_honor_roll', name: 'Honor Roll', description: 'Graduate from both Coach tracks: Chess Basics and Modifier School.', category: 'starter', where: ['quick'], hint: 'Coach graduation matches' },
  { id: 'ach_tag_team', name: 'Tag Team', description: 'Win 5 2v1 games with a friend. Your friend needs 5 ranked games and their own connection, and only 2 wins together count each day.', category: 'online', where: ['online'], hint: '2v1 games' },
  { id: 'ach_safe_hands', name: 'Safe Hands', description: 'Win a 2v1 game without losing a piece.', category: 'online', where: ['online'], hint: '2v1 games', rare: true },
  { id: 'ach_bench_warmer', name: 'Bench Warmer', description: 'Finish 50 ranked games.', category: 'online', where: ['ranked'] },
  { id: 'ach_unstoppable', name: 'Unstoppable', description: 'Win 10 ranked games in a row. Wins against new accounts, players on your connection, or the same player more than twice a day are skipped.', category: 'online', where: ['ranked'], rare: true, megaRare: true },
  { id: 'ach_bird_of_prey', name: 'Bird of Prey', description: 'Reach 2000 ELO.', category: 'online', hint: 'Ranked games', rare: true, megaRare: true },
  { id: 'ach_birds_of_a_feather', name: 'Birds of a Feather', description: 'Win with every piece in the Pigeon Set.', category: 'collection', where: SERIOUS },
  { id: 'ach_costume_party', name: 'Costume Party', description: 'Win games in 5 different main piece sets.', category: 'collection', where: SERIOUS },
  { id: 'ach_pocket_lint', name: 'Pocket Lint', description: 'Find 25 items for the Scrapbook.', category: 'collection', hint: 'Scrapbook' },
  { id: 'ach_showroom', name: 'Showroom', description: 'Collect 3 whole piece sets beyond the starter sets.', category: 'collection', hint: 'Scrapbook', rare: true },
  { id: 'ach_regular_rotation', name: 'Regular Rotation', description: 'Reach Mastery 3 on 10 cards.', category: 'mastery', hint: 'Card Mastery' },
  { id: 'ach_living_legend', name: 'Living Legend', description: 'Reach Mastery 5 on 50 cards.', category: 'mastery', hint: 'Card Mastery', rare: true, megaRare: true },
  { id: 'ach_brain_teaser', name: 'Brain Teaser', description: 'Solve a built-in puzzle.', category: 'skill', hint: 'Puzzles' },
  { id: 'ach_puzzle_box', name: 'Puzzle Box', description: 'Solve 4 different built-in puzzles.', category: 'skill', hint: 'Puzzles' },
  { id: 'ach_film_study', name: 'Film Study', description: 'Watch 20 different replays to the end.', category: 'online', hint: 'Replays' },

  // Coming soon
  { id: 'ach_instant_replay', name: 'Instant Replay', description: 'Watch 5 replays.', category: 'online', comingSoon: 'replays' },
  { id: 'ach_dynamic_duo', name: 'Dynamic Duo', description: 'Win a 2v1 game.', category: 'online', comingSoon: 'twoVsOne' },
  { id: 'ach_second_wind', name: 'Second Wind', description: 'Revive your partner in 2v1.', category: 'online', comingSoon: 'twoVsOne' },
];

/** The "Counts in" line for a card: its hint, else the games that count, or null when every game counts. */
export function scopeLabel(def: AchievementDefinition): string | null {
  if (def.hint) return def.hint;
  return def.where?.length ? def.where.map(scope => SCOPE_LABELS[scope]).join(' or ') : null;
}

/** True when the card's feature has shipped (or it waits for none). */
export function isAchievementLive(def: AchievementDefinition): boolean {
  return !def.comingSoon || LIVE_FEATURES[def.comingSoon];
}
