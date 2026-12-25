import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { saveRaceResult } from '@/lib/multiplayer/race-persistence'

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-race-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const code = uid('room')

const INT4_OVERFLOW = 3_000_000_000
const snapshot = { code, text: 'cat dog sun', level: 'easy', startedAt: Date.UTC(2026, 11, 25) }

const result = (name: string, position: number, wpm: number) => ({
  userId: uid(name),
  wpm,
  accuracy: 95,
  position,
  finishTime: 20 + position,
})

const findRooms = () =>
  prisma.raceRoom.findMany({
    where: { code },
    include: { results: { orderBy: { position: 'asc' } } },
  })

async function cleanup() {
  await prisma.raceRoom.deleteMany({ where: { code: { startsWith: prefix } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
})

beforeEach(async () => {
  await prisma.user.createMany({
    data: ['a', 'b', 'c'].map((n) => ({ id: uid(n), name: n })),
  })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await cleanup()
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: save race result', () => {
  it('AC-01: a failed result write leaves no new room behind', async () => {
    await expect(
      saveRaceResult(snapshot, [result('a', 1, 40), result('b', 2, INT4_OVERFLOW)]),
    ).rejects.toThrow()

    expect(await findRooms()).toEqual([])
  })

  it('AC-01: a failed result write keeps the status and results of an existing room', async () => {
    await prisma.raceRoom.create({
      data: {
        code,
        text: snapshot.text,
        level: snapshot.level,
        status: 'RACING',
        results: { create: result('a', 1, 11) },
      },
    })
    const before = await findRooms()

    await expect(
      saveRaceResult(snapshot, [result('a', 1, 40), result('b', 2, INT4_OVERFLOW)]),
    ).rejects.toThrow()

    const after = await findRooms()
    expect(after).toEqual(before)
    expect(after[0].status).toBe('RACING')
    expect(after[0].results).toHaveLength(1)
  })

  it('AC-03: saving the same code twice keeps one room and one row per player with the new numbers', async () => {
    await saveRaceResult(snapshot, [result('a', 1, 40), result('b', 2, 30)])
    await saveRaceResult(snapshot, [result('b', 1, 55), result('a', 2, 45)])

    const rooms = await findRooms()
    expect(rooms).toHaveLength(1)
    expect(rooms[0].status).toBe('FINISHED')
    expect(rooms[0].results.map((r) => [r.userId, r.position, r.wpm])).toEqual([
      [uid('b'), 1, 55],
      [uid('a'), 2, 45],
    ])
  })

  it('AC-04: a deleted winner is skipped while the others keep positions 2 and 3', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await saveRaceResult(snapshot, [result('gone', 1, 60), result('b', 2, 30), result('c', 3, 20)])

    const rooms = await findRooms()
    expect(rooms).toHaveLength(1)
    expect(rooms[0].status).toBe('FINISHED')
    expect(rooms[0].results.map((r) => [r.userId, r.position, r.wpm])).toEqual([
      [uid('b'), 2, 30],
      [uid('c'), 3, 20],
    ])
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnSpy.mock.calls[0].map(String).join(' ')).not.toContain(uid('gone'))
  })
})
