import { describe, expect, it } from 'vitest'
import {
  BURST_WINDOW_MS,
  createProgressCheckState,
  evaluateProgress,
  KICK_FLAG_COUNT,
  MAX_INDEX_BURST,
  MIN_KEYSTROKE_INTERVAL_MS,
} from '../progress-check'
import type { ProgressCheckState } from '../progress-check'
import { MAX_WPM } from '../plausibility'

const T0 = 1_000_000

function state(over: Partial<ProgressCheckState> = {}): ProgressCheckState {
  return { lastIndex: 10, lastTimestamp: T0, flagCount: 0, ...over }
}

function input(currentIndex: number, wpm = 60, textLength = 100) {
  return { currentIndex, wpm, textLength }
}

describe('progress-check constants', () => {
  it('AC-01: exposes the existing thresholds', () => {
    expect(MIN_KEYSTROKE_INTERVAL_MS).toBe(20)
    expect(MAX_INDEX_BURST).toBe(5)
    expect(BURST_WINDOW_MS).toBe(100)
    expect(KICK_FLAG_COUNT).toBe(3)
  })

  it('AC-01: createProgressCheckState starts at index 0 with no flags', () => {
    expect(createProgressCheckState(T0)).toEqual({ lastIndex: 0, lastTimestamp: T0, flagCount: 0 })
  })
})

describe('evaluateProgress accept', () => {
  it('AC-01: accepts plausible progress and advances lastIndex/lastTimestamp', () => {
    const prev = state({ flagCount: 1 })
    const { verdict, next } = evaluateProgress(prev, input(12), T0 + 500)
    expect(verdict).toEqual({ action: 'accept' })
    expect(next).toEqual({ lastIndex: 12, lastTimestamp: T0 + 500, flagCount: 1 })
  })

  it('AC-01: does not mutate prev on accept', () => {
    const prev = state()
    const snapshot = { ...prev }
    const { next } = evaluateProgress(prev, input(12), T0 + 500)
    expect(prev).toEqual(snapshot)
    expect(next).not.toBe(prev)
  })

  it('AC-01: does not mutate prev on flag', () => {
    const prev = state()
    const snapshot = { ...prev }
    evaluateProgress(prev, input(5), T0 + 500)
    expect(prev).toEqual(snapshot)
  })

  it('AC-01: accepts the same index (no progress) without a flag', () => {
    const { verdict, next } = evaluateProgress(state(), input(10), T0 + 500)
    expect(verdict.action).toBe('accept')
    expect(next.flagCount).toBe(0)
  })

  it('AC-01: accepts index equal to textLength', () => {
    const { verdict } = evaluateProgress(state({ lastIndex: 98 }), input(100), T0 + 500)
    expect(verdict.action).toBe('accept')
  })
})

describe('evaluateProgress index bounds', () => {
  it('AC-02: flags a decreasing index', () => {
    const prev = state()
    const { verdict, next } = evaluateProgress(prev, input(9), T0 + 500)
    expect(verdict).toEqual({ action: 'flag', reason: 'Index decreased' })
    expect(next).toEqual({ lastIndex: 10, lastTimestamp: T0, flagCount: 1 })
  })

  it('AC-02: flags an index above textLength', () => {
    const prev = state({ lastIndex: 98 })
    const { verdict, next } = evaluateProgress(prev, input(101), T0 + 500)
    expect(verdict).toEqual({ action: 'flag', reason: 'Index exceeds text length' })
    expect(next).toEqual({ lastIndex: 98, lastTimestamp: T0, flagCount: 1 })
  })

  it('AC-02: index decrease is checked before other rules', () => {
    const { verdict } = evaluateProgress(state(), input(9, MAX_WPM + 1), T0 + 10)
    expect(verdict).toEqual({ action: 'flag', reason: 'Index decreased' })
  })
})

