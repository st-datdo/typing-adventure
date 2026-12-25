import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  transaction: vi.fn(),
  rootWrite: vi.fn(),
  roomUpsert: vi.fn(),
  resultDeleteMany: vi.fn(),
  resultCreateMany: vi.fn(),
}))

vi.mock('@typing-adventure/db', () => {
  const rootModel = {
    create: db.rootWrite,
    createMany: db.rootWrite,
    update: db.rootWrite,
    updateMany: db.rootWrite,
    upsert: db.rootWrite,
    delete: db.rootWrite,
    deleteMany: db.rootWrite,
  }
  return {
    prisma: {
      user: { findMany: db.findMany },
      raceRoom: rootModel,
      raceResult: rootModel,
      $transaction: db.transaction,
    },
  }
})

import { saveRaceResult } from '../race-persistence'

const tx = {
  raceRoom: { upsert: db.roomUpsert },
  raceResult: { deleteMany: db.resultDeleteMany, createMany: db.resultCreateMany },
}

const snapshot = { code: 'ABC123', text: 'cat dog sun', level: 'easy', startedAt: 1_000 }
const results = [
  { userId: 'u1', wpm: 40, accuracy: 98, position: 1, finishTime: 15 },
  { userId: 'u2', wpm: 30, accuracy: 95, position: 2, finishTime: 20 },
  { userId: 'u3', wpm: 25, accuracy: 90, position: 3, finishTime: 24.5 },
  { userId: 'u4', wpm: 10, accuracy: 80, position: 4, finishTime: null },
]
const withRoom = (rows: typeof results) => rows.map((r) => ({ roomId: 'db_room', ...r }))

beforeEach(() => {
  vi.resetAllMocks()
  db.findMany.mockImplementation(async (args: { where: { id: { in: string[] } } }) =>
    args.where.id.in.map((id) => ({ id })),
  )
  db.transaction.mockImplementation((run: (client: typeof tx) => Promise<unknown>) => run(tx))
  db.roomUpsert.mockResolvedValue({ id: 'db_room' })
  db.resultDeleteMany.mockResolvedValue({ count: 0 })
  db.resultCreateMany.mockResolvedValue({ count: 0 })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('saveRaceResult', () => {
  it('AC-02 writes the room and all 4 results with three calls inside one transaction', async () => {
    await saveRaceResult(snapshot, results)

    expect(db.findMany).toHaveBeenCalledTimes(1)
    expect(db.transaction).toHaveBeenCalledTimes(1)
    expect(db.rootWrite).not.toHaveBeenCalled()
    expect(db.roomUpsert).toHaveBeenCalledTimes(1)
    expect(db.resultDeleteMany).toHaveBeenCalledTimes(1)
    expect(db.resultDeleteMany).toHaveBeenCalledWith({
      where: { roomId: 'db_room', userId: { in: ['u1', 'u2', 'u3', 'u4'] } },
    })
    expect(db.resultCreateMany).toHaveBeenCalledTimes(1)
    expect(db.resultCreateMany).toHaveBeenCalledWith({ data: withRoom(results) })

    const [room] = db.roomUpsert.mock.invocationCallOrder
    const [removed] = db.resultDeleteMany.mock.invocationCallOrder
    const [created] = db.resultCreateMany.mock.invocationCallOrder
    expect(room).toBeLessThan(removed!)
    expect(removed).toBeLessThan(created!)
  })

  it('MP-01 MP-02 creates the room from the snapshot or marks the existing one FINISHED', async () => {
    await saveRaceResult(snapshot, results)

    expect(db.roomUpsert).toHaveBeenCalledWith({
      where: { code: 'ABC123' },
      update: { status: 'FINISHED', endedAt: expect.any(Date) },
      create: {
        code: 'ABC123',
        text: 'cat dog sun',
        level: 'easy',
        status: 'FINISHED',
        startedAt: new Date(1_000),
        endedAt: expect.any(Date),
      },
      select: { id: true },
    })
  })

  it('AC-04 skips a missing player, keeps positions and warns once without the user id', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    db.findMany.mockResolvedValue([{ id: 'u4' }, { id: 'u2' }, { id: 'u3' }])

    await saveRaceResult(snapshot, results)

    expect(db.resultCreateMany).toHaveBeenCalledWith({ data: withRoom(results.slice(1)) })
    expect(warnSpy).toHaveBeenCalledTimes(1)
    const logged = warnSpy.mock.calls[0]!.map(String).join(' ')
    expect(logged).toContain('ABC123')
    expect(logged).not.toContain('u1')
  })

  it('AC-05 opens no transaction when no player is left in the database', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    db.findMany.mockResolvedValue([])

    await expect(saveRaceResult(snapshot, results)).resolves.toBeUndefined()

    expect(db.transaction).not.toHaveBeenCalled()
    expect(db.rootWrite).not.toHaveBeenCalled()
  })

  it('AC-05 opens no transaction for empty results', async () => {
    await expect(saveRaceResult(snapshot, [])).resolves.toBeUndefined()

    expect(db.transaction).not.toHaveBeenCalled()
    expect(db.rootWrite).not.toHaveBeenCalled()
  })
})
