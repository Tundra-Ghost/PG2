/**
 * @pigeon-chess/game-core — public API.
 *
 * TDD §02: the chess engine and modifier state machine are pure TypeScript
 * with no framework dependencies. The server imports this package to own
 * all move validation. The web client imports it for types, rendering
 * helpers, and local (offline) play.
 *
 * Importing this module registers every shipped modifier definition.
 */
import './modifiers/index';

export * from './engine/types';
export * from './engine/board';
export * from './engine/seats';
export * from './engine/team';
export * from './engine/streak';
export { knockOut, partnerOf, reviveError, settleTwoVsOne } from './engine/elimination';
export { chessEngine } from './engine/ChessEngine';
export { fullMovesPlayed, type MoveCountPosition } from './engine/fullMoves';
export type { IChessEngine } from './engine/ChessEngine';
export {
  applyMoveInternal,
  buildMove,
  cloneState,
  getShooBlocker,
  getPayoffBlocker,
  getValidPromotionTypes,
  isPromotionMove,
  PROMOTION_TYPES,
} from './engine/gameLoop';
export { botSlipMove, getChickBotMove, getEggBotMove, getPigeonBotMove, searchLine, DEFAULT_LEAN_MARGIN } from './engine/bot';
export type { BotLine, PigeonBotOptions } from './engine/bot';
export { getMagnusBotMove, magnusEvaluate, DEFAULT_MAGNUS_DEPTH } from './engine/magnus';
export type { MagnusBotOptions } from './engine/magnus';
export { applyBossChoice, bossScriptedMove, isBossChoice, pendingBossChoice, registerBossChoiceProxy, registerBossChoiceResolver, resolveBossChoice, resolvePlayerChoice, BOSS_CHOICE_MAX_JSON } from './engine/bossChoice';
export type { BossChoice } from './engine/bossChoice';
export { getAbilityChoices, getAbilityOptions, getActiveAbility, getBoardWideAbilities, isFreeAbility, quirkAbilityFor, quirkConfirmText } from './engine/abilities';
export type { AbilityOption } from './engine/abilities';
export { beforeQuirkChoice, quirkChoiceAllowed, quirkChoiceOptions, quirkChoicesNeeded, withQuirkChoice } from './engine/quirkChoices';
export type { QuirkChoiceOption } from './engine/quirkChoices';
export { drawByAgreement, flagOnTime, getWinner, resign, resignSeat } from './engine/result';
export * from './clock/clock';
export { botRandom, prngPickIndex, prngStep, seededRandom } from './engine/prng';

