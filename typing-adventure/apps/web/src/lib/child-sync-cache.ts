import type { ChildProgress } from '@typing-adventure/game-engine'

let synced: { userId: string; progress: ChildProgress } | null = null

export function syncedChildProgress(userId: string): ChildProgress | null {
  return synced?.userId === userId ? synced.progress : null
}

export function rememberChildSync(userId: string, progress: ChildProgress): void {
  synced = { userId, progress }
}

export function invalidateChildSync(): void {
  synced = null
}
