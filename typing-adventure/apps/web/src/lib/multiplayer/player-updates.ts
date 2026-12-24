import type { RoomPlayerDTO } from './types'

export function applyPlayerFinished(
  players: RoomPlayerDTO[],
  { userId, wpm, accuracy }: Pick<RoomPlayerDTO, 'userId' | 'wpm' | 'accuracy'>,
  textLength: number,
): RoomPlayerDTO[] {
  return players.map((p) =>
    p.userId === userId ? { ...p, wpm, accuracy, finished: true, currentIndex: textLength } : p,
  )
}