describe('evaluateProgress burst', () => {
  it('AC-03: flags a jump above 5 within 100ms', () => {
    const { verdict, next } = evaluateProgress(state(), input(16), T0 + 99)
    expect(verdict).toEqual({ action: 'flag', reason: 'Index jumped too fast' })
    expect(next.flagCount).toBe(1)
    expect(next.lastIndex).toBe(10)
  })

  it('AC-03: accepts a jump of exactly 5 when the interval is slow enough', () => {
    const { verdict } = evaluateProgress(state(), input(15), T0 + 100)
    expect(verdict.action).toBe('accept')
  })

  it('AC-03: a jump above 5 outside the burst window is accepted when the interval is slow', () => {
    const { verdict } = evaluateProgress(state(), input(16), T0 + 200)
    expect(verdict.action).toBe('accept')
  })

  it('AC-03: a jump of 6 at dt=100 falls through to the interval rule only', () => {
    const { verdict } = evaluateProgress(state(), input(16), T0 + 100)
    expect(verdict).toEqual({ action: 'flag', reason: 'Keystroke interval too fast: 17ms' })
  })

  it('AC-03: burst is checked before the WPM cap', () => {
    const { verdict } = evaluateProgress(state(), input(16, MAX_WPM + 1), T0 + 50)
    expect(verdict).toEqual({ action: 'flag', reason: 'Index jumped too fast' })
  })
})

describe('evaluateProgress WPM cap', () => {
  it('AC-04: flags wpm above MAX_WPM with the value in the reason', () => {
    const { verdict, next } = evaluateProgress(state(), input(11, 201), T0 + 500)
    expect(verdict).toEqual({ action: 'flag', reason: 'WPM too high: 201' })
    expect(next.flagCount).toBe(1)
  })

  it('AC-04: accepts wpm equal to MAX_WPM', () => {
    const { verdict } = evaluateProgress(state(), input(11, MAX_WPM), T0 + 500)
    expect(verdict.action).toBe('accept')
  })

  it('AC-04: WPM cap is checked before the text length rule', () => {
    const { verdict } = evaluateProgress(state({ lastIndex: 98 }), input(101, 250), T0 + 500)
    expect(verdict).toEqual({ action: 'flag', reason: 'WPM too high: 250' })
  })
})

describe('evaluateProgress keystroke interval', () => {
  it('AC-05: flags an average interval below 20ms for jumps above 2', () => {
    const { verdict, next } = evaluateProgress(state(), input(20), T0 + 150)
    expect(verdict).toEqual({ action: 'flag', reason: 'Keystroke interval too fast: 15ms' })
    expect(next.flagCount).toBe(1)
    expect(next.lastIndex).toBe(10)
  })

  it('AC-05: accepts an average interval of exactly 20ms', () => {
    const { verdict } = evaluateProgress(state(), input(13), T0 + 60)
    expect(verdict.action).toBe('accept')
  })

  it('AC-05: flags 3 chars in 59ms', () => {
    const { verdict } = evaluateProgress(state(), input(13), T0 + 59)
    expect(verdict).toEqual({ action: 'flag', reason: 'Keystroke interval too fast: 20ms' })
  })

  it('AC-05: ignores fast intervals for jumps of 2 or less', () => {
    const { verdict } = evaluateProgress(state(), input(12), T0 + 10)
    expect(verdict.action).toBe('accept')
  })

  it('AC-05: ignores the interval rule when no time has passed', () => {
    const { verdict } = evaluateProgress(state(), input(13), T0)
    expect(verdict.action).toBe('accept')
  })

  it('AC-05: interval is checked before the text length rule', () => {
    const { verdict } = evaluateProgress(state({ lastIndex: 95 }), input(105), T0 + 150)
    expect(verdict).toEqual({ action: 'flag', reason: 'Keystroke interval too fast: 15ms' })
  })
})

describe('evaluateProgress kick', () => {
  it('AC-06: a violation that reaches 3 flags returns kick with the same reason', () => {
    const { verdict, next } = evaluateProgress(state({ flagCount: 2 }), input(9), T0 + 500)
    expect(verdict).toEqual({ action: 'kick', reason: 'Index decreased' })
    expect(next.flagCount).toBe(3)
  })

  it('AC-06: the second flag is still only a flag', () => {
    const { verdict, next } = evaluateProgress(state({ flagCount: 1 }), input(11, 300), T0 + 500)
    expect(verdict).toEqual({ action: 'flag', reason: 'WPM too high: 300' })
    expect(next.flagCount).toBe(2)
  })

  it('AC-06: keeps kicking past the threshold', () => {
    const { verdict, next } = evaluateProgress(state({ flagCount: 5 }), input(16), T0 + 10)
    expect(verdict).toEqual({ action: 'kick', reason: 'Index jumped too fast' })
    expect(next.flagCount).toBe(6)
  })

  it('AC-06: accepted progress never kicks even with many flags', () => {
    const { verdict, next } = evaluateProgress(state({ flagCount: 5 }), input(11), T0 + 500)
    expect(verdict).toEqual({ action: 'accept' })
    expect(next.flagCount).toBe(5)
  })
})
