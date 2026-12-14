import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const updateSettings = vi.fn(async (data: Record<string, unknown>) => ({
  success: true,
  data,
}))

vi.mock('@/lib/api/users', () => ({
  updateSettings: (data: Record<string, unknown>) => updateSettings(data),
  updateProfile: vi.fn(async () => ({ success: true })),
}))

const KEY = 'typingAdventure_settings'

type Mod = typeof import('../settings-store')
let mem: Map<string, string>

async function load(saved?: Record<string, unknown>): Promise<Mod> {
  if (saved) mem.set(KEY, JSON.stringify({ state: saved, version: 1 }))
  return import('../settings-store')
}

function stored(): Record<string, unknown> {
  const raw = mem.get(KEY)
  return raw ? (JSON.parse(raw).state ?? {}) : {}
}

beforeEach(() => {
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
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('settings store breakMinutes', () => {
  it('ER-03 default is 20 minutes', async () => {
    const mod = await load()
    expect(mod.useSettingsStore.getState().breakMinutes).toBe(20)
  })

  it('ER-03 setBreakMinutes keeps allowed values and falls back to 20 for others', async () => {
    const mod = await load()
    const s = mod.useSettingsStore.getState()
    s.setBreakMinutes(15)
    expect(mod.useSettingsStore.getState().breakMinutes).toBe(15)
    s.setBreakMinutes(0)
    expect(mod.useSettingsStore.getState().breakMinutes).toBe(0)
    s.setBreakMinutes(7)
    expect(mod.useSettingsStore.getState().breakMinutes).toBe(20)
  })

  it('ER-03 setBreakMinutes syncs after debounce when logged in', async () => {
    const mod = await load()
    const s = mod.useSettingsStore.getState()
    s.setIsLoggedIn(true)
    s.setBreakMinutes(15)
    vi.advanceTimersByTime(300)
    expect(updateSettings).toHaveBeenCalledWith({ breakMinutes: 15 })
  })

  it('ER-03 guest setBreakMinutes does not call the API', async () => {
    const mod = await load()
    mod.useSettingsStore.getState().setBreakMinutes(30)
    vi.advanceTimersByTime(1000)
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it('ER-03 loadFromServer restores breakMinutes and normalizes junk', async () => {
    const mod = await load()
    const s = mod.useSettingsStore.getState()
    s.loadFromServer({ name: 'A', settings: { breakMinutes: 30 } })
    expect(mod.useSettingsStore.getState().breakMinutes).toBe(30)
    s.loadFromServer({ name: 'A', settings: {} })
    expect(mod.useSettingsStore.getState().breakMinutes).toBe(30)
    s.loadFromServer({ name: 'A', settings: { breakMinutes: 99 } })
    expect(mod.useSettingsStore.getState().breakMinutes).toBe(20)
  })

  it('ER-03 breakMinutes is persisted', async () => {
    const mod = await load()
    mod.useSettingsStore.getState().setBreakMinutes(15)
    expect(stored().breakMinutes).toBe(15)
  })
})

describe('settings store postureSeen', () => {
  it('ER-04 fresh player has not seen the posture guide', async () => {
    const mod = await load()
    expect(mod.useSettingsStore.getState().postureSeen).toBe(false)
  })

  it('ER-04 existing saved settings without postureSeen count as seen', async () => {
    const mod = await load({ lang: 'en', ageGroup: 'kid' })
    const state = mod.useSettingsStore.getState()
    expect(state.lang).toBe('en')
    expect(state.postureSeen).toBe(true)
  })

  it('ER-04 a saved postureSeen false is kept', async () => {
    const mod = await load({ ageGroup: 'kid', postureSeen: false })
    expect(mod.useSettingsStore.getState().postureSeen).toBe(false)
  })

  it('ER-04 setPostureSeen(true) is stored in localStorage', async () => {
    const mod = await load()
    mod.useSettingsStore.getState().setPostureSeen(true)
    expect(mod.useSettingsStore.getState().postureSeen).toBe(true)
    expect(stored().postureSeen).toBe(true)
  })
})
