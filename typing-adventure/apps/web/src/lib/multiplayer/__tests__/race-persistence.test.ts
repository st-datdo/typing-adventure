import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  upsert: vi.fn(),
}))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    raceRoom: { findUnique: db.findUnique, create: db.create, update: db.update },
    raceResult: { upsert: db.upsert },
  },
}))

import { saveRaceResult } from '../race-persistence'

const snapshot = { code: 'ABC123', text: 'cat dog sun', level: 'easy', startedAt: 1_000 }
const results = [
  { userId: 'u1', wpm: 30, accuracy: 95, position: 1, finishTime: 20 },
  { userId: 'u2', wpm: 25, accuracy: 90, position: 2, finishTime: null },
]

type UpsertArg = {
  where: { roomId_userId: { roomId: string; userId: string } }
  create: { roomId: string; userId: string }
}

function upsertArgs(): UpsertArg[] {
  return db.upsert.mock.calls.map((call) => call[0] as UpsertArg)
}

beforeEach(() => {
  vi.clearAllMocks()
  db.upsert.mockResolvedValue({})
  db.update.mockResolvedValue({})
})

describe('saveRaceResult', () => {
  it('MP-01 creates the race room from the snapshot and upserts every result against the new id', async () => {
    db.findUnique.mockResolvedValue(null)
    db.create.mockResolvedValue({ id: 'db_room_new' })

    await saveRaceResult(snapshot, results)

    expect(db.findUnique).toHaveBeenCalledWith({ where: { code: 'ABC123' } })
    expect(db.create).toHaveBeenCalledTimes(1)
    expect(db.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        code: 'ABC123',
        text: 'cat dog sun',
        level: 'easy',
        status: 'FINISHED',
      }),
    })
    expect(db.update).not.toHaveBeenCalled()
    expect(db.upsert).toHaveBeenCalledTimes(results.length)
    expect(upsertArgs().map((a) => a.where.roomId_userId)).toEqual([
      { roomId: 'db_room_new', userId: 'u1' },
      { roomId: 'db_room_new', userId: 'u2' },
    ])
    expect(upsertArgs().every((a) => a.create.roomId === 'db_room_new')).toBe(true)
  })

  it('MP-02 marks an existing race room FINISHED and upserts results against its id without creating', async () => {
    db.findUnique.mockResolvedValue({ id: 'db_room_old' })

    await saveRaceResult(snapshot, results)

    expect(db.update).toHaveBeenCalledTimes(1)
    expect(db.update).toHaveBeenCalledWith({
      where: { id: 'db_room_old' },
      data: expect.objectContaining({ status: 'FINISHED' }),
    })
    expect(db.create).not.toHaveBeenCalled()
    expect(db.upsert).toHaveBeenCalledTimes(results.length)
    expect(upsertArgs().map((a) => a.where.roomId_userId.roomId)).toEqual([
      'db_room_old',
      'db_room_old',
    ])
    expect(upsertArgs().every((a) => a.create.roomId === 'db_room_old')).toBe(true)
  })
})
