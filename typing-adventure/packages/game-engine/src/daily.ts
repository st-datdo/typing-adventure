import type { GameResult } from './types'
import { calculateResult, createStateFromCustomText, processKeypress } from './engine'
import { WORDS } from './words'

export const DAILY_TZ_OFFSET_MINUTES = 420
export const DAILY_WORD_COUNT = 15

const DAY_MS = 86_400_000

export interface DailyKeyEvent {
  k: string
  t: number
}

export function getDailyKey(date: Date): string {
  return new Date(date.getTime() + DAILY_TZ_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10)
}

export function getWeekDayKeys(dayKey: string): string[] {
  const day = Date.parse(`${dayKey}T00:00:00Z`)
  const weekday = new Date(day).getUTCDay()
  const monday = day - ((weekday + 6) % 7) * DAY_MS
  return Array.from({ length: 7 }, (_, i) =>
    new Date(monday + i * DAY_MS).toISOString().slice(0, 10),
  )
}

function hashSeed(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function getDailyText(dayKey: string): string {
  const pool = [...new Set([...WORDS.easy, ...WORDS.medium])]
  const rand = mulberry32(hashSeed(dayKey))
  const count = Math.min(DAILY_WORD_COUNT, pool.length)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rand() * (pool.length - i))
    const tmp = pool[i]
    pool[i] = pool[j]
    pool[j] = tmp
  }
  return pool.slice(0, count).join(' ')
}

export function replayDailyRun(text: string, keys: DailyKeyEvent[]): GameResult | null {
  if (keys.length === 0) return null
  let state = createStateFromCustomText(text, 'medium')
  let finishT: number | null = null
  for (let i = 0; i < keys.length; i++) {
    if (i > 0 && keys[i].t < keys[i - 1].t) return null
    if (finishT !== null) continue
    state = processKeypress(state, keys[i].k).newState
    if (state.isFinished) finishT = keys[i].t
  }
  if (finishT === null) return null
  const elapsed = (finishT - keys[0].t) / 1000
  if (elapsed <= 0) return null
  return calculateResult(state, elapsed)
}
