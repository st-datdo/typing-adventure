import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Mod = typeof import('../records-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  const mem = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  })
  vi.stubGlobal('window', { localStorage })
  mod = await import('../records-store')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const store = () => mod.useRecordsStore.getState()

describe('records store unlockAchievements', () => {
  it('AC-04 skips ids already unlocked or repeated in one call and keeps the order', () => {
    store().unlockAchievements(['first_game'])
    store().unlockAchievements(['first_game', 'perfect', 'perfect'])

    expect(store().unlockedAchievements).toEqual(['first_game', 'perfect'])
  })
})
