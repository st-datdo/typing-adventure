import type { Finger } from './types'
import { LESSONS } from './words'
import { getFingerForKey } from './keyboard'

export interface IntroStep {
  key: string
  finger: Finger | null
}

export interface LessonIntro {
  newKeys: string[]
  demo: IntroStep[]
}

export const INTRO_DEMO_REPEATS = 3
export const BREAK_MINUTE_OPTIONS: readonly number[] = [0, 15, 20, 30]
export const DEFAULT_BREAK_MINUTES = 20

export function getLessonIntro(index: number, repeats: number = INTRO_DEMO_REPEATS): LessonIntro {
  const safeIndex = Number.isInteger(index) && index >= 0 && index < LESSONS.length ? index : 0
  const seen = new Set<string>()
  for (let i = 0; i < safeIndex; i++) {
    for (const ch of LESSONS[i].chars) seen.add(ch)
  }
  const newKeys: string[] = []
  for (const ch of LESSONS[safeIndex].chars) {
    if (!seen.has(ch) && !newKeys.includes(ch)) newKeys.push(ch)
  }
  const demo: IntroStep[] = []
  for (const key of newKeys) {
    const finger = getFingerForKey(key)
    for (let r = 0; r < repeats; r++) demo.push({ key, finger })
  }
  return { newKeys, demo }
}

export function isBreakDue(playedSeconds: number, breakMinutes: number): boolean {
  return breakMinutes > 0 && playedSeconds >= breakMinutes * 60
}

export function normalizeBreakMinutes(value: unknown): number {
  return typeof value === 'number' && BREAK_MINUTE_OPTIONS.includes(value)
    ? value
    : DEFAULT_BREAK_MINUTES
}
