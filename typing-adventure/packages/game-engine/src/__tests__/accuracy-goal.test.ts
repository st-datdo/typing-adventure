import { describe, expect, it } from 'vitest'
import {
  ACCURACY_MISS_LIMIT,
  LESSONS,
  MIN_ACCURACY_DEFAULT,
  easierLessonIndex,
  meetsAccuracyGoal,
  nextMissStreak,
  resolveMinAccuracy,
  shouldSuggestEasier,
} from '../index'

const indexOf = (id: string) => LESSONS.findIndex((lesson) => lesson.id === id)

describe('meetsAccuracyGoal', () => {
  it.each([
    [89, 90, false],
    [90, 90, true],
    [91, 90, true],
    [99, 100, false],
    [100, 100, true],
    [0, 1, false],
    [0, 0, true],
    [50, 0, true],
  ])('AC-01 accuracy %i with goal %i -> %s', (accuracy, goal, expected) => {
    expect(meetsAccuracyGoal(accuracy, goal)).toBe(expected)
  })
})

describe('resolveMinAccuracy', () => {
  it('AC-01 is off without a classroom', () => {
    expect(MIN_ACCURACY_DEFAULT).toBe(0)
    expect(resolveMinAccuracy([])).toBe(0)
  })

  it('AC-01 takes the highest goal in any order', () => {
    expect(resolveMinAccuracy([0, 80, 90])).toBe(90)
    expect(resolveMinAccuracy([90, 0, 80])).toBe(90)
    expect(resolveMinAccuracy([0])).toBe(0)
  })
})

describe('miss streak', () => {
  it('AC-07 counts misses and resets on a pass', () => {
    expect(nextMissStreak(0, false)).toBe(1)
    expect(nextMissStreak(2, false)).toBe(3)
    expect(nextMissStreak(2, true)).toBe(0)
  })

  it('AC-07 suggests an easier lesson from the third miss', () => {
    expect(ACCURACY_MISS_LIMIT).toBe(3)
    expect([0, 1, 2, 3, 4].map(shouldSuggestEasier)).toEqual([false, false, false, true, true])
  })
})

describe('easierLessonIndex', () => {
  it('AC-07 has nothing before the first lesson', () => {
    expect(easierLessonIndex(indexOf('home'))).toBeNull()
  })

  it.each([
    ['top', 'home'],
    ['numbers-mid', 'all'],
    ['passage', 'numbers-edge'],
    ['symbols-basic', 'passage'],
  ])('AC-07 before %s comes %s in the curriculum', (from, to) => {
    expect(easierLessonIndex(indexOf(from))).toBe(indexOf(to))
  })

  it.each([-1, LESSONS.length, 1.5, NaN])('AC-07 returns null for the bad index %s', (index) => {
    expect(easierLessonIndex(index)).toBeNull()
  })
})
