import { describe, it, expect } from 'vitest'
import {
  DAILY_GOAL_MIN,
  DAILY_GOAL_MAX,
  DAILY_GOAL_STEP,
  DAILY_GOAL_DEFAULT,
  DAILY_GOAL_IDLE_MS,
  emptyDailyGoal,
  addTypingTime,
  clampDailyGoal,
  settleDailyGoal,
  isDailyGoalMet,
  dailyGoalPercent,
  currentGoalStreak,
  isLockedByGoal,
} from '../daily-goal'
import type { DailyGoalProgress } from '../types'

const DAY = '2026-12-11'
const T0 = 1_000_000

function progress(overrides: Partial<DailyGoalProgress> = {}): DailyGoalProgress {
  return { ...emptyDailyGoal(), ...overrides }
}

describe('daily goal constants', () => {
  it('DG-03 range is 5..60 minutes in steps of 5, default 10, idle gap 10 s', () => {
    expect(DAILY_GOAL_MIN).toBe(5)
    expect(DAILY_GOAL_MAX).toBe(60)
    expect(DAILY_GOAL_STEP).toBe(5)
    expect(DAILY_GOAL_DEFAULT).toBe(10)
    expect(DAILY_GOAL_IDLE_MS).toBe(10_000)
  })
})

describe('emptyDailyGoal', () => {
  it('DG-01 starts with no time, no key and no streak', () => {
    expect(emptyDailyGoal()).toEqual({
      date: '',
      activeMs: 0,
      lastKeyAt: null,
      goalStreak: 0,
      lastGoalDate: null,
    })
  })
})

describe('addTypingTime', () => {
  it('DG-01 first keystroke adds 0 and remembers the time', () => {
    const p = addTypingTime(progress({ date: DAY }), T0, DAY)
    expect(p.activeMs).toBe(0)
    expect(p.lastKeyAt).toBe(T0)
    expect(p.date).toBe(DAY)
  })

  it('DG-01 adds the gap since the previous keystroke when it is within the idle limit', () => {
    let p = addTypingTime(progress({ date: DAY }), T0, DAY)
    p = addTypingTime(p, T0 + 400, DAY)
    p = addTypingTime(p, T0 + 1_000, DAY)
    expect(p.activeMs).toBe(1_000)
    expect(p.lastKeyAt).toBe(T0 + 1_000)
  })

  it('DG-01 a gap of exactly 10 000 ms still counts', () => {
    const p = addTypingTime(progress({ date: DAY, activeMs: 500, lastKeyAt: T0 }), T0 + 10_000, DAY)
    expect(p.activeMs).toBe(10_500)
  })

  it('DG-01 a gap longer than 10 000 ms adds 0 but moves lastKeyAt', () => {
    const p = addTypingTime(progress({ date: DAY, activeMs: 500, lastKeyAt: T0 }), T0 + 10_001, DAY)
    expect(p.activeMs).toBe(500)
    expect(p.lastKeyAt).toBe(T0 + 10_001)
  })

  it('DG-01 a clock going backwards adds 0', () => {
    const p = addTypingTime(progress({ date: DAY, activeMs: 500, lastKeyAt: T0 }), T0 - 2_000, DAY)
    expect(p.activeMs).toBe(500)
  })

  it('DG-01 does not mutate the input', () => {
    const before = progress({ date: DAY, activeMs: 500, lastKeyAt: T0 })
    const copy = { ...before }
    addTypingTime(before, T0 + 1_000, DAY)
    expect(before).toEqual(copy)
  })

  it('DG-02 a new day starts from 0 and keeps the goal streak', () => {
    const p = addTypingTime(
      progress({
        date: '2026-12-10',
        activeMs: 900_000,
        lastKeyAt: T0,
        goalStreak: 4,
        lastGoalDate: '2026-12-10',
      }),
      T0 + 1_000,
      DAY,
    )
    expect(p).toEqual({
      date: DAY,
      activeMs: 0,
      lastKeyAt: T0 + 1_000,
      goalStreak: 4,
      lastGoalDate: '2026-12-10',
    })
  })

  it('DG-02 the first keystroke on an empty progress sets the date', () => {
    const p = addTypingTime(emptyDailyGoal(), T0, DAY)
    expect(p.date).toBe(DAY)
    expect(p.activeMs).toBe(0)
  })
})

describe('clampDailyGoal', () => {
  it.each([
    [5, 5],
    [7, 5],
    [8, 10],
    [10, 10],
    [42, 40],
    [43, 45],
    [60, 60],
    [0, 5],
    [-20, 5],
    [99, 60],
  ])('DG-03 %s -> %s', (input, expected) => {
    expect(clampDailyGoal(input)).toBe(expected)
  })

  it.each([[NaN], [Infinity], ['10'], [null], [undefined], [{}]])(
    'DG-03 non-number %s falls back to the default 10',
    (input) => {
      expect(clampDailyGoal(input)).toBe(10)
    },
  )
})

