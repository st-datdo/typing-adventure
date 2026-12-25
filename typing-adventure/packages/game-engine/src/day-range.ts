import { DAILY_TZ_OFFSET_MINUTES, getDailyKey, getWeekDayKeys } from './daily'

const DAY_MS = 86_400_000

export function getDayKeyStart(dayKey: string): Date {
  return new Date(Date.parse(`${dayKey}T00:00:00Z`) - DAILY_TZ_OFFSET_MINUTES * 60_000)
}

export function getDayStart(now: Date, daysAgo = 0): Date {
  return new Date(getDayKeyStart(getDailyKey(now)).getTime() - daysAgo * DAY_MS)
}

export function getWeekStart(now: Date): Date {
  return getDayKeyStart(getWeekDayKeys(getDailyKey(now))[0])
}

export function getRecentDayKeys(now: Date, days: number): string[] {
  return Array.from({ length: days }, (_, i) => getDailyKey(getDayStart(now, days - 1 - i)))
}
