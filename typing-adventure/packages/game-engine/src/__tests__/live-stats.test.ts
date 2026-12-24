import { describe, expect, it } from 'vitest'
import { calculateLiveStats, calculateResult, createInitialState, getClockSeconds } from '../index'

describe('getClockSeconds', () => {
  it.each([
    [0, 60],
    [15, 45],
    [60, 0],
    [61, 0],
  ])('AC-05 timeAttack counts down: elapsed %d shows %d', (elapsed, expected) => {
    const state = createInitialState('timeAttack', 'easy', 5, 0, 60)
    expect(getClockSeconds(state, elapsed)).toBe(expected)
  })

  it.each(['classic', 'lesson', 'challenge'] as const)('AC-05 %s counts up', (mode) => {
    const state = createInitialState(mode, 'easy', 5)
    expect([0, 15, 61].map((elapsed) => getClockSeconds(state, elapsed))).toEqual([0, 15, 61])
  })
})

describe('calculateLiveStats', () => {
  const typed = {
    ...createInitialState('classic', 'easy', 5),
    correctKeystrokes: 50,
    totalKeystrokes: 60,
  }

  it('AC-06 computes unrounded cps, wpm and accuracy', () => {
    const stats = calculateLiveStats(typed, 30)
    expect(stats.cps).toBeCloseTo(50 / 30, 10)
    expect(stats.wpm).toBe(20)
    expect(stats.accuracy).toBe(83)
  })

  it('AC-06 returns zero speed when no time has elapsed', () => {
    expect(calculateLiveStats(typed, 0)).toEqual({ cps: 0, wpm: 0, accuracy: 83 })
  })

  it('AC-06 returns full accuracy before the first key', () => {
    const state = createInitialState('classic', 'easy', 5)
    expect(calculateLiveStats(state, 30)).toEqual({ cps: 0, wpm: 0, accuracy: 100 })
  })

  it('AC-06 calculateResult matches the live stats', () => {
    const { wpm, accuracy } = calculateLiveStats(typed, 30)
    expect(calculateResult(typed, 30)).toMatchObject({ wpm, accuracy, cps: 1.67 })
  })
})
