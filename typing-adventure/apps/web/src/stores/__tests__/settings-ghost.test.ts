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

const state = () => mod.useSettingsStore.getState() as unknown as Record<string, unknown>
const setGhostSource = (v: string) => (state().setGhostSource as (value: string) => void)(v)

describe('settings store ghostSource', () => {
  it('GR-05 defaults to off', () => {
    expect(state().ghostSource).toBe('off')
  })

  it('GR-05 setGhostSource syncs after debounce when logged in', () => {
    mod.useSettingsStore.getState().setIsLoggedIn(true)
    setGhostSource('best')
    expect(state().ghostSource).toBe('best')
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledWith({ ghostSource: 'best' })
  })

  it('GR-05 guest does not call the API', () => {
    setGhostSource('last')
    vi.advanceTimersByTime(1000)
    expect(state().ghostSource).toBe('last')
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it('GR-05 persists ghostSource to localStorage', () => {
    setGhostSource('average')
    const opts = mod.useSettingsStore.persist.getOptions()
    const saved = opts.partialize!(mod.useSettingsStore.getState()) as Record<string, unknown>
    expect(saved.ghostSource).toBe('average')
    expect(opts.version).toBe(1)
    const raw = mem.get('typingAdventure_settings')
    expect(raw && JSON.parse(raw).state.ghostSource).toBe('average')
  })

  it('GR-05 loadFromServer accepts valid values and ignores junk or missing', () => {
    const s = mod.useSettingsStore.getState()
    s.loadFromServer({ name: 'A', settings: { ghostSource: 'average' } })
    expect(state().ghostSource).toBe('average')
    s.loadFromServer({ name: 'A', settings: { ghostSource: 'turbo' } })
    expect(state().ghostSource).toBe('average')
    s.loadFromServer({ name: 'A', settings: { ghostSource: 42 } })
    expect(state().ghostSource).toBe('average')
    s.loadFromServer({ name: 'A', settings: {} })
    expect(state().ghostSource).toBe('average')
  })
})
