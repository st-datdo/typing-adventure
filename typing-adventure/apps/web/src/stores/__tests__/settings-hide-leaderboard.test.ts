import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const updateSettings = vi.fn(async (data: Record<string, unknown>) => ({ success: true, data }))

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
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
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

describe('settings store hideFromLeaderboard', () => {
  it('AC-03 defaults to false', () => {
    expect(state().hideFromLeaderboard).toBe(false)
  })

  it.each([true, false])('AC-03 logged in syncs %s after the debounce', (value) => {
    state().setIsLoggedIn(true)
    state().setHideFromLeaderboard(value)
    expect(state().hideFromLeaderboard).toBe(value)
    vi.advanceTimersByTime(299)
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(updateSettings).toHaveBeenCalledTimes(1)
    expect(updateSettings).toHaveBeenCalledWith({ hideFromLeaderboard: value })
  })

  it('AC-03 guest does not call the API', () => {
    state().setHideFromLeaderboard(true)
    vi.advanceTimersByTime(1000)
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it('AC-03 loadFromServer restores true', () => {
    state().loadFromServer({ name: 'A', settings: { hideFromLeaderboard: true } })
    expect(state().hideFromLeaderboard).toBe(true)
  })

  it.each([
    ['a missing key', {}],
    ['null settings', null],
    ['false', { hideFromLeaderboard: false }],
    ['a string', { hideFromLeaderboard: 'true' }],
    ['a number', { hideFromLeaderboard: 1 }],
    ['null', { hideFromLeaderboard: null }],
  ])('AC-03 loadFromServer turns a local true into false on %s', (_name, settings) => {
    state().setHideFromLeaderboard(true)
    state().loadFromServer({ name: 'A', settings })
    expect(state().hideFromLeaderboard).toBe(false)
  })

  it('AC-03 clearAll restores false', () => {
    state().setHideFromLeaderboard(true)
    state().clearAll()
    expect(state().hideFromLeaderboard).toBe(false)
  })
})
