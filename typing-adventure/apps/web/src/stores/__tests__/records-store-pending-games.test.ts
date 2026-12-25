import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HistoryEntry } from '@typing-adventure/game-engine'

let mod: typeof import('../records-store')

beforeEach(async () => {
  vi.resetModules()
  const mem = new Map<string, string>()
  const localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  }
  vi.stubGlobal('localStorage', localStorage)
  vi.stubGlobal('window', { localStorage })
  mod = await import('../records-store')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const SERVER = {
  bestWpm: { easy: 30, medium: 0, hard: 0 },
  bestAccuracy: { easy: 90, medium: 0, hard: 0 },
  bestScore: { easy: 500, medium: 0, hard: 0 },
  totalGames: 10,
  totalWords: 100,
  dayStreak: 2,
  lastPlayDate: '2026-12-24T05:00:00.000Z',
}

const entry = (over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  date: '2026-12-25T05:00:00.000Z',
  level: 'easy',
  wpm: 40,
  cps: 3.25,
  accuracy: 95,
  time: 21.437,
  wordCount: 8,
  score: 700,
  stars: 3,
  maxCombo: 9,
  ...over,
})

function load(history: HistoryEntry[], pending?: HistoryEntry[]) {
  mod.useRecordsStore.getState().loadFromServer(SERVER, history, pending)
  return mod.useRecordsStore.getState()
}

describe('records store loadFromServer with pending games', () => {
  it('AC-05 adds a game the server does not have yet', () => {
    const old = entry({ wpm: 20, date: '2026-12-24T05:00:00.000Z' })
    const { history, records } = load([old], [entry()])

    expect(history).toEqual([entry(), old])
    expect(records).toEqual({
      bestWpm: { easy: 40, medium: 0, hard: 0 },
      bestAccuracy: { easy: 95, medium: 0, hard: 0 },
      bestScore: { easy: 700, medium: 0, hard: 0 },
      totalGames: 11,
      totalWords: 108,
      dayStreak: 3,
      lastPlayDate: '2026-12-25',
    })
  })

  it('AC-05 a practice game counts as played but sets no best', () => {
    const { records } = load([], [entry({ practice: true })])

    expect(records.bestWpm.easy).toBe(30)
    expect(records.bestAccuracy.easy).toBe(90)
    expect(records.bestScore.easy).toBe(500)
    expect(records.totalGames).toBe(11)
  })

  it('AC-05 keeps the server day when the local clock is behind', () => {
    const { records } = load([], [entry({ date: '2026-12-20T05:00:00.000Z' })])

    expect(records.dayStreak).toBe(2)
    expect(records.lastPlayDate).toBe('2026-12-24')
  })

  it('AC-05 keeps at most 100 games', () => {
    const server = Array.from({ length: 100 }, (_, i) => entry({ wpm: i }))
    const { history } = load(server, [entry({ wpm: 200 })])

    expect(history).toHaveLength(100)
    expect(history[0].wpm).toBe(200)
    expect(history[99].wpm).toBe(98)
  })

  it('AC-06 does not repeat a game the server already has', () => {
    const saved = entry({ date: '2026-12-25T05:00:01.250Z' })
    const { history, records } = load([saved], [entry()])

    expect(history).toEqual([saved])
    expect(records.totalGames).toBe(10)
    expect(records.totalWords).toBe(100)
  })

  it('AC-06 keeps the second of two identical games when the server has one', () => {
    const first = entry()
    const second = entry({ date: '2026-12-25T05:01:00.000Z' })
    const saved = entry({ date: '2026-12-25T05:00:01.250Z' })
    const { history, records } = load([saved], [second, first])

    expect(history).toEqual([second, saved])
    expect(records.totalGames).toBe(11)
    expect(records.totalWords).toBe(108)
  })

  it('loads the server data unchanged without pending games', () => {
    const { history, records } = load([entry()])

    expect(history).toEqual([entry()])
    expect(records.totalGames).toBe(10)
    expect(records.dayStreak).toBe(2)
  })
})
