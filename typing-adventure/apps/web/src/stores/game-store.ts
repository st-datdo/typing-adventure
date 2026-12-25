'use client'

import { create } from 'zustand'
import type {
  ErrorMode,
  GameState,
  GameMode,
  Level,
  GameResult,
} from '@typing-adventure/game-engine'
import {
  createInitialState,
  createStateFromCustomText,
  createWeakPracticeState,
  processKeypress,
  processBackspace,
  calculateResult,
  isComboMilestone,
} from '@typing-adventure/game-engine'

export type GameSource =
  | { kind: 'normal' }
  | { kind: 'custom'; text: string }
  | { kind: 'weak'; keys: string[] }

interface GameStore {
  gameState: GameState
  source: GameSource
  isPlaying: boolean
  result: GameResult | null
  showCelebration: boolean
  customWords: string[] | undefined
  errorMode: ErrorMode

  setErrorMode: (mode: ErrorMode) => void
  handleBackspace: () => void

  startGame: (
    mode: GameMode,
    level: Level,
    wordCount: number,
    lessonIndex?: number,
    timeAttackDuration?: number,
    customWords?: string[],
  ) => void
  changeLevel: (level: Level, wordCount: number, customWords?: string[]) => void
  startCustomGame: (text: string, level: Level) => void
  startWeakPractice: (weakKeys: string[], level: Level, wordCount: number) => void
  handleKeypress: (char: string) => {
    isCorrect: boolean
    completedWord: string | null
    isMilestone: boolean
  }
  finishGame: () => void
  resetGame: (level: Level, wordCount: number) => void
  dismissCelebration: () => void
  setStartTime: (time: number) => void
}

export const useGameStore = create<GameStore>()((set, get) => ({
  gameState: createInitialState('classic', 'easy', 10),
  source: { kind: 'normal' },
  isPlaying: false,
  result: null,
  showCelebration: false,
  customWords: undefined,
  errorMode: 'block',

  setErrorMode: (mode) => {
    const { gameState } = get()
    set({
      errorMode: mode,
      ...(gameState.startTime === null && { gameState: { ...gameState, errorMode: mode } }),
    })
  },

  handleBackspace: () => {
    const { gameState } = get()
    const next = processBackspace(gameState)
    if (next !== gameState) set({ gameState: next })
  },

  startGame: (
    mode,
    level,
    wordCount,
    lessonIndex = 0,
    timeAttackDuration = 60,
    customWords = undefined,
  ) => {
    set({
      gameState: {
        ...createInitialState(mode, level, wordCount, lessonIndex, timeAttackDuration, customWords),
        errorMode: get().errorMode,
      },
      source: { kind: 'normal' },
      isPlaying: false,
      result: null,
      showCelebration: false,
      customWords,
    })
  },

  changeLevel: (level, wordCount, customWords) => {
    const { gameState, startGame } = get()
    startGame(
      gameState.gameMode,
      level,
      wordCount,
      gameState.lessonIndex,
      gameState.timeAttackDuration,
      customWords,
    )
  },

  startCustomGame: (text, level) => {
    set({
      gameState: { ...createStateFromCustomText(text, level), errorMode: get().errorMode },
      source: { kind: 'custom', text },
      isPlaying: false,
      result: null,
      showCelebration: false,
    })
  },

  startWeakPractice: (weakKeys, level, wordCount) => {
    set({
      gameState: {
        ...createWeakPracticeState(weakKeys, level, wordCount, Math.random),
        errorMode: get().errorMode,
      },
      source: { kind: 'weak', keys: [...weakKeys] },
      isPlaying: false,
      result: null,
      showCelebration: false,
    })
  },

  handleKeypress: (char) => {
    const { gameState } = get()
    if (gameState.isFinished) return { isCorrect: false, completedWord: null, isMilestone: false }

    const { newState, isCorrect, completedWord } = processKeypress(gameState, char)
    const isMilestone = isCorrect && isComboMilestone(newState.combo)

    set({ gameState: newState, isPlaying: true })

    if (newState.isFinished) {
      const elapsed = newState.startTime ? (Date.now() - newState.startTime) / 1000 : 0
      const result = calculateResult(newState, elapsed)
      set({ result, showCelebration: true, isPlaying: false })
    }

    return { isCorrect, completedWord, isMilestone }
  },

  finishGame: () => {
    const { gameState } = get()
    if (gameState.isFinished) return
    const elapsed = gameState.startTime ? (Date.now() - gameState.startTime) / 1000 : 0
    const result = calculateResult(gameState, elapsed)
    set({
      gameState: { ...gameState, isFinished: true },
      result,
      showCelebration: true,
      isPlaying: false,
    })
  },

  resetGame: (level, wordCount) => {
    const { source, gameState, customWords, startGame, startCustomGame, startWeakPractice } = get()
    if (source.kind === 'custom') return startCustomGame(source.text, level)
    if (source.kind === 'weak') return startWeakPractice(source.keys, level, wordCount)
    startGame(
      gameState.gameMode,
      level,
      wordCount,
      gameState.lessonIndex,
      gameState.timeAttackDuration,
      customWords,
    )
  },

  dismissCelebration: () => set({ showCelebration: false }),

  setStartTime: (time) => {
    const { gameState } = get()
    if (gameState.startTime === null) {
      set({ gameState: { ...gameState, startTime: time } })
    }
  },
}))
