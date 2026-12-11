import { MAX_WPM } from './plausibility'

export const MIN_KEYSTROKE_INTERVAL_MS = 20
export const MAX_INDEX_BURST = 5
export const BURST_WINDOW_MS = 100
export const KICK_FLAG_COUNT = 3

export interface ProgressCheckState {
  lastIndex: number
  lastTimestamp: number
  flagCount: number
}

export interface ProgressInput {
  currentIndex: number
  wpm: number
  textLength: number
}

export type ProgressVerdict = { action: 'accept' } | { action: 'flag' | 'kick'; reason: string }

export interface ProgressEvaluation {
  verdict: ProgressVerdict
  next: ProgressCheckState
}

export function createProgressCheckState(now: number): ProgressCheckState {
  return { lastIndex: 0, lastTimestamp: now, flagCount: 0 }
}

function isValidInput(input: ProgressInput): boolean {
  return Number.isInteger(input.currentIndex) && Number.isFinite(input.wpm) && input.wpm >= 0
}

function findViolation(prev: ProgressCheckState, input: ProgressInput, now: number): string | null {
  if (!isValidInput(input)) return 'Invalid progress payload'
  if (input.currentIndex < prev.lastIndex) return 'Index decreased'

  const jump = input.currentIndex - prev.lastIndex
  const elapsed = now - prev.lastTimestamp

  if (jump > MAX_INDEX_BURST && elapsed < BURST_WINDOW_MS) return 'Index jumped too fast'
  if (input.wpm > MAX_WPM) return `WPM too high: ${input.wpm}`

  if (jump > 2 && elapsed > 0) {
    const avgIntervalMs = elapsed / jump
    if (avgIntervalMs < MIN_KEYSTROKE_INTERVAL_MS) {
      return `Keystroke interval too fast: ${avgIntervalMs.toFixed(0)}ms`
    }
  }

  if (input.currentIndex > input.textLength) return 'Index exceeds text length'
  return null
}

export function evaluateProgress(
  prev: ProgressCheckState,
  input: ProgressInput,
  now: number,
): ProgressEvaluation {
  const reason = findViolation(prev, input, now)
  if (reason === null) {
    return {
      verdict: { action: 'accept' },
      next: { lastIndex: input.currentIndex, lastTimestamp: now, flagCount: prev.flagCount },
    }
  }
  const flagCount = prev.flagCount + 1
  return {
    verdict: { action: flagCount >= KICK_FLAG_COUNT ? 'kick' : 'flag', reason },
    next: { ...prev, flagCount },
  }
}
