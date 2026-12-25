import type { RoomPlayerDTO } from './types'

export function applyProgressUpdate(
  players: RoomPlayerDTO[],
  {
    userId,
    currentIndex,
    wpm,
    accuracy,
  }: Pick<RoomPlayerDTO, 'userId' | 'currentIndex' | 'wpm' | 'accuracy'>,
): RoomPlayerDTO[] {
  const current = players.find((p) => p.userId === userId)
  if (
    !current ||
    (current.currentIndex === currentIndex && current.wpm === wpm && current.accuracy === accuracy)
  ) {
    return players
  }
  return players.map((p) => (p === current ? { ...p, currentIndex, wpm, accuracy } : p))
}

export function applyPlayerFinished(
  players: RoomPlayerDTO[],
  { userId, wpm, accuracy }: Pick<RoomPlayerDTO, 'userId' | 'wpm' | 'accuracy'>,
  textLength: number,
): RoomPlayerDTO[] {
  return players.map((p) =>
    p.userId === userId ? { ...p, wpm, accuracy, finished: true, currentIndex: textLength } : p,
  )
}
