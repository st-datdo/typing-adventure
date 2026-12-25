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

describe('settings store readableFont', () => {
  it('RF-05 defaults to false', () => {
    expect(state().readableFont).toBe(false)
  })

  it.each([true, false])('RF-05 logged in syncs %s after the debounce', (value) => {
    state().setIsLoggedIn(true)
    state().setReadableFont(value)
    expect(state().readableFont).toBe(value)
    vi.advanceTimersByTime(299)
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(updateSettings).toHaveBeenCalledWith({ readableFont: value })
  })

  it('RF-05 merges with another setting changed in the same window', () => {
    state().setIsLoggedIn(true)
    state().setTheme('dark')
    state().setReadableFont(true)
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(updateSettings).toHaveBeenCalledWith({ theme: 'dark', readableFont: true })
  })

  it('RF-05 guest does not call the API but keeps the choice in localStorage', () => {
    state().setReadableFont(true)
    vi.advanceTimersByTime(1000)
    expect(updateSettings).not.toHaveBeenCalled()
    const raw = mem.get('typingAdventure_settings')
    expect(raw && JSON.parse(raw).state.readableFont).toBe(true)
  })

  it('RF-05 loadFromServer accepts true and false', () => {
    state().loadFromServer({ name: 'A', settings: { readableFont: true } })
    expect(state().readableFont).toBe(true)
    state().loadFromServer({ name: 'A', settings: { readableFont: false } })
    expect(state().readableFont).toBe(false)
  })

  it.each([true, false])('RF-05 loadFromServer keeps %s on junk or missing values', (value) => {
    state().setReadableFont(value)
    for (const settings of [
      { readableFont: 'true' },
      { readableFont: 1 },
      { readableFont: null },
      {},
    ]) {
      state().loadFromServer({ name: 'A', settings })
      expect(state().readableFont).toBe(value)
    }
  })

  it('RF-05 clearAll restores false', () => {
    state().setReadableFont(true)
    state().clearAll()
    expect(state().readableFont).toBe(false)
  })
})
