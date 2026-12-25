import type { DailyKeyEvent } from '@typing-adventure/game-engine'
import { apiClient } from './client'

export interface DailyTicketData {
  dayKey: string
  ticket: string
}

export interface DailyRunInput {
  ticket: string
  keys: DailyKeyEvent[]
}

export interface DailyResult {
  dayKey: string
  wpm: number
  accuracy: number
  score: number
  timeSeconds: number
}

export type DailyPeriod = 'day' | 'week'
export type DailyScope = 'global' | 'friends'

export interface DailyLeaderboardEntry {
  rank: number
  name: string
  avatar: string
  score: number
  wpm: number
  accuracy: number
  days: number
  isMe: boolean
}

export interface DailyLeaderboardData {
  dayKey: string
  period: DailyPeriod
  entries: DailyLeaderboardEntry[]
  me: DailyLeaderboardEntry | null
}

export function startDailyChallenge() {
  return apiClient<DailyTicketData>('/api/daily-challenge/start', { method: 'POST' })
}

export function submitDailyChallenge(run: DailyRunInput) {
  return apiClient<DailyResult>('/api/daily-challenge', {
    method: 'POST',
    body: JSON.stringify(run),
  })
}

export function getDailyLeaderboard(
  params: { period: DailyPeriod; scope: DailyScope },
  options?: { signal?: AbortSignal },
) {
  const search = new URLSearchParams({ period: params.period, scope: params.scope })
  return apiClient<DailyLeaderboardData>(`/api/daily-challenge/leaderboard?${search}`, options)
}
