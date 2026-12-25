import { calculateResult, processKeypress } from '@typing-adventure/game-engine'
import type { GameResult, GameState } from '@typing-adventure/game-engine'
import { useDailyGoalStore } from '@/stores/daily-goal-store'

export interface AdventurePress {
  next: GameState
  isCorrect: boolean
  goalReached: boolean
  result: GameResult | null
}

export function pressAdventureKey(
  state: GameState,
  char: string,
  now: number,
  today: string,
  goalMinutes: number,
): AdventurePress | null {
  if (state.isFinished) return null
  const startTime = state.startTime ?? now
  const goalReached = useDailyGoalStore.getState().recordKeystroke(now, today, goalMinutes)
  const { newState: next, isCorrect } = processKeypress({ ...state, startTime }, char)
  const result = next.isFinished ? calculateResult(next, (now - startTime) / 1000) : null
  return { next, isCorrect, goalReached, result }
}
