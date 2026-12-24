import type { DailyGoalProgress, GoalLockTarget } from './types'

export const DAILY_GOAL_MIN = 5
export const DAILY_GOAL_MAX = 60
export const DAILY_GOAL_STEP = 5
export const DAILY_GOAL_DEFAULT = 10
export const DAILY_GOAL_IDLE_MS = 10_000

const MINUTE_MS = 60_000
const LOCKED_TARGETS: readonly GoalLockTarget[] = ['timeAttack', 'challenge', 'miniGames']

export function emptyDailyGoal(): DailyGoalProgress {
  return { date: '', activeMs: 0, lastKeyAt: null, goalStreak: 0, lastGoalDate: null }
}

export function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}

export function addTypingTime(p: DailyGoalProgress, now: number, today: string): DailyGoalProgress {
  if (p.date !== today) {
    return { ...p, date: today, activeMs: 0, lastKeyAt: now }
  }
  const gap = p.lastKeyAt === null ? 0 : now - p.lastKeyAt
  const counted = gap > 0 && gap <= DAILY_GOAL_IDLE_MS ? gap : 0
  return { ...p, activeMs: p.activeMs + counted, lastKeyAt: now }
}

export function clampDailyGoal(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return DAILY_GOAL_DEFAULT
  const stepped = Math.round(v / DAILY_GOAL_STEP) * DAILY_GOAL_STEP
  return Math.min(DAILY_GOAL_MAX, Math.max(DAILY_GOAL_MIN, stepped))
}

export function isDailyGoalMet(p: DailyGoalProgress, today: string): boolean {
  return p.lastGoalDate === today
}

export function settleDailyGoal(
  p: DailyGoalProgress,
  goalMinutes: number,
  today: string,
): { progress: DailyGoalProgress; justReached: boolean } {
  if (p.date !== today || isDailyGoalMet(p, today)) return { progress: p, justReached: false }
  if (p.activeMs < clampDailyGoal(goalMinutes) * MINUTE_MS)
    return { progress: p, justReached: false }
  const goalStreak = p.lastGoalDate === previousDay(today) ? p.goalStreak + 1 : 1
  return { progress: { ...p, goalStreak, lastGoalDate: today }, justReached: true }
}

export function currentGoalStreak(p: DailyGoalProgress, today: string): number {
  if (p.lastGoalDate === today || p.lastGoalDate === previousDay(today)) return p.goalStreak
  return 0
}

export function goalPercentOf(activeMs: number, goalMinutes: number): number {
  const goalMs = clampDailyGoal(goalMinutes) * MINUTE_MS
  return Math.min(100, Math.max(0, Math.floor((activeMs * 100) / goalMs)))
}

export function dailyGoalPercent(p: DailyGoalProgress, goalMinutes: number, today: string): number {
  return p.date === today ? goalPercentOf(p.activeMs, goalMinutes) : 0
}

export function activeMsToday(p: DailyGoalProgress, today: string): number {
  return p.date === today ? p.activeMs : 0
}

export function isLockedByGoal(
  target: GoalLockTarget,
  lockEnabled: boolean,
  goalMet: boolean,
): boolean {
  return lockEnabled && !goalMet && LOCKED_TARGETS.includes(target)
}
