import { beforeEach, describe, expect, it } from 'vitest'
import type { GameResult } from '@typing-adventure/game-engine'
import { useAccuracyGoalStore } from '../accuracy-goal-store'

const play = (accuracy: number): GameResult => ({
  wpm: 10,
  cps: 1,
  accuracy,
  score: 100,
  stars: 1,
  timeSeconds: 10,
  wordCount: 3,
  maxCombo: 2,
  mistakeMap: {},
})

const store = () => useAccuracyGoalStore.getState()
const streak = (lesson: number) => store().missStreaks[lesson] ?? 0

beforeEach(() => {
  store().clearAll()
  store().setMinAccuracy(90)
})

describe('accuracy goal store', () => {
  it('AC-07 counts misses separately per lesson', () => {
    store().recordResult(1, play(80))
    store().recordResult(1, play(89))
    store().recordResult(2, play(80))
    expect([streak(0), streak(1), streak(2)]).toEqual([0, 2, 1])
  })

  it('AC-07 a pass resets only that lesson', () => {
    store().recordResult(1, play(80))
    store().recordResult(2, play(80))
    store().recordResult(1, play(90))
    expect([streak(1), streak(2)]).toEqual([0, 1])
  })

  it('AC-07 the same result is counted once', () => {
    const result = play(80)
    store().recordResult(1, result)
    store().recordResult(1, result)
    expect(streak(1)).toBe(1)
    store().recordResult(1, play(80))
    expect(streak(1)).toBe(2)
  })

  it('AC-05 nothing is a miss when the goal is 0', () => {
    store().setMinAccuracy(0)
    store().recordResult(1, play(5))
    expect(streak(1)).toBe(0)
  })

  it('clearAll forgets the goal and the misses', () => {
    store().recordResult(1, play(80))
    store().clearAll()
    expect(store().minAccuracy).toBe(0)
    expect(streak(1)).toBe(0)
  })
})
