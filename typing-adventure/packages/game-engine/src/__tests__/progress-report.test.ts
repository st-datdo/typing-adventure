import { describe, expect, it } from 'vitest'
import { REPORT_PERIODS, buildProgressReport, getReportRange } from '../index'
import type { ReportDayRow } from '../index'

const TODAY = '2027-01-03'

const row = (
  date: string,
  games: number,
  wpmTotal: number,
  accuracyTotal: number,
): ReportDayRow => ({ date, games, wpmTotal, accuracyTotal })

const EMPTY = { games: 0, activeDays: 0, avgWpm: null, avgAccuracy: null }

describe('progress report', () => {
  it('AC-01: offers 7 and 30 days', () => {
    expect(REPORT_PERIODS).toEqual([7, 30])
  })

  it('AC-02: each period has whole days, the current one ends today', () => {
    expect(getReportRange(TODAY, 7)).toEqual({
      current: { from: '2026-12-28', to: '2027-01-03' },
      previous: { from: '2026-12-21', to: '2026-12-27' },
    })
    expect(getReportRange(TODAY, 30)).toEqual({
      current: { from: '2026-12-05', to: '2027-01-03' },
      previous: { from: '2026-11-05', to: '2026-12-04' },
    })
  })

  it('AC-02: averages by game, not by day, then rounds', () => {
    const report = buildProgressReport(
      [row('2027-01-03', 1, 60, 100), row('2027-01-01', 3, 61, 271), row('2026-12-27', 2, 41, 171)],
      TODAY,
      7,
    )
    expect(report).toEqual({
      days: 7,
      from: '2026-12-28',
      to: '2027-01-03',
      current: { games: 4, activeDays: 2, avgWpm: 30, avgAccuracy: 93 },
      previous: { games: 2, activeDays: 1, avgWpm: 21, avgAccuracy: 86 },
      delta: { games: 2, activeDays: 1, avgWpm: 9, avgAccuracy: 7 },
    })
  })

  it('AC-02: the delta is the difference of the shown numbers', () => {
    const { current, previous, delta } = buildProgressReport(
      [row('2027-01-03', 10, 204, 904), row('2026-12-27', 10, 195, 915)],
      TODAY,
      7,
    )
    expect([current.avgWpm, previous.avgWpm, delta?.avgWpm]).toEqual([20, 20, 0])
    expect([current.avgAccuracy, previous.avgAccuracy, delta?.avgAccuracy]).toEqual([90, 92, -2])
  })

  it.each([
    [7, '2026-12-28', '2026-12-27', '2026-12-21', '2026-12-20'],
    [30, '2026-12-05', '2026-12-04', '2026-11-05', '2026-11-04'],
  ] as const)(
    'AC-02: %i-day boundaries keep each day in one period',
    (days, first, last, start, out) => {
      const report = buildProgressReport(
        [
          row('2027-01-04', 100, 100, 100),
          row(TODAY, 1, 10, 10),
          row(first, 2, 20, 20),
          row(last, 4, 40, 40),
          row(start, 8, 80, 80),
          row(out, 100, 100, 100),
        ],
        TODAY,
        days,
      )
      expect(report.current).toMatchObject({ games: 3, activeDays: 2 })
      expect(report.previous).toMatchObject({ games: 12, activeDays: 2 })
    },
  )

  it('AC-03: no games at all gives empty periods and no delta', () => {
    const report = buildProgressReport([], TODAY, 30)
    expect(report).toMatchObject({ current: EMPTY, previous: EMPTY, delta: null })
  })

  it('AC-03: games in only one period give no delta', () => {
    const now = buildProgressReport([row(TODAY, 1, 20, 90)], TODAY, 7)
    expect(now.current).toEqual({ games: 1, activeDays: 1, avgWpm: 20, avgAccuracy: 90 })
    expect(now).toMatchObject({ previous: EMPTY, delta: null })
    const before = buildProgressReport([row('2026-12-27', 1, 20, 90)], TODAY, 7)
    expect(before).toMatchObject({ current: EMPTY, delta: null })
    expect(before.previous.games).toBe(1)
  })

  it('AC-03: a day without games is not an active day', () => {
    expect(buildProgressReport([row(TODAY, 0, 0, 0)], TODAY, 7).current).toEqual(EMPTY)
  })
})
