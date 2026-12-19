import { describe, expect, it } from 'vitest'
import {
  PIN_ANIMALS,
  PIN_LENGTH,
  PIN_LOCK_MS,
  PIN_MAX_FAILS,
  isPinLocked,
  isValidPin,
  nextPinFailure,
} from '../child-profile'

describe('isValidPin', () => {
  it('CP-01 accepts exactly 4 picks from 0..8', () => {
    expect(PIN_LENGTH).toBe(4)
    expect(isValidPin('0427')).toBe(true)
    expect(isValidPin('8888')).toBe(true)
    expect(isValidPin('0000')).toBe(true)
  })

  it('CP-01 rejects wrong length, out-of-range digits and non-strings', () => {
    for (const bad of [
      '042',
      '04271',
      '0429',
      'ab12',
      '',
      ' 427',
      427,
      null,
      undefined,
      ['0', '4', '2', '7'],
    ]) {
      expect(isValidPin(bad)).toBe(false)
    }
  })

  it('CP-01 PIN_ANIMALS has 9 distinct entries', () => {
    expect(PIN_ANIMALS).toHaveLength(9)
    expect(new Set(PIN_ANIMALS).size).toBe(9)
  })
})

describe('nextPinFailure / isPinLocked', () => {
  const now = 1_700_000_000_000

  it('CP-02 counts failures below the limit without locking', () => {
    expect(PIN_MAX_FAILS).toBe(5)
    expect(nextPinFailure(0, now)).toEqual({ failCount: 1, lockedUntil: null })
    expect(nextPinFailure(3, now)).toEqual({ failCount: 4, lockedUntil: null })
  })

  it('CP-02 locks for 15 minutes on the 5th failure and resets the count', () => {
    expect(PIN_LOCK_MS).toBe(900_000)
    expect(nextPinFailure(4, now)).toEqual({ failCount: 0, lockedUntil: now + 900_000 })
  })

  it('CP-02 isPinLocked is true only while lockedUntil is in the future', () => {
    expect(isPinLocked(null, now)).toBe(false)
    expect(isPinLocked(now - 1, now)).toBe(false)
    expect(isPinLocked(now, now)).toBe(false)
    expect(isPinLocked(now + 1, now)).toBe(true)
  })
})
