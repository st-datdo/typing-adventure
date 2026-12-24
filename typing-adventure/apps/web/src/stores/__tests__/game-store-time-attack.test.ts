import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameState } from '@typing-adventure/game-engine'
import { useGameStore } from '../game-store'

type StartTimer = (state: GameState, onTimeUp: () => void) => () => void

const timerPath = join(__dirname, '../../lib/time-attack-timer.ts')
const store = () => useGameStore.getState()

beforeEach(() => {
  vi.useFakeTimers()
  store().startGame('timeAttack', 'easy', 5)
  store().setStartTime(Date.now())
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('game store in timeAttack', () => {
  it('AC-01 an idle game does not notify the store', async () => {
    const startTimer = (await import(timerPath)).startTimeAttackTimer as StartTimer
    const before = store().gameState
    const stop = startTimer(before, () => store().finishGame())
    const spy = vi.fn()
    const unsubscribe = useGameStore.subscribe(spy)
    vi.advanceTimersByTime(2_000)
    unsubscribe()
    stop()
    expect(spy).not.toHaveBeenCalled()
    expect(store().gameState).toBe(before)
  })

  it('AC-04 finishGame does nothing once the game is finished', () => {
    vi.advanceTimersByTime(1_000)
    store().finishGame()
    const { result } = store()
    expect(result).not.toBeNull()
    store().dismissCelebration()
    store().finishGame()
    expect(store().result).toBe(result)
    expect(store().showCelebration).toBe(false)
  })
})
