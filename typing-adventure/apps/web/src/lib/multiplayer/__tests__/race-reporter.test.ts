import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROGRESS_INTERVAL_MS, startRaceReporter } from '../race-reporter'

const START = 1_000_000

function setup() {
  const typed = { currentIndex: 0, correctKeys: 0, totalKeys: 0 }
  const onStats = vi.fn()
  const sendProgress = vi.fn()
  const sendFinish = vi.fn()
  const reporter = startRaceReporter({
    startTime: START,
    read: () => typed,
    onStats,
    sendProgress,
    sendFinish,
  })
  return { typed, onStats, sendProgress, sendFinish, reporter }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('startRaceReporter', () => {
  it('AC-01 keeps the final stats frozen after finish', () => {
    const { typed, onStats, reporter } = setup()
    Object.assign(typed, { currentIndex: 50, correctKeys: 50, totalKeys: 100 })
    vi.advanceTimersByTime(30_000)

    reporter.finish()
    const callsAtFinish = onStats.mock.calls.length
    expect(onStats).toHaveBeenLastCalledWith(20, 50)

    vi.advanceTimersByTime(5000)
    expect(onStats).toHaveBeenCalledTimes(callsAtFinish)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('AC-02 sends finish once and no progress afterwards', () => {
    const { typed, sendProgress, sendFinish, reporter } = setup()
    Object.assign(typed, { currentIndex: 50, correctKeys: 50, totalKeys: 100 })
    vi.advanceTimersByTime(30_000)
    const progressBeforeFinish = sendProgress.mock.calls.length

    expect(reporter.finish()).toBe(30)
    expect(reporter.finish()).toBeNull()
    vi.advanceTimersByTime(5000)

    expect(sendFinish).toHaveBeenCalledTimes(1)
    expect(sendFinish).toHaveBeenCalledWith(20, 50, 30)
    expect(sendProgress).toHaveBeenCalledTimes(progressBeforeFinish)
  })

  it('AC-02 sends nothing once stopped', () => {
    const { onStats, sendProgress, sendFinish, reporter } = setup()

    reporter.stop()
    reporter.stop()
    expect(reporter.finish()).toBeNull()
    vi.advanceTimersByTime(5000)

    expect(onStats).not.toHaveBeenCalled()
    expect(sendProgress).not.toHaveBeenCalled()
    expect(sendFinish).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('AC-03 sends 4 progress events per second while typing fast', () => {
    const { typed, sendProgress } = setup()
    for (let elapsed = 0; elapsed < 1000; elapsed += 20) {
      typed.currentIndex++
      typed.correctKeys++
      typed.totalKeys++
      vi.advanceTimersByTime(20)
    }
    expect(sendProgress).toHaveBeenCalledTimes(4)
  })

  it('AC-04 sends the latest index and stats on the next tick', () => {
    const { typed, onStats, sendProgress } = setup()
    vi.advanceTimersByTime(PROGRESS_INTERVAL_MS)
    expect(sendProgress).toHaveBeenLastCalledWith(0, 0, 100)

    vi.advanceTimersByTime(100)
    Object.assign(typed, { currentIndex: 2, correctKeys: 2, totalKeys: 3 })
    vi.advanceTimersByTime(150)

    expect(PROGRESS_INTERVAL_MS).toBe(250)
    expect(sendProgress).toHaveBeenCalledTimes(2)
    expect(sendProgress).toHaveBeenLastCalledWith(2, 48, 67)
    expect(onStats).toHaveBeenLastCalledWith(48, 67)
  })

  it('AC-04 keeps reporting a falling WPM while the player pauses', () => {
    const { typed, sendProgress } = setup()
    Object.assign(typed, { currentIndex: 2, correctKeys: 2, totalKeys: 2 })
    vi.advanceTimersByTime(500)
    expect(sendProgress.mock.calls).toEqual([
      [2, 96, 100],
      [2, 48, 100],
    ])
  })

  it('reports 0 WPM when no time has elapsed', () => {
    const { typed, sendFinish, reporter } = setup()
    Object.assign(typed, { currentIndex: 1, correctKeys: 1, totalKeys: 1 })
    expect(reporter.finish()).toBe(0)
    expect(sendFinish).toHaveBeenCalledWith(0, 100, 0)
  })
})

describe('race page wiring', () => {
  it('AC-06 reports only through the race reporter', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../../../app/(multiplayer)/race/[roomId]/page.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toContain('startRaceReporter(')
    expect(source).not.toContain('setInterval')
    expect(source).not.toMatch(/\bsendProgress\s*\(/)
    expect(source).not.toMatch(/\bsendFinish\s*\(/)
  })
})
