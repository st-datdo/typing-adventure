import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const updateSettings = vi.fn(async (data: Record<string, unknown>) => ({ success: true, data }))
const updateProfile = vi.fn(async (data: { name?: string; avatar?: string }) => ({
  success: true,
  data,
}))

vi.mock('@/lib/api/users', () => ({
  updateSettings: (data: Record<string, unknown>) => updateSettings(data),
  updateProfile: (data: { name?: string; avatar?: string }) => updateProfile(data),
}))

type Mod = typeof import('../settings-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  updateSettings.mockClear()
  updateProfile.mockClear()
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

const store = () => mod.useSettingsStore.getState()

describe('settings sync', () => {
  it('AC-01 merges different settings changed within 300ms into one request', () => {
    store().setIsLoggedIn(true)
    store().setTheme('dark')
    vi.advanceTimersByTime(100)
    store().setSoundEnabled(false)
    vi.advanceTimersByTime(299)
    expect(updateSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(updateSettings.mock.calls).toEqual([[{ theme: 'dark', soundEnabled: false }]])
  })

  it('AC-01 merges setAgeGroup into the same request', () => {
    store().setIsLoggedIn(true)
    store().setTheme('dark')
    vi.advanceTimersByTime(100)
    store().setAgeGroup(null)
    vi.advanceTimersByTime(100)
    store().setSoundEnabled(false)
    vi.advanceTimersByTime(300)
    expect(updateSettings.mock.calls).toEqual([
      [{ theme: 'dark', ageGroup: null, soundEnabled: false }],
    ])
  })

  it('AC-02 sends only the last value, then only newly changed fields', () => {
    store().setIsLoggedIn(true)
    for (const count of [11, 12, 13]) {
      store().setWordCount(count)
      vi.advanceTimersByTime(100)
    }
    vi.advanceTimersByTime(300)
    expect(updateSettings.mock.calls).toEqual([[{ wordCount: 13 }]])
    store().setTheme('dark')
    vi.advanceTimersByTime(300)
    expect(updateSettings.mock.calls).toEqual([[{ wordCount: 13 }], [{ theme: 'dark' }]])
  })

  it.each([
    ['clearAll', () => store().clearAll()],
    ['setIsLoggedIn(false)', () => store().setIsLoggedIn(false)],
  ])('AC-03 %s discards pending settings and profile changes', (_name, discard) => {
    store().setIsLoggedIn(true)
    store().setTheme('dark')
    store().setPlayerName('Lan')
    discard()
    store().setIsLoggedIn(true)
    vi.advanceTimersByTime(2000)
    expect(updateSettings).not.toHaveBeenCalled()
    expect(updateProfile).not.toHaveBeenCalled()

    store().setWordCount(15)
    store().setPlayerAvatar('🐱')
    vi.advanceTimersByTime(500)
    expect(updateSettings.mock.calls).toEqual([[{ wordCount: 15 }]])
    expect(updateProfile.mock.calls).toEqual([[{ avatar: '🐱' }]])
  })

  it('AC-03 setIsLoggedIn(true) keeps pending changes', () => {
    store().setIsLoggedIn(true)
    store().setTheme('dark')
    store().setIsLoggedIn(true)
    vi.advanceTimersByTime(300)
    expect(updateSettings.mock.calls).toEqual([[{ theme: 'dark' }]])
  })

  it('AC-04 typing a name updates the store per key and sends one request', () => {
    const name = 'Minh Khang'
    store().setIsLoggedIn(true)
    for (let i = 1; i <= name.length; i++) {
      if (i > 1) vi.advanceTimersByTime(100)
      store().setPlayerName(name.slice(0, i))
      expect(store().playerName).toBe(name.slice(0, i))
    }
    vi.advanceTimersByTime(499)
    expect(updateProfile).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(updateProfile.mock.calls).toEqual([[{ name }]])
  })

  it.each([[['']], [['   ']], [['A', '']], [['A', '  ']]])(
    'AC-05 does not send a blank name after typing %j',
    (values) => {
      store().setIsLoggedIn(true)
      for (const value of values) {
        store().setPlayerName(value)
        expect(store().playerName).toBe(value)
        vi.advanceTimersByTime(100)
      }
      vi.advanceTimersByTime(500)
      expect(updateProfile).not.toHaveBeenCalled()
    },
  )

  it('AC-05 sends only the avatar when the name was cleared', () => {
    store().setIsLoggedIn(true)
    store().setPlayerName('A')
    store().setPlayerAvatar('🐱')
    store().setPlayerName('')
    vi.advanceTimersByTime(500)
    expect(updateProfile.mock.calls).toEqual([[{ avatar: '🐱' }]])
  })

  it('AC-06 guest changes never call the API', () => {
    store().setTheme('dark')
    store().setAgeGroup(null)
    store().setPlayerName('Lan')
    store().setPlayerAvatar('🐱')
    vi.advanceTimersByTime(2000)
    expect(store().playerName).toBe('Lan')
    expect(updateSettings).not.toHaveBeenCalled()
    expect(updateProfile).not.toHaveBeenCalled()
  })
})
