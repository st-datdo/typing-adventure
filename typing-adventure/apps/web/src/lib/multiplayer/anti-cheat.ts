import { createProgressCheckState, evaluateProgress } from '@typing-adventure/game-engine'
import type { ProgressCheckState } from '@typing-adventure/game-engine'

const playerChecks = new Map<string, ProgressCheckState>()

export function initPlayerCheck(userId: string): void {
  playerChecks.set(userId, createProgressCheckState(Date.now()))
}

export function removePlayerCheck(userId: string): void {
  playerChecks.delete(userId)
}

export interface CheatResult {
  valid: boolean
  reason?: string
  shouldKick: boolean
}

export function recordProgress(
  userId: string,
  currentIndex: number,
  wpm: number,
  textLength: number,
): CheatResult {
  const prev = playerChecks.get(userId)
  if (!prev) return { valid: true, shouldKick: false }

  const { verdict, next } = evaluateProgress(prev, { currentIndex, wpm, textLength }, Date.now())
  playerChecks.set(userId, next)

  if (verdict.action === 'accept') return { valid: true, shouldKick: false }
  return { valid: false, reason: verdict.reason, shouldKick: verdict.action === 'kick' }
}
