import { randomInt, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  TOWER_IDS,
  draftMasteryOf,
  duplicateDrop,
  fitsSlot,
  gameFacts,
  getItem,
  grantItems,
  masteryLevel,
  modifierRegistry,
  quirksAllowed,
  slotsFor,
  setsInUse,
  snapshotCosts,
  clientTiers,
  runCosts,
  withCosts,
  isFullCrayon,
  storyClearRewards,
  storyDrop,
  storyRunRewards,
  clearMadness,
  serverOnlyClearItem,
  verifyStoryRun,
  type CardCosts,
  type MasterySave,
  type RunAction,
  type RunRecord,
  type SkinChoice,
  type TowerId,
  type GameStatLine,
  type VerifiedMatch,
  statLineFromState,
  snapshotRunPools,
  rareNapkinUnlocks,
  runCountsAsFinished,
  SHOP_RUN_VERSION,
  LONG_MAP_RULES,
  isNpcLoadoutRules,
  type NpcLoadoutRules,
  isNpcQuirkRules,
  STALEMATE_REMATCH_RULES,
  TEACHING_LINKS_RULES,
  type NpcQuirkRules,
  FRESH_OFFER_RULES,
  FRESH_ROOST_RULES,
  isOfferRules,
  type OfferRules,
  type RunPools,
  RUN_LIMITS,
  cleanTree,
  treeBlocker,
  treeBonuses,
  treeNode,
} from '@pigeon-chess/game-core';
import type { PlayerStats } from './playerStats';
import type { Accounts } from './accounts';
import type { AchievementStore } from './achievements';
import type { ProgressionStore } from './progression';

/**
 * Server-checked Story runs (docs/story/README.md section 11, docs/progression.md
 * section 10). A signed-in player's run starts here: the server picks the seed
 * and keeps the run. The browser sends the run's choices as it goes. The server
 * plays the whole run again (`verifyStoryRun`) and only then pays: Mastery XP and
 * achievements for each match, Trinket drops (or duplicate XP), and at the end
 * Prestige, the Tower clear items and Viktor's Monocle. Each is paid once.
 *
 * A run that does not check out pays nothing more and is closed. The browser
 * shows a friendly note; the run itself carries on locally.
 */

export const STORY_NOTE = {
  rejected: "This run couldn't be checked, so it gives no account rewards. You can keep playing it.",
  busy: 'Checking runs is busy. Try again in a moment.',
  replaced: 'A newer run started on your account, so this one gives no account rewards.',
} as const;

/** Most runs one account may start in a day. */
export const MAX_RUNS_PER_DAY = 40;
/** Most choices a run may hold (the checker's own limit). Tower 1 needs about 40. */
export const MAX_RUN_ACTIONS = RUN_LIMITS.actions;

export interface StoryProgress {
  prestige: number;
  runsFinished: number;
  /** Runs with at least one match played, for Rare Napkin unlocks (quit runs with no match never count). */
  runsPlayed: number;
  cleared: TowerId[];
  /**
   * Best Madness per Tower on a server-checked clear (clearMadness: the lowest across the
   * boss floor). Missing for a Tower never cleared on a checked run.
   */
  bestMadness: Partial<Record<TowerId, number>>;
  /** Redemption Tree nodes bought (redemption.ts). Missing on older rows: none. */
  tree?: string[];
}

/**
 * The lowest best clear Madness over all five Towers, 0 until each is cleared on a checked
 * run. "All five Towers cleared at Madness X or more" is this stat at X or more
 * (`towersMadnessFloor`, docs/progression.md section 4).
 */
export function towersMadnessFloor(progress: Pick<StoryProgress, 'bestMadness'>): number {
  return Math.min(...TOWER_IDS.map(t => progress.bestMadness[t] ?? 0));
}

export interface StoryGrant {
  items: string[];
  /** Mastery XP from duplicate Trinkets, per card. */
  duplicateXp: Record<string, number>;
  prestige: number;
}

/** `retry`: nothing was decided, the browser should send the run again later. */
export type SyncResult =
  | { ok: true; done: boolean; granted: StoryGrant; progress: StoryProgress }
  | { ok: false; note: string; retry?: true };

