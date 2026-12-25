import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown> & { createdAt: Date }

interface FindManyArgs {
  where: { userId: string }
  orderBy?: { createdAt: 'asc' | 'desc' }
  skip?: number
  take?: number
  select?: Record<string, boolean>
}

const TOTAL = 120
const START = Date.UTC(2026, 0, 1)
const HOUR = 60 * 60 * 1000

const rows: Row[] = Array.from({ length: TOTAL }, (_, i) => ({
  id: `s${i}`,
  userId: 'u1',
  gameMode: 'classic',
  level: 'medium',
  lessonIndex: null,
  wpm: i + 1,
  cps: 2.5,
  accuracy: 95,
  score: 1000 + i,
  stars: 2,
  timeSeconds: 30.5 + i,
  wordCount: 12,
  maxCombo: 7,
  mistakeMap: { a: 1 },
  textContent: 'text',
  createdAt: new Date(START + i * HOUR),
}))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    gameSession: {
      findMany: async ({ where, orderBy, skip = 0, take, select }: FindManyArgs) => {
        const found = rows.filter((row) => row.userId === where.userId)
        if (orderBy) {
          const sign = orderBy.createdAt === 'desc' ? -1 : 1
          found.sort((a, b) => sign * (a.createdAt.getTime() - b.createdAt.getTime()))
        }
        return found
          .slice(skip, take === undefined ? undefined : skip + take)
          .map((row) =>
            select ? Object.fromEntries(Object.entries(row).filter(([key]) => select[key])) : row,
          )
      },
      count: async () => rows.length,
    },
  },
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: 'u1', email: 'u1@x.io', name: 'U1' }),
}))

const STATS = {
  bestWpm: { easy: 0, medium: 120, hard: 0 },
  bestAccuracy: { easy: 0, medium: 95, hard: 0 },
  bestScore: { easy: 0, medium: 1119, hard: 0 },
  totalGames: TOTAL,
  totalWords: 1440,
  dayStreak: 3,
  maxDayStreak: 5,
  lastPlayDate: '2026-01-05T23:00:00.000Z',
}

let statsBody: unknown
let historyFails = false
let urls: string[] = []

beforeEach(() => {
  vi.resetModules()
  statsBody = { success: true, data: STATS }
  historyFails = false
  urls = []
  const items = new Map<string, string>()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    },
  })
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url)
    if (url === '/api/sessions/stats') return Response.json(statsBody)
    if (historyFails) return Response.json({ success: false, error: 'Failed' }, { status: 500 })
    const { GET } = await import('@/app/api/sessions/route')
    return GET(new NextRequest(`http://localhost${url}`))
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function load() {
  const { syncRecordsOnLogin } = await import('../records-sync')
  const { useRecordsStore } = await import('@/stores/records-store')
  return { syncRecordsOnLogin, useRecordsStore }
}

const entryOf = (row: Row) => ({
  date: row.createdAt.toISOString(),
  level: row.level,
  wpm: row.wpm,
  cps: row.cps,
  accuracy: row.accuracy,
  time: row.timeSeconds,
  wordCount: row.wordCount,
  score: row.score,
  stars: row.stars,
  maxCombo: row.maxCombo,
})

describe('syncRecordsOnLogin', () => {
  it('AC-01 loads the latest 100 of 120 games, newest first', async () => {
    const { syncRecordsOnLogin, useRecordsStore } = await load()
    expect(await syncRecordsOnLogin()).toBe(true)
    const { history, records } = useRecordsStore.getState()
    expect(history).toHaveLength(100)
    expect(history[0]).toEqual(entryOf(rows[119]))
    expect(history[99]).toEqual(entryOf(rows[20]))
    expect(records.totalGames).toBe(TOTAL)
  })

  it('AC-03 asks for exactly the history limit', async () => {
    const { syncRecordsOnLogin } = await load()
    await syncRecordsOnLogin()
    expect(urls).toContain('/api/sessions?page=1&limit=100')
  })

  it('AC-06 marks practice games loaded from the server', async () => {
    const latest = rows.slice(-3)
    const modes = ['custom', 'weakPractice', 'lesson']
    latest.forEach((row, i) => (row.gameMode = modes[i]))
    try {
      const { syncRecordsOnLogin, useRecordsStore } = await load()
      await syncRecordsOnLogin()
      const { history } = useRecordsStore.getState()
      expect(history.slice(0, 4).map((h) => h.practice)).toEqual([undefined, true, true, undefined])
    } finally {
      latest.forEach((row) => (row.gameMode = 'classic'))
    }
  })

  it.each(['stats', 'history'])('AC-07 keeps local data when %s fail', async (failing) => {
    const { syncRecordsOnLogin, useRecordsStore } = await load()
    useRecordsStore.getState().addHistory({
      date: '2026-01-01T00:00:00.000Z',
      level: 'easy',
      wpm: 20,
      cps: 1.5,
      accuracy: 90,
      time: 40,
      wordCount: 10,
      score: 300,
      stars: 2,
      maxCombo: 4,
    })
    useRecordsStore.getState().updateRecords('easy', 20, 90, 10, 300)
    const before = useRecordsStore.getState()
    if (failing === 'stats') statsBody = { success: false, error: 'Failed' }
    else historyFails = true
    expect(await syncRecordsOnLogin()).toBe(false)
    const after = useRecordsStore.getState()
    expect(after.records).toEqual(before.records)
    expect(after.history).toEqual(before.history)
    expect(after.history).toHaveLength(1)
  })

  it('AC-03 does not write when the user is no longer current', async () => {
    const { syncRecordsOnLogin, useRecordsStore } = await load()
    expect(await syncRecordsOnLogin(() => false)).toBe(false)
    expect(useRecordsStore.getState().history).toEqual([])
    expect(useRecordsStore.getState().records.totalGames).toBe(0)
  })
})
