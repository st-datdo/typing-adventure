'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getDailyKey, nextDayStreak } from '@typing-adventure/game-engine'
import type { Level, HistoryEntry, UserRecord } from '@typing-adventure/game-engine'
import { HISTORY_LIMIT } from '@/lib/session-history'

interface RecordsState {
  records: UserRecord
  history: HistoryEntry[]
  unlockedAchievements: string[]
}

interface ServerRecords {
  bestWpm: Record<string, number>
  bestAccuracy: Record<string, number>
  bestScore: Record<string, number>
  totalGames: number
  totalWords: number
  dayStreak: number
  lastPlayDate: string | null
}

interface RecordsActions {
  addHistory: (entry: HistoryEntry) => void
  updateRecords: (
    level: Level,
    wpm: number,
    accuracy: number,
    wordCount: number,
    score: number,
    isPractice?: boolean,
  ) => {
    isNewBestWpm: boolean
    isNewBestAcc: boolean
    isNewBestScore: boolean
  }
  unlockAchievements: (ids: string[]) => void
  setAchievements: (ids: string[]) => void
  loadFromServer: (
    records: ServerRecords,
    history: HistoryEntry[],
    pending?: HistoryEntry[],
  ) => void
  clearAll: () => void
}

export type RecordsStore = RecordsState & RecordsActions

type PlayedGame = Pick<
  HistoryEntry,
  'level' | 'wpm' | 'accuracy' | 'wordCount' | 'score' | 'practice'
>

function raiseBest(best: Record<Level, number>, level: Level, value: number) {
  return { ...best, [level]: Math.max(best[level] ?? 0, value) }
}

function addGame(records: UserRecord, game: PlayedGame, day: string): UserRecord {
  const { level, wpm, accuracy, wordCount, score, practice } = game
  return {
    ...records,
    ...(!practice && {
      bestWpm: raiseBest(records.bestWpm, level, wpm),
      bestAccuracy: raiseBest(records.bestAccuracy, level, accuracy),
      bestScore: raiseBest(records.bestScore, level, score),
    }),
    totalGames: records.totalGames + 1,
    totalWords: records.totalWords + wordCount,
    dayStreak: nextDayStreak(records.dayStreak, records.lastPlayDate, day),
    lastPlayDate: day,
  }
}

function addPendingGame(records: UserRecord, entry: HistoryEntry): UserRecord {
  const day = getDailyKey(new Date(entry.date))
  const { lastPlayDate } = records
  return addGame(records, entry, lastPlayDate !== null && lastPlayDate > day ? lastPlayDate : day)
}

function gameKey(entry: HistoryEntry): string {
  const { level, wpm, cps, accuracy, time, wordCount, score, stars, maxCombo, practice } = entry
  return [level, wpm, cps, accuracy, time, wordCount, score, stars, maxCombo, !!practice].join('|')
}

function gamesMissingFrom(serverHistory: HistoryEntry[], pending: HistoryEntry[]): HistoryEntry[] {
  const savedKeys = serverHistory.map(gameKey)
  return pending.reduceRight<HistoryEntry[]>((missing, entry) => {
    const saved = savedKeys.indexOf(gameKey(entry))
    if (saved === -1) return [entry, ...missing]
    savedKeys.splice(saved, 1)
    return missing
  }, [])
}

export const useRecordsStore = create<RecordsStore>()(
  persist(
    (set, get) => ({
      records: {
        bestWpm: { easy: 0, medium: 0, hard: 0 },
        bestAccuracy: { easy: 0, medium: 0, hard: 0 },
        bestScore: { easy: 0, medium: 0, hard: 0 },
        totalGames: 0,
        totalWords: 0,
        dayStreak: 0,
        lastPlayDate: null,
      },
      history: [],
      unlockedAchievements: [],

      addHistory: (entry) => {
        const { history } = get()
        const updated = [entry, ...history]
        if (updated.length > HISTORY_LIMIT) {
          updated.length = HISTORY_LIMIT
        }
        set({ history: updated })
      },

      updateRecords: (level, wpm, accuracy, wordCount, score, isPractice = false) => {
        const { records } = get()
        const isNewBestWpm = !isPractice && wpm > (records.bestWpm[level] ?? 0)
        const isNewBestAcc = !isPractice && accuracy > (records.bestAccuracy[level] ?? 0)
        const isNewBestScore = !isPractice && score > (records.bestScore[level] ?? 0)

        const today = getDailyKey(new Date())
        const game = { level, wpm, accuracy, wordCount, score, practice: isPractice }
        set({ records: addGame(records, game, today) })
        return { isNewBestWpm, isNewBestAcc, isNewBestScore }
      },

      unlockAchievements: (ids) => {
        const { unlockedAchievements } = get()
        set({ unlockedAchievements: [...new Set([...unlockedAchievements, ...ids])] })
      },

      setAchievements: (ids) => set({ unlockedAchievements: [...new Set(ids)] }),

      loadFromServer: (serverRecords, serverHistory, pending = []) => {
        const lastPlayDate = serverRecords.lastPlayDate
          ? getDailyKey(new Date(serverRecords.lastPlayDate))
          : null

        const missing = gamesMissingFrom(serverHistory, pending)
        const records: UserRecord = {
          bestWpm: {
            easy: serverRecords.bestWpm?.easy ?? 0,
            medium: serverRecords.bestWpm?.medium ?? 0,
            hard: serverRecords.bestWpm?.hard ?? 0,
          },
          bestAccuracy: {
            easy: serverRecords.bestAccuracy?.easy ?? 0,
            medium: serverRecords.bestAccuracy?.medium ?? 0,
            hard: serverRecords.bestAccuracy?.hard ?? 0,
          },
          bestScore: {
            easy: serverRecords.bestScore?.easy ?? 0,
            medium: serverRecords.bestScore?.medium ?? 0,
            hard: serverRecords.bestScore?.hard ?? 0,
          },
          totalGames: serverRecords.totalGames,
          totalWords: serverRecords.totalWords,
          dayStreak: serverRecords.dayStreak,
          lastPlayDate,
        }
        set({
          records: missing.reduceRight(addPendingGame, records),
          history: [...missing, ...serverHistory].slice(0, HISTORY_LIMIT),
        })
      },

      clearAll: () => {
        set({
          records: {
            bestWpm: { easy: 0, medium: 0, hard: 0 },
            bestAccuracy: { easy: 0, medium: 0, hard: 0 },
            bestScore: { easy: 0, medium: 0, hard: 0 },
            totalGames: 0,
            totalWords: 0,
            dayStreak: 0,
            lastPlayDate: null,
          },
          history: [],
          unlockedAchievements: [],
        })
      },
    }),
    {
      name: 'typingAdventure_records',
    },
  ),
)
