import {
  calculateLiveStats,
  computeWordBoundaries,
  createStateFromCustomText,
  processKeypress,
  type GameState,
  type Level,
} from '@typing-adventure/game-engine'

export interface RaceStats {
  wpm: number
  accuracy: number
  timeSeconds: number
}

export interface RaceKeyResult {
  state: GameState
  isCorrect: boolean
  completedWord: string | null
  finish: RaceStats | null
}

export function createRaceState(text: string, level: Level, startTime: number | null): GameState {
  return {
    ...createStateFromCustomText(text, level),
    text,
    wordBoundaries: computeWordBoundaries(text),
    startTime,
  }
}

export function getRaceStats(state: GameState, now: number): RaceStats {
  const timeSeconds = state.startTime === null ? 0 : (now - state.startTime) / 1000
  const { wpm, accuracy } = calculateLiveStats(state, timeSeconds)
  return { wpm, accuracy, timeSeconds }
}

export function typeRaceKey(state: GameState, char: string, now: number): RaceKeyResult | null {
  if (state.isFinished) return null
  const { newState, isCorrect, completedWord } = processKeypress(state, char)
  return {
    state: newState,
    isCorrect,
    completedWord: char === ' ' ? null : completedWord,
    finish: newState.isFinished ? getRaceStats(newState, now) : null,
  }
}
