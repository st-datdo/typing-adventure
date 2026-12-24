import { describe, expect, it } from 'vitest'
import { currentDayStreak, nextDayStreak } from '../index'

const CONSECUTIVE = [
  ['plain day', '2026-12-23', '2026-12-24'],
  ['month boundary', '2026-11-30', '2026-12-01'],
  ['year boundary', '2026-12-31', '2027-01-01'],
  ['into Feb 29', '2028-02-28', '2028-02-29'],
  ['out of Feb 29', '2028-02-29', '2028-03-01'],
  ['Feb 28 of a common year', '2027-02-28', '2027-03-01'],
]

const BROKEN = [
  ['two days ago', '2026-12-22', '2026-12-24'],
  ['two days across a year', '2026-12-30', '2027-01-01'],
  ['Feb 28 to Mar 1 of a leap year', '2028-02-28', '2028-03-01'],
  ['a day in the future', '2026-12-25', '2026-12-24'],
]

describe('nextDayStreak', () => {
  it('AC-01 keeps the streak on the same day', () => {
    expect(nextDayStreak(4, '2026-12-24', '2026-12-24')).toBe(4)
  })

  it.each(CONSECUTIVE)('AC-01 adds one after yesterday: %s', (_name, last, today) => {
    expect(nextDayStreak(4, last, today)).toBe(5)
  })

  it.each(BROKEN)('AC-01 restarts at 1: %s', (_name, last, today) => {
    expect(nextDayStreak(4, last, today)).toBe(1)
  })

  it('AC-01 starts at 1 without a last day', () => {
    expect(nextDayStreak(0, null, '2026-12-24')).toBe(1)
    expect(nextDayStreak(4, null, '2026-12-24')).toBe(1)
  })
})

describe('currentDayStreak', () => {
  it('AC-01 keeps the streak when played today', () => {
    expect(currentDayStreak(4, '2026-12-24', '2026-12-24')).toBe(4)
  })

  it.each(CONSECUTIVE)('AC-01 keeps the streak when played yesterday: %s', (_name, last, today) => {
    expect(currentDayStreak(4, last, today)).toBe(4)
  })

  it.each(BROKEN)('AC-01 is 0 otherwise: %s', (_name, last, today) => {
    expect(currentDayStreak(4, last, today)).toBe(0)
  })

  it('AC-01 is 0 without a last day', () => {
    expect(currentDayStreak(4, null, '2026-12-24')).toBe(0)
  })
})
