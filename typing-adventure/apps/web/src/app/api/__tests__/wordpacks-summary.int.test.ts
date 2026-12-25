import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma } from '@typing-adventure/db'

vi.mock('@/lib/admin-guard', () => ({ requireAdmin: async () => ({ user: null, error: null }) }))
vi.mock('@/lib/auth', () => ({ getSessionUser: async () => null }))

const { GET } = await import('@/app/api/wordpacks/route')

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const category = `it-sum-${runId}`

const PACKS = [
  { name: 'empty', words: [] as string[] },
  { name: 'three', words: ['sun', 'moon', 'ice cream'] },
  { name: 'many', words: Array.from({ length: 500 }, (_, i) => `word${i}`) },
]

interface Row {
  id: string
  name: string
  wordCount: number
  words?: string[]
}

const list = async (query: string) => {
  const res = await GET(
    new NextRequest(`http://localhost/api/wordpacks?category=${category}&${query}`),
  )
  expect(res.status).toBe(200)
  return (await res.json()) as { data: Row[]; meta: unknown }
}

const cleanup = () => prisma.wordPack.deleteMany({ where: { category } })

beforeAll(async () => {
  await cleanup()
  for (const [i, pack] of PACKS.entries()) {
    await prisma.wordPack.create({
      data: { ...pack, category, level: 'easy', createdAt: new Date(Date.UTC(2026, 0, i + 1)) },
    })
  }
})

afterAll(async () => {
  await cleanup()
  await prisma.$disconnect()
})

describe('integration: word pack summary', () => {
  it('runs against the worktree schema, not public', async () => {
    const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
    expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
  })

  it('AC-03 counts words in the database and leaves them out', async () => {
    const { data, meta } = await list('view=summary')
    expect(data.map((p) => [p.name, p.wordCount])).toEqual([
      ['many', 500],
      ['three', 3],
      ['empty', 0],
    ])
    for (const pack of data) expect(pack).not.toHaveProperty('words')
    expect(meta).toEqual({ total: 3, page: 1, limit: 50 })
  })

  it('AC-03 pages the summary', async () => {
    const { data, meta } = await list('view=summary&page=2&limit=1')
    expect(data.map((p) => [p.name, p.wordCount])).toEqual([['three', 3]])
    expect(meta).toEqual({ total: 3, page: 2, limit: 1 })
  })

  it('AC-07 returns the words when view is missing', async () => {
    const { data } = await list('page=1&limit=20')
    expect(data.map((p) => [p.name, p.words])).toEqual(
      [...PACKS].reverse().map((p) => [p.name, p.words]),
    )
    for (const pack of data) expect(pack.wordCount).toBe(pack.words?.length)
  })
})
