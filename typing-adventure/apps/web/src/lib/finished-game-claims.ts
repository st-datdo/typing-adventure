import type { GameResult } from '@typing-adventure/game-engine'

type FinishedGameTask = 'record' | 'save'

const claimed: Record<FinishedGameTask, WeakSet<GameResult>> = {
  record: new WeakSet(),
  save: new WeakSet(),
}

export function claimFinishedGame(task: FinishedGameTask, result: GameResult): boolean {
  if (claimed[task].has(result)) return false
  claimed[task].add(result)
  return true
}
