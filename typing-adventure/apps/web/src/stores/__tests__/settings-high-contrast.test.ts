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

describe('settings store highContrast', () => {
  it('AC-06 defaults to false', () => {
    expect(state().highContrast).toBe(false)
  })

  it.each([true, false])('AC-06 logged in syncs %s after the debounce', (value) => {
    state().setIsLoggedIn(true)
    state().setHighContrast(value)
    expect(state().highContrast).toBe(value)
    vi.advanceTimersByTime(299)
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(updateSettings).toHaveBeenCalledWith({ highContrast: value })
  })

  it('AC-06 merges with another setting changed in the same window', () => {
    state().setIsLoggedIn(true)
    state().setTheme('dark')
    state().setHighContrast(true)
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(updateSettings).toHaveBeenCalledWith({ theme: 'dark', highContrast: true })
  })

  it('AC-06 guest does not call the API but keeps the choice in localStorage', () => {
    state().setHighContrast(true)
    vi.advanceTimersByTime(1000)
    expect(updateSettings).not.toHaveBeenCalled()
    const raw = mem.get('typingAdventure_settings')
    expect(raw && JSON.parse(raw).state.highContrast).toBe(true)
  })

  it('AC-06 loadFromServer accepts true and false', () => {
    state().loadFromServer({ name: 'A', settings: { highContrast: true } })
    expect(state().highContrast).toBe(true)
    state().loadFromServer({ name: 'A', settings: { highContrast: false } })
    expect(state().highContrast).toBe(false)
  })

  it.each([true, false])('AC-06 loadFromServer keeps %s on junk or missing values', (value) => {
    state().setHighContrast(value)
    for (const settings of [
      { highContrast: 'true' },
      { highContrast: 1 },
      { highContrast: null },
      {},
    ]) {
      state().loadFromServer({ name: 'A', settings })
      expect(state().highContrast).toBe(value)
    }
  })

  it('AC-06 clearAll restores false', () => {
    state().setHighContrast(true)
    state().clearAll()
    expect(state().highContrast).toBe(false)
  })

  it.each([
    [true, true],
    [false, false],
    [undefined, false],
    ['true', false],
    [1, false],
  ])('AC-05 a saved %s is restored as %s', async (saved, expected) => {
    mem.set(
      'typingAdventure_settings',
      JSON.stringify({ state: { theme: 'dark', highContrast: saved }, version: 1 }),
    )
    vi.resetModules()
    mod = await import('../settings-store')
    expect(state().highContrast).toBe(expected)
    expect(state().theme).toBe('dark')
  })
})
