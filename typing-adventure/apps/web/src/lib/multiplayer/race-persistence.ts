import { prisma } from '@typing-adventure/db'
import type { RaceResultData, RoomState } from './types'

export type RaceSnapshot = Pick<RoomState, 'code' | 'text' | 'level' | 'startedAt'>

export async function saveRaceResult(
  snapshot: RaceSnapshot,
  results: RaceResultData[],
): Promise<void> {
  if (results.length === 0) return

  const endedAt = new Date()
  const existing = await prisma.raceRoom.findUnique({ where: { code: snapshot.code } })

  let raceRoomId: string
  if (existing) {
    await prisma.raceRoom.update({
      where: { id: existing.id },
      data: { status: 'FINISHED', endedAt },
    })
    raceRoomId = existing.id
  } else {
    const created = await prisma.raceRoom.create({
      data: {
        code: snapshot.code,
        text: snapshot.text,
        level: snapshot.level,
        status: 'FINISHED',
        startedAt: snapshot.startedAt ? new Date(snapshot.startedAt) : null,
        endedAt,
      },
    })
    raceRoomId = created.id
  }

  for (const r of results) {
    const stats = {
      wpm: r.wpm,
      accuracy: r.accuracy,
      position: r.position,
      finishTime: r.finishTime,
    }
    await prisma.raceResult.upsert({
      where: { roomId_userId: { roomId: raceRoomId, userId: r.userId } },
      update: stats,
      create: { roomId: raceRoomId, userId: r.userId, ...stats },
    })
  }
}
