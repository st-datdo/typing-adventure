import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const updateSettings = vi.fn(async (data: Record<string, unknown>) => ({
  success: true,
  data,
}))

vi.mock('@/lib/api/users', () => ({
  updateSettings: (data: Record<string, unknown>) => updateSettings(data),
  updateProfile: vi.fn(async () => ({ success: true })),
}))

type Mod = typeof import('../settings-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  updateSettings.mockClear()
  const mem = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  })
  mod = await import('../settings-store')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('settings store dailyGoalMinutes', () => {
  it('DG-03 default is 10 minutes', () => {
    expect(mod.useSettingsStore.getState().dailyGoalMinutes).toBe(10)
  })

  it.each([
    [7, 5],
    [8, 10],
    [42, 40],
    [99, 60],
    [0, 5],
  ])('DG-03 setDailyGoalMinutes(%s) stores %s', (input, expected) => {
    mod.useSettingsStore.getState().setDailyGoalMinutes(input)
    expect(mod.useSettingsStore.getState().dailyGoalMinutes).toBe(expected)
  })

  it('DG-03 logged in: syncs the clamped value after debounce', () => {
    const s = mod.useSettingsStore.getState()
    s.setIsLoggedIn(true)
    s.setDailyGoalMinutes(23)
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledWith({ dailyGoalMinutes: 25 })
  })

  it('DG-03 guest: stays local, no API call', () => {
    mod.useSettingsStore.getState().setDailyGoalMinutes(30)
    vi.advanceTimersByTime(1000)
    expect(mod.useSettingsStore.getState().dailyGoalMinutes).toBe(30)
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it('DG-03 persist keeps dailyGoalMinutes for guests', () => {
    mod.useSettingsStore.getState().setDailyGoalMinutes(20)
    const opts = mod.useSettingsStore.persist.getOptions()
    const saved = opts.partialize!(mod.useSettingsStore.getState()) as Record<string, unknown>
    expect(saved.dailyGoalMinutes).toBe(20)
  })

  it('DG-03 loadFromServer clamps the stored goal and ignores junk', () => {
    const s = mod.useSettingsStore.getState()
    s.loadFromServer({ name: 'A', settings: { dailyGoalMinutes: 15 } })
    expect(mod.useSettingsStore.getState().dailyGoalMinutes).toBe(15)
    s.loadFromServer({ name: 'A', settings: { dailyGoalMinutes: 500 } })
    expect(mod.useSettingsStore.getState().dailyGoalMinutes).toBe(60)
    s.loadFromServer({ name: 'A', settings: {} })
    expect(mod.useSettingsStore.getState().dailyGoalMinutes).toBe(60)
  })

  it('DG-03 clearAll resets to the default', () => {
    const s = mod.useSettingsStore.getState()
    s.setDailyGoalMinutes(45)
    s.clearAll()
    expect(mod.useSettingsStore.getState().dailyGoalMinutes).toBe(10)
  })
})

describe('settings store lockGamesUntilGoal', () => {
  it('DG-06 default is off', () => {
    expect(mod.useSettingsStore.getState().lockGamesUntilGoal).toBe(false)
  })

  it('DG-06 logged in: setLockGamesUntilGoal syncs after debounce', () => {
    const s = mod.useSettingsStore.getState()
    s.setIsLoggedIn(true)
    s.setLockGamesUntilGoal(true)
    expect(mod.useSettingsStore.getState().lockGamesUntilGoal).toBe(true)
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledWith({ lockGamesUntilGoal: true })
  })

  it('DG-06 guest: stays local and is persisted', () => {
    mod.useSettingsStore.getState().setLockGamesUntilGoal(true)
    vi.advanceTimersByTime(1000)
    expect(updateSettings).not.toHaveBeenCalled()
    const opts = mod.useSettingsStore.persist.getOptions()
    const saved = opts.partialize!(mod.useSettingsStore.getState()) as Record<string, unknown>
    expect(saved.lockGamesUntilGoal).toBe(true)
  })

  it('DG-06 loadFromServer restores a boolean and ignores junk', () => {
    const s = mod.useSettingsStore.getState()
    s.loadFromServer({ name: 'A', settings: { lockGamesUntilGoal: true } })
    expect(mod.useSettingsStore.getState().lockGamesUntilGoal).toBe(true)
    s.loadFromServer({ name: 'A', settings: { lockGamesUntilGoal: 'yes' } })
    expect(mod.useSettingsStore.getState().lockGamesUntilGoal).toBe(true)
    s.loadFromServer({ name: 'A', settings: { lockGamesUntilGoal: false } })
    expect(mod.useSettingsStore.getState().lockGamesUntilGoal).toBe(false)
  })
})
