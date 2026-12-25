import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTimerBag } from '../timer-bag'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createTimerBag', () => {
  it('AC-01 forgets a timer once it has run', () => {
    const bag = createTimerBag()
    const fn = vi.fn()
    bag.later(fn, 100)
    bag.later(fn, 200)
    expect(bag.size()).toBe(2)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(bag.size()).toBe(1)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(2)
    expect(bag.size()).toBe(0)
  })

  it('AC-01 forgets the timer before calling its callback', () => {
    const bag = createTimerBag()
    const sizes: number[] = []
    bag.later(() => {
      sizes.push(bag.size())
      bag.later(() => sizes.push(bag.size()), 50)
      sizes.push(bag.size())
    }, 100)
    vi.advanceTimersByTime(150)
    expect(sizes).toEqual([0, 1, 0])
  })

  it('AC-01 clear cancels every pending timer', () => {
    const bag = createTimerBag()
    const fn = vi.fn()
    bag.later(fn, 100)
    bag.later(fn, 200)
    bag.clear()
    expect(bag.size()).toBe(0)
    vi.advanceTimersByTime(1000)
    expect(fn).not.toHaveBeenCalled()
  })

  it('AC-01 still schedules timers after clear', () => {
    const bag = createTimerBag()
    const fn = vi.fn()
    bag.clear()
    bag.later(fn, 100)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
