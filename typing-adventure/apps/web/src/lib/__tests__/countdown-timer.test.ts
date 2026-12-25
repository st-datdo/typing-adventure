import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startCountdown } from '../countdown-timer'

const START = 1_000_000

const run = () => {
  const onSecond = vi.fn<(seconds: number) => void>()
  const onTimeUp = vi.fn<() => void>()
  const stop = startCountdown({ startTime: START, seconds: 60, onSecond, onTimeUp })
  return { onSecond, onTimeUp, stop }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('startCountdown', () => {
  it('AC-03 reports only when the displayed second changes', () => {
    const { onSecond, stop } = run()
    expect(onSecond.mock.calls).toEqual([[60]])
    vi.advanceTimersByTime(900)
    expect(onSecond).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(2_100)
    expect(onSecond.mock.calls).toEqual([[60], [59], [58], [57]])
    stop()
  })

  it('AC-04 ends once, never early and at most 200ms late', () => {
    const { onSecond, onTimeUp } = run()
    vi.advanceTimersByTime(59_900)
    expect(onTimeUp).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(onTimeUp).toHaveBeenCalledTimes(1)
    expect(onSecond).toHaveBeenLastCalledWith(0)
    vi.advanceTimersByTime(5_000)
    expect(onTimeUp).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('AC-04 ends on the first tick after the device wakes up past the deadline', () => {
    const { onTimeUp } = run()
    vi.setSystemTime(START + 600_000)
    vi.advanceTimersByTime(200)
    expect(onTimeUp).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('AC-05 stopping midway clears the timer and never reports time up', () => {
    const { onSecond, onTimeUp, stop } = run()
    vi.advanceTimersByTime(10_000)
    stop()
    expect(vi.getTimerCount()).toBe(0)
    const reported = onSecond.mock.calls.length
    vi.advanceTimersByTime(60_000)
    expect(onTimeUp).not.toHaveBeenCalled()
    expect(onSecond).toHaveBeenCalledTimes(reported)
  })
})
