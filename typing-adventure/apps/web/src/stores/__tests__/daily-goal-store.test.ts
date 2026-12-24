import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDailyGoal, goalPercentOf } from '@typing-adventure/game-engine'
import type { DailyGoalProgress } from '@typing-adventure/game-engine'

const KEY = 'typingAdventure_dailyGoal'
const TODAY = '2026-12-24'
const T0 = 1_000_000
const GOAL_MS = 5 * 60_000
const STEP = 5_000

type Mod = typeof import('../daily-goal-store')

let mod: Mod
let mem: Map<string, string>
let writes: number
let win: EventTarget
let doc: EventTarget & { visibilityState: string }

async function load(): Promise<Mod> {
  vi.resetModules()
  win = new EventTarget()
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
  return import('../daily-goal-store')
}

function stored(): DailyGoalProgress | null {
  const raw = mem.get(KEY)
  return raw ? JSON.parse(raw).state.progress : null
}

function press(at: number, goalMinutes = 10): boolean {
  return mod.useDailyGoalStore.getState().recordKeystroke(T0 + at, TODAY, goalMinutes)
}

function typeUntil(end: number, goalMinutes = 10) {
  for (let at = 0; at <= end; at += STEP) press(at, goalMinutes)
}

function changeVisibility(state: 'hidden' | 'visible') {
  doc.visibilityState = state
  doc.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(async () => {
  vi.useFakeTimers()
  mem = new Map()
  writes = 0
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (k === KEY) writes++
      mem.set(k, v)
    },
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  })
  mod = await load()
  writes = 0
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('daily goal store persistence', () => {
  it('AC-01 100 keys in 10 seconds cause between 1 and 10 writes', () => {
    for (let i = 0; i < 100; i++) {
      press(i * 100)
      vi.advanceTimersByTime(100)
    }
    expect(writes).toBeGreaterThanOrEqual(1)
    expect(writes).toBeLessThanOrEqual(10)
  })

  it('AC-02 visibilitychange to hidden writes pending data once', () => {
    typeUntil(3 * STEP)
    expect(writes).toBe(0)
    changeVisibility('visible')
    expect(writes).toBe(0)
    changeVisibility('hidden')
    expect(stored()?.activeMs).toBe(3 * STEP)
    expect(writes).toBe(1)
    changeVisibility('hidden')
    expect(writes).toBe(1)
  })

  it('AC-02 pagehide writes pending data once', () => {
    typeUntil(3 * STEP)
    expect(writes).toBe(0)
    win.dispatchEvent(new Event('pagehide'))
    expect(stored()?.activeMs).toBe(3 * STEP)
    expect(writes).toBe(1)
    win.dispatchEvent(new Event('pagehide'))
    expect(writes).toBe(1)
  })

  it('AC-02 still counts typing without window, document and localStorage', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.resetModules()
    vi.stubGlobal('window', undefined)
    vi.stubGlobal('document', undefined)
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new ReferenceError('localStorage is not defined')
      },
    })
    mod = await import('../daily-goal-store')
    typeUntil(STEP)
    expect(mod.useDailyGoalStore.getState().progress.activeMs).toBe(STEP)
  })

  it('AC-03 the key that reaches the goal is saved at once and celebrated', () => {
    typeUntil(GOAL_MS - STEP, 5)
    expect(writes).toBe(0)
    expect(mod.useDailyGoalStore.getState().celebratedAt).toBeNull()

    expect(press(GOAL_MS, 5)).toBe(true)
    expect(writes).toBe(1)
    expect(stored()).toMatchObject({ activeMs: GOAL_MS, goalStreak: 1, lastGoalDate: TODAY })
    expect(mod.useDailyGoalStore.getState().celebratedAt).toBe(T0 + GOAL_MS)

    mod.useDailyGoalStore.getState().dismissCelebration()
    expect(mod.useDailyGoalStore.getState().celebratedAt).toBeNull()
    expect(press(GOAL_MS + STEP, 5)).toBe(false)
  })

  it('AC-04 reloading after a write keeps the progress', async () => {
    typeUntil(GOAL_MS, 5)
    press(GOAL_MS + STEP, 5)
    win.dispatchEvent(new Event('pagehide'))
    const before = mod.useDailyGoalStore.getState().progress
    expect(JSON.parse(mem.get(KEY)!)).toEqual({ state: { progress: before }, version: 0 })

    mod = await load()
    expect(mod.useDailyGoalStore.getState().progress).toEqual(before)
    expect(before).toMatchObject({
      activeMs: GOAL_MS + STEP,
      goalStreak: 1,
      lastGoalDate: TODAY,
    })
  })

  it('AC-04 data saved in the old format is still read', async () => {
    const progress: DailyGoalProgress = {
      date: TODAY,
      activeMs: 123_456,
      lastKeyAt: T0,
      goalStreak: 4,
      lastGoalDate: '2026-12-23',
    }
    mem.set(KEY, JSON.stringify({ state: { progress }, version: 0 }))
    mod = await load()
    expect(mod.useDailyGoalStore.getState().progress).toEqual(progress)
  })

  it('AC-05 clearAll replaces a pending write and nothing brings the old data back', () => {
    typeUntil(3 * STEP)
    expect(writes).toBe(0)
    mod.useDailyGoalStore.getState().clearAll()
    expect(stored()).toEqual(emptyDailyGoal())
    expect(writes).toBe(1)

    vi.advanceTimersByTime(10_000)
    win.dispatchEvent(new Event('pagehide'))
    changeVisibility('hidden')
    expect(stored()).toEqual(emptyDailyGoal())
    expect(writes).toBe(1)
    expect(mod.useDailyGoalStore.getState().progress).toEqual(emptyDailyGoal())
  })
})

