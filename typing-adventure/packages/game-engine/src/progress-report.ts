import { getDailyKey } from './daily'
import { getDayKeyStart, getDayStart } from './day-range'

export const REPORT_PERIODS = [7, 30] as const

export type ReportPeriod = (typeof REPORT_PERIODS)[number]

export interface ReportDayRow {
  date: string
  games: number
  wpmTotal: number
  accuracyTotal: number
}

export interface ReportDates {
  from: string
  to: string
}

export interface ReportRange {
  current: ReportDates
  previous: ReportDates
}

export interface ReportStats {
  games: number
  activeDays: number
  avgWpm: number | null
  avgAccuracy: number | null
}

export interface ReportDelta {
  games: number
  activeDays: number
  avgWpm: number
  avgAccuracy: number
}

export interface ProgressReport extends ReportDates {
  days: ReportPeriod
  current: ReportStats
  previous: ReportStats
  delta: ReportDelta | null
}

export function getReportRange(todayKey: string, days: ReportPeriod): ReportRange {
  const today = getDayKeyStart(todayKey)
  const dayKey = (daysAgo: number) => getDailyKey(getDayStart(today, daysAgo))
  return {
    current: { from: dayKey(days - 1), to: todayKey },
    previous: { from: dayKey(days * 2 - 1), to: dayKey(days) },
  }
}

function summarize(rows: ReportDayRow[], { from, to }: ReportDates): ReportStats {
  const played = rows.filter((row) => row.games > 0 && row.date >= from && row.date <= to)
  const sum = (key: 'games' | 'wpmTotal' | 'accuracyTotal') =>
    played.reduce((total, row) => total + row[key], 0)
  const games = sum('games')
  return {
    games,
    activeDays: new Set(played.map((row) => row.date)).size,
    avgWpm: games > 0 ? Math.round(sum('wpmTotal') / games) : null,
    avgAccuracy: games > 0 ? Math.round(sum('accuracyTotal') / games) : null,
  }
}

function compare(current: ReportStats, previous: ReportStats): ReportDelta | null {
  if (
    current.avgWpm === null ||
    current.avgAccuracy === null ||
    previous.avgWpm === null ||
    previous.avgAccuracy === null
  ) {
    return null
  }
  return {
    games: current.games - previous.games,
    activeDays: current.activeDays - previous.activeDays,
    avgWpm: current.avgWpm - previous.avgWpm,
    avgAccuracy: current.avgAccuracy - previous.avgAccuracy,
  }
}

export function buildProgressReport(
  rows: ReportDayRow[],
  todayKey: string,
  days: ReportPeriod,
): ProgressReport {
  const range = getReportRange(todayKey, days)
  const current = summarize(rows, range.current)
  const previous = summarize(rows, range.previous)
  return { days, ...range.current, current, previous, delta: compare(current, previous) }
}
