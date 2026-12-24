import { previousDay } from './daily-goal'

export function nextDayStreak(streak: number, lastPlayDay: string | null, today: string): number {
  if (lastPlayDay === today) return streak
  return lastPlayDay === previousDay(today) ? streak + 1 : 1
}

export function currentDayStreak(
  streak: number,
  lastPlayDay: string | null,
  today: string,
): number {
  return lastPlayDay === today || lastPlayDay === previousDay(today) ? streak : 0
}
