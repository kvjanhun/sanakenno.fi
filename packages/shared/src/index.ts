export {
  AdminGoogleCallbackQuerySchema,
  AdminPuzzleSavePayloadSchema,
  AdminPuzzleSwapPayloadSchema,
  AdminPuzzleCenterPayloadSchema,
  AdminPreviewPayloadSchema,
  AdminBlockWordPayloadSchema,
  AdminSuggestionRejectionPayloadSchema,
  AdminVariationsQuerySchema,
  AdminScheduleQuerySchema,
  AdminCombinationsQuerySchema,
  AdminSuggestionQuerySchema,
  AdminAchievementsQuerySchema,
  AdminFailedGuessesQuerySchema,
  AdminWordFindsQuerySchema,
  AdminHardestWordsQuerySchema,
  AdminHardestWordsResponseSchema,
  type PangramQualityGrade,
  type SuggestionQualityGrade,
  type AdminCombinationVariation,
  type VariationData,
  type AdminCombinationItem,
  type AdminSuggestionOverlap,
  type AdminSuggestionResponse,
  type AdminSuggestionRejection,
  type AdminAchievementsResponse,
  type AdminFailedGuessesResponse,
  type AdminWordFindsResponse,
  type AdminHardestWordsResponse,
} from './schemas/admin.js';
export {
  WordDecisionSchema,
  AdminWordReviewNextQuerySchema,
  AdminWordReviewCandidateSchema,
  AdminWordReviewNextResponseSchema,
  AdminWordReviewDecisionPayloadSchema,
  AdminWordReviewDecisionResponseSchema,
  AdminWordReviewListQuerySchema,
  AdminWordReviewDecisionItemSchema,
  AdminWordReviewListResponseSchema,
  type WordDecision,
  type AdminWordReviewNextResponse,
  type AdminWordReviewDecisionItem,
  type AdminWordReviewListResponse,
} from './schemas/admin-word-review.js';
export {
  QUICK_GAME_LETTERS,
  QUICK_GAME_MAX_SHARED_LETTERS,
  QUICK_GAME_MAX_WORDS,
  QUICK_GAME_MIN_WORDS,
  QUICK_GAME_START_MS,
  QUICK_GAME_LAST_SECONDS,
  buildQuickShareText,
  formatClock,
  mergeQuickDays,
  isSameQuickDay,
  formatTries,
  quickGameExtraMs,
  quickGameTotalMs,
  quickRankForScore,
  computeQuickStats,
  type QuickDay,
  type QuickStats,
} from './quick-game.js';
export {
  AdminQuickGamePreviewQuerySchema,
  AdminQuickGameSavePayloadSchema,
  AdminQuickGamesQuerySchema,
  AdminQuickStatsQuerySchema,
  DailyQuickGameSchema,
  QuickGameDateQuerySchema,
  type AdminQuickGame,
  type AdminQuickStatsDay,
  type DailyQuickGame,
} from './schemas/quick-game.js';
export {
  BonusWordsResponseSchema,
  EXTRA_WORDS_GAMES,
  ExtraWordsSyncSchema,
  SupporterStatusResponseSchema,
  type BonusWordsResponse,
  type ExtraWordsGame,
  type ExtraWordsSync,
  type SupporterStatusResponse,
} from './schemas/supporter.js';
export { HealthResponseSchema } from './schemas/health.js';
export {
  APP_VERSION,
  CALVER_REGEX,
  VERSION_HISTORY,
  VersionHistoryEntrySchema,
  VersionHistorySchema,
  validateVersionHistory,
  formatFinnishDate,
  groupVersionHistoryByMonth,
  type VersionHistoryEntry,
  type VersionHistoryMonthGroup,
} from './version-history.js';
export {
  PuzzleResponseSchema,
  PuzzleWordsResponseSchema,
  ArchiveResponseSchema,
  PuzzleDateQuerySchema,
  ArchiveQuerySchema,
  type PuzzleResponse,
  type PuzzleWordsResponse,
  type ArchiveEntry,
  type ArchiveResponse,
} from './schemas/puzzle.js';
export {
  HintDataSchema,
  StatsRecordSchema,
  PlayerStatsSchema,
  PuzzleStateSchema,
} from './schemas/domain.js';
export {
  TransferCreatePayloadSchema,
  DeviceKeyPayloadSchema,
  TransferUsePayloadSchema,
  SyncProgressPayloadSchema,
  SyncProgressResponseSchema,
  SyncPreferencesPayloadSchema,
  AchievementPayloadSchema,
  FailedGuessPayloadSchema,
  WordFindPayloadSchema,
  type PlayerAuthInitResponse,
  type DeviceKeyResponse,
  type PlayerAuthRotateResponse,
  type PlayerMeResponse,
  type TransferCreatePayload,
  type TransferTicketResponse,
  type TransferUseResponse,
  type SyncProgressResponse,
  type AchievementPayload,
  type FailedGuessPayload,
  type WordFindPayload,
  type SyncQuickDayResponse,
} from './schemas/player-sync.js';
export { QuickDaySchema } from './schemas/domain.js';

