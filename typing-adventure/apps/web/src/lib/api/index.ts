export { apiClient } from './client'
export { saveSession, getHistory, getStats } from './sessions'
export { getProfile, updateProfile, updateSettings } from './users'
export { getAchievements, checkAchievementsApi } from './achievements'
export { getLeaderboard, getFriendsLeaderboard } from './leaderboard'
export {
  getFriends,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
  getFriendRequests,
} from './friends'
export {
  getWordPack,
  getWordPacks,
  listAdminWordPacks,
  createWordPack,
  updateWordPack,
  deleteWordPack,
} from './wordpacks'
export type { AdminWordPack, WordPackDetail, WordPackInput, WordPackSummary } from './wordpacks'
export { getChildProgress, saveChildProgress } from './progress'
export { getChildren, createChild, resetChildPin } from './children'
export type { ChildSummary } from './children'
export { updateClassroomMinAccuracy, getAccuracyGoal } from './classrooms'
export type { AccuracyGoal } from './classrooms'
export { getAssignments, createAssignment } from './assignments'
export type { AssignmentInput, StudentAssignment } from './assignments'
export { getClassroomInvite, joinClassroom } from './classroom-join'
export type { ClassroomInvite, InviteProfile } from './classroom-join'
export { getProgressReport } from './reports'
export type { ProgressReportData } from './reports'
export { startDailyChallenge, submitDailyChallenge, getDailyLeaderboard } from './daily-challenge'
export type {
  DailyLeaderboardData,
  DailyLeaderboardEntry,
  DailyPeriod,
  DailyResult,
  DailyRunInput,
  DailyScope,
  DailyTicketData,
} from './daily-challenge'
