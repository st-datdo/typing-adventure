import type {
  GameMode,
  GameResult,
  GameState,
  GhostSource,
  HistoryEntry,
  Level,
  UserRecord,
} from './types'

export const GHOST_SOURCES: readonly GhostSource[] = ['off', 'best', 'average', 'last']

export const GHOST_AVERAGE_WINDOW = 5

export function resolveGhostWpm(
  source: GhostSource,
  level: Level,
  records: UserRecord,
  history: HistoryEntry[],
): number | null {
  if (source === 'best') {
    const best = records.bestWpm[level] ?? 0
    return best > 0 ? best : null
  }
  if (source === 'last' || source === 'average') {
    const sameLevel = history.filter((h) => h.level === level && h.practice !== true)
    const window = sameLevel.slice(0, source === 'last' ? 1 : GHOST_AVERAGE_WINDOW)
    const speeds = window.map((h) => h.wpm).filter((w) => w > 0)
    if (speeds.length === 0) return null
    return Math.round(speeds.reduce((sum, w) => sum + w, 0) / speeds.length)
  }
  return null
}

export function ghostIndex(wpm: number, elapsedSeconds: number, textLength: number): number {
  if (wpm <= 0 || elapsedSeconds <= 0) return 0
  const chars = Math.floor(((wpm * 5) / 60) * elapsedSeconds)
  return Math.min(Math.max(chars, 0), Math.max(textLength, 0))
}

export function supportsGhost(mode: GameMode): boolean {
  return mode !== 'timeAttack'
}

export function beatGhost(state: GameState, result: GameResult, ghostWpm: number | null): boolean {
  if (ghostWpm === null) return false
  if (!supportsGhost(state.gameMode)) return false
  if (state.currentIndex < state.text.length) return false
  return result.wpm > ghostWpm
}
