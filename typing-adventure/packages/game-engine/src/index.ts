// Types
export type {
  Level,
  SoundMode,
  GameMode,
  PracticeKind,
  SessionMode,
  KeyboardCase,
  Theme,
  SpeechRate,
  Lang,
  Finger,
  KeyDef,
  Keypad,
  KeyGuide,
  WordBoundary,
  GameState,
  GameResult,
  Settings,
  UserRecord,
  HistoryEntry,
  AchievementDef,
  LessonDef,
  KeypressResult,
  AgeGroup,
  AgeProfile,
  LetterCard,
  PictureWord,
  LittleItem,
  LittleSession,
  LetterProgress,
  DailyPlay,
  Sticker,
  PetKind,
  PetState,
  PetStage,
  IslandId,
  Island,
  IslandStatus,
  IslandView,
  MiniGameId,
  LittleSaved,
  GamesSaved,
  ChildProgress,
  DailyGoalProgress,
  GoalLockTarget,
  CampaignChapterId,
  CampaignChapter,
  CampaignStage,
  CampaignProgress,
  CampaignStageStatus,
  CampaignStageView,
  GhostSource,
  ErrorMode,
  TelexRule,
  TelexPrompt,
} from './types'

export {
  DAILY_GOAL_MIN,
  DAILY_GOAL_MAX,
  DAILY_GOAL_STEP,
  DAILY_GOAL_DEFAULT,
  DAILY_GOAL_IDLE_MS,
  emptyDailyGoal,
  addTypingTime,
  clampDailyGoal,
  settleDailyGoal,
  isDailyGoalMet,
  dailyGoalPercent,
  goalPercentOf,
  activeMsToday,
  currentGoalStreak,
  isLockedByGoal,
} from './daily-goal'

export { nextDayStreak, currentDayStreak } from './day-streak'

export {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN,
  CAMPAIGN_UNLOCK_STARS,
  CAMPAIGN_WORDS,
  generateCampaignWords,
  createCampaignState,
  getCampaignViews,
  recordCampaignStars,
  isCampaignStageId,
} from './campaign'

export {
  PET_KINDS,
  PET_EMOJI,
  PET_STAGES,
  EMPTY_PET,
  choosePet,
  getPetStage,
  daysToNextStage,
  feedPet,
} from './pet'

export {
  ISLANDS,
  getIslandViews,
  countDoneIslands,
  getCurrentIsland,
  newlyReachedIsland,
} from './islands'

export {
  emptyChildProgress,
  normalizeChildProgress,
  mergeChildProgress,
  sameChildProgress,
} from './child-progress'

export type { Balloon, BalloonGameState } from './balloon-game'
export {
  BALLOON_TARGET,
  BALLOON_COLORS,
  BALLOON_SPAWN_MS,
  createBalloonGame,
  tickBalloons,
  popBalloon,
  balloonStars,
  balloonCapacity,
  balloonSpeed,
} from './balloon-game'

export type { Meteor, MeteorGameState, MeteorHit } from './meteor-game'
export {
  METEOR_LIVES,
  METEOR_WAVES,
  METEOR_SPAWN_MS,
  METEOR_MAX_ON_SCREEN,
  createMeteorGame,
  tickMeteors,
  typeMeteor,
  meteorSpeed,
  meteorWaveSize,
  meteorMaxLength,
  pickMeteorWord,
  meteorStars,
} from './meteor-game'

export type { PictureGameState, PictureOutcome } from './picture-game'
export {
  KID_PICTURE_WORDS,
  PICTURE_ROUND_SIZE,
  PICTURE_HINT_IDLE_MS,
  createPictureGame,
  getPictureWord,
  pictureKeypress,
  shouldShowPictureHint,
  pictureStars,
} from './picture-game'

export type { DictationAnswer, DictationResult, DictationState } from './dictation'
export {
  DICTATION_ROUND_SIZE,
  DICTATION_MAX_WORDS,
  DICTATION_REPLAYS,
  DICTATION_WORD_POINTS,
  DICTATION_HINT_POINTS,
  parseDictationWords,
  createDictation,
  getDictationWord,
  getDictationSlots,
  dictationType,
  dictationBackspace,
  dictationReplay,
  dictationHint,
  dictationSubmit,
  getDictationResult,
} from './dictation'

export { AGE_PROFILES, isModeAllowed } from './age'

export {
  LETTER_ORDER,
  LETTER_CARDS,
  PICTURE_WORDS,
  STICKERS,
  MASTERY_FIRST_TRY,
  STAGE_COUNT,
  ITEMS_PER_STAGE,
  HINT_LEVEL_1_MS,
  HINT_LEVEL_2_MS,
  DEFAULT_DAILY_LIMIT,
  MIN_DAILY_LIMIT,
  MAX_DAILY_LIMIT,
  PRAISE_COUNT,
} from './little-content'

export { buildLittleSession, getMasteredLetters, getLearningLetters } from './little-session'

