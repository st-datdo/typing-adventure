import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PersistStorage, StorageValue } from 'zustand/middleware'

type Data = { n: number }

const KEY = 'k'
const DELAY = 2000
const val = (n: number): StorageValue<Data> => ({ state: { n }, version: 0 })

let mem: Map<string, StorageValue<Data>>
let setItem: ReturnType<typeof vi.fn<(name: string, value: StorageValue<Data>) => void>>
let storage: PersistStorage<Data> & { flush: () => void }

beforeEach(async () => {
  vi.useFakeTimers()
  mem = new Map()
  setItem = vi.fn((name: string, value: StorageValue<Data>) => void mem.set(name, value))
  const base: PersistStorage<Data> = {
    getItem: (name) => mem.get(name) ?? null,
    setItem,
    removeItem: (name) => void mem.delete(name),
  }
  const { createThrottledPersistStorage } = await import('../throttled-persist-storage')
  storage = createThrottledPersistStorage<Data>(base, DELAY)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createThrottledPersistStorage', () => {
  it('AC-01 writes only the latest value once the delay has passed', () => {
    storage.setItem(KEY, val(1))
    storage.setItem(KEY, val(2))
    vi.advanceTimersByTime(DELAY - 1)
    expect(setItem).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(setItem.mock.calls).toEqual([[KEY, val(2)]])
  })

  it('AC-01 a new value does not postpone the scheduled write', () => {
    storage.setItem(KEY, val(1))
    vi.advanceTimersByTime(DELAY - 100)
    storage.setItem(KEY, val(2))
    vi.advanceTimersByTime(100)
    expect(setItem.mock.calls).toEqual([[KEY, val(2)]])
  })

  it('AC-01 schedules a new write after the previous one', () => {
    storage.setItem(KEY, val(1))
    vi.advanceTimersByTime(DELAY)
    storage.setItem(KEY, val(2))
    vi.advanceTimersByTime(DELAY)
    expect(setItem.mock.calls).toEqual([
      [KEY, val(1)],
      [KEY, val(2)],
    ])
  })

  it('AC-02 flush writes at once, cancels the timer and does nothing when idle', () => {
    storage.flush()
    expect(setItem).not.toHaveBeenCalled()
    storage.setItem(KEY, val(1))
    storage.flush()
    expect(setItem.mock.calls).toEqual([[KEY, val(1)]])
    storage.flush()
    vi.advanceTimersByTime(DELAY * 5)
    expect(setItem).toHaveBeenCalledTimes(1)
  })

  it('AC-02 a failing write does not throw and later writes still work', () => {
    setItem.mockImplementationOnce(() => {
      throw new Error('QuotaExceededError')
    })
    storage.setItem(KEY, val(1))
    expect(() => storage.flush()).not.toThrow()
    storage.setItem(KEY, val(2))
    vi.advanceTimersByTime(DELAY)
    expect(mem.get(KEY)).toEqual(val(2))
  })

  it('AC-04 getItem returns the pending value only for its own name', () => {
    mem.set(KEY, val(1))
    mem.set('other', val(9))
    expect(storage.getItem(KEY)).toEqual(val(1))
    storage.setItem(KEY, val(2))
    expect(storage.getItem(KEY)).toEqual(val(2))
    expect(storage.getItem('other')).toEqual(val(9))
  })

  it('AC-05 removeItem drops the pending value and its timer', () => {
    mem.set(KEY, val(1))
    storage.setItem(KEY, val(2))
    storage.removeItem(KEY)
    vi.advanceTimersByTime(DELAY * 5)
    storage.flush()
    expect(setItem).not.toHaveBeenCalled()
    expect(storage.getItem(KEY)).toBeNull()
  })
})
