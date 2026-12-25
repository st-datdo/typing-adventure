import { sessionModeOf, type GameResult, type GameState } from '@typing-adventure/game-engine'
import type { SaveSessionData } from './api/sessions'

export function buildSessionPayload(gameState: GameState, result: GameResult): SaveSessionData {
  return {
    gameMode: sessionModeOf(gameState),
    level: gameState.level,
    ...(gameState.gameMode === 'lesson' && { lessonIndex: gameState.lessonIndex }),
    wpm: result.wpm,
    cps: result.cps,
    accuracy: result.accuracy,
    score: result.score,
    stars: result.stars,
    timeSeconds: result.timeSeconds,
    wordCount: result.wordCount,
    maxCombo: result.maxCombo,
    mistakeMap: result.mistakeMap,
  }
}
