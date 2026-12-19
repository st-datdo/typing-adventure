import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ERROR_MODES } from '@typing-adventure/game-engine'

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

const state = () => mod.useSettingsStore.getState() as unknown as Record<string, unknown>
const setErrorMode = (v: string) => (state().setErrorMode as (value: string) => void)(v)

describe('settings store errorMode', () => {
  it('EM-06 ERROR_MODES lists the five modes in order', () => {
    expect(ERROR_MODES).toEqual(['block', 'fix1', 'fix2', 'fix3', 'free'])
  })

  it('EM-06 defaults to block', () => {
    expect(state().errorMode).toBe('block')
  })

  it('EM-06 setErrorMode syncs after debounce when logged in', () => {
    mod.useSettingsStore.getState().setIsLoggedIn(true)
    setErrorMode('fix2')
    expect(state().errorMode).toBe('fix2')
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledWith({ errorMode: 'fix2' })
  })

  it('EM-06 guest does not call the API', () => {
    setErrorMode('free')
    vi.advanceTimersByTime(1000)
    expect(state().errorMode).toBe('free')
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it('EM-06 persists errorMode to localStorage', () => {
    setErrorMode('fix3')
    const opts = mod.useSettingsStore.persist.getOptions()
    const saved = opts.partialize!(mod.useSettingsStore.getState()) as Record<string, unknown>
    expect(saved.errorMode).toBe('fix3')
    const raw = mem.get('typingAdventure_settings')
    expect(raw && JSON.parse(raw).state.errorMode).toBe('fix3')
  })

  it('EM-06 loadFromServer accepts valid values and ignores junk or missing', () => {
    const s = mod.useSettingsStore.getState()
    s.loadFromServer({ name: 'A', settings: { errorMode: 'fix1' } })
    expect(state().errorMode).toBe('fix1')
    s.loadFromServer({ name: 'A', settings: { errorMode: 'turbo' } })
    expect(state().errorMode).toBe('fix1')
    s.loadFromServer({ name: 'A', settings: { errorMode: 2 } })
    expect(state().errorMode).toBe('fix1')
    s.loadFromServer({ name: 'A', settings: {} })
    expect(state().errorMode).toBe('fix1')
  })

  it('EM-06 clearAll restores block', () => {
    setErrorMode('free')
    mod.useSettingsStore.getState().clearAll()
    expect(state().errorMode).toBe('block')
  })
})