export type { AbilityResult, AbilitySpec, BossChoiceRequest, ModifierDefinition, PreMoveApplyResult, PreMoveResult } from './modifiers/types';
export { ModifierRegistry, modifierRegistry } from './modifiers/registry';
export { MODIFIER_IDS } from './modifiers/ids';
export type { ModifierId } from './modifiers/ids';
export { getDraftScope, isSharedDraftModifier } from './modifiers/scope';
export type { DraftScope } from './modifiers/scope';
export * from './modifiers/data';
export * from './modifiers/favorites';
export { MODIFIER_SUMMARIES, getModifierSummary } from './modifiers/summaries';
export { isFrozenZoneSquare } from './modifiers/definitions/winter';
export { getInfectedReach } from './modifiers/definitions/cordyceptic-spread';
export { getForcedPawnCaptures, isUnderPeerPressure } from './modifiers/definitions/peer-pressure';
export { getTouchedPiece, hasTouchMove, touchPiece, touchedReason } from './modifiers/definitions/commitment-issues';
export { isQueenDemanded, mustMoveQueen } from './modifiers/definitions/main-character-syndrome';
export { getBindingMoveRules } from './modifiers/move-rules';
export { getInitiativeRoll, mustMoveRolledType } from './modifiers/definitions/roll-for-initiative';
export { isMonday, isMondayLimited } from './modifiers/definitions/case-of-the-mondays';
export { isAtLunch, isLunchMove } from './modifiers/definitions/lunch-break';
export { getCrownOrders } from './modifiers/definitions/heavy-is-the-crown';
export { canPassOnFakeDot, canPickFakeHint, displayLegalMoves, fakeMoveHintsFor, getFakeMoveHints, pickFakeHint, recalculatingCostsTurn } from './modifiers/definitions/recalculating';
export { getPigeonHops } from './modifiers/definitions/hatoful-gambit';
export { getBlindSpot } from './modifiers/definitions/known-unknowns';
export { getSurveillanceSquare } from './modifiers/definitions/big-beak';
export { getFootprints } from './modifiers/definitions/footprints';
export { getFlashlightSquares } from './modifiers/definitions/flashlight';
export { getForecast, type ForecastMark } from './modifiers/definitions/crystal-ball';
export { getTells } from './modifiers/definitions/tells';
export { isBandersnatchActive, mirrorSquare } from './modifiers/definitions/bandersnatch';
export { flipSquare, flippedMovesLeft, FLIPPED_MOVES } from './modifiers/definitions/no-i-dont-think-i-will';
export { getConfession } from './modifiers/definitions/forgive-me';
export { getShownNotation, getShownType, getSusPiece, getSusPieces } from './modifiers/definitions/sus';
export { getSmokeSquares } from './modifiers/definitions/smoke-cloud';
export { getLavaPreview, movesUntilLava } from './modifiers/definitions/floor-is-lava';
export { getTaxDayPawn } from './modifiers/definitions/death-and-taxes';
export { getRespawnPreview, pawnsOwed, respawnsUsed, roundsToRespawn, RESPAWN_EVERY, RESPAWN_MAX } from './modifiers/definitions/respawn';
export { sneezeIn } from './modifiers/definitions/bless-you';
export { getBarrier, getBarriers } from './engine/barriers';
export { getFlockPreview } from './modifiers/definitions/the-birds';
export { getFlowArrows, getRoomba, type Flow } from './modifiers/flow';
export { getQuakeArrows } from './modifiers/definitions/shake-it-off';
export { getMineClues } from './modifiers/definitions/minesweeper';
export { getSky, getNightPhase } from './modifiers/definitions/night-shift';
export { getMasks, isMasked, isMasqueradeOn } from './modifiers/definitions/masquerade';
export { getSpoilerMarks, getSpoilerBinding, getSpoilerChances, needsSpoilerMark, SPOILER_START_CHANCE, SPOILER_CHANCE_STEP } from './modifiers/definitions/spoiler-alert';
export { getLights, isLightsOut } from './modifiers/definitions/jump-scare';
export { SPEEDRUN_SECONDS, isOnSpeedrunClock, speedrunTimeoutMove } from './modifiers/definitions/speedrun';
export { movesUntilLag } from './modifiers/definitions/rubber-banding';
export { canCtrlZ, ctrlZ, ctrlZBlocker } from './modifiers/definitions/ctrl-z';
export { getHiddenPieceIds, getVisibleSquares, isHiddenPieceMove, isHopHidden, isMoveHidden, isPieceHidden } from './engine/visibility';
export { getCloakedPiece, CLOAK_QUIRKS, tailorsChoiceOptions } from './modifiers/definitions/invisibility-cloak';
export type { TailorOption } from './modifiers/definitions/invisibility-cloak';
export { LAVA_QUIRKS, lavaTilesAt } from './modifiers/definitions/floor-is-lava';
export { MINE_QUIRKS } from './modifiers/definitions/minesweeper';
export { YEET_QUIRKS } from './modifiers/definitions/yeet';
export { HATOFUL_QUIRKS, hopEvery } from './modifiers/definitions/hatoful-gambit';
export { getOwnCups, isCup } from './modifiers/definitions/shell-game';
export { isSwampSquare, SWAMP_SQUARES } from './modifiers/definitions/swamp';
export { getQuietZoneSquares } from './modifiers/definitions/quiet-quitting';
export { getBankedEnPassant } from './modifiers/definitions/banked-en-passant';
export { isHistoryBlackout, blackoutMovesLeft } from './modifiers/definitions/fifty-first-moves';
export { getNoFlySquares } from './modifiers/definitions/no-fly-zone';
export { MAX_TEMPO_TOKENS } from './modifiers/definitions/the-snap';

