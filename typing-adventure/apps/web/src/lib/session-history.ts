import type { GameSession } from '@typing-adventure/db'
import { isPracticeSession } from '@typing-adventure/game-engine'
import type { HistoryEntry, Level } from '@typing-adventure/game-engine'

export const HISTORY_LIMIT = 100

export const sessionHistorySelect = {
  createdAt: true,
  gameMode: true,
  level: true,
  wpm: true,
  cps: true,
  accuracy: true,
  timeSeconds: true,
  wordCount: true,
  score: true,
  stars: true,
  maxCombo: true,
} as const

type SelectedSession = Pick<GameSession, keyof typeof sessionHistorySelect>

export type SessionHistoryItem = Omit<SelectedSession, 'createdAt'> & { createdAt: string }

export function toHistoryEntry(item: SessionHistoryItem): HistoryEntry {
  return {
    date: new Date(item.createdAt).toISOString(),
    level: item.level as Level,
    wpm: item.wpm,
    cps: item.cps,
    accuracy: item.accuracy,
    time: item.timeSeconds,
    wordCount: item.wordCount,
    score: item.score,
    stars: item.stars,
    maxCombo: item.maxCombo ?? 0,
    ...(isPracticeSession(item.gameMode) && { practice: true }),
  }
}