/** The most Mastery XP one match can add to a card: 8 from the game and 5 from a duplicate drop. */
const MAX_XP_PER_MATCH = 13;

/** Most full-run checks one account may ask for in a minute. */
export const MAX_CHECKS_PER_MINUTE = 20;

type RunStatus = 'open' | 'done' | 'rejected' | 'replaced';

interface RunRow {
  id: string;
  userId: string;
  tower: number;
  seed: number;
  /** A second seed for Trinket drops, never sent to the browser, so a player cannot shop for seeds that drop what they want. */
  dropSeed: number;
  teachingMap: number;
  implemented: string;
  /** JSON card costs, or null for runs from before costs were kept. */
  costs: string | null;
  /**
   * JSON shop pools (`RunPools`) for a version 3 run; null for older runs, which stay version 2.
   * Newer rows also carry `offerRules` and `mapRules` here (RunRecord), so no new column is needed.
   */
  pools?: string | null;
  actions: string;
  grantedMatches: number;
  status: RunStatus;
  /** When the server started the run (ms). */
  createdAt: number;
}

function recordOf(row: Pick<RunRow, 'id' | 'tower' | 'seed' | 'teachingMap' | 'implemented' | 'costs' | 'pools'>, actions: RunAction[]): RunRecord {
  const pools = row.pools ? (JSON.parse(row.pools) as RunPools & { offerRules?: RunRecord['offerRules']; mapRules?: RunRecord['mapRules']; npcQuirks?: RunRecord['npcQuirks']; npcLoadouts?: RunRecord['npcLoadouts']; stalemateRematch?: RunRecord['stalemateRematch']; teachingLinks?: RunRecord['teachingLinks']; bonuses?: RunRecord['bonuses']; tiers?: RunRecord['tiers'] }) : null;
  return {
    version: pools ? SHOP_RUN_VERSION : 2,
    id: row.id,
    tower: row.tower as TowerId,
    seed: row.seed,
    teachingMap: row.teachingMap === 1,
    // Redemption Tree bonuses the run started with, kept in the pools JSON. Older rows have none.
    bonuses: pools?.bonuses ?? {},
    implemented: JSON.parse(row.implemented) as string[],
    ...(row.costs ? { costs: JSON.parse(row.costs) as CardCosts } : {}),
    // The card Tiers the run started with, kept in the pools JSON. Older rows have none (tiers.ts reads them).
    ...(pools?.tiers ? { tiers: pools.tiers } : {}),
    ...(pools ? { boonPool: pools.boonPool, napkinPool: pools.napkinPool, housePool: pools.housePool } : {}),
    ...(pools?.offerRules !== undefined ? { offerRules: pools.offerRules } : {}),
    ...(pools?.mapRules !== undefined ? { mapRules: pools.mapRules } : {}),
    ...(pools?.npcQuirks !== undefined ? { npcQuirks: pools.npcQuirks } : {}),
    ...(pools?.npcLoadouts !== undefined ? { npcLoadouts: pools.npcLoadouts } : {}),
    ...(pools?.stalemateRematch !== undefined ? { stalemateRematch: pools.stalemateRematch } : {}),
    ...(pools?.teachingLinks !== undefined ? { teachingLinks: pools.teachingLinks } : {}),
    actions,
  };
}

/** One checked Story match as a stats line (playerStats.ts). */
export function storyMatchLine(runId: string, match: VerifiedMatch, finishedAt: number): GameStatLine | null {
  return statLineFromState(match.state, match.viktor, {
    gameKey: `story:${runId}:${match.index}`,
    kind: 'story',
    finishedAt,
    result: match.result,
    drafted: match.cards,
    opponent: { id: null, guest: false, bot: match.bot, eloBefore: null },
    story: { tower: match.run.tower, kind: match.run.kind, cleared: match.run.cleared },
  });
}

/**
 * Stats lines for every match a saved run already paid out, for the stats
 * backfill. The run was checked when it was paid, so Trinkets are not checked again.
 * Match times are spread evenly between the run's start and its last sync.
 */
