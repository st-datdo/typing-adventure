import { beforeEach, describe, expect, it, vi } from 'vitest'

type Mod = typeof import('../game-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  mod = await import('../game-store')
})

const store = () => mod.useGameStore.getState()

describe('game store startWeakPractice', () => {
  it('AC-06 opens a new game with the weak keys and closes the result', () => {
    store().setErrorMode('fix2')
    store().startCustomGame('ab', 'easy')
    store().setStartTime(Date.now())
    store().handleKeypress('a')
    store().handleKeypress('b')
    expect(store().result).not.toBeNull()
    expect(store().showCelebration).toBe(true)

    store().startWeakPractice(['7', ';'], 'easy', 10)

    const { gameState, result, showCelebration, isPlaying } = store()
    expect(gameState.text).toContain('7')
    expect(gameState.text).toContain(';')
    expect(gameState.wordBoundaries).toHaveLength(10)
    expect(gameState.errorMode).toBe('fix2')
    expect(gameState.currentIndex).toBe(0)
    expect(gameState.startTime).toBeNull()
    expect(result).toBeNull()
    expect(showCelebration).toBe(false)
    expect(isPlaying).toBe(false)
  })

  it('AC-06 typing the whole text correctly finishes the game', () => {
    store().startWeakPractice(['7', ';'], 'easy', 10)
    store().setStartTime(Date.now())
    for (const char of store().gameState.text) {
      expect(store().gameState.isFinished).toBe(false)
      expect(store().handleKeypress(char).isCorrect).toBe(true)
    }
    expect(store().gameState.isFinished).toBe(true)
    expect(store().result?.accuracy).toBe(100)
    expect(store().showCelebration).toBe(true)
  })
})
