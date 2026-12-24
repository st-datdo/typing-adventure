import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let mod: typeof import('../records-store')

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

describe('records store setAchievements', () => {
  it('AC-04 replaces the local list with the given one', () => {
    store().unlockAchievements(['games_50'])
    store().setAchievements(['first_game', 'perfect'])
    expect(store().unlockedAchievements).toEqual(['first_game', 'perfect'])
  })

  it('AC-06 drops repeated ids and keeps the order', () => {
    store().setAchievements(['perfect', 'first_game', 'perfect', 'first_game'])
    expect(store().unlockedAchievements).toEqual(['perfect', 'first_game'])
  })
})
