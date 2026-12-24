import { createRaceState, getRaceStats } from './race-session'

export const PROGRESS_INTERVAL_MS = 250

export interface RaceTypingSnapshot {
  currentIndex: number
  correctKeys: number
  totalKeys: number
}

export interface RaceReporterOptions {
  startTime: number
  read: () => RaceTypingSnapshot
  onStats: (wpm: number, accuracy: number) => void
  sendProgress: (currentIndex: number, wpm: number, accuracy: number) => void
  sendFinish: (wpm: number, accuracy: number, timeSeconds: number) => void
}

export interface RaceReporter {
  finish: () => number | null
  stop: () => void
}

export function startRaceReporter({
  startTime,
  read,
  onStats,
  sendProgress,
  sendFinish,
}: RaceReporterOptions): RaceReporter {
  let active = true

  const measure = () => {
    const { currentIndex, correctKeys, totalKeys } = read()
    const typed = {
      ...createRaceState('', 'easy', startTime),
      correctKeystrokes: correctKeys,
      totalKeystrokes: totalKeys,
    }
    const { wpm, accuracy, timeSeconds } = getRaceStats(typed, Date.now())
    return { currentIndex, elapsed: timeSeconds, wpm, accuracy }
  }

  const timer = setInterval(() => {
    const { currentIndex, wpm, accuracy } = measure()
    onStats(wpm, accuracy)
    sendProgress(currentIndex, wpm, accuracy)
  }, PROGRESS_INTERVAL_MS)

  const stop = () => {
    active = false
    clearInterval(timer)
  }

  const finish = () => {
    if (!active) return null
    stop()
    const { elapsed, wpm, accuracy } = measure()
    onStats(wpm, accuracy)
    sendFinish(wpm, accuracy, elapsed)
    return elapsed
  }

  return { finish, stop }
}
