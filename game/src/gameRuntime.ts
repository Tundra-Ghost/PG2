/**
 * The game part of the app: the engine, every modifier, the board and the match screens.
 * It is most of the code, so it loads on demand and is prefetched once the menu is idle
 * (#243). Load it through `gameRuntimeLoader.ts`, never with a static import from the menu.
 */
export { isMoveHidden, chessEngine, crumbFeathers, isOnSpeedrunClock, pendingBossChoice, resolveBossChoice } from '@pigeon-chess/game-core';
export { applyAction, rebuildMatch, startMatchState } from './savedBotReplay';
export { requestBossChoice, requestBotMove } from './bot/requestBotMove';
export { getDerivedFeedOrder, getModifierEventBannerMessage, latestFeedLine, pickBannerEvent } from './matchFeed';
export { default as Board } from './components/Board/Board';
export { default as DraftScreen } from './components/DraftScreen/DraftScreen';
export { default as QuirkChoice } from './components/QuirkChoice/QuirkChoice';
export { quirkChoiceRows, quirkChoiceText } from './components/QuirkChoice/quirkChoiceView';
export { default as StoryScreen } from './components/Story/StoryScreen';
export { beginStoryMatch, clearStoryMatch, finishStoryMatch, readStoryMatch, rebuildStoryMatch, savedStoryMatchId, storyMatchIsWaiting, storyRunFactsFor, updateStoryMatch, updateStoryMatchLines, updateStoryMatchVoice } from './story/storySave';
export type { StoryMatchLine, StoryMatchSave } from './story/storySave';
export { default as BossStrip, bossArrows } from './components/Story/BossStrip';
export { newStoryVoiceMemory, restoreStoryVoiceMemory, storyMoveLines, storyOpeningLines } from './story/storyVoices';
export { closingLines } from './story/closingLines';
export { default as GameStatus } from './components/GameStatus/GameStatus';
export { default as LevelUpList } from './components/GameStatus/LevelUpList';
export { default as ModifierPanel, ModifierHand } from './components/ModifierPanel/ModifierPanel';
export { default as OpponentCards } from './components/OpponentCards/OpponentCards';
export { default as MoveHistory } from './components/MoveHistory/MoveHistory';
export { default as SpeedrunTimer } from './components/SpeedrunTimer/SpeedrunTimer';
export { default as ReplayViewer } from './components/ReplayViewer/ReplayViewer';
export { storyTaunt } from './components/VsIntro/vsTaunt';
export { getArchivistView, getDiplomatView, getGroundskeeperView, getProdigyView, getWinner } from '@pigeon-chess/game-core';
export { quirkChoiceOptions, quirkChoicesNeeded, withQuirkChoice } from '@pigeon-chess/game-core';
export { buildMove, napkinBlocker, napkinTargetError, stageWhisperOn, withNapkins } from '@pigeon-chess/game-core';
export { default as NapkinTray } from './components/Story/NapkinTray';
export { default as HouseRuleChips } from './components/Story/HouseRuleChips';
export { default as Rush } from './components/Roost/Roost';
