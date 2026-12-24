import type { GameState } from '@typing-adventure/game-engine'
import { getRaceStats } from './race-session'

export const PROGRESS_INTERVAL_MS = 250

export interface RaceReporterOptions {
  read: () => GameState
  onStats: (wpm: number, accuracy: number) => void
  sendProgress: (currentIndex: number, wpm: number, accuracy: number) => void
  sendFinish: (wpm: number, accuracy: number, timeSeconds: number) => void
}

export interface RaceReporter {
  finish: () => number | null
  stop: () => void
}

export function startRaceReporter({
  read,
  onStats,
  sendProgress,
  sendFinish,
}: RaceReporterOptions): RaceReporter {
  let active = true

  const measure = () => {
    const state = read()
    return { currentIndex: state.currentIndex, ...getRaceStats(state, Date.now()) }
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
    const { timeSeconds, wpm, accuracy } = measure()
    onStats(wpm, accuracy)
    sendFinish(wpm, accuracy, timeSeconds)
    return timeSeconds
  }

  return { finish, stop }
}
