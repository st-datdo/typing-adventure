import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as AntiCheat from '../anti-cheat'

const T0 = new Date('2026-12-11T00:00:00Z').getTime()

function at(ms: number) {
  vi.setSystemTime(T0 + ms)
}

describe('anti-cheat recordProgress', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    at(0)
  })

  afterEach(() => {
    AntiCheat.removePlayerCheck('u1')
    AntiCheat.removePlayerCheck('u2')
    vi.useRealTimers()
  })

  it('AC-07: exposes recordProgress, not validateProgress or clearAllChecks', () => {
    expect(typeof AntiCheat.recordProgress).toBe('function')
    expect('validateProgress' in AntiCheat).toBe(false)
    expect('clearAllChecks' in AntiCheat).toBe(false)
  })

  it('AC-07: a user without initPlayerCheck is always valid', () => {
    const result = AntiCheat.recordProgress('ghost', 0, 999, 10)
    expect(result).toEqual({ valid: true, shouldKick: false })
  })

  it('AC-07: accepts plausible progress for an initialised user', () => {
    AntiCheat.initPlayerCheck('u1')
    at(500)
    expect(AntiCheat.recordProgress('u1', 3, 60, 100)).toEqual({ valid: true, shouldKick: false })
  })

  it('AC-07: the third violation for the same user returns shouldKick', () => {
    AntiCheat.initPlayerCheck('u1')
    at(500)
    expect(AntiCheat.recordProgress('u1', 1, 300, 100)).toEqual({
      valid: false,
      reason: 'WPM too high: 300',
      shouldKick: false,
    })
    at(1000)
    expect(AntiCheat.recordProgress('u1', 1, 300, 100)).toEqual({
      valid: false,
      reason: 'WPM too high: 300',
      shouldKick: false,
    })
    at(1500)
    expect(AntiCheat.recordProgress('u1', 1, 300, 100)).toEqual({
      valid: false,
      reason: 'WPM too high: 300',
      shouldKick: true,
    })
  })

  it('AC-07: accepted progress becomes the new baseline', () => {
    AntiCheat.initPlayerCheck('u1')
    at(500)
    expect(AntiCheat.recordProgress('u1', 4, 60, 100).valid).toBe(true)
    at(1000)
    expect(AntiCheat.recordProgress('u1', 3, 60, 100)).toEqual({
      valid: false,
      reason: 'Index decreased',
      shouldKick: false,
    })
  })

  it('AC-07: rejected progress does not move the baseline', () => {
    AntiCheat.initPlayerCheck('u1')
    at(500)
    expect(AntiCheat.recordProgress('u1', 4, 300, 100).valid).toBe(false)
    at(1000)
    expect(AntiCheat.recordProgress('u1', 2, 60, 100)).toEqual({ valid: true, shouldKick: false })
  })

  it('AC-07: flags are tracked per user', () => {
    AntiCheat.initPlayerCheck('u1')
    AntiCheat.initPlayerCheck('u2')
    at(500)
    AntiCheat.recordProgress('u1', 1, 300, 100)
    AntiCheat.recordProgress('u1', 1, 300, 100)
    expect(AntiCheat.recordProgress('u2', 1, 300, 100).shouldKick).toBe(false)
    expect(AntiCheat.recordProgress('u1', 1, 300, 100).shouldKick).toBe(true)
  })

  it('AC-07: removePlayerCheck then initPlayerCheck resets flags', () => {
    AntiCheat.initPlayerCheck('u1')
    at(500)
    AntiCheat.recordProgress('u1', 1, 300, 100)
    AntiCheat.recordProgress('u1', 1, 300, 100)
    AntiCheat.removePlayerCheck('u1')
    expect(AntiCheat.recordProgress('u1', 1, 300, 100)).toEqual({ valid: true, shouldKick: false })
    AntiCheat.initPlayerCheck('u1')
    at(1000)
    expect(AntiCheat.recordProgress('u1', 1, 300, 100).shouldKick).toBe(false)
  })
})
