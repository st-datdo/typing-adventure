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
let mem: Map<string, string>

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  updateSettings.mockClear()
  mem = new Map<string, string>()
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

const state = () => mod.useSettingsStore.getState()

describe('settings store readGuide', () => {
  it('AC-07 defaults to false', () => {
    expect(state().readGuide).toBe(false)
  })

  it.each([true, false])('AC-07 logged in syncs %s after the debounce', (value) => {
    state().setIsLoggedIn(true)
    state().setReadGuide(value)
    expect(state().readGuide).toBe(value)
    vi.advanceTimersByTime(299)
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(updateSettings).toHaveBeenCalledWith({ readGuide: value })
  })

  it('AC-07 merges with another setting changed in the same window', () => {
    state().setIsLoggedIn(true)
    state().setTheme('dark')
    state().setReadGuide(true)
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(updateSettings).toHaveBeenCalledWith({ theme: 'dark', readGuide: true })
  })

  it('AC-07 guest does not call the API but keeps the choice in localStorage', () => {
    state().setReadGuide(true)
    vi.advanceTimersByTime(1000)
    expect(updateSettings).not.toHaveBeenCalled()
    const raw = mem.get('typingAdventure_settings')
    expect(raw && JSON.parse(raw).state.readGuide).toBe(true)
  })

  it('AC-07 loadFromServer accepts true and false', () => {
    state().loadFromServer({ name: 'A', settings: { readGuide: true } })
    expect(state().readGuide).toBe(true)
    state().loadFromServer({ name: 'A', settings: { readGuide: false } })
    expect(state().readGuide).toBe(false)
  })

  it.each([true, false])('AC-07 loadFromServer keeps %s on junk or missing values', (value) => {
    state().setReadGuide(value)
    for (const settings of [{ readGuide: 'true' }, { readGuide: 1 }, { readGuide: null }, {}]) {
      state().loadFromServer({ name: 'A', settings })
      expect(state().readGuide).toBe(value)
    }
  })

  it('AC-07 clearAll restores false', () => {
    state().setReadGuide(true)
    state().clearAll()
    expect(state().readGuide).toBe(false)
  })

  it('AC-01 changing it leaves every other setting alone', () => {
    const values = () =>
      Object.fromEntries(Object.entries(state()).filter(([, v]) => typeof v !== 'function'))
    state().setSoundEnabled(false)
    const before = values()
    state().setReadGuide(true)
    expect(values()).toEqual({ ...before, readGuide: true })
    state().setReadGuide(false)
    expect(values()).toEqual(before)
  })

  it.each([true, false])('AC-07 a guest gets %s back after a reload', async (value) => {
    state().setReadGuide(!value)
    state().setReadGuide(value)
    vi.resetModules()
    mod = await import('../settings-store')
    expect(state().readGuide).toBe(value)
  })
})
