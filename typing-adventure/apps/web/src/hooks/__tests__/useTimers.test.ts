import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Cleanup = () => void
type Effect = { deps: unknown[] | undefined; cleanup: Cleanup | void; run: () => Cleanup | void }

const h = vi.hoisted(() => {
  const cells: unknown[] = []
  let cursor = 0
  const sameDeps = (a: unknown[] | undefined, b: unknown[] | undefined) =>
    !!a && !!b && a.length === b.length && a.every((d, i) => Object.is(d, b[i]))
  const cell = <T>(init: () => T): [T, number] => {
    const i = cursor++
    if (!(i in cells)) cells[i] = init()
    return [cells[i] as T, i]
  }
  return {
    cells,
    rewind: () => {
      cursor = 0
    },
    useState: (init: unknown) => {
      const [value, i] = cell(() => (typeof init === 'function' ? init() : init))
      const set = (next: unknown) => {
        cells[i] = typeof next === 'function' ? next(cells[i]) : next
      }
      return [value, set]
    },
    useRef: (init: unknown) => cell(() => ({ current: init }))[0],
    useMemo: (fn: () => unknown, deps: unknown[]) => {
      const [prev, i] = cell(() => ({ value: fn(), deps }))
      if (sameDeps(prev.deps, deps)) return prev.value
      const next = { value: fn(), deps }
      cells[i] = next
      return next.value
    },
    useEffect: (run: () => (() => void) | void, deps?: unknown[]) => {
      const [effect, i] = cell<{ deps?: unknown[]; cleanup: (() => void) | void; run: typeof run }>(
        () => ({ deps, cleanup: run(), run }),
      )
      if (effect.run === run || sameDeps(effect.deps, deps)) return
      effect.cleanup?.()
      cells[i] = { deps, cleanup: run(), run }
    },
  }
})

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: h.useState,
  useRef: h.useRef,
  useMemo: h.useMemo,
  useCallback: (fn: unknown, deps: unknown[]) => h.useMemo(() => fn, deps),
  useEffect: h.useEffect,
}))

import { useKeyFlash } from '../useKeyFlash'
import { useTimers } from '../useTimers'

function render<T>(hook: () => T): T {
  h.rewind()
  return hook()
}

const effects = () =>
  h.cells.filter((c): c is Effect => typeof c === 'object' && c !== null && 'cleanup' in c)

function unmount() {
  effects().forEach((e) => e.cleanup?.())
}

function remount() {
  effects().forEach((e) => {
    e.cleanup = e.run()
  })
}

beforeEach(() => {
  h.cells.length = 0
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useTimers', () => {
  it('AC-02 unmount cancels every pending timer', () => {
    const later = render(useTimers)
    const fn = vi.fn()
    later(fn, 100)
    later(fn, 500)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
    unmount()
    vi.advanceTimersByTime(5000)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('AC-02 re-rendering keeps pending timers and the same later', () => {
    const later = render(useTimers)
    const fn = vi.fn()
    later(fn, 100)
    expect(render(useTimers)).toBe(later)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('AC-02 later works again after a StrictMode cleanup and remount', () => {
    const later = render(useTimers)
    unmount()
    remount()
    const fn = vi.fn()
    later(fn, 100)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('useKeyFlash', () => {
  const useFlash = () => useKeyFlash(useTimers(), 400)
  const flash = () => render(useFlash)[0]

  it('AC-05 shows the key then clears it', () => {
    const [initial, show] = render(useFlash)
    expect(initial).toBeNull()
    expect(show('a')).toBe(1)
    expect(flash()).toEqual({ key: 'a', id: 1 })
    vi.advanceTimersByTime(399)
    expect(flash()).toEqual({ key: 'a', id: 1 })
    vi.advanceTimersByTime(1)
    expect(flash()).toBeNull()
  })

  it('AC-05 an older timer does not clear a newer flash', () => {
    const [, show] = render(useFlash)
    show('a')
    vi.advanceTimersByTime(300)
    expect(show('a')).toBe(2)
    vi.advanceTimersByTime(100)
    expect(flash()).toEqual({ key: 'a', id: 2 })
    vi.advanceTimersByTime(300)
    expect(flash()).toBeNull()
  })

  it('AC-03 show keeps the same reference across renders', () => {
    const [, show] = render(useFlash)
    show('a')
    expect(render(useFlash)[1]).toBe(show)
  })
})