describe('daily goal ring value', () => {
  it('AC-06 changes at most about once per second while typing', () => {
    const seen = new Set<number>()
    for (let i = 0; i < 100; i++) {
      press(i * 100)
      seen.add(mod.selectRingActiveMs(mod.useDailyGoalStore.getState(), TODAY))
    }
    expect(seen.size).toBeGreaterThan(1)
    expect(seen.size).toBeLessThanOrEqual(11)
  })

  it('AC-06 gives the same percentage and minutes as the raw activeMs', () => {
    const mismatches: string[] = []
    for (let goal = 5; goal <= 60; goal += 5) {
      const goalMs = goal * 60_000
      for (let percent = 0; percent <= 101; percent++) {
        for (const offset of [-1, 0, 1, 999, 1_000, 1_001]) {
          const activeMs = Math.max(0, (goalMs * percent) / 100 + offset)
          mod.useDailyGoalStore.setState({
            progress: { ...emptyDailyGoal(), date: TODAY, activeMs },
          })
          const ring = mod.selectRingActiveMs(mod.useDailyGoalStore.getState(), TODAY)
          const samePercent = goalPercentOf(ring, goal) === goalPercentOf(activeMs, goal)
          const sameMinutes = Math.floor(ring / 60_000) === Math.floor(activeMs / 60_000)
          if (!samePercent || !sameMinutes) mismatches.push(`${goal}:${activeMs}`)
        }
      }
    }
    expect(mismatches).toEqual([])
  })

  it('AC-06 is 0 when the progress belongs to another day', () => {
    typeUntil(3 * STEP)
    expect(mod.selectRingActiveMs(mod.useDailyGoalStore.getState(), '2026-12-25')).toBe(0)
  })
})

describe('daily goal wiring', () => {
  const dir = join(__dirname, '../../components/game')
  const read = (file: string) =>
    existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : ''

  it('AC-07 no component subscribes to the whole progress object', () => {
    const wholeProgress = /useDailyGoalStore\(\s*\(?(\w+)\)?\s*=>\s*\1\.progress\s*,?\s*\)/
    expect(read('GameEngine.tsx')).not.toMatch(wholeProgress)
    expect(read('DailyGoalStatus.tsx')).not.toMatch(wholeProgress)
  })

  it('AC-07 DailyGoalStatus feeds the ring and GameEngine renders it', () => {
    expect(read('GameEngine.tsx')).toContain('<DailyGoalStatus')
    const status = read('DailyGoalStatus.tsx')
    expect(status).toContain('<DailyGoalRing')
    expect(status).toContain('selectRingActiveMs')
    expect(status).toContain('currentGoalStreak')
  })

  it('AC-07 the goal lock and the 4 second celebration stay wired', () => {
    const engine = read('GameEngine.tsx')
    expect(engine).toMatch(/isLockedByGoal\([^)]*goalMet\s*,?\s*\)/)
    expect(engine).toMatch(/dismissCelebration\(\),\s*4000\)/)
  })
})
