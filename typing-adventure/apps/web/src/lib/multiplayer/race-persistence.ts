import { prisma } from '@typing-adventure/db'
import type { RaceResultData, RoomState } from './types'

export type RaceSnapshot = Pick<RoomState, 'code' | 'text' | 'level' | 'startedAt'>

export async function saveRaceResult(
  snapshot: RaceSnapshot,
  results: RaceResultData[],
): Promise<void> {
  if (results.length === 0) return

  const endedAt = new Date()
  const users = await prisma.user.findMany({
    where: { id: { in: results.map((r) => r.userId) } },
    select: { id: true },
  })
  const existingIds = new Set(users.map((u) => u.id))
  const savable = results.filter((r) => existingIds.has(r.userId))

  const skipped = results.length - savable.length
  if (skipped > 0) {
    console.warn(
      `[multiplayer] race ${snapshot.code}: skipped ${skipped} result(s) of missing users`,
    )
  }
  if (savable.length === 0) return

  await prisma.$transaction(async (tx) => {
    const { id: roomId } = await tx.raceRoom.upsert({
      where: { code: snapshot.code },
      update: { status: 'FINISHED', endedAt },
      create: {
        code: snapshot.code,
        text: snapshot.text,
        level: snapshot.level,
        status: 'FINISHED',
        startedAt: snapshot.startedAt ? new Date(snapshot.startedAt) : null,
        endedAt,
      },
      select: { id: true },
    })
    await tx.raceResult.deleteMany({
      where: { roomId, userId: { in: savable.map((r) => r.userId) } },
    })
    await tx.raceResult.createMany({
      data: savable.map((r) => ({
        roomId,
        userId: r.userId,
        wpm: r.wpm,
        accuracy: r.accuracy,
        position: r.position,
        finishTime: r.finishTime,
      })),
    })
  })
}
