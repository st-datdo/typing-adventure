import { beforeEach, describe, expect, it, vi } from 'vitest'
import { processBackspace } from '@typing-adventure/game-engine'

type Mod = typeof import('../game-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  mod = await import('../game-store')
})

const store = () => mod.useGameStore.getState()

describe('game store errorMode', () => {
  it('EM-07 defaults to block for new games', () => {
    store().startCustomGame('ab cd', 'easy')
    expect(store().gameState.errorMode).toBe('block')
  })

  it('EM-07 startGame, startCustomGame and resetGame use the chosen errorMode', () => {
    store().setErrorMode('fix2')
    store().startGame('classic', 'easy', 5)
    expect(store().gameState.errorMode).toBe('fix2')
    store().startCustomGame('ab cd', 'easy')
    expect(store().gameState.errorMode).toBe('fix2')
    store().setErrorMode('free')
    store().setStartTime(Date.now())
    store().resetGame('easy', 5)
    expect(store().gameState.errorMode).toBe('free')
  })

  it('EM-07 setErrorMode updates a game that has not started yet', () => {
    store().startCustomGame('ab cd', 'easy')
    store().setErrorMode('fix1')
    expect(store().gameState.errorMode).toBe('fix1')
  })

  it('EM-07 setErrorMode does not change a game already in progress', () => {
    store().startCustomGame('ab cd', 'easy')
    store().setStartTime(Date.now())
    store().handleKeypress('a')
    store().setErrorMode('free')
    expect(store().gameState.errorMode).toBe('block')
  })

  it('EM-07 handleBackspace matches processBackspace', () => {
    store().setErrorMode('fix2')
    store().startCustomGame('ab cd', 'easy')
    store().setStartTime(Date.now())
    store().handleKeypress('a')
    store().handleKeypress('x')
    const before = store().gameState
    expect(before.currentIndex).toBe(2)
    expect(before.wrongIndices).toEqual([1])
    store().handleBackspace()
    expect(store().gameState).toEqual(processBackspace(before))
    expect(store().gameState.currentIndex).toBe(1)
    expect(store().gameState.wrongIndices).toEqual([])
  })

  it('EM-07 handleBackspace keeps the state when there is nothing to fix', () => {
    store().setErrorMode('fix2')
    store().startCustomGame('ab cd', 'easy')
    store().handleKeypress('a')
    const before = store().gameState
    store().handleBackspace()
    expect(store().gameState).toBe(before)
  })
})