export function storyRunLines(row: { id: string; tower: number; seed: number; teachingMap: number; implemented: string; costs: string | null; pools?: string | null; actions: string; grantedMatches: number; createdAt: number; updatedAt: number }): GameStatLine[] | null {
  if (row.grantedMatches <= 0) return [];
  const record = recordOf(row, JSON.parse(row.actions) as RunAction[]);
  const verified = withCosts(runCosts(record), () => verifyStoryRun(record, { trinketsAllowed: () => true, startedAt: row.createdAt }));
  if (!verified.ok) return null;
  const span = Math.max(0, row.updatedAt - row.createdAt);
  return verified.matches
    .filter(match => match.index < row.grantedMatches)
    .flatMap(match => {
      const at = row.createdAt + Math.round((span * (match.index + 1)) / row.grantedMatches);
      const line = storyMatchLine(row.id, match, at);
      return line ? [line] : [];
    });
}

export interface StoryRunStore {
  /**
   * `offerRules`: the offer rules the client knows (an older cached client knows none, or only 2, and must replay its own run).
   * `longMaps`: the client knows map rules 2, the longer maps, for the same reason.
   * `tiers`: the client replays with the run's own card Tiers, so the server freezes today's into the run (else the Tiers an old client knows).
   */
  start(userId: string, tower: TowerId, teachingMap: boolean, offerRules?: OfferRules, longMaps?: boolean, treeBonuses?: boolean, npcQuirks?: NpcQuirkRules, npcLoadouts?: NpcLoadoutRules, tiers?: boolean, stalemateRematch?: boolean, teachingLinks?: boolean): RunRecord | 'limit';
  /** Buys a Redemption Tree node with the account's Prestige (redemption.ts). */
  buyTree(userId: string, nodeId: string): { ok: true; progress: StoryProgress } | { ok: false; note: string };
  /** True once the player has beaten this Tower's boss. */
  hasCleared(userId: string, tower: TowerId): boolean;
  sync(userId: string, runId: string, actions: unknown): SyncResult | 'missing';
  progress(userId: string): StoryProgress;
  /**
   * Gives the clear items of every Tower this account has cleared that it does not hold yet
   * (items added to a Tower later, like Coo-rporate Gerald). Returns the items given.
   */
  backfill(userId: string): string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function createStoryRunStore(
  db: DatabaseSync,
  achievements: AchievementStore,
  progression: ProgressionStore,
  skins: (userId: string) => SkinChoice | null = () => null,
  stats: PlayerStats | null = null,
  /** Where a new run's seed comes from. Random; tests pass fixed seeds so a run plays the same every time. */
  runSeed: () => number = () => randomInt(0, 0x7fffffff),
  /** Where a new run's secret Trinket drop seed comes from. Random; tests pass fixed ones so drops are the same every time. */
  dropSeed: () => number = () => randomInt(1, 0x7fffffff),
): StoryRunStore {
  db.exec(`CREATE TABLE IF NOT EXISTS story_run (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    tower INTEGER NOT NULL,
    seed INTEGER NOT NULL,
    dropSeed INTEGER NOT NULL,
    teachingMap INTEGER NOT NULL,
    implemented TEXT NOT NULL,
    actions TEXT NOT NULL,
    grantedMatches INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS story_run_user ON story_run (userId, createdAt)');
  // The card costs a run started with (#472 follow-up). Older rows have none and use today's costs.
  if (!(db.prepare('PRAGMA table_info(story_run)').all() as { name: string }[]).some(col => col.name === 'costs')) {
    db.exec('ALTER TABLE story_run ADD COLUMN costs TEXT');
  }
  // The shop pools a version 3 run started with (story-run-shop.md section 4.1). Older rows have none and stay version 2.
  if (!(db.prepare('PRAGMA table_info(story_run)').all() as { name: string }[]).some(col => col.name === 'pools')) {
    db.exec('ALTER TABLE story_run ADD COLUMN pools TEXT');
  }
  db.exec(`CREATE TABLE IF NOT EXISTS story_progress (
    userId TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updatedAt INTEGER NOT NULL
  )`);

  const insertRun = db.prepare(`INSERT INTO story_run (id, userId, tower, seed, dropSeed, teachingMap, implemented, costs, pools, actions, grantedMatches, status, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 0, 'open', ?, ?)`);
  const replaceOpen = db.prepare(`UPDATE story_run SET status = 'replaced', updatedAt = ? WHERE userId = ? AND tower = ? AND status = 'open'`);
  const runsSince = db.prepare('SELECT COUNT(*) AS n FROM story_run WHERE userId = ? AND createdAt > ?');
  const readRun = db.prepare('SELECT * FROM story_run WHERE id = ? AND userId = ?');
  const writeRun = db.prepare('UPDATE story_run SET actions = ?, grantedMatches = ?, status = ?, updatedAt = ? WHERE id = ?');
  const readProgress = db.prepare('SELECT data FROM story_progress WHERE userId = ?');
  const writeProgress = db.prepare(`INSERT INTO story_progress (userId, data, updatedAt) VALUES (?, ?, ?)
    ON CONFLICT(userId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt`);

  const progress = (userId: string): StoryProgress => {
    const row = readProgress.get(userId) as { data: string } | undefined;
    const empty: StoryProgress = { prestige: 0, runsFinished: 0, runsPlayed: 0, cleared: [], bestMadness: {}, tree: [] };
    if (!row) return empty;
    try {
      const raw = JSON.parse(row.data) as Partial<StoryProgress>;
      return {
        prestige: Number.isInteger(raw.prestige) ? raw.prestige! : 0,
        runsFinished: Number.isInteger(raw.runsFinished) ? raw.runsFinished! : 0,
        runsPlayed: Number.isInteger(raw.runsPlayed) ? raw.runsPlayed! : 0,
        cleared: Array.isArray(raw.cleared) ? raw.cleared.filter((t): t is TowerId => (TOWER_IDS as readonly unknown[]).includes(t)) : [],
        tree: cleanTree(raw.tree),
        bestMadness: Object.fromEntries(
          TOWER_IDS.flatMap(t => {
            const value = (raw.bestMadness as Record<string, unknown> | undefined)?.[t];
            return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100 ? [[t, value]] : [];
          }),
        ),
      };
    } catch {
      return empty;
    }
  };


  /**
   * Trinkets Viktor brought must be owned and fit open slots of the cards he
   * brought, at most one per slot. Checked generously for the whole run at once:
   * Trinkets this run drops count as owned, and each card's Mastery may have
   * grown by the most XP the run's matches could give, so an honest run synced
   * late or in one go never fails this.
   */
  const trinketsAllowed = (owned: Record<string, string>, mastery: MasterySave, bonusXp: number) => (cards: readonly string[], trinkets: readonly string[]) => {
    if (new Set(trinkets).size !== trinkets.length) return false;
    const open = new Map(cards.map(card => {
      const level = masteryLevel((mastery.cards[card]?.xp ?? 0) + bonusXp);
      return [card, slotsFor(card).filter(slot => slot.level <= level)] as const;
    }));
    for (const id of trinkets) {
      const item = getItem(id);
      if (!item || item.kind !== 'trinket' || !(id in owned)) return false;
      // Take the first open slot it fits on any brought card.
      let placed = false;
      for (const [card, slots] of open) {
        const at = slots.findIndex(slot => fitsSlot(item, slot.colour, card));
        if (at >= 0) {
          slots.splice(at, 1);
          placed = true;
          break;
        }
      }
      if (!placed) return false;
    }
    return true;
  };

  /** Recent full-run checks per account, for the rate limit. */
  const checks = new Map<string, number[]>();
  const allowCheck = (userId: string): boolean => {
    const now = Date.now();
    const recent = (checks.get(userId) ?? []).filter(at => now - at < 60_000);
    if (recent.length >= MAX_CHECKS_PER_MINUTE) return false;
    recent.push(now);
    checks.set(userId, recent);
    return true;
  };

  /**
   * Towers this account has beaten: checked clears, and clears from before checked runs (their clear items).
   * Titles, companions and frames are left out: a browser can't send those (serverOnlyClearItem).
   */
  const clearedTowers = (current: StoryProgress, owned: Record<string, string>): TowerId[] =>
    TOWER_IDS.filter(t => {
      if (current.cleared.includes(t)) return true;
      const items = storyClearRewards(t).filter(id => !serverOnlyClearItem(id));
      return items.length > 0 && items.every(id => id in owned);
    });

  /**
   * Clear items an account should hold. A Tower the server saw cleared gives all of them,
   * so ones added later (Coo-rporate Gerald, the frames) reach older checked clears. A clear
   * known only by items a browser sent gives its pieces, boards and keepsakes, never its
   * title, Gerald skin or frame: those are server-checked only.
   */
  const clearItems = (current: StoryProgress, owned: Record<string, string>): string[] =>
    clearedTowers(current, owned).flatMap(t =>
      current.cleared.includes(t) ? storyClearRewards(t) : storyClearRewards(t).filter(id => !serverOnlyClearItem(id)),
    );

  const close = (row: RunRow, status: RunStatus) => writeRun.run(row.actions, row.grantedMatches, status, Date.now(), row.id);

  return {
    progress,
    backfill(userId) {
      const items = clearItems(progress(userId), progression.owned(userId));
      const result = grantItems(progression.get(userId), items);
      if (result.added.length === 0) return [];
      progression.save(userId, result.save);
      achievements.refresh(userId);
      return result.added;
    },
    hasCleared(userId, tower) {
      return clearedTowers(progress(userId), progression.owned(userId)).includes(tower);
    },
    buyTree(userId, nodeId) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const current = progress(userId);
        const owned = current.tree ?? [];
        const blocker = treeBlocker(owned, current.prestige, nodeId);
        if (blocker) {
          db.exec('ROLLBACK');
          return { ok: false, note: blocker };
        }
        const next: StoryProgress = { ...current, prestige: current.prestige - treeNode(nodeId)!.cost, tree: cleanTree([...owned, nodeId]) };
        writeProgress.run(userId, JSON.stringify(next), Date.now());
        db.exec('COMMIT');
        return { ok: true, progress: next };
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    start(userId, tower, teachingMap, offerRules, longMaps = false, treeBonusesOk = false, npcQuirks?: NpcQuirkRules, npcLoadouts?: NpcLoadoutRules, tiersOk = false, stalemateRematch = false, teachingLinks = false) {
      const now = Date.now();
      if ((runsSince.get(userId, now - DAY_MS) as { n: number }).n >= MAX_RUNS_PER_DAY) return 'limit';
      // One run per Tower: a new one closes the old.
      replaceOpen.run(now, userId, tower);
      const row = {
        id: `srv-${randomUUID()}`,
        seed: runSeed(),
        // A Tower's first-run content: Tower 1's teaching map, Tower 2's Stopped Clock, Tower 3's Compost Day, Tower 4's Cloakroom Ticket, Tower 5's Bread at the Door.
        teachingMap: tower >= 1 && tower <= 5 && teachingMap,
        implemented: modifierRegistry.getAll().map(def => def.id),
      };
      const costs = snapshotCosts(row.implemented);
      // Rare Napkins this player has unlocked join the pool (story-run-shop.md section 3.5).
      const pools = snapshotRunPools(rareNapkinUnlocks(progress(userId)));
      const rules: Pick<RunRecord, 'offerRules' | 'mapRules' | 'npcQuirks' | 'npcLoadouts' | 'tiers' | 'stalemateRematch' | 'teachingLinks'> = {
        ...(offerRules ? { offerRules } : {}),
        ...(longMaps ? { mapRules: LONG_MAP_RULES } : {}),
        // The opponent Quirks the client asked for (1: Sid only), so an old cached client replays its own run.
        ...(npcQuirks ? { npcQuirks } : {}),
        // The opponent loadouts the client asked for (1 or 2), so an old cached client replays its own.
        ...(npcLoadouts ? { npcLoadouts } : {}),
        // The card Tiers, always: today's for a client that replays with them, else the ones an old cached client knows (tiers.ts).
        tiers: clientTiers(row.implemented, tiersOk, costs),
        // Stalemates are played again, only for a client that knows the rematch screen.
        ...(stalemateRematch ? { stalemateRematch: STALEMATE_REMATCH_RULES } : {}),
        // Tower 1's teaching map with paths that never cross (#1064), for a client that draws it so.
        ...(teachingLinks && row.teachingMap && tower === 1 ? { teachingLinks: TEACHING_LINKS_RULES } : {}),
      };
      // The Redemption Tree nodes this account owns now, frozen into the run (only a client that knows them gets them).
      const bonuses = treeBonusesOk ? treeBonuses(tower, progress(userId).tree ?? []) : {};
      const kept = Object.keys(bonuses).length ? { bonuses } : {};
      insertRun.run(row.id, userId, tower, row.seed, dropSeed(), row.teachingMap ? 1 : 0, JSON.stringify(row.implemented), JSON.stringify(costs), JSON.stringify({ ...pools, ...rules, ...kept }), now, now);
      return { version: SHOP_RUN_VERSION, id: row.id, tower, seed: row.seed, teachingMap: row.teachingMap, bonuses, implemented: row.implemented, costs, ...pools, ...rules, actions: [] };
    },
    sync(userId, runId, raw) {
      const row = readRun.get(runId, userId) as RunRow | undefined;
      if (!row) return 'missing';
      const current = progress(userId);
      const nothing: StoryGrant = { items: [], duplicateXp: {}, prestige: 0 };
      if (row.status === 'done') return { ok: true, done: true, granted: nothing, progress: current };
      if (row.status === 'replaced') return { ok: false, note: STORY_NOTE.replaced };
      if (row.status === 'rejected') return { ok: false, note: STORY_NOTE.rejected };

      const reject = (): SyncResult => {
        close(row, 'rejected');
        return { ok: false, note: STORY_NOTE.rejected };
      };
      // A missing or misshaped body decides nothing: it is not a run, it is a bad request.
      if (!Array.isArray(raw)) return { ok: false, note: STORY_NOTE.rejected, retry: true };
      if (raw.length > MAX_RUN_ACTIONS) return reject();
      // The choices already checked may not change: a run only grows.
      const before = JSON.parse(row.actions) as unknown[];
      const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
      const shorter = Math.min(before.length, raw.length);
      for (let i = 0; i < shorter; i++) if (!same(before[i], raw[i])) return reject();
      // A late or repeated sync (its choices already checked): nothing new to pay, and no replay.
      if (raw.length <= before.length) return { ok: true, done: false, granted: nothing, progress: current };
      if (!allowCheck(userId)) return { ok: false, note: STORY_NOTE.busy, retry: true };
      const actions = raw as RunAction[];

      const saved = progression.get(userId);
      const record = recordOf(row, actions);
      const { actions: _actions, ...issued } = record;
      // Drops this run will give count as owned for its Trinket check (see trinketsAllowed).
      const wins = actions.filter(a => a?.t === 'match').map((a, i) => ((a as { result?: string }).result === 'win' ? i : -1)).filter(i => i >= 0);
      const runDrops = wins.map(i => storyDrop(row.dropSeed, i, row.tower)).filter((id): id is string => id !== null);
      const owned = { ...progression.owned(userId), ...Object.fromEntries(runDrops.map(id => [id, 'run'])) };
      const matchCount = actions.filter(a => a?.t === 'match').length;
      const bonusXp = MAX_XP_PER_MATCH * matchCount;
      const verified = verifyStoryRun(record, {
        issued,
        trinketsAllowed: trinketsAllowed(owned, saved.mastery, bonusXp),
        // Quirks: ready, one per brought card, and unlocked by the server's Mastery (with the same generous XP margin).
        quirksAllowed: (cards, quirks) => quirksAllowed(cards, quirks, saved.mastery, bonusXp),
        // Card rules versions: none older than when the run started (docs/replays.md).
        startedAt: row.createdAt,
      });
      if (!verified.ok) return reject();

      // Drops roll on the run's secret drop seed, not the seed the browser knows.
      const rewards = storyRunRewards({ seed: row.dropSeed }, verified, clearedTowers(current, progression.owned(userId)));
      const granted: StoryGrant = { items: [], duplicateXp: {}, prestige: 0 };
      const fresh = verified.matches.filter(m => m.index >= row.grantedMatches);

      // Matches: Mastery XP and achievements, judged from the replayed board.
      for (const match of fresh) {
        // Judged with the run's own card costs (draft cost achievements), like its replay.
        const facts = withCosts(runCosts(record), () => gameFacts(match.state, match.viktor, {
          gameId: `story:${row.id}:${match.index}`,
          opponent: 'bot',
          matchMode: 'story',
          bot: match.bot,
          npcId: match.npcId,
          storyRun: match.run,
          result: match.result,
          drafted: match.cards,
          draftMastery: draftMasteryOf(progression.get(userId), match.cards),
          setsUsed: (() => {
            const choice = skins(userId);
            return choice ? setsInUse(choice).length : 1;
          })(),
          // Fridge Worthy: every piece in the Crayon set. The skin store only keeps owned sets.
          fullCrayon: isFullCrayon(skins(userId)),
          pieceSets: (() => {
            const choice = skins(userId);
            return choice ? setsInUse(choice) : ['classic'];
          })(),
        }));
        // A stalemate that was played again gives no Mastery XP and no achievements (only the deciding game does).
        if (facts && !match.rematched) achievements.recordGame(userId, facts);
        try {
          const line = stats ? storyMatchLine(row.id, match, Date.now()) : null;
          if (line) stats!.record(userId, line);
        } catch (error) {
          // Stats must never stop a run from paying out.
          console.error('story stats failed for run', row.id, error);
        }
      }

      // Trinket drops from those matches: a new Trinket is kept, a duplicate turns into XP.
      let save = progression.get(userId);
      const dropItems: string[] = [];
      for (const drop of rewards.drops.filter(d => d.match >= row.grantedMatches)) {
        if (save.found[drop.trinket] || dropItems.includes(drop.trinket)) {
          const update = duplicateDrop({ ...save, found: { ...save.found, ...Object.fromEntries(dropItems.map(id => [id, 'now'])) } }, row.dropSeed, drop.match, undefined, row.tower);
          if (update) {
            save = { ...save, mastery: update.save };
            for (const [card, xp] of Object.entries(update.gained)) if (xp > 0) granted.duplicateXp[card] = (granted.duplicateXp[card] ?? 0) + xp;
          }
        } else {
          dropItems.push(drop.trinket);
        }
      }

      // The run's end: Prestige, the Tower clear items and Viktor's Monocle.
      let next = current;
      if (rewards.end) {
        const end = rewards.end;
        granted.prestige = end.prestige;
        next = {
          ...current,
          prestige: current.prestige + end.prestige,
          runsFinished: current.runsFinished + 1,
          runsPlayed: current.runsPlayed + (runCountsAsFinished(actions) ? 1 : 0),
          cleared: verified.session.run.endReason === 'bossWon' && !current.cleared.includes(end.tower) ? [...current.cleared, end.tower] : current.cleared,
          bestMadness: current.bestMadness,
        };
        // The best Madness this Tower was cleared at, for "all five Towers on high Madness".
        const madness = clearMadness(verified.session.run, verified.matches);
        if (madness !== null && madness > (current.bestMadness[end.tower] ?? -1)) next.bestMadness = { ...current.bestMadness, [end.tower]: madness };
      }
      // Clear items added to a Tower after it was cleared (Coo-rporate Gerald) reach older clears too.
      // Read after this run, so a checked clear of a Tower known before only by its items gets its title now.
      const backfill = clearItems(next, progression.owned(userId));
      const items = grantItems(save, [...dropItems, ...(rewards.end?.items ?? []), ...backfill]);
      granted.items = items.added;
      save = items.save;

      db.exec('BEGIN IMMEDIATE');
      try {
        progression.save(userId, save);
        if (rewards.end) {
          // Re-read inside the write lock: a tree purchase since `current` keeps its spend and its node.
          const latest = progress(userId);
          next = { ...next, prestige: next.prestige + latest.prestige - current.prestige, tree: latest.tree ?? [] };
          writeProgress.run(userId, JSON.stringify(next), Date.now());
        }
        writeRun.run(JSON.stringify(actions), verified.matches.length, rewards.end ? 'done' : 'open', Date.now(), row.id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      // New items and Mastery feed the Collection achievements; a better clear Madness feeds towersMadnessFloor.
      if (granted.items.length || Object.keys(granted.duplicateXp).length || next.bestMadness !== current.bestMadness) achievements.refresh(userId);
      return { ok: true, done: Boolean(rewards.end), granted, progress: next };
    },
  };
}

export function registerStoryRunRoutes(app: FastifyInstance, accounts: Accounts, store: StoryRunStore): void {
  app.get('/api/story/progress', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    return store.progress(userId);
  });

  // Buy a Redemption Tree node with account Prestige (docs/design/story-longer-towers-and-upgrades.md section 2).
  app.post('/api/story/tree', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const node = (request.body as { node?: unknown } | undefined)?.node;
    if (typeof node !== 'string') return reply.status(400).send({ error: 'Name an upgrade.' });
    return store.buyTree(userId, node);
  });

  app.post('/api/story/runs', async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const body = (request.body ?? {}) as { tower?: unknown; teachingMap?: unknown; offerRules?: unknown; freshRoost?: unknown; mapRules?: unknown; tree?: unknown; npcQuirks?: unknown; npcLoadouts?: unknown; tiers?: unknown; stalemateRematch?: unknown; teachingLinks?: unknown };
    // Tower 1 is open from the start; each later Tower opens once the one before is cleared (README section 1).
    if (body.tower !== 1 && body.tower !== 2 && body.tower !== 3 && body.tower !== 4 && body.tower !== 5) return reply.status(400).send({ error: 'Only Towers 1 to 5 are open.' });
    if (body.tower === 2 && !store.hasCleared(userId, 1)) return reply.status(403).send({ error: 'Clear Tower 1 first.' });
    if (body.tower === 3 && !store.hasCleared(userId, 2)) return reply.status(403).send({ error: 'Clear Tower 2 first.' });
    if (body.tower === 4 && !store.hasCleared(userId, 3)) return reply.status(403).send({ error: 'Clear Tower 3 first.' });
    if (body.tower === 5 && !store.hasCleared(userId, 4)) return reply.status(403).send({ error: 'Clear Tower 4 first.' });
    // tree: the client knows the Redemption Tree bonuses (an old cached client would replay without them).
    // A client gets the offer rules it asks for, so an old cached client still replays its own run.
    // Clients ask for rules 3 as 2 plus `freshRoost` (#812), so an older server still grants 2.
    const asked = body.offerRules === FRESH_OFFER_RULES && body.freshRoost === true ? FRESH_ROOST_RULES : body.offerRules;
    const record = store.start(userId, body.tower, body.teachingMap === true, isOfferRules(asked) ? asked : undefined, body.mapRules === LONG_MAP_RULES, body.tree === true, isNpcQuirkRules(body.npcQuirks) ? body.npcQuirks : undefined, isNpcLoadoutRules(body.npcLoadouts) ? body.npcLoadouts : undefined, body.tiers === true, body.stalemateRematch === STALEMATE_REMATCH_RULES, body.teachingLinks === TEACHING_LINKS_RULES);
    if (record === 'limit') return reply.status(429).send({ error: 'That is a lot of runs for one day. Try again tomorrow.' });
    return { record };
  });

  // A whole run with every match's moves: allow room for long matches.
  app.post('/api/story/runs/:id/sync', { bodyLimit: 2 * 1024 * 1024 }, async (request, reply) => {
    const userId = await accounts.userIdFor(request.headers);
    if (!userId) return reply.status(401).send({ error: 'Sign in first.' });
    const { id } = request.params as { id: string };
    const actions = (request.body as { actions?: unknown } | undefined)?.actions;
    let result: ReturnType<StoryRunStore['sync']>;
    try {
      result = store.sync(userId, id, actions);
    } catch (error) {
      // Fail safe: a run the server cannot check pays nothing, and the player sees a note, not an error.
      console.error('story run check failed', error);
      return { ok: false, note: STORY_NOTE.rejected };
    }
    // Unknown or someone else's run: the same friendly answer, never an error screen.
    if (result === 'missing') return { ok: false, note: STORY_NOTE.rejected };
    return result;
  });
}
