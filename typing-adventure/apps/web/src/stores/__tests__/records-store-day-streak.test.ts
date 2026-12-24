import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Mod = typeof import('../records-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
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
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const store = () => mod.useRecordsStore.getState()

function playAt(iso: string) {
  vi.setSystemTime(new Date(iso))
  store().updateRecords('easy', 20, 90, 10, 100)
  const { dayStreak, lastPlayDate } = store().records
  return { dayStreak, lastPlayDate }
}

function loadWith(lastPlayDate: string | null) {
  store().loadFromServer(
    {
      bestWpm: {},
      bestAccuracy: {},
      bestScore: {},
      totalGames: 1,
      totalWords: 10,
      dayStreak: 1,
      lastPlayDate,
    },
    [],
  )
  return store().records.lastPlayDate
}

describe('records store day streak', () => {
  it('AC-03 counts days in Vietnam time', () => {
    expect(playAt('2026-12-23T13:00:00.000Z')).toEqual({ dayStreak: 1, lastPlayDate: '2026-12-23' })
    expect(playAt('2026-12-23T23:00:00.000Z')).toEqual({ dayStreak: 2, lastPlayDate: '2026-12-24' })
    expect(playAt('2026-12-24T01:00:00.000Z')).toEqual({ dayStreak: 2, lastPlayDate: '2026-12-24' })
  })

  it('AC-03 restarts at 1 after a missed day', () => {
    playAt('2026-12-22T13:00:00.000Z')
    playAt('2026-12-23T13:00:00.000Z')
    expect(playAt('2026-12-25T13:00:00.000Z')).toEqual({ dayStreak: 1, lastPlayDate: '2026-12-25' })
  })

  it('AC-05 turns the server timestamp into a Vietnam day', () => {
    expect(loadWith('2026-12-23T23:00:00.000Z')).toBe('2026-12-24')
    expect(loadWith(null)).toBeNull()
  })
})