export type { LittleOutcome, LittleState } from './little-state'
export {
  createLittleState,
  littleKeypress,
  getCurrentItem,
  getExpectedChar,
  getHintLevel,
  canStartLittleSession,
  markLittleSessionStarted,
  grantBonusSession,
  sessionsLeftToday,
  nextSticker,
  pickPraiseIndex,
  clampDailyLimit,
} from './little-state'

// Words
export {
  WORDS,
  LESSONS,
  pickWords,
  pickWordsFromPool,
  generateLessonWords,
  generateLessonItems,
  getLessonKeypad,
  getTelexPrompt,
  generateChallengeWords,
} from './words'
export { TELEX_LESSONS, toTelexKeys } from './telex'
export { LESSON_PASSAGES } from './passages'
export type { LessonGroup, LessonGroupId } from './curriculum'
export { getLessonGroups } from './curriculum'
export {
  MIN_ACCURACY_DEFAULT,
  ACCURACY_MISS_LIMIT,
  meetsAccuracyGoal,
  resolveMinAccuracy,
  nextMissStreak,
  shouldSuggestEasier,
  easierLessonIndex,
} from './accuracy-goal'
export { LEVELS, isLevel } from './levels'
export type { AssignmentMode } from './assignment'
export { ASSIGNMENT_MODES, isAssignmentMode, isLessonIndex } from './assignment'
export { SESSION_MODES, sessionModeOf, isPracticeSession } from './session-mode'
export { generateWeakKeyWords, createWeakPracticeState } from './weak-practice'

// Scoring
export {
  SCORE_PER_CHAR,
  COMBO_MILESTONES,
  STAR_THRESHOLDS,
  getComboMultiplier,
  getAccuracyBonus,
  calculateCharScore,
  calculateFinalScore,
  calculateStars,
} from './scoring'

export {
  DAILY_TZ_OFFSET_MINUTES,
  DAILY_WORD_COUNT,
  getDailyKey,
  getWeekDayKeys,
  getDailyText,
  replayDailyRun,
} from './daily'
export type { DailyKeyEvent } from './daily'
export { getDayKeyStart, getDayStart, getWeekStart, getRecentDayKeys } from './day-range'
export { REPORT_PERIODS, getReportRange, buildProgressReport } from './progress-report'
export type {
  ReportPeriod,
  ReportDayRow,
  ReportDates,
  ReportRange,
  ReportStats,
  ReportDelta,
  ProgressReport,
} from './progress-report'

export { MAX_WPM, checkSessionPlausibility } from './plausibility'

export {
  GHOST_SOURCES,
  GHOST_AVERAGE_WINDOW,
  resolveGhostWpm,
  ghostIndex,
  supportsGhost,
  beatGhost,
} from './ghost'
export type { SessionClaim } from './plausibility'

export {
  MIN_KEYSTROKE_INTERVAL_MS,
  MAX_INDEX_BURST,
  BURST_WINDOW_MS,
  KICK_FLAG_COUNT,
  createProgressCheckState,
  evaluateProgress,
} from './progress-check'
export type {
  ProgressCheckState,
  ProgressInput,
  ProgressVerdict,
  ProgressEvaluation,
} from './progress-check'

// Achievements
export { ACHIEVEMENTS, checkAchievements } from './achievements'

// Keyboard
export {
  KEYBOARD_ROWS,
  KEY_FINGER_MAP,
  NUMPAD_ROWS,
  getFingerForKey,
  getKeyGuide,
} from './keyboard'

export type { IntroStep, LessonIntro } from './ergonomics'
export {
  INTRO_DEMO_REPEATS,
  BREAK_MINUTE_OPTIONS,
  DEFAULT_BREAK_MINUTES,
  getLessonIntro,
  isBreakDue,
  normalizeBreakMinutes,
} from './ergonomics'

export { cleanCustomText, getCustomTextInfo } from './custom-text'

// Engine
export {
  CHALLENGE_LIVES,
  CHALLENGE_MISTAKES_PER_LIFE,
  createInitialState,
  createStateFromCustomText,
  computeWordBoundaries,
  processKeypress,
  processBackspace,
  needsBackspace,
  ERROR_MODES,
  isComboMilestone,
  calculateLiveStats,
  getClockSeconds,
  calculateResult,
  formatTime,
} from './engine'

export type {
  TestTier,
  TypingTestScore,
  TypingTestBest,
  TypingTestBests,
  TypingTestEntry,
} from './typing-test'
export {
  TYPING_TEST_SECONDS,
  TYPING_TEST_MIN_ACCURACY,
  TYPING_TEST_TIERS,
  TYPING_TEST_PASSAGES,
  createTypingTest,
  scoreTypingTest,
  getTypingTestTier,
  recordTypingTestBest,
  canTakeTypingTest,
} from './typing-test'

export type { ModerationReason, ModerationRejection, ModerationResult } from './moderation'
export { moderateWords, DEFAULT_BLOCKLIST, MAX_WORD_LENGTH } from './moderation'