export {
  BUDGET,
  MAX_COUNT,
  MAX_PER_CATEGORY,
  getSelectedCards,
  getValidOptions,
  pickBlocker,
  pickRandomCard,
  pickRandomLegal,
  RANKED_BANNED,
  runRandomDraft,
  STANDARD_LIMITS,
  TWO_VS_ONE_BALANCE_HOLDS,
  TWO_VS_ONE_BOT_PICK_WEIGHTS,
  pickTwoVsOneBotCard,
  TWO_VS_ONE_BANNED,
  TWO_VS_ONE_BANNED_FOR,
  TWO_VS_ONE_BOT_LIMITS,
  TWO_VS_ONE_HOLD_REASONS,
  TWO_VS_ONE_READY,
  twoVsOneBlocker,
  type DraftLimits,
  type DraftRuleOptions,
} from './draft/rules';
export { createOnlineDraft, draftFinish, draftPick, draftRandom, isDraftComplete, playRandomTurns } from './draft/online';
export type { DraftResult, OnlineDraft } from './draft/online';

export { fromWire, toWire } from './net/wire';
export { redactForViewer, type RedactOptions } from './net/redact';
export type { WireGameState } from './net/wire';
export { MAX_CHAT_CHARS, STALL_LEAVE_MS } from './net/protocol';
export type {
  ActionAck,
  ChatMessage,
  ClientToServerEvents,
  CreateRoomRequest,
  DraftPickRequest,
  DrawDecline,
  DrawOfferRequest,
  GameSummary,
  SeatRef,
  JoinRequest,
  MasteryGainView,
  MatchKind,
  RatingChange,
  MoveRequest,
  RoomAck,
  ReplayAck,
  ShareAck,
  RoomSnapshot,
  SeatStatus,
  ServerToClientEvents,
  RoomKind,
  TeamMoveRequest,
  TeamRoomAck,
  TeamRoomSnapshot,
  TeamSeat,
} from './net/protocol';

export { MAX_DM_CHARS } from './net/social';
export type {
  DirectMessage,
  Friend,
  FriendList,
  FriendStatus,
  SocialAck,
  SocialClientEvents,
  SocialServerEvents,
} from './net/social';

export {
  ALL_SQUARES,
  MAX_PUZZLE_MOVES,
  PUZZLE_DIFFICULTIES,
  PUZZLE_PIECE_TYPES,
  buildPuzzleState,
  createEmptyPuzzle,
  decodePuzzle,
  describeGoal,
  encodePuzzle,
  getPuzzleProgress,
  validatePuzzle,
} from './puzzle/puzzle';
export type {
  Puzzle,
  PuzzleDifficulty,
  PuzzleGoal,
  PuzzleModifier,
  PuzzlePiece,
  PuzzleProgress,
  PuzzleStatus,
} from './puzzle/puzzle';
export * from './achievements/index';
export { applyReplayAction, recordRuleCandidates, replayFinalState, replayFrames, replayRecord, replayWinner, startReplayState } from './replay/replay';
export { RULE_CHANGES, completeRules, currentRules, gameRules, oldestRules, ruleCandidates, rulesOlderThanAt, isRulesVersions, latestRulesVersion, olderRuleChanges, olderRules, rulesAt, rulesKnown, rulesVersion } from './engine/rulesVersions';
export type { RuleChange, RulesVersions } from './engine/rulesVersions';
export { MATCH_RELICS, hasRelic, relicReady, withRelics } from './engine/relics';
export type { MatchRelicId } from './engine/relics';
export { MATCH_BOONS, boonReady, hasBoon, isPieceBoon, mirrorTarget } from './engine/boons';
export type { BoonPick, BoonSide, MatchBoonId, MatchBoons } from './engine/boons';
export { withBoons, withBoonTerrain } from './engine/boonRules';
export { crumbFeathers } from './engine/boonTerrain';
export { isBoonLists } from './replay/record';
export { REPLAY_VERSION, isMatchRecord, isReplayAction, matchWinner } from './replay/record';
export type { ClockStamp, MatchRecord, ReplayAction, ReplayKind } from './replay/record';

export * from './draft/twoVsOne';
export * from './modes/twoVsOneSetup';
export * from './modes/twoVsOneBot';
export * from './cosmetics/skins';
export * from './story';
export { MATCH_NAPKINS, ENGINE_NAPKINS, napkinBlocker, napkinTargetError, stageWhisperOn, withNapkins, type NapkinEffect, type MatchNapkins } from './engine/napkins';
export * from './collection';
export * from './coach';
export * from './stats/index';