describe('settleDailyGoal', () => {
  const goalMs = 10 * 60_000

  it('DG-04 below the goal: not reached, unchanged streak', () => {
    const p = progress({ date: DAY, activeMs: goalMs - 1 })
    const r = settleDailyGoal(p, 10, DAY)
    expect(r.justReached).toBe(false)
    expect(r.progress.goalStreak).toBe(0)
    expect(r.progress.lastGoalDate).toBeNull()
    expect(isDailyGoalMet(r.progress, DAY)).toBe(false)
  })

  it('DG-04 first time reaching the goal starts a streak of 1', () => {
    const r = settleDailyGoal(progress({ date: DAY, activeMs: goalMs }), 10, DAY)
    expect(r.justReached).toBe(true)
    expect(r.progress.goalStreak).toBe(1)
    expect(r.progress.lastGoalDate).toBe(DAY)
    expect(isDailyGoalMet(r.progress, DAY)).toBe(true)
  })

  it('DG-04 reaching it after yesterday extends the streak', () => {
    const p = progress({ date: DAY, activeMs: goalMs, goalStreak: 6, lastGoalDate: '2026-12-10' })
    const r = settleDailyGoal(p, 10, DAY)
    expect(r.justReached).toBe(true)
    expect(r.progress.goalStreak).toBe(7)
  })

  it('DG-04 yesterday across a month boundary still extends the streak', () => {
    const p = progress({
      date: '2027-03-01',
      activeMs: goalMs,
      goalStreak: 2,
      lastGoalDate: '2027-02-28',
    })
    expect(settleDailyGoal(p, 10, '2027-03-01').progress.goalStreak).toBe(3)
  })

  it('DG-04 a missed day restarts the streak at 1', () => {
    const p = progress({ date: DAY, activeMs: goalMs, goalStreak: 6, lastGoalDate: '2026-12-09' })
    const r = settleDailyGoal(p, 10, DAY)
    expect(r.justReached).toBe(true)
    expect(r.progress.goalStreak).toBe(1)
  })

  it('DG-04 justReached fires only once per day', () => {
    const first = settleDailyGoal(progress({ date: DAY, activeMs: goalMs }), 10, DAY)
    const more = { ...first.progress, activeMs: goalMs * 2 }
    const second = settleDailyGoal(more, 10, DAY)
    expect(second.justReached).toBe(false)
    expect(second.progress.goalStreak).toBe(1)
  })

  it('DG-04 progress from another day never counts as reached today', () => {
    const r = settleDailyGoal(progress({ date: '2026-12-10', activeMs: goalMs * 3 }), 10, DAY)
    expect(r.justReached).toBe(false)
    expect(r.progress.lastGoalDate).toBeNull()
  })

  it('DG-04 uses the clamped goal', () => {
    const r = settleDailyGoal(progress({ date: DAY, activeMs: 5 * 60_000 }), 1, DAY)
    expect(r.justReached).toBe(true)
  })
})

describe('currentGoalStreak', () => {
  it('DG-04 streak shows while the last goal day is today or yesterday', () => {
    expect(currentGoalStreak(progress({ goalStreak: 3, lastGoalDate: DAY }), DAY)).toBe(3)
    expect(currentGoalStreak(progress({ goalStreak: 3, lastGoalDate: '2026-12-10' }), DAY)).toBe(3)
  })

  it('DG-04 streak is 0 once a day was missed', () => {
    expect(currentGoalStreak(progress({ goalStreak: 3, lastGoalDate: '2026-12-09' }), DAY)).toBe(0)
    expect(currentGoalStreak(progress(), DAY)).toBe(0)
  })
})

describe('dailyGoalPercent', () => {
  it('DG-07 floors the percentage of today', () => {
    expect(dailyGoalPercent(progress({ date: DAY, activeMs: 4.5 * 60_000 }), 10, DAY)).toBe(45)
    expect(dailyGoalPercent(progress({ date: DAY, activeMs: 59_999 }), 10, DAY)).toBe(9)
  })

  it('DG-07 caps at 100', () => {
    expect(dailyGoalPercent(progress({ date: DAY, activeMs: 30 * 60_000 }), 10, DAY)).toBe(100)
  })

  it('DG-07 another day counts as 0', () => {
    expect(dailyGoalPercent(progress({ date: '2026-12-10', activeMs: 9 * 60_000 }), 10, DAY)).toBe(
      0,
    )
  })
})

describe('isLockedByGoal', () => {
  it.each(['timeAttack', 'challenge', 'miniGames'] as const)(
    'DG-06 %s is locked while the lock is on and the goal is not met',
    (target) => {
      expect(isLockedByGoal(target, true, false)).toBe(true)
    },
  )

  it.each(['classic', 'lesson'] as const)('DG-06 %s is never locked', (target) => {
    expect(isLockedByGoal(target, true, false)).toBe(false)
  })

  it.each(['timeAttack', 'challenge', 'miniGames'] as const)(
    'DG-06 %s is open when the lock is off or the goal is met',
    (target) => {
      expect(isLockedByGoal(target, false, false)).toBe(false)
      expect(isLockedByGoal(target, true, true)).toBe(false)
    },
  )
})