export {
  RANKS,
  RANK_NAMES,
  type RankName,
  NO_HINT_MILESTONES,
  scoreWord,
  isPangram,
  recalcScore,
  rankForScore,
  rankThresholds,
  noHintMilestoneStates,
  colorizeWord,
  toColumns,
  type Rank,
  type NoHintMilestone,
  type NoHintMilestoneState,
} from './scoring.js';

export {
  deriveHintData,
  getTopPairs,
  getTopSuffixes,
  compareFinnishAlphabetically,
  matchSuffix,
  type HintData,
  type HintPangramDetail,
  type PairEntry,
  type PangramStats,
  type SuffixEntry,
  type HintMatrix,
  type DerivedHintData,
} from './hint-data.js';

export {
  STATS_STORAGE_KEY,
  rankIndex,
  updateStatsRecord,
  bestNoHintScoreForRecord,
  computeStreak,
  computeLifetimeStats,
  computeLifetimeNoHintStats,
  getHelsinkiDateString,
  parseSqliteUtcTimestampToHelsinkiDate,
  computeRankDistribution,
  computeAverageCompletion,
  emptyStats,
  isDailyRecord,
  mergeIsDaily,
  type StatsRecord,
  type PlayerStats,
  type LifetimeStats,
  type LifetimeNoHintStats,
} from './stats.js';

export {
  FINNISH_ALPHABET_ORDER,
  FINNISH_LETTERS,
  MIN_WORD_LENGTH,
  MAX_WORD_LENGTH,
  formatFinnishNumber,
  normalizeWord,
  isFinnishAlphabetOnly,
  normalizeLettersKey,
  parseLettersList,
} from './finnish.js';

export { buildShareText } from './share-text.js';
export { buildKotusUrl, getCanonicalLemma } from './kotus.js';
export { isLikelyInflectedGuess, wordCountDifficultyLabel } from './inflection-hint.js';

export {
  AUTH_TOKEN_STORAGE_KEY,
  DEFAULT_THEME_ID,
  CONTROL_LAYOUTS,
  THEME_IDS,
  type SyncPuzzleState,
  type SyncProgressPayload,
  type SyncPayload,
  type PlayerPreferences,
  type ThemeId,
  type ThemePreference,
  type ControlLayout,
  type DisplayChoice,
  type DisplaySettings,
} from './auth-types.js';

export { isSameDisplaySettings, mergeDisplaySettings } from './display-settings.js';

export {
  isSamePalette,
  mergePalette,
  resolveThemeId,
  type PalettePreference,
} from './palette-preference.js';

export {
  getHoneycombCenterOverlayStops,
  getHoneycombCenterOverlayVariant,
  type HoneycombCenterOverlayVariant,
  type HoneycombCenterOverlayStop,
} from './honeycomb-theme.js';

export {
  deriveStatsRecordFromState,
  mergeStatsRecord,
  mergePuzzleState,
  isStatsRecordBetterThanServer,
  isPuzzleStateBetterThanServer,
  type CanonicalPuzzleState,
  type PuzzleMetaForStats,
} from './sync-merge.js';

export {
  ACHIEVEMENT_DEFINITIONS,
  ACHIEVEMENT_TIER_NAMES,
  EXTRA_WORDS_ACHIEVEMENT,
  QUICK_ACHIEVEMENT_DEFINITIONS,
  QUICK_EXTRA_WORDS_ACHIEVEMENT,
  evaluateAchievement,
  evaluateAchievements,
  evaluateQuickAchievements,
  newlyReachedTiers,
  type AchievementId,
  type AchievementTier,
  type AchievementTierKey,
  type AchievementTierName,
  type AchievementDefinition,
  type PlayerAchievementProgress,
} from './achievements.js';
