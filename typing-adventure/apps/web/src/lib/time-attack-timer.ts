import type { GameState } from '@typing-adventure/game-engine'
import { getClockSeconds } from '@typing-adventure/game-engine'

const TICK_MS = 100

export function startTimeAttackTimer(state: GameState, onTimeUp: () => void): () => void {
  const { startTime } = state
  if (state.gameMode !== 'timeAttack' || startTime === null || state.isFinished) return () => {}

  const interval = setInterval(() => {
    if (getClockSeconds(state, (Date.now() - startTime) / 1000) > 0) return
    clearInterval(interval)
    onTimeUp()
  }, TICK_MS)

  return () => clearInterval(interval)
}
